import { useCallback, useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api-client";
import { emitStorageSync, useStorageSync } from "@/lib/useStorageSync";
import { getVisitingPatients, readStorageRecord } from "@/lib/patientBookingStore";
import {
  HeartPulse,
  User,
  CheckCircle2,
  Lock,
  Plus,
  Minus,
  Flame,
  Droplets,
  History,
  AlertCircle,
} from "lucide-react";

interface VitalLogEntry {
  id: string;
  patientName: string;
  patientKey?: string;
  date?: string;
  time: string;
  bpSys: number;
  bpDia: number;
  pulse: number;
  agniScore: number;
  swedaLevel: string;
  recordedBy?: string;
  encryptedSync?: "SERVER" | "LOCAL";
}

const VITALS_STORAGE_KEY = "ayursutra_vitals_logs";

export default function TherapistVitalsPage() {
  const { session } = useAuth();
  const [syncTick, setSyncTick] = useState(0);
  const bumpSync = useCallback(() => setSyncTick((t) => t + 1), []);

  useStorageSync(["ayursutra_schedules", VITALS_STORAGE_KEY], bumpSync);

  const visitingPatients = useMemo(() => getVisitingPatients(), [syncTick]);
  const assignedPatients = useMemo(
    () =>
      visitingPatients.map((p) => ({
        label: `${p.patientName} (${p.latestBooking.roomName})`,
        name: p.patientName,
        key: p.patientKey,
        therapy: p.latestBooking.therapyName,
        therapist: p.assignedTherapist,
      })),
    [visitingPatients]
  );

  const [selectedPatient, setSelectedPatient] = useState(() => assignedPatients[0]?.name || "");
  const [manualPatientName, setManualPatientName] = useState("");
  const [vitals, setVitals] = useState({ bp_sys: 120, bp_dia: 80, pulse: 72, agni: 7, sweda: "Moderate" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedPatient && assignedPatients.length > 0) {
      setSelectedPatient(assignedPatients[0].name);
    }
  }, [assignedPatients, selectedPatient]);

  const readCleanHistory = useCallback(
    () =>
      readStorageRecord<VitalLogEntry[]>(VITALS_STORAGE_KEY, []).filter(
        (entry) => entry.id !== "V-901" && entry.id !== "V-900"
      ),
    []
  );

  const [history, setHistory] = useState<VitalLogEntry[]>(readCleanHistory);

  useEffect(() => {
    setHistory(readCleanHistory());
  }, [syncTick, readCleanHistory]);

  const quickPresets = [
    { label: "Normal (120/80 - 72)", bp_sys: 120, bp_dia: 80, pulse: 72 },
    { label: "Post-Sweda (115/75 - 78)", bp_sys: 115, bp_dia: 75, pulse: 78 },
    { label: "Resting (110/70 - 65)", bp_sys: 110, bp_dia: 70, pulse: 65 },
  ];

  const submit = async () => {
    if (!session) return;
    setError("");
    setMessage("");

    const targetName = (selectedPatient || manualPatientName).trim();
    if (!targetName) {
      setError("Please select a booked patient or enter the patient's name before logging vitals.");
      return;
    }

    if (vitals.bp_sys < 50 || vitals.bp_sys > 260 || vitals.bp_dia < 30 || vitals.bp_dia > 180) {
      setError("Please enter valid blood pressure readings (Systolic 50–260, Diastolic 30–180).");
      return;
    }
    if (vitals.pulse < 30 || vitals.pulse > 220) {
      setError("Please enter a valid pulse rate between 30 and 220 bpm.");
      return;
    }

    setLoading(true);
    let syncedToServer = false;
    try {
      await api.logVitals(session.token, {
        bp_sys: vitals.bp_sys,
        bp_dia: vitals.bp_dia,
        pulse: vitals.pulse,
      });
      syncedToServer = true;
    } catch {
      // Keep local logging resilient when backend/DB is offline
      syncedToServer = false;
    } finally {
      setLoading(false);
    }

    const matched = assignedPatients.find((p) => p.name === targetName);
    const newLog: VitalLogEntry = {
      id: `V-${Date.now().toString().slice(-5)}`,
      patientName: targetName,
      patientKey: matched?.key,
      date: new Date().toISOString().split("T")[0],
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      bpSys: vitals.bp_sys,
      bpDia: vitals.bp_dia,
      pulse: vitals.pulse,
      agniScore: vitals.agni,
      swedaLevel: vitals.sweda,
      recordedBy: session.fullName,
      encryptedSync: syncedToServer ? "SERVER" : "LOCAL",
    };

    const nextHistory = [newLog, ...history];
    setHistory(nextHistory);
    localStorage.setItem(VITALS_STORAGE_KEY, JSON.stringify(nextHistory));
    emitStorageSync(VITALS_STORAGE_KEY);
    setManualPatientName("");
    setMessage(
      syncedToServer
        ? `Vitals logged & encrypted for ${targetName} (synced to server & dashboard).`
        : `Vitals saved locally for ${targetName} (synced to dashboard; server offline).`
    );
  };

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-6">
          <div>
            <div className="flex items-center gap-2 text-[#1b4332] text-xs font-semibold tracking-wider uppercase mb-1">
              <HeartPulse className="w-4 h-4 text-[#d4a373]" />
              <span>MOD-05 Therapist Touch Console</span>
            </div>
            <h1 className="text-3xl font-bold font-serif text-[#1b4332]">
              Therapy Room Quick Vital Entry
            </h1>
            <p className="text-gray-600 text-sm mt-1">
              Touch-optimized vitals logger for therapists during Panchakarma session execution (&gt;48px target zones).
            </p>
          </div>

          <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl text-xs text-emerald-800 font-bold shadow-sm">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>Fernet Field-Level Encrypted</span>
          </div>
        </div>

        {/* Patient Picker */}
        <div className="ayur-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white shadow-md rounded-2xl border border-gray-200">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <User className="w-5 h-5 text-[#d4a373] shrink-0" />
            <div className="flex-1 min-w-0">
              <label className="block text-[10px] uppercase font-bold text-gray-500">
                Patient
              </label>
              {assignedPatients.length > 0 ? (
                <select
                  value={selectedPatient}
                  onChange={(e) => setSelectedPatient(e.target.value)}
                  className="bg-white border border-gray-200 text-gray-900 rounded-xl text-sm font-bold px-3.5 py-1.5 focus:border-[#1b4332] focus:outline-none w-full sm:w-auto"
                >
                  {assignedPatients.map((p) => (
                    <option key={p.key} value={p.name}>
                      {p.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="Enter patient name (no bookings yet)"
                  value={manualPatientName}
                  onChange={(e) => setManualPatientName(e.target.value)}
                  className="bg-white border border-gray-200 text-gray-900 rounded-xl text-sm font-bold px-3.5 py-1.5 focus:border-[#1b4332] focus:outline-none w-full sm:max-w-xs"
                />
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto">
            {quickPresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setVitals({ ...vitals, bp_sys: preset.bp_sys, bp_dia: preset.bp_dia, pulse: preset.pulse })}
                className="px-3.5 py-2 bg-gray-50 hover:bg-[#1b4332] hover:text-white border border-gray-200 rounded-xl text-xs font-bold text-[#1b4332] whitespace-nowrap transition-all shadow-sm min-h-[44px]"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Large Touch Targets Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Systolic BP */}
          <VitalCard
            title="Systolic BP (mmHg)"
            value={vitals.bp_sys}
            color="rose"
            onIncrease={() => setVitals({ ...vitals, bp_sys: vitals.bp_sys + 5 })}
            onDecrease={() => setVitals({ ...vitals, bp_sys: Math.max(70, vitals.bp_sys - 5) })}
            onChange={(val) => setVitals({ ...vitals, bp_sys: val })}
          />

          {/* Diastolic BP */}
          <VitalCard
            title="Diastolic BP (mmHg)"
            value={vitals.bp_dia}
            color="amber"
            onIncrease={() => setVitals({ ...vitals, bp_dia: vitals.bp_dia + 5 })}
            onDecrease={() => setVitals({ ...vitals, bp_dia: Math.max(40, vitals.bp_dia - 5) })}
            onChange={(val) => setVitals({ ...vitals, bp_dia: val })}
          />

          {/* Nadi Pulse Rate */}
          <VitalCard
            title="Nadi / Pulse (bpm)"
            value={vitals.pulse}
            color="emerald"
            onIncrease={() => setVitals({ ...vitals, pulse: vitals.pulse + 2 })}
            onDecrease={() => setVitals({ ...vitals, pulse: Math.max(40, vitals.pulse - 2) })}
            onChange={(val) => setVitals({ ...vitals, pulse: val })}
          />
        </div>

        {/* Ayurvedic Vitals: Agni & Sweda Level */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="ayur-card p-5 space-y-3 bg-white shadow-md rounded-2xl border border-gray-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1b4332] flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#d4a373]" /> Agni (Digestive Fire Score 1–10)
              </span>
              <span className="font-mono text-sm font-bold text-[#1b4332]">{vitals.agni} / 10</span>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              value={vitals.agni}
              onChange={(e) => setVitals({ ...vitals, agni: Number(e.target.value) })}
              className="w-full h-2.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#1b4332]"
            />
          </div>

          <div className="ayur-card p-5 space-y-3 bg-white shadow-md rounded-2xl border border-gray-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1b4332] flex items-center gap-1.5">
                <Droplets className="w-4 h-4 text-[#2d6a4f]" /> Sweda (Sweat Level)
              </span>
              <span className="font-mono text-sm font-bold text-[#1b4332]">{vitals.sweda}</span>
            </div>
            <div className="flex items-center gap-2">
              {["Mild", "Moderate", "Profuse"].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setVitals({ ...vitals, sweda: lvl })}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                    vitals.sweda === lvl
                      ? "bg-[#1b4332] text-white border-[#1b4332] shadow-sm"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <p className="text-xs text-red-700 font-bold bg-red-50 p-3 rounded-xl border border-red-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </p>
        )}
        {message && (
          <p className="text-xs text-emerald-800 font-bold bg-emerald-50 p-3 rounded-xl border border-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{message}</span>
          </p>
        )}

        {/* Submit Button */}
        <button
          type="button"
          onClick={submit}
          disabled={loading}
          className="min-h-[56px] w-full rounded-2xl bg-[#1b4332] hover:bg-[#2d6a4f] text-lg font-bold text-white shadow-xl transition-all disabled:opacity-50 cursor-pointer"
        >
          {loading ? "Saving & Syncing Vitals..." : "Confirm & Save Vitals"}
        </button>

        {/* Vitals History Log */}
        <div className="ayur-card p-6 space-y-4 bg-white shadow-md rounded-2xl border border-gray-200">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1b4332] uppercase tracking-wider">
            <History className="w-4 h-4 text-[#d4a373]" />
            <span>Session Vitals Log Timeline</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-700">
              <thead className="bg-slate-50 text-gray-500 uppercase text-[10px]">
                <tr>
                  <th className="p-3">Time</th>
                  <th className="p-3">Patient</th>
                  <th className="p-3">BP (Sys/Dia)</th>
                  <th className="p-3">Pulse</th>
                  <th className="p-3">Agni</th>
                  <th className="p-3">Sweda</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-mono">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-gray-500 font-sans">
                      No vitals logged yet.
                    </td>
                  </tr>
                ) : (
                  history.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="p-3 text-gray-500 whitespace-nowrap">
                        {log.date ? `${log.date} • ` : ""}
                        {log.time}
                      </td>
                      <td className="p-3 font-semibold text-[#1b4332] font-sans">
                        {log.patientName}
                        {log.recordedBy && (
                          <span className="block text-[10px] text-gray-500 font-normal">
                            By {log.recordedBy}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-emerald-700 font-bold">{log.bpSys}/{log.bpDia}</td>
                      <td className="p-3 text-rose-600 font-bold">{log.pulse} bpm</td>
                      <td className="p-3 text-[#1b4332] font-bold">{log.agniScore}/10</td>
                      <td className="p-3 text-[#2d6a4f] font-bold">{log.swedaLevel}</td>
                      <td className="p-3 font-sans">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          {log.encryptedSync === "SERVER" ? "Encrypted" : "Saved Locally"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}

function VitalCard({
  title,
  value,
  color,
  onIncrease,
  onDecrease,
  onChange,
}: {
  title: string;
  value: number;
  color: "rose" | "amber" | "emerald";
  onIncrease: () => void;
  onDecrease: () => void;
  onChange: (val: number) => void;
}) {
  const textColor = {
    rose: "text-rose-600",
    amber: "text-amber-700",
    emerald: "text-emerald-700",
  }[color];

  return (
    <div className="ayur-card p-5 space-y-3 bg-white shadow-md rounded-2xl border border-gray-200">
      <span className="text-xs font-bold uppercase tracking-wider text-gray-400 block">{title}</span>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onDecrease}
          className="w-12 h-12 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-800 text-lg font-bold transition-all active:scale-95 min-h-[48px] shadow-sm"
        >
          <Minus className="w-5 h-5 text-gray-700" />
        </button>

        <input
          type="number"
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className={`w-28 text-center bg-transparent font-mono text-3xl font-extrabold ${textColor} focus:outline-none`}
        />

        <button
          type="button"
          onClick={onIncrease}
          className="w-12 h-12 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-800 text-lg font-bold transition-all active:scale-95 min-h-[48px] shadow-sm"
        >
          <Plus className="w-5 h-5 text-gray-700" />
        </button>
      </div>
    </div>
  );
}
