import { useState, useMemo, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { useStorageSync } from "@/lib/useStorageSync";
import {
  getAllSharedBookings,
  getDoctorDisplayName,
  getManagerHospital,
  getManagerHospitalStorageKey,
  isLegacyOrUncompletedPatientLog,
  matchesHospitalScope,
  THERAPY_META,
} from "@/lib/patientBookingStore";
import {
  History,
  User,
  Plus,
  Search,
  Printer,
  X,
  Edit3,
  Building2,
  Lock,
} from "lucide-react";

export interface TherapySessionLog {
  id: string;
  date: string;
  sessionNumber: number;
  therapyName: string;
  category: "PURVAKARMA" | "PRADHANAKARMA" | "PASCHATKARMA";
  therapist: string;
  prescribedVaidya: string;
  formulation: string;
  durationMins: number;
  vitals: {
    bp: string;
    pulse: string;
    vegaCount?: number;
    sweatingTime?: string;
  };
  outcome: string;
  notes: string;
  patientName?: string;
  bookedFor?: "SELF" | "OTHER";
  relationship?: string;
}

export interface PatientProfileData {
  patientId: string;
  patientName: string;
  age: number | "";
  gender: string;
  prakriti: string;
  vikriti: string;
  chiefComplaint: string;
  allergies: string;
  contactPhone: string;
}

export default function TherapyTrackerPage() {
  const { session } = useAuth();
  const isPatient = session?.role === "PATIENT";
  const isDoctor = session?.role === "VAIDYA";
  const isManager = session?.role === "ADMIN";
  const isTherapist = session?.role === "THERAPIST";
  const hidePersonalHealthBanner = isManager || isTherapist;
  const doctorDisplayName = getDoctorDisplayName(session?.fullName);
  const [managerHospital, setManagerHospitalState] = useState<string>(() =>
    getManagerHospital(session?.uid, session?.email)
  );

  useStorageSync(
    isManager ? [getManagerHospitalStorageKey(session?.uid || "", session?.email)] : undefined,
    useCallback(() => {
      if (isManager) {
        setManagerHospitalState(getManagerHospital(session?.uid, session?.email));
      }
    }, [isManager, session?.uid, session?.email])
  );
  const activeName = session?.fullName || "";
  const activePhone = session?.phone || "";
  const profileStorageKey = `ayursutra_patient_profile_${session?.uid || "default"}`;
  const logsStorageKey = `ayursutra_session_logs_${session?.uid || "default"}`;

  // Clinical Profile (loaded from localStorage or initialized strictly from current signed-in user — zero assumed values)
  const [profile, setProfile] = useState<PatientProfileData>(() => {
    const saved = localStorage.getItem(profileStorageKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as PatientProfileData;
        return {
          ...parsed,
          patientName: activeName || parsed.patientName,
          contactPhone: session?.phone || "",
          age: session?.doctorProfile?.age ?? session?.age ?? parsed.age ?? "",
          gender: session?.doctorProfile?.gender || parsed.gender || "",
        };
      } catch (e) {}
    }
    return {
      patientId: `${isDoctor ? "DOC" : "PAT"}-${(session?.uid || "0000").slice(-4).toUpperCase()}`,
      patientName: activeName,
      age: session?.doctorProfile?.age ?? session?.age ?? "",
      gender: session?.doctorProfile?.gender || "",
      prakriti: "",
      vikriti: "",
      chiefComplaint: "",
      allergies: "",
      contactPhone: activePhone,
    };
  });

  // Keep name, phone, age, and gender synced with sign-in credential & first-time onboarding
  useEffect(() => {
    setProfile((prev) => ({
      ...prev,
      patientName: session?.fullName || prev.patientName,
      contactPhone: session?.phone || "",
      age: session?.doctorProfile?.age ?? session?.age ?? prev.age,
      gender: session?.doctorProfile?.gender || prev.gender,
    }));
  }, [session?.fullName, session?.phone, session?.age, session?.doctorProfile?.age, session?.doctorProfile?.gender]);

  useEffect(() => {
    if (hidePersonalHealthBanner) return;
    localStorage.setItem(profileStorageKey, JSON.stringify(profile));
  }, [hidePersonalHealthBanner, profile, profileStorageKey]);

  const buildLogs = useCallback(
    (hospitalFilter?: string): TherapySessionLog[] => {
      let savedLogs: TherapySessionLog[] = [];
      const saved = localStorage.getItem(logsStorageKey);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            savedLogs = parsed.filter((log: TherapySessionLog) => !isLegacyOrUncompletedPatientLog(log));
          }
        } catch (e) {}
      }

      if (!isPatient) {
        const existingIds = new Set(savedLogs.map((l) => l.id));
        const completedFromBookings: TherapySessionLog[] = getAllSharedBookings()
          .filter((b) => b.status === "COMPLETED")
          .filter((b) => (hospitalFilter ? matchesHospitalScope(b.hospitalName, hospitalFilter) : true))
          .filter((b) => !existingIds.has(`LOG-${b.id}`))
          .map((b, idx) => {
            const meta = THERAPY_META[b.therapyName];
            return {
              id: `LOG-${b.id}`,
              date: b.date,
              sessionNumber: savedLogs.length + idx + 1,
              therapyName: b.therapyName,
              category: meta?.category || "PURVAKARMA",
              therapist: b.therapistName || "Not assigned",
              prescribedVaidya:
                b.doctorName || (isDoctor ? doctorDisplayName : "Hospital Assigned Vaidya"),
              formulation: meta?.formulation || "As recorded during session",
              durationMins: b.durationMins,
              vitals: { bp: "Not recorded", pulse: "Not recorded" },
              outcome: b.notes || `Completed on ${b.date} at ${b.startTime} (${b.roomName}).`,
              notes: b.notes || "",
              patientName: b.patientName,
              bookedFor: b.bookedFor,
              relationship: b.relationship,
            };
          });
        return [...savedLogs, ...completedFromBookings];
      }

      return savedLogs;
    },
    [logsStorageKey, isPatient, isDoctor, doctorDisplayName]
  );

  // Session Logs (zero hardcoded seed logs for any role — managers scoped to hospital; live-synced)
  const [sessionLogs, setSessionLogs] = useState<TherapySessionLog[]>(() =>
    buildLogs(isManager ? managerHospital : undefined)
  );

  const syncLogs = useCallback(() => {
    setSessionLogs(buildLogs(isManager ? managerHospital : undefined));
  }, [buildLogs, isManager, managerHospital]);

  useStorageSync(["ayursutra_schedules"], syncLogs);

  useEffect(() => {
    if (isManager) {
      setSessionLogs(buildLogs(managerHospital));
    }
  }, [isManager, managerHospital, buildLogs]);

  useEffect(() => {
    localStorage.setItem(logsStorageKey, JSON.stringify(sessionLogs));
  }, [sessionLogs, logsStorageKey]);

  // Modals & Active Tab
  const [activeTab, setActiveTab] = useState<"JOURNEY" | "MATRIX" | "LOGS">("JOURNEY");
  const [searchTerm, setSearchTerm] = useState("");
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showRecordSessionModal, setShowRecordSessionModal] = useState(false);

  // Profile Edit State
  const [editAge, setEditAge] = useState<number | "">(profile.age);
  const [editGender, setEditGender] = useState(profile.gender);
  const [editPrakriti, setEditPrakriti] = useState(profile.prakriti);
  const [editVikriti, setEditVikriti] = useState(profile.vikriti);
  const [editComplaint, setEditComplaint] = useState(profile.chiefComplaint);
  const [editAllergies, setEditAllergies] = useState(profile.allergies);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfile({
      ...profile,
      age: editAge,
      gender: editGender,
      prakriti: editPrakriti,
      vikriti: editVikriti,
      chiefComplaint: editComplaint,
      allergies: editAllergies,
    });
    setShowEditProfileModal(false);
  };

  // Record Session State (blank inputs — synced with current doctor name, zero hardcoded mock values)
  const [newPatientName, setNewPatientName] = useState("");
  const [newTherapyName, setNewTherapyName] = useState("");
  const [newCategory, setNewCategory] = useState<"PURVAKARMA" | "PRADHANAKARMA" | "PASCHATKARMA">("PURVAKARMA");
  const [newDate, setNewDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [newTherapist, setNewTherapist] = useState("");
  const [newVaidya, setNewVaidya] = useState(() => (isDoctor ? doctorDisplayName : ""));
  const [newFormulation, setNewFormulation] = useState("");
  const [newDuration, setNewDuration] = useState<number | "">("");
  const [newBp, setNewBp] = useState("");
  const [newPulse, setNewPulse] = useState("");
  const [newOutcome, setNewOutcome] = useState("");
  const [newNotes, setNewNotes] = useState("");

  useEffect(() => {
    if (isDoctor && !newVaidya) {
      setNewVaidya(doctorDisplayName);
    }
  }, [isDoctor, doctorDisplayName, newVaidya]);

  const handleRecordSession = (e: React.FormEvent) => {
    e.preventDefault();
    const newLog: TherapySessionLog = {
      id: `LOG-${Date.now().toString().slice(-5)}`,
      date: newDate,
      sessionNumber: sessionLogs.length + 1,
      therapyName: newTherapyName.trim(),
      category: newCategory,
      therapist: newTherapist.trim() || "Not specified",
      prescribedVaidya: newVaidya.trim() || doctorDisplayName,
      formulation: newFormulation.trim(),
      durationMins: Number(newDuration) || 0,
      vitals: { bp: newBp.trim() || "Not recorded", pulse: newPulse.trim() || "Not recorded" },
      outcome: newOutcome.trim() || "Recorded",
      notes: newNotes.trim(),
      patientName: newPatientName.trim() || undefined,
    };

    setSessionLogs([newLog, ...sessionLogs]);
    setShowRecordSessionModal(false);
    setNewPatientName("");
    setNewTherapyName("");
    setNewTherapist("");
    setNewFormulation("");
    setNewDuration("");
    setNewBp("");
    setNewPulse("");
    setNewOutcome("");
    setNewNotes("");
  };

  // Filtered session logs
  const filteredLogs = useMemo(() => {
    return sessionLogs.filter((log) => {
      return (
        !searchTerm.trim() ||
        log.therapyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.therapist.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.outcome.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (log.patientName || "").toLowerCase().includes(searchTerm.toLowerCase())
      );
    });
  }, [sessionLogs, searchTerm]);

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans selection:bg-[#d4a373]/30">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* ========================================================================= */}
        {/* TOP HEADER & ACTIONS                                                      */}
        {/* ========================================================================= */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-black tracking-widest text-[#b45309] uppercase">
              <History className="w-4 h-4 text-[#d4a373]" />
              <span>
                {isManager
                  ? "AyurSutra Hospital Operations • Completed Therapy Records"
                  : "AyurSutra Clinical EHR • Prior Therapy Verification"}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#1b4332] tracking-tight">
              {isManager
                ? "Hospital Therapy History & Completed Sessions"
                : isTherapist
                ? "Completed Therapy Sessions & Execution Log"
                : "Patient Therapy History & Longitudinal Intake Log"}
            </h1>
            <p className="text-xs text-gray-600 font-medium">
              {isManager
                ? "Completed Panchakarma therapy sessions recorded at your hospital (manager personal health profile removed)."
                : isTherapist
                ? "Completed Panchakarma sessions synced automatically when marked Completed in the Scheduler."
                : "Verified clinical records of Panchakarma procedures, vital responses, and dosage outcomes."}
            </p>
            {isManager && (
              <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold">
                <Building2 className="w-3.5 h-3.5 text-[#b45309] shrink-0" />
                <span>{managerHospital}</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-amber-200 text-[10px] font-black uppercase text-[#b45309]">
                  <Lock className="w-2.5 h-2.5" />
                  <span>Hospital Only</span>
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white hover:bg-gray-50 text-[#1b4332] text-xs font-bold border-2 border-[#1b4332]/20 shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#b45309]" />
              <span className="hidden sm:inline">Print EHR</span>
            </button>

            {!isPatient && (
              <button
                type="button"
                onClick={() => setShowRecordSessionModal(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer border-2 border-[#1b4332]"
              >
                <Plus className="w-4 h-4 text-[#d4a373]" />
                <span>Record New Session</span>
              </button>
            )}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* PATIENT CLINICAL BANNER (Hidden for Hospital Manager & Therapist)         */}
        {/* ========================================================================= */}
        {!hidePersonalHealthBanner && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#1b4332] text-[#d4a373] flex items-center justify-center font-bold text-lg shadow-md">
                <User className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="font-serif font-black text-2xl text-[#1b4332]">
                    {isDoctor ? doctorDisplayName : profile.patientName || "User"}
                  </h2>
                  <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
                    {profile.patientId}
                  </span>
                  {isDoctor && session?.doctorProfile && (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                      Reg: {session.doctorProfile.registrationNumber}
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 font-medium mt-0.5">
                  {profile.gender || "Gender not specified"} • {profile.age ? `${profile.age} Years` : "Age not specified"} • Phone: {profile.contactPhone || "Not provided"}
                </p>
                {isDoctor && session?.doctorProfile && (
                  <p className="text-xs text-emerald-800 font-semibold mt-0.5">
                    {session.doctorProfile.qualification} • {session.doctorProfile.specialization} • {session.doctorProfile.experienceYears} yrs exp
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setEditAge(profile.age);
                  setEditGender(profile.gender);
                  setEditPrakriti(profile.prakriti);
                  setEditVikriti(profile.vikriti);
                  setEditComplaint(profile.chiefComplaint);
                  setEditAllergies(profile.allergies);
                  setShowEditProfileModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border-2 border-[#1b4332]/20 hover:border-[#1b4332] text-[#1b4332] text-xs font-bold bg-[#faf6f1] transition-all cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#b45309]" />
                <span>Edit Health Details</span>
              </button>
            </div>
          </div>

          {/* Clinical Profile Badges */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-3.5 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Prakriti Constitution</span>
              <p className="font-bold text-[#1b4332] text-xs">{profile.prakriti || "Not assessed yet"}</p>
            </div>

            <div className="p-3.5 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Current Vikriti</span>
              <p className="font-bold text-amber-900 text-xs">{profile.vikriti || "None reported"}</p>
            </div>

            <div className="p-3.5 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Chief Health Complaints</span>
              <p className="font-bold text-gray-800 text-xs truncate" title={profile.chiefComplaint}>{profile.chiefComplaint || "None reported"}</p>
            </div>

            <div className="p-3.5 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Known Allergies</span>
              <p className="font-bold text-red-700 text-xs">{profile.allergies || "None"}</p>
            </div>
          </div>
        </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW NAVIGATION TABS                                                      */}
        {/* ========================================================================= */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-3 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("JOURNEY")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "JOURNEY" ? "bg-[#1b4332] text-white shadow-xs" : "text-gray-600 hover:text-[#1b4332]"
              }`}
            >
              Clinical Journey Timeline
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("LOGS")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "LOGS" ? "bg-[#1b4332] text-white shadow-xs" : "text-gray-600 hover:text-[#1b4332]"
              }`}
            >
              Session Logs Table ({sessionLogs.length})
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search session logs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none w-full sm:w-56 font-medium"
            />
          </div>
        </div>

        {/* ========================================================================= */}
        {/* TAB 1: CLINICAL JOURNEY TIMELINE                                          */}
        {/* ========================================================================= */}
        {activeTab === "JOURNEY" && (
          <div className="bg-white p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-serif font-bold text-lg text-[#1b4332]">
                Chronological Panchakarma Progression
              </h3>
              <span className="text-xs text-gray-500 font-medium">
                {sessionLogs.length} Recorded Sessions
              </span>
            </div>

            {sessionLogs.length === 0 ? (
              <div className="p-12 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-[#faf6f1] text-[#1b4332] flex items-center justify-center mx-auto border-2 border-[#1b4332]/20">
                  <History className="w-8 h-8" />
                </div>
                <h4 className="font-serif font-bold text-lg text-[#1b4332]">No Completed Therapy Sessions Yet</h4>
                <p className="text-xs text-gray-500 max-w-md mx-auto">
                  {isPatient
                    ? "Only therapy sessions that you booked and actually completed appear here."
                    : "Record your first completed therapy session or schedule an upcoming appointment."}
                </p>
                <div className="flex justify-center gap-3">
                  {!isPatient && (
                    <button
                      type="button"
                      onClick={() => setShowRecordSessionModal(true)}
                      className="px-5 py-2.5 bg-[#1b4332] text-white text-xs font-bold rounded-xl shadow-md cursor-pointer"
                    >
                      + Record First Session
                    </button>
                  )}
                  <Link
                    to="/schedule"
                    className="px-5 py-2.5 bg-[#1b4332] text-white text-xs font-bold rounded-xl shadow-md cursor-pointer"
                  >
                    {isPatient ? "Book a Therapy Session" : "Open Scheduler"}
                  </Link>
                </div>
              </div>
            ) : (
              <div className="relative pl-6 sm:pl-8 border-l-2 border-[#1b4332]/20 space-y-8">
                {filteredLogs.map((log) => (
                  <div key={log.id} className="relative space-y-2">
                    <div className="absolute -left-[31px] sm:-left-[39px] top-0 w-6 h-6 rounded-full bg-[#1b4332] border-4 border-white text-white flex items-center justify-center shadow-xs">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#d4a373]"></div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 uppercase">
                          {log.category}
                        </span>
                        <h4 className="font-serif font-bold text-base text-[#1b4332]">{log.therapyName}</h4>
                        {log.patientName && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                            {log.bookedFor === "OTHER"
                              ? `For: ${log.patientName}${log.relationship ? ` (${log.relationship})` : ""}`
                              : `Patient: ${log.patientName}`}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs font-bold text-[#b45309] bg-[#faf6f1] px-2.5 py-1 rounded-lg border border-gray-200">
                        {log.date} • Session #{log.sessionNumber}
                      </span>
                    </div>

                    <div className="p-4 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10 space-y-2 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-gray-700">
                        <p><strong>Formulation:</strong> {log.formulation}</p>
                        <p><strong>Therapist:</strong> {log.therapist}</p>
                        <p><strong>Prescribed By:</strong> {log.prescribedVaidya}</p>
                      </div>

                      <div className="flex items-center gap-4 text-xs font-mono font-bold text-emerald-800 bg-white p-2 rounded-xl border border-gray-200">
                        <span>Vitals: BP {log.vitals.bp}</span>
                        <span>Pulse: {log.vitals.pulse}</span>
                        <span>Duration: {log.durationMins} mins</span>
                      </div>

                      <p className="text-gray-800 font-medium"><strong>Clinical Outcome:</strong> {log.outcome}</p>
                      {log.notes && <p className="text-gray-500 italic text-[11px]">"{log.notes}"</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: SESSION LOGS TABLE                                                 */}
        {/* ========================================================================= */}
        {activeTab === "LOGS" && (
          <div className="bg-white rounded-3xl border-2 border-[#1b4332]/15 shadow-sm overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-serif font-bold text-base text-[#1b4332]">
                Detailed Session Log Records
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b-2 border-gray-200 text-gray-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="py-3 px-3">Date / #</th>
                    <th className="py-3 px-3">Therapy & Category</th>
                    <th className="py-3 px-3">Formulation</th>
                    <th className="py-3 px-3">Therapist / Doctor</th>
                    <th className="py-3 px-3">Vitals</th>
                    <th className="py-3 px-3">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium text-gray-800">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-gray-500">
                        {isPatient
                          ? "No completed therapy sessions yet. Sessions you booked will appear here once completed."
                          : "No session logs match your search."}
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-3 px-3 font-mono font-bold text-[#b45309]">
                          {log.date}
                          <span className="block text-[10px] text-gray-400">S#{log.sessionNumber}</span>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-[#1b4332]">{log.therapyName}</p>
                          <span className="text-[10px] text-gray-500 uppercase">{log.category}</span>
                          {log.patientName && (
                            <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                              {log.bookedFor === "OTHER"
                                ? `For: ${log.patientName}${log.relationship ? ` (${log.relationship})` : ""}`
                                : `Patient: ${log.patientName}`}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-gray-700">{log.formulation}</td>
                        <td className="py-3 px-3">
                          <p className="text-gray-900">{log.therapist}</p>
                          <span className="text-[10px] text-gray-500">{log.prescribedVaidya}</span>
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-emerald-800">
                          {log.vitals.bp} • {log.vitals.pulse}
                        </td>
                        <td className="py-3 px-3 text-gray-700 text-[11px]">{log.outcome}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* ========================================================================= */}
      {/* MODAL 1: EDIT CLINICAL PROFILE (Hidden for Hospital Manager & Therapist)  */}
      {/* ========================================================================= */}
      {!hidePersonalHealthBanner && showEditProfileModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2 text-[#1b4332]">
                <Edit3 className="w-5 h-5 text-[#d4a373]" />
                <h2 className="font-serif font-bold text-xl text-[#1b4332]">
                  Edit Health & Clinical Details
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowEditProfileModal(false)}
                className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Age</label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={editAge}
                    onChange={(e) => setEditAge(e.target.value ? Number(e.target.value) : "")}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Gender</label>
                  <select
                    value={editGender}
                    onChange={(e) => setEditGender(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                  >
                    <option value="Male">Male (पुरुष)</option>
                    <option value="Female">Female (स्त्री)</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Prakriti (Constitution)</label>
                  <select
                    value={editPrakriti}
                    onChange={(e) => setEditPrakriti(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                  >
                    <option value="Vata (वात)">Vata (वात)</option>
                    <option value="Pitta (पित्त)">Pitta (पित्त)</option>
                    <option value="Kapha (कफ)">Kapha (कफ)</option>
                    <option value="Pitta-Vata (पित्त-वात)">Pitta-Vata (पित्त-वात)</option>
                    <option value="Vata-Kapha (वात-कफ)">Vata-Kapha (वात-कफ)</option>
                    <option value="Tridoshic (त्रिदोषज)">Tridoshic (त्रिदोषज)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Vikriti (Imbalance)</label>
                  <input
                    type="text"
                    value={editVikriti}
                    onChange={(e) => setEditVikriti(e.target.value)}
                    placeholder="e.g. Vata Aggravation"
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Chief Health Complaints</label>
                <textarea
                  rows={2}
                  value={editComplaint}
                  onChange={(e) => setEditComplaint(e.target.value)}
                  placeholder="e.g. Lower back pain, insomnia, hyperacidity..."
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl text-gray-800 font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Known Allergies (Oils/Herbs/Foods)</label>
                <input
                  type="text"
                  value={editAllergies}
                  onChange={(e) => setEditAllergies(e.target.value)}
                  placeholder="e.g. Mustard oil, sesame, dust (or None)"
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Clinical Notes (optional)</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Optional observation notes..."
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowEditProfileModal(false)}
                  className="px-5 py-2.5 rounded-xl border-2 border-gray-200 text-gray-700 font-bold hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white font-extrabold shadow-lg cursor-pointer"
                >
                  Save Health Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: RECORD NEW THERAPY SESSION                                       */}
      {/* ========================================================================= */}
      {showRecordSessionModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2 text-[#1b4332]">
                <Plus className="w-5 h-5 text-[#d4a373]" />
                <h2 className="font-serif font-bold text-xl text-[#1b4332]">
                  Record Completed Therapy Session
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowRecordSessionModal(false)}
                className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordSession} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Patient Name *</label>
                <input
                  type="text"
                  required
                  placeholder="Enter patient name"
                  value={newPatientName}
                  onChange={(e) => setNewPatientName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Therapy Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Abhyanga & Swedana"
                    value={newTherapyName}
                    onChange={(e) => setNewTherapyName(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Panchakarma Category *</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                  >
                    <option value="PURVAKARMA">Purvakarma (Preparatory)</option>
                    <option value="PRADHANAKARMA">Pradhanakarma (Main)</option>
                    <option value="PASCHATKARMA">Paschatkarma (Post-Care)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Session Date</label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Duration (Minutes)</label>
                  <input
                    type="number"
                    min={1}
                    placeholder="e.g. 45"
                    value={newDuration}
                    onChange={(e) => setNewDuration(e.target.value ? Number(e.target.value) : "")}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Medicated Oils / Formulations *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dhanwantharam 101 Taila, Ksheerabala..."
                  value={newFormulation}
                  onChange={(e) => setNewFormulation(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Assigned Therapist</label>
                  <input
                    type="text"
                    placeholder="Enter therapist name"
                    value={newTherapist}
                    onChange={(e) => setNewTherapist(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Supervising Vaidya</label>
                  <input
                    type="text"
                    placeholder="Enter supervising doctor name"
                    value={newVaidya}
                    onChange={(e) => setNewVaidya(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Blood Pressure (BP)</label>
                  <input
                    type="text"
                    placeholder="e.g. 120/80 mmHg"
                    value={newBp}
                    onChange={(e) => setNewBp(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Pulse (bpm)</label>
                  <input
                    type="text"
                    placeholder="e.g. 72 bpm"
                    value={newPulse}
                    onChange={(e) => setNewPulse(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Clinical Outcome & Patient Response</label>
                <textarea
                  rows={2}
                  value={newOutcome}
                  onChange={(e) => setNewOutcome(e.target.value)}
                  placeholder="e.g. Patient experienced deep relaxation, sweating achieved in 15 mins..."
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Clinical Notes (optional)</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Optional observation notes..."
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowRecordSessionModal(false)}
                  className="px-5 py-2.5 rounded-xl border-2 border-gray-200 text-gray-700 font-bold hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white font-extrabold shadow-lg cursor-pointer"
                >
                  Save Session Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
