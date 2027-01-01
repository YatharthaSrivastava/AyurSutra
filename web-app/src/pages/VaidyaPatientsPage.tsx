import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { emitStorageSync, useStorageSync } from "@/lib/useStorageSync";
import {
  getDoctorDisplayName,
  getManagerHospital,
  getManagerHospitalStorageKey,
  getPatientPrakritiIfAvailable,
  getVisitingPatients,
  readStorageRecord,
  syncDoctorNoteToPatient,
  syncDoctorRxToPatient,
} from "@/lib/patientBookingStore";
import {
  Search,
  FileText,
  Plus,
  Printer,
  ChevronRight,
  X,
  Stethoscope,
  Pill,
  Send,
  Calendar,
} from "lucide-react";

export interface VaidyaPrescription {
  id: string;
  date: string;
  medicineName: string;
  dosage: string;
  anupana: string;
  timing: string;
  prescribedBy?: string;
}

export interface VaidyaPatient {
  id: string;
  ownerUid?: string;
  name: string;
  age?: number;
  gender: string;
  contactPhone: string;
  dominantDosha: string;
  vata: number;
  pitta: number;
  kapha: number;
  lastBp: string;
  lastPulse: string;
  temperature: string;
  spo2: string;
  agniStatus: string;
  treatmentPhase: string;
  assignedTherapist: string;
  assignedDoctor: string;
  hospitalName: string;
  visitDate?: string;
  visitTime?: string;
  chiefComplaint: string;
  clinicalNotes: string;
  prescriptions: VaidyaPrescription[];
}

interface StoredVaidyaRecord {
  clinicalNotes: string;
  prescriptions: VaidyaPrescription[];
}

const VAIDYA_RECORDS_KEY = "ayursutra_vaidya_records";

