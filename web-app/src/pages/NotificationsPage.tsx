import { useCallback, useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { emitStorageSync, useStorageSync } from "@/lib/useStorageSync";
import {
  STAFF_ALERTS_KEY,
  getAllSharedBookings,
  getDoctorAlertsKey,
  getDoctorApplications,
  getDoctorDisplayName,
  getManagerHospital,
  getManagerHospitalStorageKey,
  getPatientStorageKeys,
  isLegacySeedNotification,
  matchesHospitalScope,
} from "@/lib/patientBookingStore";
import {
  MessageSquare,
  MessageCircle,
  Send,
  Clock,
  Plus,
  Search,
  X,
  Zap,
  BellOff,
  Calendar,
  Stethoscope,
  User,
} from "lucide-react";

export interface NotificationLog {
  id: string;
  bookingId?: string;
  recipientName: string;
  phone: string;
  type: "PURVAKARMA_DIET" | "SESSION_REMINDER" | "PASCHATKARMA_DIET" | "CLINICAL_ALERT";
  messageText: string;
  dispatchTime: string;
  status: "DELIVERED" | "SENT" | "READ" | "PENDING";
  channel: "WHATSAPP" | "SMS" | "IN_APP";
  targetRole?: "PATIENT" | "DOCTOR";
  hospitalName?: string;
  bookedFor?: "SELF" | "OTHER";
  relationship?: string;
}

export default function NotificationsPage() {
  const { session } = useAuth();
  const isPatient = session?.role === "PATIENT";
  const isDoctor = session?.role === "VAIDYA";
  const isManager = session?.role === "ADMIN";
  const [managerHospital, setManagerHospitalState] = useState<string>(() =>
    getManagerHospital(session?.uid, session?.email)
  );
  const storageKey = isPatient && session
    ? getPatientStorageKeys(session.uid).notifications
    : STAFF_ALERTS_KEY;
  const doctorInboxKey = isDoctor && session
    ? getDoctorAlertsKey(session.email || session.uid)
    : "";

  const [targetRole, setTargetRole] = useState<"PATIENT" | "DOCTOR">("PATIENT");
  const [recipientName, setRecipientName] = useState(() => session?.fullName || "");
  const [phone, setPhone] = useState(() => session?.phone || "");
  const [alertType, setAlertType] = useState<NotificationLog["type"]>("SESSION_REMINDER");
  const [channel, setChannel] = useState<NotificationLog["channel"]>("WHATSAPP");
  const [customNotes, setCustomNotes] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "PATIENT" | "DOCTOR">("ALL");
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [selectedUpcomingBookingId, setSelectedUpcomingBookingId] = useState("");
  const [selectedDoctorKey, setSelectedDoctorKey] = useState("");

  // Patients available for targeting (scoped to hospital for Hospital Manager)
  const targetableBookings = useMemo(() => {
    const all = getAllSharedBookings().filter((b) => b.status !== "CANCELLED");
    return isManager ? all.filter((b) => matchesHospitalScope(b.hospitalName, managerHospital)) : all;
  }, [showDispatchModal, isManager, managerHospital]);

  // Registered doctors available for targeting
  const registeredDoctors = useMemo(() => {
    return getDoctorApplications().map((d) => ({
      key: (d.email || d.uid).toLowerCase().trim(),
      uid: d.uid,
      email: d.email,
      name: getDoctorDisplayName(d.fullName),
      phone: d.phone || "",
      specialization: d.specialization || "",
    }));
  }, [showDispatchModal]);

  const loadAlerts = useCallback(
    (hospitalScope?: string): NotificationLog[] => {
      let savedLogs: NotificationLog[] = [];
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            savedLogs = parsed.filter((l: NotificationLog) => !isLegacySeedNotification(l));
          }
        } catch {
          savedLogs = [];
        }
      }

      if (isDoctor && doctorInboxKey) {
        const docRaw = localStorage.getItem(doctorInboxKey);
        if (docRaw) {
          try {
            const docParsed = JSON.parse(docRaw);
            if (Array.isArray(docParsed)) {
              const ids = new Set(savedLogs.map((l) => l.id));
              for (const item of docParsed) {
                if (!ids.has(item.id)) savedLogs.unshift(item);
              }
            }
          } catch {
            // ignore malformed
          }
        }
        // Also check uid-based doctor inbox if different from email
        if (session?.uid) {
          const uidKey = getDoctorAlertsKey(session.uid);
          if (uidKey !== doctorInboxKey) {
            const uidRaw = localStorage.getItem(uidKey);
            if (uidRaw) {
              try {
                const uidParsed = JSON.parse(uidRaw);
                if (Array.isArray(uidParsed)) {
                  const ids = new Set(savedLogs.map((l) => l.id));
                  for (const item of uidParsed) {
                    if (!ids.has(item.id)) savedLogs.unshift(item);
                  }
                }
              } catch {
                // ignore malformed
              }
            }
          }
        }
      }

      if (!isPatient) {
        const existingBookingIds = new Set(savedLogs.map((l) => l.bookingId).filter(Boolean));
        const bookingAlerts: NotificationLog[] = getAllSharedBookings()
          .filter((b) => (hospitalScope ? matchesHospitalScope(b.hospitalName, hospitalScope) : true))
          .filter((b) => !existingBookingIds.has(b.id))
          .map((b) => ({
            id: `ALR-STF-${b.id}`,
            bookingId: b.id,
            recipientName: b.patientName,
            phone: b.contactPhone || "",
            type: "SESSION_REMINDER",
            channel: "IN_APP",
            targetRole: "PATIENT",
            hospitalName: b.hospitalName,
            messageText: `Booking synced: ${b.therapyName} for ${b.patientName} (Doctor: ${b.doctorName || "Assigned Vaidya"}) on ${b.date} at ${b.startTime} (${b.roomName}, ${b.therapistName}). Status: ${b.status}.`,
            dispatchTime: b.date,
            status: "DELIVERED",
            bookedFor: b.bookedFor,
            relationship: b.relationship,
          }));
        const merged = [...savedLogs, ...bookingAlerts];
        return hospitalScope
          ? merged.filter(
              (m) => !m.hospitalName || matchesHospitalScope(m.hospitalName, hospitalScope)
            )
          : merged;
      }

      return savedLogs;
    },
    [storageKey, isPatient, isDoctor, doctorInboxKey, session?.uid]
  );

  const [logs, setLogs] = useState<NotificationLog[]>(() =>
    loadAlerts(isManager ? managerHospital : undefined)
  );

  const syncAlerts = useCallback(() => {
    const hospital = isManager ? getManagerHospital(session?.uid, session?.email) : undefined;
    if (hospital) setManagerHospitalState(hospital);
    setLogs(loadAlerts(hospital));
  }, [isManager, session?.uid, session?.email, loadAlerts]);

  useStorageSync(
    [
      storageKey,
      STAFF_ALERTS_KEY,
      doctorInboxKey,
      "ayursutra_schedules",
      getManagerHospitalStorageKey(session?.uid || "", session?.email),
    ].filter(Boolean),
    syncAlerts
  );

  // Keep recipient defaults synced with current signed-in user
  useEffect(() => {
    if (!session) return;
    setRecipientName(session.fullName || "");
    setPhone(session.phone || "");
  }, [session?.fullName, session?.phone]);

  // Persist alerts for both patients and staff
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(logs));
  }, [storageKey, logs]);

  const deliveredCount = logs.filter((l) => l.status === "READ" || l.status === "DELIVERED").length;
  const deliveryRate = logs.length === 0 ? null : Math.round((deliveredCount / logs.length) * 100);

  const openDispatch = (role: "PATIENT" | "DOCTOR") => {
    setTargetRole(role);
    setSelectedUpcomingBookingId("");
    setSelectedDoctorKey("");
    setRecipientName(isPatient ? session?.fullName || "" : "");
    setPhone(isPatient ? session?.phone || "" : "");
    setAlertType(role === "DOCTOR" ? "CLINICAL_ALERT" : "SESSION_REMINDER");
    setCustomNotes("");
    setShowDispatchModal(true);
  };

  const handleDispatchAlert = (e: React.FormEvent) => {
    e.preventDefault();

    const effectiveRole: "PATIENT" | "DOCTOR" = isPatient ? "PATIENT" : targetRole;
    let text = "";
    if (effectiveRole === "DOCTOR") {
      if (alertType === "CLINICAL_ALERT") {
        text = `🩺 AyurSutra Doctor Clinical Alert: Urgent patient review or case update requested. ${customNotes}`;
      } else if (alertType === "SESSION_REMINDER") {
        text = `📅 AyurSutra Doctor Schedule Alert: Please review an upcoming appointment or suite assignment. ${customNotes}`;
      } else {
        text = `📋 AyurSutra Hospital Notice (Vaidya): ${customNotes || "Please check your clinical desk for updates."}`;
      }
    } else if (alertType === "PURVAKARMA_DIET") {
      text = `🔔 AyurSutra Snehapana Alert: Consume prescribed ghee at dawn on empty stomach with warm water. ${customNotes}`;
    } else if (alertType === "SESSION_REMINDER") {
      text = `🌿 AyurSutra Reminder: Panchakarma therapy session scheduled. Please report to your assigned treatment suite. ${customNotes}`;
    } else if (alertType === "PASCHATKARMA_DIET") {
      text = `🍲 AyurSutra Diet Care: Follow Samsarjana Krama dietary stage carefully to kindle digestive Agni. ${customNotes}`;
    } else {
      text = `⚠️ AyurSutra Clinical Alert: Vaidya consultation or vital sign inspection required. ${customNotes}`;
    }

    const selectedBooking =
      effectiveRole === "PATIENT" && selectedUpcomingBookingId
        ? targetableBookings.find((b) => b.id === selectedUpcomingBookingId)
        : undefined;
    const selectedDoctor =
      effectiveRole === "DOCTOR" && selectedDoctorKey && selectedDoctorKey !== "ALL_DOCTORS"
        ? registeredDoctors.find((d) => d.key === selectedDoctorKey)
        : undefined;

    const newLog: NotificationLog = {
      id: `ALR-${Date.now().toString().slice(-5)}`,
      bookingId: selectedBooking?.id,
      recipientName:
        recipientName.trim() ||
        (effectiveRole === "DOCTOR" ? "All Doctors (Broadcast)" : session?.fullName || "Patient"),
      phone: phone.trim() || (isPatient ? session?.phone || "" : ""),
      type: alertType,
      channel,
      targetRole: effectiveRole,
      hospitalName: isManager ? managerHospital : selectedBooking?.hospitalName,
      messageText: text.trim(),
      dispatchTime: "Just now",
      status: "SENT",
      bookedFor: selectedBooking?.bookedFor,
      relationship: selectedBooking?.relationship,
    };

    const nextLogs = [newLog, ...logs];
    setLogs(nextLogs);
    localStorage.setItem(storageKey, JSON.stringify(nextLogs));
    emitStorageSync(storageKey);

    // Sync PATIENT alert directly into the selected patient's own alert inbox
    if (!isPatient && effectiveRole === "PATIENT" && selectedBooking?.bookedByUid) {
      const patientAlertKey = getPatientStorageKeys(selectedBooking.bookedByUid).notifications;
      try {
        const existingRaw = localStorage.getItem(patientAlertKey);
        const existing = existingRaw ? JSON.parse(existingRaw) : [];
        const safeExisting = Array.isArray(existing) ? existing : [];
        localStorage.setItem(
          patientAlertKey,
          JSON.stringify([{ ...newLog, status: "DELIVERED" }, ...safeExisting])
        );
        emitStorageSync(patientAlertKey);
      } catch {
        // ignore storage error
      }
    }

    // Sync DOCTOR alert directly into the targeted doctor's inbox (or all registered doctors)
    if (!isPatient && effectiveRole === "DOCTOR") {
      const targets =
        selectedDoctorKey === "ALL_DOCTORS"
          ? registeredDoctors
          : selectedDoctor
          ? [selectedDoctor]
          : [];
      for (const doc of targets) {
        const docKey = getDoctorAlertsKey(doc.email || doc.uid);
        try {
          const existingRaw = localStorage.getItem(docKey);
          const existing = existingRaw ? JSON.parse(existingRaw) : [];
          const safeExisting = Array.isArray(existing) ? existing : [];
          localStorage.setItem(
            docKey,
            JSON.stringify([{ ...newLog, status: "DELIVERED" }, ...safeExisting])
          );
          emitStorageSync(docKey);
        } catch {
          // ignore storage error
        }
      }
    }

    setCustomNotes("");
    setSelectedUpcomingBookingId("");
    setSelectedDoctorKey("");
    setShowDispatchModal(false);
  };

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const matchType = typeFilter === "ALL" || log.type === typeFilter;
      const matchRole =
        isPatient || roleFilter === "ALL" || (log.targetRole || "PATIENT") === roleFilter;
      const matchSearch =
        !searchTerm.trim() ||
        log.recipientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.phone.includes(searchTerm) ||
        log.messageText.toLowerCase().includes(searchTerm.toLowerCase());
      return matchType && matchRole && matchSearch;
    });
  }, [logs, typeFilter, roleFilter, isPatient, searchTerm]);

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans selection:bg-[#d4a373]/30">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* ========================================================================= */}
        {/* TOP HEADER                                                                */}
        {/* ========================================================================= */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-black tracking-widest text-[#b45309] uppercase">
              <MessageSquare className="w-4 h-4 text-[#d4a373]" />
              <span>AyurSutra Twilio & WhatsApp Gateway • Clinical Alert Center</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#1b4332] tracking-tight">
              {isPatient ? "Your Alerts & Dietary Reminders" : "Patient Notifications & Dietary Alerts"}
            </h1>
            <p className="text-xs text-gray-600 font-medium">
              {isPatient
                ? "Synced directly with your account and booked therapy sessions."
                : "Automated Twilio WhatsApp reminders for Snehapana ghee intake, Samsarjana diet schedules, and therapy calls."}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {isPatient ? (
              <button
                type="button"
                onClick={() => openDispatch("PATIENT")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer border-2 border-[#1b4332]"
              >
                <Plus className="w-4 h-4 text-[#d4a373]" />
                <span>Send Self Reminder</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openDispatch("PATIENT")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-md transition-all cursor-pointer border-2 border-[#1b4332]"
                >
                  <User className="w-4 h-4 text-[#d4a373]" />
                  <span>Alert Patient</span>
                </button>
                <button
                  type="button"
                  onClick={() => openDispatch("DOCTOR")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#d4a373] hover:bg-[#c5925f] text-[#1b4332] text-xs font-black uppercase tracking-wider shadow-md transition-all cursor-pointer border-2 border-[#b45309]/40"
                >
                  <Stethoscope className="w-4 h-4 text-[#1b4332]" />
                  <span>Alert Doctor</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* KPI METRIC CARDS                                                          */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4.5 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center font-bold text-lg border border-emerald-200 shadow-inner">
              {logs.length}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-gray-500 uppercase truncate">Total Dispatches</p>
              <p className="text-sm font-serif font-black text-[#1b4332] truncate">All Channels</p>
            </div>
          </div>

          <div className="bg-white p-4.5 rounded-2xl border-2 border-emerald-500/20 shadow-xs flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center font-bold text-lg border border-emerald-200 shadow-inner">
              {deliveredCount}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-emerald-700 uppercase truncate">Delivered & Read</p>
              <p className="text-sm font-serif font-black text-[#1b4332] truncate">
                {deliveryRate === null ? "No Alerts Yet" : `${deliveryRate}% Delivery Rate`}
              </p>
            </div>
          </div>

          <div className="bg-white p-4.5 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200 shadow-inner">
              <MessageCircle className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-gray-500 uppercase truncate">Primary Channel</p>
              <p className="text-sm font-serif font-black text-[#1b4332] truncate">WhatsApp • Twilio API</p>
            </div>
          </div>

          <div className="bg-white p-4.5 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200 shadow-inner">
              <Zap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-amber-700 uppercase truncate">Dietary Reminders</p>
              <p className="text-sm font-serif font-black text-[#1b4332] truncate">Automated Triggers</p>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* FILTER & SEARCH BAR                                                       */}
        {/* ========================================================================= */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setTypeFilter("ALL")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border-2 shrink-0 ${
                typeFilter === "ALL"
                  ? "bg-[#1b4332] text-white border-[#1b4332]"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
              }`}
            >
              All Alerts ({logs.length})
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter("PURVAKARMA_DIET")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border-2 shrink-0 ${
                typeFilter === "PURVAKARMA_DIET"
                  ? "bg-[#1b4332] text-white border-[#1b4332]"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
              }`}
            >
              Snehapana Diet
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter("SESSION_REMINDER")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border-2 shrink-0 ${
                typeFilter === "SESSION_REMINDER"
                  ? "bg-[#1b4332] text-white border-[#1b4332]"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
              }`}
            >
              Session Calls
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter("PASCHATKARMA_DIET")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border-2 shrink-0 ${
                typeFilter === "PASCHATKARMA_DIET"
                  ? "bg-[#1b4332] text-white border-[#1b4332]"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
              }`}
            >
              Paschatkarma Diet
            </button>
            {!isPatient && (
              <div className="flex items-center gap-1.5 pl-2 ml-1 border-l border-gray-200 shrink-0">
                {(["ALL", "PATIENT", "DOCTOR"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer border ${
                      roleFilter === r
                        ? "bg-[#d4a373] text-[#1b4332] border-[#b45309]/40"
                        : "bg-white text-gray-600 border-gray-200 hover:border-[#1b4332]/40"
                    }`}
                  >
                    {r === "ALL" ? "All Recipients" : r === "PATIENT" ? "Patients" : "Doctors"}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search patient, phone, text..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none w-full sm:w-56 font-medium"
            />
          </div>
        </div>

        {/* ========================================================================= */}
        {/* NOTIFICATIONS LOGS LIST                                                   */}
        {/* ========================================================================= */}
        <div className="space-y-3">
          {filteredLogs.length === 0 ? (
            <div className="bg-white p-12 rounded-3xl border-2 border-[#1b4332]/15 text-center space-y-4 shadow-sm">
              <div className="w-16 h-16 rounded-full bg-[#faf6f1] text-[#1b4332] flex items-center justify-center mx-auto border-2 border-[#1b4332]/15">
                <BellOff className="w-8 h-8 text-gray-400" />
              </div>
              <div className="space-y-1">
                <h3 className="font-serif font-bold text-lg text-[#1b4332]">No Alerts Yet</h3>
                <p className="text-xs text-gray-500 max-w-md mx-auto">
                  {isPatient
                    ? "Your alerts stay empty until you book a therapy session or receive a clinical reminder."
                    : "No notifications match your current filter."}
                </p>
              </div>
              {isPatient && (
                <Link
                  to="/schedule"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1b4332] text-white text-xs font-bold rounded-xl shadow-md"
                >
                  <Calendar className="w-4 h-4 text-[#d4a373]" />
                  <span>Book a Therapy Session</span>
                </Link>
              )}
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className="bg-white p-5 rounded-3xl border-2 border-[#1b4332]/15 shadow-xs hover:border-[#1b4332]/30 transition-all space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-2.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-[10px] font-mono font-black px-2.5 py-0.5 rounded-full bg-[#1b4332] text-white">
                      {log.channel}
                    </span>
                    {!isPatient && (
                      <span
                        className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase ${
                          log.targetRole === "DOCTOR"
                            ? "bg-amber-100 text-amber-900 border border-amber-300"
                            : "bg-sky-50 text-sky-900 border border-sky-200"
                        }`}
                      >
                        {log.targetRole === "DOCTOR" ? "To Doctor" : "To Patient"}
                      </span>
                    )}
                    <h4 className="font-serif font-bold text-base text-[#1b4332]">
                      {log.recipientName}
                    </h4>
                    <span className="text-xs text-gray-500 font-mono font-medium">
                      ({log.phone || "No phone provided"})
                    </span>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase">
                      {log.type}
                    </span>
                    {log.bookedFor === "OTHER" && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                        Booked for {log.recipientName}{log.relationship ? ` (${log.relationship})` : ""}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                    <span>{log.dispatchTime}</span>
                    <span className="px-2 py-0.5 rounded font-black text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {log.status}
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10 text-xs text-gray-800 leading-relaxed font-medium">
                  {log.messageText}
                </div>
              </div>
            ))
          )}
        </div>
      </main>

      {/* ========================================================================= */}
      {/* DISPATCH MODAL                                                            */}
      {/* ========================================================================= */}
      {showDispatchModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2 text-[#1b4332]">
                <Send className="w-5 h-5 text-[#d4a373]" />
                <h2 className="font-serif font-bold text-xl text-[#1b4332]">
                  {isPatient
                    ? "Send Personal Reminder"
                    : targetRole === "DOCTOR"
                    ? "Send Alert to Doctor (Vaidya)"
                    : "Send Alert to Patient"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowDispatchModal(false)}
                className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleDispatchAlert} className="space-y-4 text-xs">
              {!isPatient && (
                <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#faf6f1] border border-[#1b4332]/20">
                  <button
                    type="button"
                    onClick={() => {
                      setTargetRole("PATIENT");
                      setAlertType("SESSION_REMINDER");
                      setSelectedDoctorKey("");
                    }}
                    className={`py-2 px-3 rounded-xl font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      targetRole === "PATIENT"
                        ? "bg-[#1b4332] text-white shadow-xs"
                        : "text-gray-600 hover:text-[#1b4332]"
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Send to Patient</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTargetRole("DOCTOR");
                      setAlertType("CLINICAL_ALERT");
                      setSelectedUpcomingBookingId("");
                    }}
                    className={`py-2 px-3 rounded-xl font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      targetRole === "DOCTOR"
                        ? "bg-[#d4a373] text-[#1b4332] shadow-xs"
                        : "text-gray-600 hover:text-[#1b4332]"
                    }`}
                  >
                    <Stethoscope className="w-3.5 h-3.5" />
                    <span>Send to Doctor</span>
                  </button>
                </div>
              )}

              {!isPatient && targetRole === "PATIENT" && (
                <div className="p-3.5 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/15 space-y-2">
                  <label className="block font-bold text-[#1b4332]">
                    Select Booked Patient (Syncs Directly to Patient Portal)
                  </label>
                  {targetableBookings.length === 0 ? (
                    <p className="text-[11px] text-gray-500">
                      No booked patients yet. You can still enter a patient recipient below.
                    </p>
                  ) : (
                    <select
                      value={selectedUpcomingBookingId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setSelectedUpcomingBookingId(id);
                        const match = targetableBookings.find((b) => b.id === id);
                        if (match) {
                          setRecipientName(match.patientName);
                          setPhone(match.contactPhone || "");
                        }
                      }}
                      className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-bold text-[#1b4332] bg-white"
                    >
                      <option value="">-- Choose a patient --</option>
                      {targetableBookings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.patientName} — {b.therapyName} ({b.date} • {b.startTime})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {!isPatient && targetRole === "DOCTOR" && (
                <div className="p-3.5 bg-amber-50/70 rounded-2xl border border-amber-200 space-y-2">
                  <label className="block font-bold text-[#1b4332]">
                    Select Doctor / Vaidya (Syncs Directly to Doctor Alert Inbox)
                  </label>
                  <select
                    value={selectedDoctorKey}
                    onChange={(e) => {
                      const key = e.target.value;
                      setSelectedDoctorKey(key);
                      if (key === "ALL_DOCTORS") {
                        setRecipientName("All Registered Doctors");
                        setPhone("");
                      } else {
                        const doc = registeredDoctors.find((d) => d.key === key);
                        if (doc) {
                          setRecipientName(doc.name);
                          setPhone(doc.phone);
                        }
                      }
                    }}
                    className="w-full px-3.5 py-2.5 border-2 border-amber-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-bold text-[#1b4332] bg-white"
                  >
                    <option value="">-- Choose a doctor --</option>
                    <option value="ALL_DOCTORS">All Registered Doctors (Broadcast)</option>
                    {registeredDoctors.map((doc) => (
                      <option key={doc.key} value={doc.key}>
                        {doc.name}{doc.specialization ? ` — ${doc.specialization}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Recipient Name *</label>
                  <input
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Enter recipient name"
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={session?.phone ? session.phone : "Enter mobile number"}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Alert Category</label>
                  <select
                    value={alertType}
                    onChange={(e) => setAlertType(e.target.value as NotificationLog["type"])}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                  >
                    <option value="PURVAKARMA_DIET">Purvakarma Snehapana Diet</option>
                    <option value="SESSION_REMINDER">Session & Suite Reminder</option>
                    <option value="PASCHATKARMA_DIET">Paschatkarma Samsarjana Diet</option>
                    <option value="CLINICAL_ALERT">Clinical Urgent Alert</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Delivery Channel</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as NotificationLog["channel"])}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                  >
                    <option value="WHATSAPP">Twilio WhatsApp</option>
                    <option value="SMS">Direct SMS</option>
                    <option value="IN_APP">In-App Notification</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Custom Details / Specific Instructions</label>
                <textarea
                  rows={3}
                  placeholder="e.g. Please take 45ml Mahatriphala Ghrita with warm water only..."
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl text-gray-900 font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowDispatchModal(false)}
                  className="px-5 py-2.5 rounded-xl border-2 border-gray-200 text-gray-700 font-bold hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white font-extrabold shadow-lg cursor-pointer flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" /> Dispatch Alert Now
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
