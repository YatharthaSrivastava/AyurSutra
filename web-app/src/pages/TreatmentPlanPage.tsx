import { useState, useMemo, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { useStorageSync } from "@/lib/useStorageSync";
import {
  DEFAULT_HOSPITAL,
  getAllSharedBookings,
  getDoctorDisplayName,
  getManagerHospital,
  getManagerHospitalStorageKey,
  getPatientPrakritiIfAvailable,
  getPatientStorageKeys,
  getVisitingPatients,
  matchesHospitalScope,
  readStorageRecord,
  syncDoctorTaskToPatient,
  syncDoctorTaskToggleToPatient,
  THERAPY_META,
  type PatientBookingInput,
} from "@/lib/patientBookingStore";
import {
  ClipboardList,
  Flame,
  Utensils,
  Leaf,
  User,
  Plus,
  Printer,
  Award,
  Check,
  X,
  Search,
  Building2,
  Lock,
  Stethoscope,
  Calendar,
  Clock,
  Eye,
} from "lucide-react";

export interface TreatmentTask {
  id: string;
  phase: "PURVAKARMA" | "PRADHANAKARMA" | "PASCHATKARMA" | "RASAYANA";
  dayNumber: number;
  timeOfDay: "MORNING" | "AFTERNOON" | "EVENING" | "NIGHT";
  timeStr: string;
  title: string;
  formulation: string;
  dosage: string;
  anupana: string; // Carrier, e.g. "Warm Water", "Warm Cow Milk"
  instructions: string;
  dietRestrictions: string;
  prescribedBy: string;
  completed: boolean;
  notes?: string;
}

export interface PatientCarePlan {
  patientId: string;
  ownerUid?: string;
  patientName: string;
  age?: number;
  gender: string;
  contactPhone?: string;
  prakriti: string;
  vikriti: string;
  primaryGoal: string;
  currentPhase: "PURVAKARMA" | "PRADHANAKARMA" | "PASCHATKARMA" | "RASAYANA";
  currentDay: number;
  totalDays: number;
  agniStatus: string;
  koshtha: string;
  visitDate?: string;
  visitTime?: string;
  visitRoom?: string;
  visitStatus?: string;
  tasks: (TreatmentTask & { bookingId?: string })[];
}

export default function TreatmentPlanPage() {
  const { session } = useAuth();
  const isPatient = session?.role === "PATIENT";
  const isManager = session?.role === "ADMIN";

  if (isPatient && session) {
    return <PatientTreatmentPlanView session={session} />;
  }

  if (isManager && session) {
    return <ManagerTreatmentCareView session={session} />;
  }

  return <StaffTreatmentPlanView session={session} />;
}

function ManagerTreatmentCareView({
  session,
}: {
  session: NonNullable<ReturnType<typeof useAuth>["session"]>;
}) {
  const [managerHospital, setManagerHospitalState] = useState<string>(() =>
    getManagerHospital(session.uid, session.email)
  );
  const [bookings, setBookings] = useState<PatientBookingInput[]>(() =>
    getAllSharedBookings().filter((b) => matchesHospitalScope(b.hospitalName, managerHospital))
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | PatientBookingInput["status"]>("ALL");
  const [doctorFilter, setDoctorFilter] = useState<string>("ALL");
  const [selectedBooking, setSelectedBooking] = useState<PatientBookingInput | null>(null);

  const reload = useCallback(() => {
    const hospital = getManagerHospital(session.uid, session.email);
    setManagerHospitalState(hospital);
    setBookings(
      getAllSharedBookings().filter((b) => matchesHospitalScope(b.hospitalName, hospital))
    );
  }, [session.uid, session.email]);

  useStorageSync(
    ["ayursutra_schedules", DOCTOR_CARE_PLANS_KEY, getManagerHospitalStorageKey(session.uid, session.email)],
    reload
  );

  const assignedDoctors = useMemo(() => {
    const set = new Set<string>();
    for (const b of bookings) {
      set.add(b.doctorName || "Hospital Assigned Vaidya");
    }
    return Array.from(set).sort();
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return bookings
      .filter((b) => {
        const doc = b.doctorName || "Hospital Assigned Vaidya";
        const matchStatus = statusFilter === "ALL" || b.status === statusFilter;
        const matchDoctor = doctorFilter === "ALL" || doc === doctorFilter;
        const matchSearch =
          !q ||
          b.patientName.toLowerCase().includes(q) ||
          (b.contactPhone || "").toLowerCase().includes(q) ||
          b.therapyName.toLowerCase().includes(q) ||
          b.therapistName.toLowerCase().includes(q) ||
          doc.toLowerCase().includes(q) ||
          b.roomName.toLowerCase().includes(q);
        return matchStatus && matchDoctor && matchSearch;
      })
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  }, [bookings, searchQuery, statusFilter, doctorFilter]);

  const stats = useMemo(() => {
    const uniquePatients = new Set(
      bookings.map((b) => `${b.patientName.toLowerCase()}__${(b.contactPhone || b.bookedByUid || b.id).toLowerCase()}`)
    ).size;
    return {
      totalPatients: uniquePatients,
      totalVisits: bookings.length,
      scheduled: bookings.filter((b) => b.status === "SCHEDULED").length,
      inProgress: bookings.filter((b) => b.status === "IN_PROGRESS").length,
      completed: bookings.filter((b) => b.status === "COMPLETED").length,
      doctors: assignedDoctors.length,
    };
  }, [bookings, assignedDoctors.length]);

  const selectedMeta = selectedBooking
    ? THERAPY_META[selectedBooking.therapyName] || {
        fee: 1800,
        category: "PURVAKARMA" as const,
        formulation: "As prescribed by attending Vaidya",
        instructions: "Conduct session according to classical Panchakarma protocol.",
        dietRestrictions: "Warm, light satvic meal recommended.",
      }
    : null;

  const selectedPrakriti = selectedBooking
    ? getPatientPrakritiIfAvailable(selectedBooking.bookedByUid)
    : {};

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans selection:bg-[#d4a373]/30">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-black tracking-widest text-[#b45309] uppercase">
              <ClipboardList className="w-4 h-4 text-[#d4a373]" />
              <span>AyurSutra Hospital Manager • Incoming Treatment Care Roster</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#1b4332] tracking-tight">
              Incoming Patients, Assigned Doctors & Timings
            </h1>
            <p className="text-xs text-gray-600 font-medium">
              Complete overview of all patients scheduled to visit your hospital, their assigned Vaidya, therapy protocol, and timing.
            </p>
            <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold">
              <Building2 className="w-3.5 h-3.5 text-[#b45309] shrink-0" />
              <span>{managerHospital}</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-amber-200 text-[10px] font-black uppercase text-[#b45309]">
                <Lock className="w-2.5 h-2.5" />
                <span>Hospital Only</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white hover:bg-gray-50 text-[#1b4332] text-xs font-bold border-2 border-[#1b4332]/20 shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#b45309]" />
              <span>Print Roster</span>
            </button>
            <Link
              to="/schedule"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-md border-2 border-[#1b4332]"
            >
              <Calendar className="w-4 h-4 text-[#d4a373]" />
              <span>Open Scheduler</span>
            </Link>
          </div>
        </div>

        {/* Summary KPI Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15">
            <p className="text-[10px] font-bold uppercase text-gray-500">Incoming Patients</p>
            <p className="text-2xl font-serif font-black text-[#1b4332] mt-1">{stats.totalPatients}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15">
            <p className="text-[10px] font-bold uppercase text-gray-500">Total Appointments</p>
            <p className="text-2xl font-serif font-black text-[#1b4332] mt-1">{stats.totalVisits}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border-2 border-amber-200">
            <p className="text-[10px] font-bold uppercase text-amber-800">Scheduled</p>
            <p className="text-2xl font-serif font-black text-amber-900 mt-1">{stats.scheduled}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border-2 border-emerald-200">
            <p className="text-[10px] font-bold uppercase text-emerald-800">In Progress / Done</p>
            <p className="text-2xl font-serif font-black text-emerald-900 mt-1">
              {stats.inProgress} / {stats.completed}
            </p>
          </div>
          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 col-span-2 sm:col-span-1">
            <p className="text-[10px] font-bold uppercase text-gray-500">Doctors Assigned</p>
            <p className="text-2xl font-serif font-black text-[#1b4332] mt-1">{stats.doctors}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs items-center">
          <div className="md:col-span-5 relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search patient, phone, doctor, therapy, suite..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none font-medium"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              className="w-full text-xs font-bold px-3 py-2 rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none bg-white"
            >
              <option value="ALL">All Assigned Doctors ({assignedDoctors.length})</option>
              {assignedDoctors.map((doc) => (
                <option key={doc} value={doc}>
                  {doc}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="w-full text-xs font-bold px-3 py-2 rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Comprehensive Table of All Incoming Patients */}
        <div className="bg-white rounded-3xl border-2 border-[#1b4332]/15 shadow-sm overflow-hidden p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#b45309]" />
              <h2 className="font-serif font-bold text-base text-[#1b4332]">
                All Incoming Patients & Treatment Assignments ({filteredBookings.length})
              </h2>
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <ClipboardList className="w-12 h-12 text-gray-300 mx-auto" />
              <p className="font-serif font-bold text-lg text-[#1b4332]">
                No Incoming Patients Yet
              </p>
              <p className="text-xs text-gray-500 max-w-md mx-auto">
                Patients booked for {managerHospital} will appear here automatically with their assigned doctor, timing, and treatment details.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse min-w-[940px]">
                <thead>
                  <tr className="border-b-2 border-gray-200 text-gray-500 uppercase text-[10px] font-bold">
                    <th className="py-3 px-3">Patient Details</th>
                    <th className="py-3 px-3">Assigned Doctor (Vaidya)</th>
                    <th className="py-3 px-3">Visit Date & Timing</th>
                    <th className="py-3 px-3">Treatment & Phase</th>
                    <th className="py-3 px-3">Suite & Therapist</th>
                    <th className="py-3 px-3">Status & Payment</th>
                    <th className="py-3 px-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredBookings.map((b) => {
                    const meta = THERAPY_META[b.therapyName];
                    const profileMeta = getPatientPrakritiIfAvailable(b.bookedByUid);
                    return (
                      <tr key={b.id} className="hover:bg-[#faf6f1]/70 transition-colors align-top">
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-sm text-[#1b4332]">{b.patientName}</div>
                          <div className="text-[11px] text-gray-600">
                            {b.patientGender}
                            {b.patientAge ? ` • ${b.patientAge} yrs` : ""}
                          </div>
                          <div className="text-[11px] text-gray-600">
                            {b.contactPhone || "No phone provided"}
                          </div>
                          {profileMeta.prakriti && (
                            <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                              Prakriti: {profileMeta.prakriti}
                            </span>
                          )}
                          {b.bookedFor === "OTHER" && b.bookedByName && (
                            <span className="inline-block mt-1 ml-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                              Booked by {b.bookedByName}
                              {b.relationship ? ` (${b.relationship})` : ""}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 font-bold">
                            <Stethoscope className="w-3.5 h-3.5 text-[#1b4332] shrink-0" />
                            <span>{b.doctorName || "Hospital Assigned Vaidya"}</span>
                          </div>
                          <div className="text-[10px] text-gray-500 mt-1">
                            {b.hospitalName || DEFAULT_HOSPITAL}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="font-mono font-black text-sm text-[#b45309]">{b.startTime}</div>
                          <div className="text-[11px] font-bold text-[#1b4332]">{b.date}</div>
                          <div className="text-[10px] text-gray-500">
                            {b.durationMins}m therapy + {b.sanitationMins}m buffer
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="font-bold text-[#1b4332]">{b.therapyName}</div>
                          <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#faf6f1] text-[#b45309] border border-[#d4a373]/40">
                            {meta?.category || "PURVAKARMA"}
                          </span>
                          {b.notes && (
                            <p className="text-[10px] text-gray-500 italic mt-1 line-clamp-2">
                              &ldquo;{b.notes}&rdquo;
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="font-semibold text-gray-800">{b.roomName}</div>
                          <div className="text-[10px] font-mono text-gray-400">{b.droniId}</div>
                          <div className="text-[11px] text-gray-600 mt-1">
                            Therapist: <span className="font-semibold">{b.therapistName}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 space-y-1.5 whitespace-nowrap">
                          <span
                            className={`inline-block text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase border ${
                              b.status === "COMPLETED"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                : b.status === "IN_PROGRESS"
                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                : "bg-gray-100 text-gray-700 border-gray-300"
                            }`}
                          >
                            {b.status}
                          </span>
                          <div>
                            <span
                              className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                b.paymentStatus === "PAID"
                                  ? "bg-emerald-100 text-emerald-900"
                                  : "bg-amber-100 text-amber-900"
                              }`}
                            >
                              {b.paymentStatus === "PAID" ? "Paid Online" : "Pay on Visit"}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedBooking(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#1b4332]/20 hover:border-[#1b4332] bg-[#faf6f1] text-[#1b4332] text-[11px] font-bold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#b45309]" />
                            <span>View Care</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Care Details Modal */}
      {selectedBooking && selectedMeta && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#b45309]">
                  Patient Treatment Care Details
                </p>
                <h3 className="font-serif font-bold text-xl text-[#1b4332] mt-0.5">
                  {selectedBooking.patientName}
                </h3>
                <p className="text-[11px] text-gray-500">
                  {selectedBooking.patientGender}
                  {selectedBooking.patientAge ? ` • ${selectedBooking.patientAge} yrs` : ""}
                  {selectedBooking.contactPhone ? ` • ${selectedBooking.contactPhone}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#faf6f1] p-4 rounded-2xl border border-[#1b4332]/10">
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Assigned Doctor</span>
                <p className="font-bold text-[#1b4332] mt-0.5">
                  {selectedBooking.doctorName || "Hospital Assigned Vaidya"}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Timing</span>
                <p className="font-bold text-[#b45309] mt-0.5">
                  {selectedBooking.date} • {selectedBooking.startTime} ({selectedBooking.durationMins}m)
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Suite & Droni</span>
                <p className="font-bold text-gray-800 mt-0.5">{selectedBooking.roomName}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Therapist</span>
                <p className="font-bold text-gray-800 mt-0.5">{selectedBooking.therapistName}</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Therapy Protocol</span>
                <p className="font-bold text-[#1b4332] text-sm">{selectedBooking.therapyName}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Formulation</span>
                <p className="text-gray-800">{selectedMeta.formulation}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Instructions</span>
                <p className="text-gray-800">{selectedMeta.instructions}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-amber-800 uppercase block">Dietary Guidelines</span>
                <p className="text-amber-900 font-semibold">{selectedMeta.dietRestrictions}</p>
              </div>
              {selectedPrakriti.prakriti && (
                <div>
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">Prakriti</span>
                  <p className="font-bold text-[#1b4332]">{selectedPrakriti.prakriti}</p>
                </div>
              )}
              {selectedBooking.notes && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900">
                  <span className="text-[10px] font-bold uppercase block mb-0.5">Booking Notes</span>
                  {selectedBooking.notes}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="px-5 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PatientTreatmentPlanView({
  session,
}: {
  session: NonNullable<ReturnType<typeof useAuth>["session"]>;
}) {
  const keys = getPatientStorageKeys(session.uid);
  const [tasks] = useState<TreatmentTask[]>(() => {
    const saved = localStorage.getItem(keys.careTasks);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  const [activePhase, setActivePhase] = useState<"ALL" | "PURVAKARMA" | "PRADHANAKARMA" | "PASCHATKARMA" | "RASAYANA">("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const profilePrakriti = useMemo(() => {
    const raw = localStorage.getItem(keys.profile);
    if (!raw) return "Not assessed yet";
    try {
      const parsed = JSON.parse(raw);
      return parsed?.prakriti || "Not assessed yet";
    } catch {
      return "Not assessed yet";
    }
  }, [keys.profile]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchPhase = activePhase === "ALL" || t.phase === activePhase;
      const matchSearch =
        !searchQuery.trim() ||
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.formulation.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.instructions.toLowerCase().includes(searchQuery.toLowerCase());
      return matchPhase && matchSearch;
    });
  }, [tasks, activePhase, searchQuery]);

  const completed = tasks.filter((t) => t.completed).length;
  const pct = tasks.length === 0 ? 0 : Math.round((completed / tasks.length) * 100);

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans selection:bg-[#d4a373]/30">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-black tracking-widest text-[#b45309] uppercase">
              <ClipboardList className="w-4 h-4 text-[#d4a373]" />
              <span>AyurSutra Clinical Care Plan • Your Treatment Care</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#1b4332] tracking-tight">
              Your Panchakarma Care Plan & Tasks
            </h1>
            <p className="text-xs text-gray-600 font-medium">
              Care instructions and therapy steps are added automatically once you book a therapy session. Completion status is updated by your doctor (Vaidya).
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white hover:bg-gray-50 text-[#1b4332] text-xs font-bold border-2 border-[#1b4332]/20 shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#b45309]" />
              <span className="hidden sm:inline">Print Care Sheet</span>
            </button>
            <Link
              to="/schedule"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-md transition-all border-2 border-[#1b4332]"
            >
              <Plus className="w-4 h-4 text-[#d4a373]" />
              <span>Book Therapy</span>
            </Link>
          </div>
        </div>

        <div className="bg-[#1b4332] text-white p-6 sm:p-8 rounded-3xl border-2 border-emerald-700 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-[#d4a373] text-[#1b4332] text-xs font-black uppercase tracking-wider">
                {session.age ? `Age: ${session.age} yrs` : "Age not specified"}
              </span>
              <span className="px-3 py-1 rounded-full bg-white/10 text-white text-xs font-semibold border border-white/20">
                Prakriti: {profilePrakriti}
              </span>
              <span className="px-3 py-1 rounded-full bg-white/10 text-white text-xs font-semibold border border-white/20">
                Phone: {session.phone || "Not provided"}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-white">
              {session.fullName} — Treatment Care Protocol
            </h2>
            <p className="text-xs text-white/80 leading-relaxed font-medium">
              {tasks.length === 0
                ? "No therapies booked yet. Book your first therapy session to generate personalized care instructions."
                : `${tasks.length} care task${tasks.length === 1 ? "" : "s"} linked to your booked sessions.`}
            </p>
          </div>

          <div className="flex items-center gap-4 bg-white/10 p-4 rounded-2xl border border-white/15 shrink-0">
            <div className="text-right">
              <p className="text-[10px] text-[#d4a373] uppercase font-bold">Completion</p>
              <p className="text-2xl font-serif font-bold text-white">{pct}%</p>
              <p className="text-[10px] text-white/70">{completed} of {tasks.length} Done</p>
            </div>
            <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20">
              <Flame className="w-7 h-7 text-[#d4a373]" />
            </div>
          </div>
        </div>

        {tasks.length > 0 && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
              {(["ALL", "PURVAKARMA", "PRADHANAKARMA", "PASCHATKARMA", "RASAYANA"] as const).map((phase) => (
                <button
                  key={phase}
                  type="button"
                  onClick={() => setActivePhase(phase)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 border-2 ${
                    activePhase === phase
                      ? "bg-[#1b4332] text-white border-[#1b4332]"
                      : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
                  }`}
                >
                  {phase === "ALL" ? `All Phases (${tasks.length})` : phase}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search instructions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none w-full sm:w-56 font-medium"
              />
            </div>
          </div>
        )}

        <div className="space-y-4">
          {filteredTasks.length === 0 ? (
            <div className="bg-white p-12 rounded-3xl border-2 border-[#1b4332]/15 text-center space-y-4 shadow-sm">
              <ClipboardList className="w-12 h-12 text-gray-300 mx-auto" />
              <div className="space-y-1">
                <p className="font-serif font-bold text-lg text-[#1b4332]">No Treatment Care Tasks Yet</p>
                <p className="text-xs text-gray-500 max-w-md mx-auto">
                  Your treatment care plan stays empty until you book a therapy session in the Scheduler.
                </p>
              </div>
              <Link
                to="/schedule"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1b4332] text-white text-xs font-bold rounded-xl shadow-md"
              >
                <Plus className="w-4 h-4 text-[#d4a373]" />
                <span>Book Your First Session</span>
              </Link>
            </div>
          ) : (
            filteredTasks.map((task) => (
              <div
                key={task.id}
                className={`bg-white p-6 rounded-3xl border-2 transition-all shadow-xs space-y-4 ${
                  task.completed ? "border-emerald-300 opacity-90" : "border-[#1b4332]/20"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-gray-100 pb-3">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`mt-1 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                        task.completed
                          ? "bg-emerald-700 text-white"
                          : "border-2 border-gray-200 bg-gray-50 text-transparent"
                      }`}
                      aria-label={task.completed ? "Completed by doctor" : "Pending doctor sign-off"}
                      title={task.completed ? "Marked completed by doctor" : "Only your doctor (Vaidya) can mark this complete"}
                    >
                      <Check className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#1b4332] text-white">
                          Day {task.dayNumber} • {task.timeStr}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase">
                          {task.phase}
                        </span>
                        <h3 className={`font-serif font-bold text-base text-[#1b4332] ${task.completed ? "line-through text-gray-400" : ""}`}>
                          {task.title}
                        </h3>
                      </div>
                      <p className="text-xs text-gray-600 mt-1 font-medium">{task.prescribedBy}</p>
                    </div>
                  </div>
                  <span
                    className={`text-xs px-3 py-1 rounded-full font-black uppercase border shrink-0 ${
                      task.completed
                        ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                        : "bg-amber-50 text-amber-800 border-amber-300"
                    }`}
                  >
                    {task.completed ? "Completed" : "Scheduled"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10 text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">Formulation & Duration</span>
                    <p className="font-bold text-[#1b4332] mt-0.5">{task.formulation}</p>
                    <p className="text-[10px] text-gray-600">{task.dosage} • {task.anupana}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">Instructions</span>
                    <p className="text-gray-800 font-medium mt-0.5">{task.instructions}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-amber-800 uppercase block">Dietary Rule</span>
                    <p className="text-amber-900 font-semibold mt-0.5">{task.dietRestrictions}</p>
                  </div>
                </div>
                {task.notes && (
                  <p className="text-xs text-emerald-900 bg-emerald-50/70 p-2.5 rounded-xl border border-emerald-200">
                    {task.notes}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}

const DOCTOR_CARE_PLANS_KEY = "ayursutra_doctor_care_plans";

function StaffTreatmentPlanView({
  session,
}: {
  session: ReturnType<typeof useAuth>["session"];
}) {
  const doctorDisplayName = getDoctorDisplayName(session?.fullName);
  const canMarkProtocol = session?.role === "VAIDYA";

  // Build plans strictly from real visiting patients (booked sessions) + doctor-persisted custom tasks/toggles
  const [plansData, setPlansData] = useState<PatientCarePlan[]>(() => {
    const persisted = readStorageRecord<Record<string, { tasks: (TreatmentTask & { bookingId?: string })[] }>>(
      DOCTOR_CARE_PLANS_KEY,
      {}
    );
    const visitors = getVisitingPatients();

    return visitors.map((v) => {
      const profileMeta = getPatientPrakritiIfAvailable(v.ownerUid);
      const bookingTasks: (TreatmentTask & { bookingId?: string })[] = v.bookings.map((b, idx) => {
        const meta = THERAPY_META[b.therapyName];
        return {
          id: `TK-${b.id}`,
          bookingId: b.id,
          phase: meta?.category || "PURVAKARMA",
          dayNumber: idx + 1,
          timeOfDay: Number(b.startTime.split(":")[0]) < 12 ? "MORNING" : Number(b.startTime.split(":")[0]) < 17 ? "AFTERNOON" : "EVENING",
          timeStr: b.startTime,
          title: b.therapyName,
          formulation: meta?.formulation || "As prescribed by attending Vaidya",
          dosage: `${b.durationMins} mins session`,
          anupana: b.roomName,
          instructions: meta?.instructions || "Conduct session according to classical Panchakarma protocol.",
          dietRestrictions: meta?.dietRestrictions || "Light warm satvic meal recommended.",
          prescribedBy: b.doctorName || doctorDisplayName,
          completed: b.status === "COMPLETED",
          notes: b.notes || `Scheduled for ${b.date} at ${b.startTime}`,
        };
      });

      const savedTasks = persisted[v.patientId]?.tasks || [];
      const savedById = new Map(savedTasks.map((t) => [t.id, t]));
      const mergedBookingTasks = bookingTasks.map((bt) => {
        const saved = savedById.get(bt.id);
        return saved ? { ...bt, completed: saved.completed, prescribedBy: doctorDisplayName } : bt;
      });
      const bookingTaskIds = new Set(bookingTasks.map((bt) => bt.id));
      const customTasks = savedTasks.filter((t) => !bookingTaskIds.has(t.id));

      const allTasks = [...customTasks, ...mergedBookingTasks];
      const latestMeta = THERAPY_META[v.latestBooking.therapyName];

      return {
        patientId: v.patientId,
        ownerUid: v.ownerUid,
        patientName: v.patientName,
        age: v.age,
        gender: v.gender,
        contactPhone: v.contactPhone,
        prakriti: profileMeta.prakriti || "Not assessed yet",
        vikriti: profileMeta.vikriti || "Not recorded yet",
        primaryGoal: v.latestBooking.therapyName,
        currentPhase: latestMeta?.category || "PURVAKARMA",
        currentDay: 1,
        totalDays: Math.max(1, v.bookings.length),
        agniStatus: "Not assessed",
        koshtha: "Not assessed",
        visitDate: v.latestBooking.date,
        visitTime: v.latestBooking.startTime,
        visitRoom: v.latestBooking.roomName,
        visitStatus: v.latestBooking.status,
        tasks: allTasks,
      };
    });
  });

  useEffect(() => {
    const map: Record<string, { tasks: (TreatmentTask & { bookingId?: string })[] }> = {};
    for (const p of plansData) {
      map[p.patientId] = { tasks: p.tasks };
    }
    localStorage.setItem(DOCTOR_CARE_PLANS_KEY, JSON.stringify(map));
  }, [plansData]);

  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    plansData[0]?.patientId || ""
  );
  const [activePhase, setActivePhase] = useState<"ALL" | "PURVAKARMA" | "PRADHANAKARMA" | "PASCHATKARMA" | "RASAYANA">("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal State for Adding New Task/Instruction (clean blank inputs)
  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [newTaskPhase, setNewTaskPhase] = useState<"PURVAKARMA" | "PRADHANAKARMA" | "PASCHATKARMA" | "RASAYANA">("PURVAKARMA");
  const [newTaskDay, setNewTaskDay] = useState<number>(1);
  const [newTaskTime, setNewTaskTime] = useState<"MORNING" | "AFTERNOON" | "EVENING" | "NIGHT">("MORNING");
  const [newTaskTimeStr, setNewTaskTimeStr] = useState("");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskFormulation, setNewTaskFormulation] = useState("");
  const [newTaskDosage, setNewTaskDosage] = useState("");
  const [newTaskAnupana, setNewTaskAnupana] = useState("");
  const [newTaskInstructions, setNewTaskInstructions] = useState("");
  const [newTaskDiet, setNewTaskDiet] = useState("");

  // Current Patient
  const activePlan = useMemo(() => {
    if (plansData.length === 0) return null;
    return plansData.find((p) => p.patientId === selectedPatientId) || plansData[0];
  }, [plansData, selectedPatientId]);

  // Toggle completion of a task (synced back to patient's care plan too)
  const toggleTask = (taskId: string) => {
    if (!activePlan) return;
    const targetTask = activePlan.tasks.find((t) => t.id === taskId);
    const nextCompleted = targetTask ? !targetTask.completed : false;

    setPlansData((prev) =>
      prev.map((plan) => {
        if (plan.patientId === activePlan.patientId) {
          return {
            ...plan,
            tasks: plan.tasks.map((t) => (t.id === taskId ? { ...t, completed: nextCompleted } : t)),
          };
        }
        return plan;
      })
    );

    syncDoctorTaskToggleToPatient(activePlan.ownerUid, taskId, nextCompleted, targetTask?.bookingId);
  };

  // Filtered tasks
  const filteredTasks = useMemo(() => {
    if (!activePlan) return [];
    return activePlan.tasks.filter((t) => {
      const matchPhase = activePhase === "ALL" || t.phase === activePhase;
      const matchSearch =
        !searchQuery.trim() ||
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.formulation.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.instructions.toLowerCase().includes(searchQuery.toLowerCase());
      return matchPhase && matchSearch;
    });
  }, [activePlan, activePhase, searchQuery]);

  // Stats calculation
  const planStats = useMemo(() => {
    if (!activePlan) return { total: 0, completed: 0, pct: 0 };
    const total = activePlan.tasks.length;
    const completed = activePlan.tasks.filter((t) => t.completed).length;
    const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { total, completed, pct };
  }, [activePlan]);

  // Handle Add New Task (synced with current doctor name & patient's Treatment Care)
  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan) return;

    const newTask: TreatmentTask = {
      id: `TK-${Date.now()}`,
      phase: newTaskPhase,
      dayNumber: Number(newTaskDay) || 1,
      timeOfDay: newTaskTime,
      timeStr: newTaskTimeStr.trim() || newTaskTime,
      title: newTaskTitle.trim(),
      formulation: newTaskFormulation.trim() || "Not specified",
      dosage: newTaskDosage.trim() || "As directed by Vaidya",
      anupana: newTaskAnupana.trim() || "Not specified",
      instructions: newTaskInstructions.trim() || "Follow clinical instructions carefully.",
      dietRestrictions: newTaskDiet.trim() || "Not specified",
      prescribedBy: doctorDisplayName,
      completed: false,
    };

    setPlansData((prev) =>
      prev.map((plan) => {
        if (plan.patientId === activePlan.patientId) {
          return {
            ...plan,
            tasks: [newTask, ...plan.tasks],
          };
        }
        return plan;
      })
    );

    syncDoctorTaskToPatient(activePlan.ownerUid, newTask);

    setShowAddTaskModal(false);
    setNewTaskTitle("");
    setNewTaskTimeStr("");
    setNewTaskFormulation("");
    setNewTaskDosage("");
    setNewTaskAnupana("");
    setNewTaskInstructions("");
    setNewTaskDiet("");
  };

  if (!activePlan) {
    return (
      <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans selection:bg-[#d4a373]/30">
        <Navbar />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-black tracking-widest text-[#b45309] uppercase">
                <ClipboardList className="w-4 h-4 text-[#d4a373]" />
                <span>AyurSutra Clinical Care Plan • {doctorDisplayName}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#1b4332] tracking-tight">
                Visiting Patients & Treatment Care Plans
              </h1>
              <p className="text-xs text-gray-600 font-medium">
                No hardcoded patients shown. Real patient bookings appear here automatically and sync with {doctorDisplayName}.
              </p>
            </div>
            <Link
              to="/schedule"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-md border-2 border-[#1b4332] shrink-0"
            >
              <Plus className="w-4 h-4 text-[#d4a373]" />
              <span>Open Scheduler</span>
            </Link>
          </div>

          <div className="bg-white p-12 rounded-3xl border-2 border-[#1b4332]/15 text-center space-y-4 shadow-sm">
            <ClipboardList className="w-12 h-12 text-gray-300 mx-auto" />
            <div className="space-y-1">
              <p className="font-serif font-bold text-lg text-[#1b4332]">No Visiting Patients Yet</p>
              <p className="text-xs text-gray-500 max-w-md mx-auto">
                Once a patient books a therapy session in the Scheduler, they will appear here with their visit details synced under {doctorDisplayName}.
              </p>
            </div>
            <Link
              to="/schedule"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1b4332] text-white text-xs font-bold rounded-xl shadow-md"
            >
              <Plus className="w-4 h-4 text-[#d4a373]" />
              <span>Schedule a Patient Visit</span>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans selection:bg-[#d4a373]/30">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* ========================================================================= */}
        {/* TOP HEADER & PATIENT SELECTOR                                             */}
        {/* ========================================================================= */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-black tracking-widest text-[#b45309] uppercase">
              <ClipboardList className="w-4 h-4 text-[#d4a373]" />
              <span>AyurSutra Clinical Care Plan • Attending: {doctorDisplayName}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#1b4332] tracking-tight">
              Panchakarma Multi-Phase Care Plan & Daily Tasks
            </h1>
            <p className="text-xs text-gray-600 font-medium">
              Structured clinical progression through Purvakarma, Pradhanakarma, Paschatkarma, and Rasayana rejuvenation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Patient Switcher for Doctors */}
            <div className="flex items-center gap-2 bg-[#faf6f1] px-3.5 py-2 rounded-2xl border-2 border-[#1b4332]/20 shadow-xs">
              <User className="w-4 h-4 text-[#b45309]" />
              <div className="text-xs">
                <span className="block text-[9px] uppercase font-black text-gray-500">
                  Visiting Patients ({plansData.length}):
                </span>
                <select
                  value={activePlan.patientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  className="bg-transparent font-bold text-[#1b4332] focus:outline-none cursor-pointer pr-1"
                >
                  {plansData.map((p) => (
                    <option key={p.patientId} value={p.patientId}>
                      {p.patientName} ({p.patientId}){p.visitDate ? ` — ${p.visitDate}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white hover:bg-gray-50 text-[#1b4332] text-xs font-bold border-2 border-[#1b4332]/20 shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#b45309]" />
              <span className="hidden sm:inline">Print Care Sheet</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddTaskModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer border-2 border-[#1b4332]"
            >
              <Plus className="w-4 h-4 text-[#d4a373]" />
              <span>Prescribe Daily Task</span>
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* PATIENT CARE GOAL & PROGRESS HERO CARD                                    */}
        {/* ========================================================================= */}
        <div className="bg-[#1b4332] text-white p-6 sm:p-8 rounded-3xl border-2 border-emerald-700 shadow-xl space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 py-1 rounded-full bg-[#d4a373] text-[#1b4332] text-xs font-black uppercase tracking-wider">
                  {activePlan.patientId} • {activePlan.age ? `${activePlan.age} yrs` : "Age N/A"}
                </span>
                <span className="px-3 py-1 rounded-full bg-white/10 text-white text-xs font-semibold border border-white/20">
                  Attending: {doctorDisplayName}
                </span>
                <span className="px-3 py-1 rounded-full bg-white/10 text-white text-xs font-semibold border border-white/20">
                  Prakriti: {activePlan.prakriti}
                </span>
                {activePlan.visitDate && (
                  <span className="px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-semibold border border-amber-300/30">
                    Visit: {activePlan.visitDate} • {activePlan.visitTime} ({activePlan.visitRoom})
                  </span>
                )}
              </div>

              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-white">
                {activePlan.patientName} — Treatment Care Protocol
              </h2>
              <p className="text-xs text-white/80 leading-relaxed font-medium">
                <strong>Visiting For:</strong> {activePlan.primaryGoal}
                {activePlan.contactPhone ? ` • Phone: ${activePlan.contactPhone}` : ""}
              </p>
            </div>

            <div className="flex items-center gap-4 bg-white/10 p-4 rounded-2xl border border-white/15 backdrop-blur-xs shrink-0">
              <div className="text-right">
                <p className="text-[10px] text-[#d4a373] uppercase font-bold">Overall Completion</p>
                <p className="text-2xl font-serif font-bold text-white">{planStats.pct}%</p>
                <p className="text-[10px] text-white/70">{planStats.completed} of {planStats.total} Tasks Done</p>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20">
                <Flame className="w-7 h-7 text-[#d4a373]" />
              </div>
            </div>
          </div>

          {/* Phase Stepper Cards (Clickable Filter) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setActivePhase("PURVAKARMA")}
              className={`p-3.5 rounded-2xl text-left transition-all border cursor-pointer ${
                activePhase === "PURVAKARMA"
                  ? "bg-white text-[#1b4332] shadow-lg border-white font-bold"
                  : "bg-white/5 text-white/90 hover:bg-white/10 border-white/10"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold opacity-80">Phase 1 (Days 1–4)</span>
                <Leaf className="w-3.5 h-3.5 text-[#d4a373]" />
              </div>
              <p className="font-serif font-bold text-sm mt-1">Purvakarma</p>
              <p className="text-[10px] opacity-75 mt-0.5">Snehana & Swedana</p>
            </button>

            <button
              type="button"
              onClick={() => setActivePhase("PRADHANAKARMA")}
              className={`p-3.5 rounded-2xl text-left transition-all border cursor-pointer ${
                activePhase === "PRADHANAKARMA"
                  ? "bg-white text-[#1b4332] shadow-lg border-white font-bold"
                  : "bg-white/5 text-white/90 hover:bg-white/10 border-white/10"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold opacity-80">Phase 2 (Days 5–10)</span>
                <Flame className="w-3.5 h-3.5 text-amber-300" />
              </div>
              <p className="font-serif font-bold text-sm mt-1">Pradhanakarma</p>
              <p className="text-[10px] opacity-75 mt-0.5">Core 5 Shodhana Karmas</p>
            </button>

            <button
              type="button"
              onClick={() => setActivePhase("PASCHATKARMA")}
              className={`p-3.5 rounded-2xl text-left transition-all border cursor-pointer ${
                activePhase === "PASCHATKARMA"
                  ? "bg-white text-[#1b4332] shadow-lg border-white font-bold"
                  : "bg-white/5 text-white/90 hover:bg-white/10 border-white/10"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold opacity-80">Phase 3 (Days 11–14)</span>
                <Utensils className="w-3.5 h-3.5 text-emerald-300" />
              </div>
              <p className="font-serif font-bold text-sm mt-1">Paschatkarma</p>
              <p className="text-[10px] opacity-75 mt-0.5">Samsarjana Diet Recovery</p>
            </button>

            <button
              type="button"
              onClick={() => setActivePhase("RASAYANA")}
              className={`p-3.5 rounded-2xl text-left transition-all border cursor-pointer ${
                activePhase === "RASAYANA"
                  ? "bg-white text-[#1b4332] shadow-lg border-white font-bold"
                  : "bg-white/5 text-white/90 hover:bg-white/10 border-white/10"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold opacity-80">Phase 4 (Days 15–21)</span>
                <Award className="w-3.5 h-3.5 text-purple-300" />
              </div>
              <p className="font-serif font-bold text-sm mt-1">Rasayana</p>
              <p className="text-[10px] opacity-75 mt-0.5">Rejuvenation & Ojas</p>
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* TASK FILTER BAR                                                           */}
        {/* ========================================================================= */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            <button
              type="button"
              onClick={() => setActivePhase("ALL")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 border-2 ${
                activePhase === "ALL"
                  ? "bg-[#1b4332] text-white border-[#1b4332]"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
              }`}
            >
              All Phases ({activePlan.tasks.length})
            </button>
            <button
              type="button"
              onClick={() => setActivePhase("PURVAKARMA")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 border-2 ${
                activePhase === "PURVAKARMA"
                  ? "bg-[#1b4332] text-white border-[#1b4332]"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
              }`}
            >
              Purvakarma
            </button>
            <button
              type="button"
              onClick={() => setActivePhase("PRADHANAKARMA")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 border-2 ${
                activePhase === "PRADHANAKARMA"
                  ? "bg-[#1b4332] text-white border-[#1b4332]"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
              }`}
            >
              Pradhanakarma
            </button>
            <button
              type="button"
              onClick={() => setActivePhase("PASCHATKARMA")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 border-2 ${
                activePhase === "PASCHATKARMA"
                  ? "bg-[#1b4332] text-white border-[#1b4332]"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
              }`}
            >
              Paschatkarma
            </button>
            <button
              type="button"
              onClick={() => setActivePhase("RASAYANA")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 border-2 ${
                activePhase === "RASAYANA"
                  ? "bg-[#1b4332] text-white border-[#1b4332]"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
              }`}
            >
              Rasayana
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search instructions or formulation..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none w-full sm:w-56 font-medium"
            />
          </div>
        </div>

        {/* ========================================================================= */}
        {/* TREATMENT TASKS LIST                                                      */}
        {/* ========================================================================= */}
        <div className="space-y-4">
          {filteredTasks.length === 0 ? (
            <div className="bg-white p-12 rounded-3xl border-2 border-[#1b4332]/15 text-center text-gray-500 shadow-sm">
              <ClipboardList className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-sm font-semibold">No treatment tasks found for this phase.</p>
            </div>
          ) : (
            filteredTasks.map((task) => (
              <div
                key={task.id}
                className={`bg-white p-6 rounded-3xl border-2 transition-all shadow-xs space-y-4 ${
                  task.completed
                    ? "border-emerald-300 bg-white opacity-90"
                    : "border-[#1b4332]/20 hover:border-[#1b4332]/40"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-gray-100 pb-3">
                  <div className="flex items-start gap-3.5">
                    {canMarkProtocol ? (
                      <button
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        className={`mt-1 w-6 h-6 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                          task.completed
                            ? "bg-emerald-700 text-white"
                            : "border-2 border-gray-300 hover:border-[#1b4332] text-transparent"
                        }`}
                        title={task.completed ? "Mark as Incomplete" : "Mark as Completed"}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    ) : (
                      <div
                        className={`mt-1 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                          task.completed
                            ? "bg-emerald-700 text-white"
                            : "border-2 border-gray-200 bg-gray-50 text-transparent"
                        }`}
                        title="Only Doctor (Vaidya) can mark completion"
                      >
                        <Check className="w-4 h-4" />
                      </div>
                    )}

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#1b4332] text-white">
                          Day {task.dayNumber} • {task.timeStr}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase">
                          {task.phase}
                        </span>
                        <h3 className={`font-serif font-bold text-base text-[#1b4332] ${task.completed ? "line-through text-gray-400" : ""}`}>
                          {task.title}
                        </h3>
                      </div>
                      <p className="text-xs text-gray-600 mt-1 font-medium">
                        Prescribed by: <strong className="text-[#1b4332]">{task.prescribedBy}</strong>
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-xs px-3 py-1 rounded-full font-black uppercase border shrink-0 ${
                      task.completed
                        ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                        : "bg-amber-50 text-amber-800 border-amber-300"
                    }`}
                  >
                    {task.completed ? "Completed" : "Pending Action"}
                  </span>
                </div>

                {/* Formulation & Guidelines Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10 text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">Formulation & Dosage</span>
                    <p className="font-bold text-[#1b4332] mt-0.5">{task.formulation}</p>
                    <p className="text-[10px] text-gray-600">Dose: {task.dosage} • Anupana: {task.anupana}</p>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">Clinical Instructions</span>
                    <p className="text-gray-800 font-medium mt-0.5">{task.instructions}</p>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-amber-800 uppercase block">Dietary Rule (Pathya / Apathya)</span>
                    <p className="text-amber-900 font-semibold mt-0.5">{task.dietRestrictions}</p>
                  </div>
                </div>

                {task.notes && (
                  <div className="p-2.5 bg-emerald-50/70 rounded-xl border border-emerald-200 text-xs text-emerald-900">
                    <span className="font-bold">Patient Response / Observation: </span>
                    <span>{task.notes}</span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </main>

      {/* ========================================================================= */}
      {/* ADD TASK MODAL                                                            */}
      {/* ========================================================================= */}
      {showAddTaskModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white max-w-xl w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2 text-[#1b4332]">
                <ClipboardList className="w-5 h-5 text-[#d4a373]" />
                <h2 className="font-serif font-bold text-xl text-[#1b4332]">
                  Prescribe Care Instruction for {activePlan.patientName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddTaskModal(false)}
                className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddTask} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Phase *</label>
                  <select
                    value={newTaskPhase}
                    onChange={(e) => setNewTaskPhase(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                  >
                    <option value="PURVAKARMA">Purvakarma</option>
                    <option value="PRADHANAKARMA">Pradhanakarma</option>
                    <option value="PASCHATKARMA">Paschatkarma</option>
                    <option value="RASAYANA">Rasayana</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Day #</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={newTaskDay}
                    onChange={(e) => setNewTaskDay(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Time of Day</label>
                  <select
                    value={newTaskTime}
                    onChange={(e) => setNewTaskTime(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                  >
                    <option value="MORNING">Morning</option>
                    <option value="AFTERNOON">Afternoon</option>
                    <option value="EVENING">Evening</option>
                    <option value="NIGHT">Night</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Time Label</label>
                  <input
                    type="text"
                    value={newTaskTimeStr}
                    onChange={(e) => setNewTaskTimeStr(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Task Title / Procedure *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Internal Snehapana Dose Escalation"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Formulation & Medicine</label>
                  <input
                    type="text"
                    placeholder="e.g. Mahatriphala Ghrita"
                    value={newTaskFormulation}
                    onChange={(e) => setNewTaskFormulation(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium text-gray-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Dosage</label>
                  <input
                    type="text"
                    placeholder="e.g. 50 ml"
                    value={newTaskDosage}
                    onChange={(e) => setNewTaskDosage(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium text-gray-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Anupana (Carrier)</label>
                  <input
                    type="text"
                    placeholder="e.g. Warm Water / Milk"
                    value={newTaskAnupana}
                    onChange={(e) => setNewTaskAnupana(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium text-gray-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Clinical Instructions</label>
                <textarea
                  rows={2}
                  placeholder="Instructions for patient or attending therapist..."
                  value={newTaskInstructions}
                  onChange={(e) => setNewTaskInstructions(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl text-gray-900 font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Dietary Restrictions (Pathya / Apathya)</label>
                <input
                  type="text"
                  placeholder="e.g. Warm ginger water only until appetite strikes."
                  value={newTaskDiet}
                  onChange={(e) => setNewTaskDiet(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl text-gray-900 font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowAddTaskModal(false)}
                  className="px-5 py-2.5 rounded-xl border-2 border-gray-200 text-gray-700 font-bold hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white font-extrabold shadow-lg cursor-pointer"
                >
                  Add to Patient Care Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