export default function VaidyaPatientsPage() {
  const { session } = useAuth();
  const isManager = session?.role === "ADMIN";
  const doctorDisplayName = getDoctorDisplayName(session?.fullName);
  const [managerHospital, setManagerHospitalState] = useState<string>(() =>
    getManagerHospital(session?.uid, session?.email)
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [doshaFilter, setDoshaFilter] = useState("ALL");
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const buildPatientsList = useCallback(
    (hospitalScope?: string): VaidyaPatient[] => {
      const savedRecords = readStorageRecord<Record<string, StoredVaidyaRecord>>(
        VAIDYA_RECORDS_KEY,
        {}
      );
      const visitors = getVisitingPatients(hospitalScope);

      return visitors.map((v) => {
        const profile = getPatientPrakritiIfAvailable(v.ownerUid);
        const saved = savedRecords[v.patientId];
        const prakritiText = profile.prakriti || "Not assessed yet";
        return {
          id: v.patientId,
          ownerUid: v.ownerUid,
          name: v.patientName,
          age: v.age,
          gender: v.gender,
          contactPhone: v.contactPhone || "Not provided",
          dominantDosha: prakritiText,
          vata: 0,
          pitta: 0,
          kapha: 0,
          lastBp: "Not recorded",
          lastPulse: "Not recorded",
          temperature: "Not recorded",
          spo2: "Not recorded",
          agniStatus: "Not assessed",
          treatmentPhase: `${v.latestBooking.therapyName} (${v.latestBooking.status})`,
          assignedTherapist: v.assignedTherapist || "Not assigned",
          assignedDoctor: v.assignedDoctor || "Hospital Assigned Vaidya",
          hospitalName: v.hospitalName,
          visitDate: v.latestBooking.date,
          visitTime: v.latestBooking.startTime,
          chiefComplaint: profile.chiefComplaint || v.latestBooking.notes || "Not recorded yet",
          clinicalNotes: saved?.clinicalNotes || "",
          prescriptions: saved?.prescriptions || [],
        };
      });
    },
    []
  );

  // Populate visiting patients strictly from real booked appointments + doctor-saved notes/prescriptions
  const [patients, setPatients] = useState<VaidyaPatient[]>(() =>
    buildPatientsList(isManager ? managerHospital : undefined)
  );

  const refreshSyncedPatients = useCallback(() => {
    const hospital = isManager ? getManagerHospital(session?.uid, session?.email) : undefined;
    if (hospital) setManagerHospitalState(hospital);
    setPatients(buildPatientsList(hospital));
  }, [isManager, session?.uid, session?.email, buildPatientsList]);

  useStorageSync(
    [
      "ayursutra_schedules",
      VAIDYA_RECORDS_KEY,
      getManagerHospitalStorageKey(session?.uid || "", session?.email),
    ],
    refreshSyncedPatients
  );

  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    patients[0]?.id || ""
  );

  // Note & Prescription Form State
  const [noteInput, setNoteInput] = useState("");
  const [showRxModal, setShowRxModal] = useState(false);
  const [newRxName, setNewRxName] = useState("");
  const [newRxDose, setNewRxDose] = useState("");
  const [newRxAnupana, setNewRxAnupana] = useState("");
  const [newRxTiming, setNewRxTiming] = useState("");

  // Selected active patient
  const selectedPatient = useMemo(() => {
    if (patients.length === 0) return null;
    return patients.find((p) => p.id === selectedPatientId) || patients[0];
  }, [patients, selectedPatientId]);

  // Filtered patients
  const filteredPatients = useMemo(() => {
    return patients.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.treatmentPhase.toLowerCase().includes(searchTerm.toLowerCase());
      const matchDosha = doshaFilter === "ALL" || p.dominantDosha.toLowerCase().includes(doshaFilter.toLowerCase());
      return matchSearch && matchDosha;
    });
  }, [patients, searchTerm, doshaFilter]);

  // Helper to persist notes/Rx immediately & broadcast sync to doctors/managers
  const persistPatientRecord = (patientId: string, clinicalNotes: string, prescriptions: VaidyaPrescription[]) => {
    const records: Record<string, StoredVaidyaRecord> = readStorageRecord(VAIDYA_RECORDS_KEY, {});
    records[patientId] = { clinicalNotes, prescriptions };
    localStorage.setItem(VAIDYA_RECORDS_KEY, JSON.stringify(records));
    emitStorageSync(VAIDYA_RECORDS_KEY);
  };

  // Append time-stamped note tagged with attending doctor & synced to patient's portal
  const handleAddNote = () => {
    if (!selectedPatient || !noteInput.trim()) return;
    const dateStr = new Date().toISOString().split("T")[0];
    const authorLabel = isManager ? selectedPatient.assignedDoctor : doctorDisplayName;
    const noteBody = noteInput.trim();
    const formatted = `[${dateStr} • ${authorLabel}] ${noteBody}`;
    const nextNotes = selectedPatient.clinicalNotes
      ? `${selectedPatient.clinicalNotes}\n${formatted}`
      : formatted;

    setPatients((prev) =>
      prev.map((p) => (p.id === selectedPatient.id ? { ...p, clinicalNotes: nextNotes } : p))
    );
    persistPatientRecord(selectedPatient.id, nextNotes, selectedPatient.prescriptions);
    syncDoctorNoteToPatient(
      selectedPatient.ownerUid,
      selectedPatient.name,
      selectedPatient.contactPhone,
      authorLabel,
      noteBody
    );
    setSyncNotice(`Clinical note synced to ${selectedPatient.name}'s portal & clinical team.`);
    setTimeout(() => setSyncNotice(null), 3500);
    setNoteInput("");
  };

  // Add new prescription tagged with attending doctor & synced to patient's Treatment Care + Alerts
  const handleAddRx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !newRxName.trim()) return;

    const authorLabel = isManager ? selectedPatient.assignedDoctor : doctorDisplayName;
    const newRx: VaidyaPrescription = {
      id: `RX-${Date.now()}`,
      date: new Date().toISOString().split("T")[0],
      medicineName: newRxName.trim(),
      dosage: newRxDose.trim() || "As advised",
      anupana: newRxAnupana.trim() || "Not specified",
      timing: newRxTiming.trim() || "As directed",
      prescribedBy: authorLabel,
    };
    const nextRxList = [newRx, ...selectedPatient.prescriptions];

    setPatients((prev) =>
      prev.map((p) => (p.id === selectedPatient.id ? { ...p, prescriptions: nextRxList } : p))
    );
    persistPatientRecord(selectedPatient.id, selectedPatient.clinicalNotes, nextRxList);
    syncDoctorRxToPatient(selectedPatient.ownerUid, selectedPatient.name, selectedPatient.contactPhone, {
      ...newRx,
      prescribedBy: authorLabel,
    });
    setSyncNotice(`Prescription "${newRx.medicineName}" synced to ${selectedPatient.name}'s Treatment Care & Alerts.`);
    setTimeout(() => setSyncNotice(null), 3500);

    setShowRxModal(false);
    setNewRxName("");
    setNewRxDose("");
    setNewRxAnupana("");
    setNewRxTiming("");
  };

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans selection:bg-[#d4a373]/30">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* TOP HEADER */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-black tracking-widest text-[#b45309] uppercase">
              <Stethoscope className="w-4 h-4 text-[#d4a373]" />
              <span>
                {isManager
                  ? `AyurSutra Vaidya Clinical Desk • ${managerHospital}`
                  : `AyurSutra Vaidya Clinical Desk • ${doctorDisplayName}`}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#1b4332] tracking-tight">
              Visiting Patients & Clinical Consultation
            </h1>
            <p className="text-xs text-gray-600 font-medium">
              {isManager
                ? `Synced live with patients and assigned doctors for ${managerHospital}. Notes & prescriptions push straight to the patient portal.`
                : `Synced live with patient bookings, Treatment Care, and Alerts. Notes and prescriptions are stamped under ${doctorDisplayName}.`}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white hover:bg-gray-50 text-[#1b4332] text-xs font-bold border-2 border-[#1b4332]/20 shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#b45309]" />
              <span>Export Case File</span>
            </button>
          </div>
        </div>

        {syncNotice && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
            {syncNotice}
          </div>
        )}

        {/* EMPTY STATE WHEN NO PATIENTS HAVE BOOKED YET */}
        {!selectedPatient ? (
          <div className="bg-white p-12 rounded-3xl border-2 border-[#1b4332]/15 text-center space-y-4 shadow-sm">
            <Stethoscope className="w-12 h-12 text-gray-300 mx-auto" />
            <div className="space-y-1">
              <h2 className="font-serif font-bold text-xl text-[#1b4332]">No Visiting Patients Yet</h2>
              <p className="text-xs text-gray-500 max-w-md mx-auto">
                No hardcoded demo patients are shown. Once patients book therapy sessions in the Scheduler, they appear here automatically for {doctorDisplayName}.
              </p>
            </div>
            <Link
              to="/schedule"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-bold rounded-xl shadow-md"
            >
              <Calendar className="w-4 h-4 text-[#d4a373]" />
              <span>Open Scheduler</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: PATIENTS DIRECTORY (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white p-4 rounded-3xl border-2 border-[#1b4332]/15 shadow-xs space-y-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search visiting patient, ID, therapy..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none font-medium"
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-bold text-gray-500 uppercase">Dosha:</span>
                  {["ALL", "Vata", "Pitta", "Kapha"].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDoshaFilter(d)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        doshaFilter === d
                          ? "bg-[#1b4332] text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {filteredPatients.length === 0 ? (
                  <div className="bg-white p-6 rounded-2xl border border-[#1b4332]/15 text-center text-xs text-gray-500">
                    No visiting patients match your filter.
                  </div>
                ) : (
                  filteredPatients.map((patient) => {
                    const isSelected = patient.id === selectedPatient.id;
                    return (
                      <div
                        key={patient.id}
                        onClick={() => setSelectedPatientId(patient.id)}
                        className={`p-5 rounded-3xl border-2 transition-all cursor-pointer shadow-xs space-y-3 ${
                          isSelected
                            ? "bg-white border-[#1b4332] ring-2 ring-[#1b4332]/20 shadow-md"
                            : "bg-white/80 hover:bg-white border-[#1b4332]/10"
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <span className="text-[10px] font-bold text-[#b45309] uppercase">{patient.id}</span>
                            <h4 className="font-serif font-bold text-base text-[#1b4332]">{patient.name}</h4>
                            <p className="text-xs text-gray-500 font-medium">
                              {patient.age ? `${patient.age}y` : "Age N/A"} • {patient.gender}
                            </p>
                          </div>
                          <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
                            {patient.dominantDosha}
                          </span>
                        </div>

                        <div className="p-2.5 bg-[#faf6f1] rounded-xl border border-[#1b4332]/10 text-xs">
                          <span className="text-[10px] font-bold text-gray-500 uppercase block">Scheduled Therapy</span>
                          <p className="font-bold text-[#1b4332] mt-0.5 truncate">{patient.treatmentPhase}</p>
                          <p className="text-[10px] text-emerald-800 font-semibold mt-0.5 truncate">
                            Doctor: {patient.assignedDoctor}
                          </p>
                        </div>

                        <div className="flex justify-between items-center text-xs text-gray-600 font-medium pt-1">
                          <span>Visit: <strong className="text-[#1b4332]">{patient.visitDate || "TBD"}</strong></span>
                          <span>Time: <strong className="text-[#1b4332]">{patient.visitTime || "TBD"}</strong></span>
                          <ChevronRight className="w-4 h-4 text-gray-400" />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* RIGHT: PATIENT DETAIL CASE SHEET (7 cols) */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#1b4332] text-white text-[10px] font-bold">
                        {selectedPatient.id}
                      </span>
                      <h2 className="font-serif font-black text-2xl text-[#1b4332]">
                        {selectedPatient.name}
                      </h2>
                    </div>
                    <p className="text-xs text-gray-600 mt-1 font-medium">
                      {selectedPatient.age ? `${selectedPatient.age} Yrs` : "Age not specified"} • {selectedPatient.gender} • Phone: {selectedPatient.contactPhone}
                    </p>
                    <p className="text-[11px] text-emerald-800 font-semibold mt-0.5">
                      Attending Doctor: {selectedPatient.assignedDoctor} • Therapist: {selectedPatient.assignedTherapist} • {selectedPatient.hospitalName}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowRxModal(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-bold shadow-md cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#d4a373]" />
                    <span>New Prescription</span>
                  </button>
                </div>

                {/* Vitals Snapshot */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="bg-[#faf6f1] p-3 rounded-2xl border border-[#1b4332]/10 text-center">
                    <span className="text-[10px] text-gray-500 font-bold uppercase block">Blood Pressure</span>
                    <p className="font-bold text-[#1b4332] text-sm mt-0.5">{selectedPatient.lastBp}</p>
                  </div>
                  <div className="bg-[#faf6f1] p-3 rounded-2xl border border-[#1b4332]/10 text-center">
                    <span className="text-[10px] text-gray-500 font-bold uppercase block">Heart Pulse</span>
                    <p className="font-bold text-[#1b4332] text-sm mt-0.5">{selectedPatient.lastPulse}</p>
                  </div>
                  <div className="bg-[#faf6f1] p-3 rounded-2xl border border-[#1b4332]/10 text-center">
                    <span className="text-[10px] text-gray-500 font-bold uppercase block">Prakriti</span>
                    <p className="font-bold text-[#1b4332] text-xs mt-0.5">{selectedPatient.dominantDosha}</p>
                  </div>
                  <div className="bg-[#faf6f1] p-3 rounded-2xl border border-[#1b4332]/10 text-center">
                    <span className="text-[10px] text-gray-500 font-bold uppercase block">Agni Status</span>
                    <p className="font-bold text-emerald-800 text-xs mt-0.5">{selectedPatient.agniStatus}</p>
                  </div>
                </div>

                {/* Chief Complaint / Booking Note */}
                <div className="p-3.5 bg-rose-50/60 rounded-2xl border border-rose-200 text-xs">
                  <span className="text-[10px] font-bold text-rose-800 uppercase block">Visit Notes & Complaints</span>
                  <p className="text-rose-950 font-medium mt-0.5">{selectedPatient.chiefComplaint}</p>
                </div>
              </div>

              {/* Prescriptions */}
              <div className="bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <h3 className="font-serif font-black text-lg text-[#1b4332] flex items-center gap-2">
                    <Pill className="w-5 h-5 text-emerald-700" />
                    <span>Active Ayurvedic Prescriptions</span>
                  </h3>
                  <span className="text-xs text-gray-500 font-semibold">{selectedPatient.prescriptions.length} Meds</span>
                </div>

                {selectedPatient.prescriptions.length === 0 ? (
                  <p className="text-xs text-gray-500 text-center py-4">
                    No prescriptions added yet for {selectedPatient.name}.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {selectedPatient.prescriptions.map((rx) => (
                      <div key={rx.id} className="p-3.5 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-serif font-bold text-sm text-[#1b4332]">{rx.medicineName}</p>
                          <p className="text-[11px] text-gray-600 mt-0.5">
                            Dose: <strong>{rx.dosage}</strong> • Anupana: <strong>{rx.anupana}</strong>
                            {rx.prescribedBy ? ` • By: ${rx.prescribedBy}` : ""}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-xl bg-white border border-gray-200 font-bold text-gray-700 shrink-0">
                          {rx.timing}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Clinical Notes */}
              <div className="bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <h3 className="font-serif font-black text-lg text-[#1b4332] flex items-center gap-2">
                    <FileText className="w-5 h-5 text-[#b45309]" />
                    <span>Clinical Case Notes & Vaidya Observations</span>
                  </h3>
                </div>

                <div className="bg-[#faf6f1] p-4 rounded-2xl border border-[#1b4332]/10 text-xs font-mono whitespace-pre-line text-gray-800 leading-relaxed max-h-48 overflow-y-auto">
                  {selectedPatient.clinicalNotes || "No clinical observations recorded yet."}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Type new clinical remark or therapy observation..."
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddNote()}
                    className="flex-1 px-4 py-2.5 text-xs rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none font-medium"
                  />
                  <button
                    type="button"
                    onClick={handleAddNote}
                    className="px-4 py-2.5 bg-[#1b4332] hover:bg-[#2d6a4f] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> Append
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* NEW PRESCRIPTION MODAL */}
      {showRxModal && selectedPatient && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2 text-[#1b4332]">
                <Pill className="w-5 h-5 text-[#d4a373]" />
                <h2 className="font-serif font-bold text-xl text-[#1b4332]">
                  New Prescription for {selectedPatient.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowRxModal(false)}
                className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddRx} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Classical Medicine / Formulation *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mahatriphala Ghrita / Brahmi Vati"
                  value={newRxName}
                  onChange={(e) => setNewRxName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Dosage</label>
                  <input
                    type="text"
                    placeholder="e.g. 50 ml / 2 Tablets"
                    value={newRxDose}
                    onChange={(e) => setNewRxDose(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium text-gray-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Anupana (Carrier)</label>
                  <input
                    type="text"
                    placeholder="e.g. Warm Water / Milk"
                    value={newRxAnupana}
                    onChange={(e) => setNewRxAnupana(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium text-gray-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Timing of Administration</label>
                <input
                  type="text"
                  placeholder="e.g. 06:30 AM on empty stomach / Bedtime"
                  value={newRxTiming}
                  onChange={(e) => setNewRxTiming(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium text-gray-900"
                />
              </div>

              <p className="text-[11px] text-gray-500">
                Prescribed by: <strong className="text-[#1b4332]">{doctorDisplayName}</strong>
              </p>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowRxModal(false)}
                  className="px-5 py-2.5 rounded-xl border-2 border-gray-200 text-gray-700 font-bold hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white font-extrabold shadow-lg cursor-pointer"
                >
                  Save Prescription
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
