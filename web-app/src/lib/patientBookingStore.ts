import type { AuthSession, DoctorApplication, DoctorProfile } from "@/lib/types";
import { api } from "@/lib/api-client";
import { emitStorageSync } from "@/lib/useStorageSync";

export interface PatientBookingInput {
  id: string;
  date: string;
  patientName: string;
  patientGender: "MALE" | "FEMALE";
  patientAge?: number;
  contactPhone: string;
  therapyName: string;
  roomName: string;
  droniId: string;
  therapistName: string;
  therapistGender: "MALE" | "FEMALE";
  startTime: string;
  durationMins: number;
  sanitationMins: number;
  status: "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  notes?: string;
  bookedFor?: "SELF" | "OTHER";
  bookedByUid?: string;
  bookedByName?: string;
  relationship?: string;
  paymentMethod?: "ONLINE" | "PAY_ON_VISIT";
  paymentStatus?: "PAID" | "PENDING_ON_VISIT";
}

export interface PatientBillingItem {
  id: string;
  bookingId: string;
  date: string;
  therapyName: string;
  suiteName: string;
  durationMins: number;
  therapistName: string;
  unitFee: number;
  patientName?: string;
  bookedFor?: "SELF" | "OTHER";
  relationship?: string;
  paymentMethod?: "ONLINE" | "PAY_ON_VISIT";
  paymentStatus?: "PAID" | "PENDING_ON_VISIT";
}

export interface TherapyMeta {
  fee: number;
  category: "PURVAKARMA" | "PRADHANAKARMA" | "PASCHATKARMA";
  formulation: string;
  instructions: string;
  dietRestrictions: string;
}

export const THERAPY_META: Record<string, TherapyMeta> = {
  "Shirodhara (Taila Dhara)": {
    fee: 2200,
    category: "PRADHANAKARMA",
    formulation: "Ksheerabala 101 Taila (Warm 38°C)",
    instructions: "Relax supine on the Shirodhara Droni during the continuous rhythmic oil stream. Avoid screen time for 2 hours afterward.",
    dietRestrictions: "Warm, light satvic meals; avoid cold drinks and direct breeze.",
  },
  "Abhyanga & Swedana (Purvakarma)": {
    fee: 1800,
    category: "PURVAKARMA",
    formulation: "Dhanwantharam 101 Taila & Dashamoola Steam",
    instructions: "Arrive 10 minutes early for pulse check. Full-body warm oil massage followed by herbal steam.",
    dietRestrictions: "Sip warm water; take light khichdi or soup after bathing.",
  },
  "Kashaya Basti (Pradhanakarma)": {
    fee: 2800,
    category: "PRADHANAKARMA",
    formulation: "Dashamoola Kashayam, Dhanwantharam Taila, Honey & Saindhava",
    instructions: "Fast or take a very light meal prior as advised by your Vaidya. Rest calmly after the session.",
    dietRestrictions: "Avoid heavy, oily, spicy, and raw foods for 24 hours.",
  },
  "Nasya Karma & Mukha Abhyanga": {
    fee: 1400,
    category: "PRADHANAKARMA",
    formulation: "Anu Thailam / Ksheerabala 101",
    instructions: "Facial oleation and mild steam followed by nasal drop instillation. Keep head warm afterward.",
    dietRestrictions: "Warm fluids only; avoid cold water head wash and dusty environments.",
  },
  "Vamana Karma (Emesis Protocol)": {
    fee: 4500,
    category: "PRADHANAKARMA",
    formulation: "Madanaphala, Yashtimadhu Decoction & Warm Saindhava Water",
    instructions: "Morning clinical procedure conducted strictly under Vaidya supervision.",
    dietRestrictions: "Follow Samsarjana Krama graduated diet (Peya → Vilepi → Yusha).",
  },
  "Takradhara (Cooling Buttermilk)": {
    fee: 2100,
    category: "PRADHANAKARMA",
    formulation: "Medicated Buttermilk with Amalaki & Musta",
    instructions: "Cooling rhythmic stream across the forehead to pacify Pitta and ease mental stress.",
    dietRestrictions: "Avoid sour, spicy, and fermented foods for the rest of the day.",
  },
  "Udvartana (Dry Herbal Scrub)": {
    fee: 1600,
    category: "PURVAKARMA",
    formulation: "Kolakulathadi Churna & Triphala Herbal Powder",
    instructions: "Invigorating upward herbal powder massage to stimulate circulation and lymphatic drainage.",
    dietRestrictions: "Warm ginger water and light vegetarian lunch.",
  },
  "Janu / Kati Basti (Local Pool)": {
    fee: 1700,
    category: "PURVAKARMA",
    formulation: "Mahanarayana & Sahacharadi Taila",
    instructions: "Warm medicated oil retained locally over the knee or lumbar region inside an herbal dough ring.",
    dietRestrictions: "Keep the treated joint warm; avoid heavy lifting and cold exposure.",
  },
};

const DEFAULT_THERAPY_META: TherapyMeta = {
  fee: 1800,
  category: "PURVAKARMA",
  formulation: "As prescribed by attending Vaidya",
  instructions: "Arrive 10 minutes prior to your scheduled time for vital checks.",
  dietRestrictions: "Warm, light satvic meal recommended.",
};

export function getPatientStorageKeys(uid: string) {
  const safe = uid || "default";
  return {
    schedules: `ayursutra_schedules_patient_${safe}`,
    historyLogs: `ayursutra_session_logs_${safe}`,
    careTasks: `ayursutra_care_tasks_${safe}`,
    billing: `ayursutra_patient_billing_${safe}`,
    notifications: `ayursutra_notifications_${safe}`,
    profile: `ayursutra_patient_profile_${safe}`,
  };
}

function readArray<T>(key: string): T[] {
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatTime12Hour(time24: string): string {
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time24;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function isLegacyOrUncompletedPatientLog(log: any): boolean {
  if (!log || typeof log !== "object") return true;
  if (log.id === "LOG-101" || log.id === "LOG-102") return true;
  if (typeof log.outcome === "string" && log.outcome.startsWith("Scheduled for ")) return true;
  if (log.vitals?.bp === "Pending" && log.vitals?.pulse === "Pending") return true;
  return false;
}

export function syncPatientBookingToModules(session: AuthSession, booking: PatientBookingInput) {
  const keys = getPatientStorageKeys(session.uid);
  const meta = THERAPY_META[booking.therapyName] || DEFAULT_THERAPY_META;

  const enrichedBooking: PatientBookingInput = {
    ...booking,
    bookedFor: booking.bookedFor || "SELF",
    bookedByUid: session.uid,
    bookedByName: session.fullName,
  };

  // 1. Sync to shared doctor schedule store so doctors see patient bookings in their chart
  const doctorSchedules = readArray<PatientBookingInput>("ayursutra_schedules");
  const updatedDoctorSchedules = [
    enrichedBooking,
    ...doctorSchedules.filter((item) => item.id !== booking.id),
  ];
  localStorage.setItem("ayursutra_schedules", JSON.stringify(updatedDoctorSchedules));
  emitStorageSync("ayursutra_schedules");

  // Non-blocking sync to backend API (MongoDB / server memory fallback)
  void api
    .createSchedule({
      id: enrichedBooking.id,
      patient_name: enrichedBooking.patientName,
      patient_gender: enrichedBooking.patientGender,
      patient_age: enrichedBooking.patientAge ?? null,
      contact_phone: enrichedBooking.contactPhone || "",
      therapy_name: enrichedBooking.therapyName,
      room_name: enrichedBooking.roomName,
      droni_id: enrichedBooking.droniId,
      therapist_name: enrichedBooking.therapistName,
      therapist_gender: enrichedBooking.therapistGender,
      start_time: enrichedBooking.startTime,
      date: enrichedBooking.date,
      duration_mins: enrichedBooking.durationMins,
      sanitation_mins: enrichedBooking.sanitationMins,
      notes: enrichedBooking.notes || null,
      booked_for: enrichedBooking.bookedFor || "SELF",
      booked_by_uid: enrichedBooking.bookedByUid || null,
      booked_by_name: enrichedBooking.bookedByName || null,
      relationship: enrichedBooking.relationship || null,
      payment_method: enrichedBooking.paymentMethod || "PAY_ON_VISIT",
      payment_status: enrichedBooking.paymentStatus || "PENDING_ON_VISIT",
    })
    .catch(() => {
      // Offline / standalone fallback remains intact in localStorage
    });

  // NOTE: Do NOT add uncompleted bookings to Therapy History here.
  // Therapy History is populated ONLY once the booked session is actually marked COMPLETED.

  // 2. Sync to Treatment Care (ayursutra_care_tasks_${uid})
  const existingTasks = readArray<any>(keys.careTasks);
  const hour = Number(booking.startTime.split(":")[0]);
  const timeOfDay = hour < 12 ? "MORNING" : hour < 17 ? "AFTERNOON" : "EVENING";
  const forLabel =
    enrichedBooking.bookedFor === "OTHER"
      ? `For: ${booking.patientName}${booking.relationship ? ` (${booking.relationship})` : ""}`
      : `For: ${booking.patientName}`;

  const newTask = {
    id: `TK-${booking.id}`,
    bookingId: booking.id,
    phase: meta.category,
    dayNumber: existingTasks.length + 1,
    timeOfDay,
    timeStr: formatTime12Hour(booking.startTime),
    title: booking.therapyName,
    formulation: meta.formulation,
    dosage: `${booking.durationMins} mins session`,
    anupana: booking.roomName,
    instructions: meta.instructions,
    dietRestrictions: meta.dietRestrictions,
    prescribedBy: `Therapist: ${booking.therapistName} • ${forLabel}`,
    completed: false,
    notes: booking.notes || `Scheduled for ${booking.date}`,
    patientName: booking.patientName,
    bookedFor: enrichedBooking.bookedFor,
    relationship: booking.relationship,
  };
  localStorage.setItem(
    keys.careTasks,
    JSON.stringify([newTask, ...existingTasks.filter((t: any) => t.bookingId !== booking.id)])
  );

  // 3. Sync to Billing (ayursutra_patient_billing_${uid})
  const existingBilling = readArray<PatientBillingItem>(keys.billing);
  const newBillingItem: PatientBillingItem = {
    id: `BILL-${booking.id}`,
    bookingId: booking.id,
    date: booking.date,
    therapyName: booking.therapyName,
    suiteName: booking.roomName,
    durationMins: booking.durationMins,
    therapistName: booking.therapistName,
    unitFee: meta.fee,
    patientName: booking.patientName,
    bookedFor: enrichedBooking.bookedFor,
    relationship: booking.relationship,
    paymentMethod: booking.paymentMethod || "PAY_ON_VISIT",
    paymentStatus: booking.paymentStatus || "PENDING_ON_VISIT",
  };
  localStorage.setItem(
    keys.billing,
    JSON.stringify([newBillingItem, ...existingBilling.filter((b) => b.bookingId !== booking.id)])
  );

  // 4. Sync to Alerts / Notifications (ayursutra_notifications_${uid})
  const existingAlerts = readArray<any>(keys.notifications);
  const forOtherSuffix =
    enrichedBooking.bookedFor === "OTHER"
      ? ` (Booked for ${booking.patientName}${booking.relationship ? `, ${booking.relationship}` : ""})`
      : "";
  const newAlert = {
    id: `ALR-${booking.id}`,
    bookingId: booking.id,
    recipientName: booking.patientName,
    phone: booking.contactPhone || session.phone || "",
    type: "SESSION_REMINDER",
    channel: "IN_APP",
    messageText: `Booking confirmed: ${booking.therapyName} on ${booking.date} at ${formatTime12Hour(booking.startTime)} in ${booking.roomName} with ${booking.therapistName}${forOtherSuffix}. Diet note: ${meta.dietRestrictions}`,
    dispatchTime: "Just now",
    status: "DELIVERED",
    bookedFor: enrichedBooking.bookedFor,
    relationship: booking.relationship,
  };
  localStorage.setItem(
    keys.notifications,
    JSON.stringify([newAlert, ...existingAlerts.filter((a: any) => a.bookingId !== booking.id)])
  );
  emitStorageSync(keys.schedules);
  emitStorageSync(keys.careTasks);
  emitStorageSync(keys.billing);
  emitStorageSync(keys.notifications);
}

/**
 * Adds a booked therapy session to the patient's Therapy History ONLY once it has been completed.
 */
export function recordCompletedBookingInHistory(booking: PatientBookingInput) {
  const ownerUid = booking.bookedByUid;
  if (!ownerUid) return;

  const keys = getPatientStorageKeys(ownerUid);
  const meta = THERAPY_META[booking.therapyName] || DEFAULT_THERAPY_META;

  // Update the patient's own booking status too
  const patientSchedules = readArray<PatientBookingInput>(keys.schedules);
  if (patientSchedules.some((b) => b.id === booking.id)) {
    localStorage.setItem(
      keys.schedules,
      JSON.stringify(
        patientSchedules.map((b) =>
          b.id === booking.id ? { ...b, status: "COMPLETED" } : b
        )
      )
    );
  }

  // Mark linked care task as completed
  const existingTasks = readArray<any>(keys.careTasks);
  if (existingTasks.some((t: any) => t.bookingId === booking.id)) {
    localStorage.setItem(
      keys.careTasks,
      JSON.stringify(
        existingTasks.map((t: any) =>
          t.bookingId === booking.id ? { ...t, completed: true } : t
        )
      )
    );
  }

  // Append completed session into Therapy History (avoiding duplicates)
  const existingLogs = readArray<any>(keys.historyLogs).filter(
    (l: any) => !isLegacyOrUncompletedPatientLog(l) && l.bookingId !== booking.id
  );
  const completedLog = {
    id: `LOG-${booking.id}`,
    bookingId: booking.id,
    date: booking.date || new Date().toISOString().split("T")[0],
    sessionNumber: existingLogs.length + 1,
    therapyName: booking.therapyName,
    category: meta.category,
    therapist: booking.therapistName,
    prescribedVaidya: booking.bookedByName ? `Booked by ${booking.bookedByName}` : "AyurSutra Clinical Desk",
    formulation: meta.formulation,
    durationMins: booking.durationMins,
    vitals: { bp: "Recorded", pulse: "Recorded" },
    outcome: `Completed on ${booking.date || new Date().toISOString().split("T")[0]} at ${booking.startTime} (${booking.roomName}).`,
    notes: booking.notes || "",
    patientName: booking.patientName,
    bookedFor: booking.bookedFor || "SELF",
    relationship: booking.relationship,
  };
  localStorage.setItem(keys.historyLogs, JSON.stringify([completedLog, ...existingLogs]));

  // Add completion notification for the patient
  const existingAlerts = readArray<any>(keys.notifications);
  const completionAlert = {
    id: `ALR-DONE-${booking.id}`,
    bookingId: booking.id,
    recipientName: booking.patientName,
    phone: booking.contactPhone || "",
    type: "PASCHATKARMA_DIET",
    channel: "IN_APP",
    messageText: `Session completed: ${booking.therapyName} for ${booking.patientName} is now logged in your Therapy History. Post-therapy guidance: ${meta.dietRestrictions}`,
    dispatchTime: "Just now",
    status: "DELIVERED",
    bookedFor: booking.bookedFor || "SELF",
    relationship: booking.relationship,
  };
  localStorage.setItem(
    keys.notifications,
    JSON.stringify([completionAlert, ...existingAlerts.filter((a: any) => a.id !== completionAlert.id)])
  );
}

export function syncBookingStatusToPatient(booking: PatientBookingInput, newStatus: PatientBookingInput["status"]) {
  void api.updateScheduleStatus(booking.id, newStatus).catch(() => {
    // Offline fallback stays intact
  });

  const ownerUid = booking.bookedByUid;
  if (!ownerUid) return;

  if (newStatus === "COMPLETED") {
    recordCompletedBookingInHistory({ ...booking, status: "COMPLETED" });
    emitStorageSync("ayursutra_schedules");
    return;
  }

  const keys = getPatientStorageKeys(ownerUid);
  const patientSchedules = readArray<PatientBookingInput>(keys.schedules);
  if (patientSchedules.some((b) => b.id === booking.id)) {
    localStorage.setItem(
      keys.schedules,
      JSON.stringify(
        patientSchedules.map((b) =>
          b.id === booking.id ? { ...b, status: newStatus } : b
        )
      )
    );
    emitStorageSync(keys.schedules);
  }
  emitStorageSync("ayursutra_schedules");
}

export function removePatientBookingFromModules(uid: string, bookingId: string) {
  const keys = getPatientStorageKeys(uid);

  const doctorSchedules = readArray<PatientBookingInput>("ayursutra_schedules");
  localStorage.setItem(
    "ayursutra_schedules",
    JSON.stringify(doctorSchedules.filter((item) => item.id !== bookingId))
  );

  const existingLogs = readArray<any>(keys.historyLogs);
  localStorage.setItem(
    keys.historyLogs,
    JSON.stringify(existingLogs.filter((l: any) => l.bookingId !== bookingId))
  );

  const existingTasks = readArray<any>(keys.careTasks);
  localStorage.setItem(
    keys.careTasks,
    JSON.stringify(existingTasks.filter((t: any) => t.bookingId !== bookingId))
  );

  const existingBilling = readArray<PatientBillingItem>(keys.billing);
  localStorage.setItem(
    keys.billing,
    JSON.stringify(existingBilling.filter((b) => b.bookingId !== bookingId))
  );

  const existingAlerts = readArray<any>(keys.notifications);
  localStorage.setItem(
    keys.notifications,
    JSON.stringify(existingAlerts.filter((a: any) => a.bookingId !== bookingId))
  );

  emitStorageSync("ayursutra_schedules");
  emitStorageSync(keys.schedules);
  emitStorageSync(keys.careTasks);
  emitStorageSync(keys.billing);
  emitStorageSync(keys.notifications);

  void api.deleteSchedule(bookingId).catch(() => {
    // Offline fallback stays intact
  });
}

export function updatePatientBookingPayment(
  uid: string,
  bookingId: string,
  paymentMethod: "ONLINE" | "PAY_ON_VISIT",
  paymentStatus: "PAID" | "PENDING_ON_VISIT",
  bookingSummary?: { therapyName: string; patientName: string; phone: string; totalAmount: number }
) {
  const keys = getPatientStorageKeys(uid);

  const patientSchedules = readArray<PatientBookingInput>(keys.schedules);
  localStorage.setItem(
    keys.schedules,
    JSON.stringify(
      patientSchedules.map((b) =>
        b.id === bookingId ? { ...b, paymentMethod, paymentStatus } : b
      )
    )
  );

  const doctorSchedules = readArray<PatientBookingInput>("ayursutra_schedules");
  localStorage.setItem(
    "ayursutra_schedules",
    JSON.stringify(
      doctorSchedules.map((b) =>
        b.id === bookingId ? { ...b, paymentMethod, paymentStatus } : b
      )
    )
  );

  const existingBilling = readArray<PatientBillingItem>(keys.billing);
  localStorage.setItem(
    keys.billing,
    JSON.stringify(
      existingBilling.map((item) =>
        item.bookingId === bookingId ? { ...item, paymentMethod, paymentStatus } : item
      )
    )
  );

  if (bookingSummary) {
    const existingAlerts = readArray<any>(keys.notifications);
    const paymentAlert = {
      id: `ALR-PAY-${bookingId}`,
      bookingId,
      recipientName: bookingSummary.patientName,
      phone: bookingSummary.phone || "",
      type: "SESSION_REMINDER",
      channel: "IN_APP",
      messageText:
        paymentStatus === "PAID"
          ? `Payment received online (₹${bookingSummary.totalAmount.toLocaleString()} incl. GST) for ${bookingSummary.therapyName}. Receipt recorded in Billing.`
          : `Payment mode selected: Pay on Visit (₹${bookingSummary.totalAmount.toLocaleString()} incl. GST) for ${bookingSummary.therapyName}. Please pay at the reception desk upon arrival.`,
      dispatchTime: "Just now",
      status: "DELIVERED",
    };
    localStorage.setItem(
      keys.notifications,
      JSON.stringify([paymentAlert, ...existingAlerts.filter((a: any) => a.id !== paymentAlert.id)])
    );
  }

  emitStorageSync("ayursutra_schedules");
  emitStorageSync(keys.schedules);
  emitStorageSync(keys.billing);
  emitStorageSync(keys.notifications);

  void api.updateSchedulePayment(bookingId, paymentMethod, paymentStatus).catch(() => {
    // Offline fallback stays intact
  });
}

/* ========================================================================== */
/* Shared Doctor / Staff Sync Helpers (Zero Hardcoded Mock Patients)          */
/* ========================================================================== */

const LEGACY_APPOINTMENT_IDS = new Set(["APT-101", "APT-102"]);
const LEGACY_NOTIFICATION_IDS = new Set(["TW-801", "TW-802", "TW-803", "TW-804"]);

export function getDoctorDisplayName(fullName?: string): string {
  const cleaned = (fullName || "").trim();
  if (!cleaned) return "Attending Vaidya";
  return /^dr\.?\s/i.test(cleaned) ? cleaned : `Dr. ${cleaned}`;
}

export function isLegacySeedAppointment(item: any): boolean {
  if (!item || typeof item !== "object") return true;
  if (LEGACY_APPOINTMENT_IDS.has(item.id)) return true;
  if (
    (item.patientName === "Aarav Sharma" && item.contactPhone === "+91 98765 43210") ||
    (item.patientName === "Priya Patel" && item.contactPhone === "+91 98234 56789")
  ) {
    return !item.bookedByUid;
  }
  return false;
}

export function isLegacySeedNotification(item: any): boolean {
  if (!item || typeof item !== "object") return true;
  return LEGACY_NOTIFICATION_IDS.has(item.id);
}

export function getAllSharedBookings(): PatientBookingInput[] {
  return readArray<PatientBookingInput>("ayursutra_schedules").filter(
    (b) => !isLegacySeedAppointment(b)
  );
}

export interface VisitingPatientSummary {
  patientKey: string;
  patientId: string;
  patientName: string;
  gender: string;
  age?: number;
  contactPhone: string;
  ownerUid?: string;
  bookedFor?: "SELF" | "OTHER";
  relationship?: string;
  bookings: PatientBookingInput[];
  latestBooking: PatientBookingInput;
  assignedTherapist: string;
  status: PatientBookingInput["status"];
}

export function getVisitingPatients(): VisitingPatientSummary[] {
  const bookings = getAllSharedBookings();
  const map = new Map<string, VisitingPatientSummary>();

  for (const b of bookings) {
    const key = `${(b.patientName || "patient").trim().toLowerCase()}__${(b.contactPhone || b.bookedByUid || b.id).trim().toLowerCase()}`;
    const existing = map.get(key);
    if (existing) {
      existing.bookings.push(b);
      if (!existing.age && b.patientAge) existing.age = b.patientAge;
      if (!existing.contactPhone && b.contactPhone) existing.contactPhone = b.contactPhone;
      if (!existing.ownerUid && b.bookedByUid) existing.ownerUid = b.bookedByUid;
    } else {
      const idSuffix = (b.id || "").replace(/\D/g, "").slice(-4) || String(map.size + 1).padStart(3, "0");
      map.set(key, {
        patientKey: key,
        patientId: b.bookedByUid ? `PAT-${b.bookedByUid.slice(-4).toUpperCase()}` : `PAT-${idSuffix}`,
        patientName: b.patientName,
        gender: b.patientGender === "FEMALE" ? "Female" : "Male",
        age: b.patientAge,
        contactPhone: b.contactPhone || "",
        ownerUid: b.bookedByUid,
        bookedFor: b.bookedFor,
        relationship: b.relationship,
        bookings: [b],
        latestBooking: b,
        assignedTherapist: b.therapistName,
        status: b.status,
      });
    }
  }

  return Array.from(map.values());
}

export function syncDoctorTaskToPatient(
  ownerUid: string | undefined,
  task: any
) {
  if (!ownerUid) return;
  const keys = getPatientStorageKeys(ownerUid);
  const existingTasks = readArray<any>(keys.careTasks);
  localStorage.setItem(
    keys.careTasks,
    JSON.stringify([task, ...existingTasks.filter((t: any) => t.id !== task.id)])
  );
}

export function syncDoctorTaskToggleToPatient(
  ownerUid: string | undefined,
  taskId: string,
  completed: boolean,
  bookingId?: string
) {
  if (!ownerUid) return;
  const keys = getPatientStorageKeys(ownerUid);
  const existingTasks = readArray<any>(keys.careTasks);
  if (existingTasks.length === 0) return;
  const updated = existingTasks.map((t: any) =>
    t.id === taskId || (bookingId && t.bookingId === bookingId)
      ? { ...t, completed }
      : t
  );
  localStorage.setItem(keys.careTasks, JSON.stringify(updated));
}

export function getPatientPrakritiIfAvailable(ownerUid?: string): {
  prakriti?: string;
  vikriti?: string;
  chiefComplaint?: string;
  allergies?: string;
} {
  if (!ownerUid) return {};
  const keys = getPatientStorageKeys(ownerUid);
  const raw = localStorage.getItem(keys.profile);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return {
      prakriti: parsed?.prakriti || undefined,
      vikriti: parsed?.vikriti || undefined,
      chiefComplaint: parsed?.chiefComplaint || undefined,
      allergies: parsed?.allergies || undefined,
    };
  } catch {
    return {};
  }
}

export function readStorageRecord<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/* ========================================================================== */
/* Doctor Verification Registry (Shared Local + Backend Sync)                 */
/* ========================================================================== */

export const DOCTOR_APPLICATIONS_KEY = "ayursutra_doctor_applications";

export function getDoctorProfileStorageKey(uid: string, email?: string) {
  return `ayursutra_doctor_profile_${(email || uid).toLowerCase().trim()}`;
}

export function getDoctorApplications(): DoctorApplication[] {
  return readArray<DoctorApplication>(DOCTOR_APPLICATIONS_KEY);
}

export function mapApiDoctorApplication(raw: any): DoctorApplication {
  return {
    uid: raw.uid,
    fullName: raw.full_name || raw.fullName || "Doctor",
    email: raw.email || "",
    phone: raw.phone || "",
    age: Number(raw.age) || 30,
    gender: raw.gender || "",
    qualification: raw.qualification || "",
    specialization: raw.specialization || "",
    experienceYears: Number(raw.experience_years ?? raw.experienceYears ?? 0),
    registrationNumber: raw.registration_number || raw.registrationNumber || "",
    issuingCouncil: raw.issuing_council || raw.issuingCouncil || "",
    clinicName: raw.clinic_name || raw.clinicName || undefined,
    proofFileName: raw.proof_file_name || raw.proofFileName || "",
    proofFileType: raw.proof_file_type || raw.proofFileType || "",
    proofFileSize: Number(raw.proof_file_size ?? raw.proofFileSize ?? 0),
    proofDataUrl: raw.proof_data_url || raw.proofDataUrl || "",
    submittedAt: raw.submitted_at || raw.submittedAt || new Date().toISOString(),
    verificationStatus: (raw.verification_status || raw.verificationStatus || "PENDING_REVIEW") as DoctorProfile["verificationStatus"],
    reviewedAt: raw.reviewed_at || raw.reviewedAt || undefined,
    reviewNote: raw.review_note || raw.reviewNote || undefined,
  };
}

export function upsertDoctorApplication(
  session: AuthSession,
  profile: DoctorProfile
): { storedLocallyWithProof: boolean } {
  const application: DoctorApplication = {
    ...profile,
    uid: session.uid,
    fullName: session.fullName,
    email: session.email,
    phone: session.phone || "",
  };

  let storedLocallyWithProof = true;
  const existing = getDoctorApplications().filter(
    (a) => a.email.toLowerCase() !== session.email.toLowerCase() && a.uid !== session.uid
  );

  try {
    localStorage.setItem(DOCTOR_APPLICATIONS_KEY, JSON.stringify([application, ...existing]));
  } catch {
    storedLocallyWithProof = false;
    const slimApp: DoctorApplication = { ...application, proofDataUrl: "" };
    try {
      localStorage.setItem(DOCTOR_APPLICATIONS_KEY, JSON.stringify([slimApp, ...existing]));
    } catch {
      // Ignore if storage is completely full; backend API still receives full payload
    }
  }

  emitStorageSync(DOCTOR_APPLICATIONS_KEY);

  // Sync full proof & metadata to FastAPI backend (non-blocking)
  void api
    .submitDoctorApplication({
      uid: session.uid,
      full_name: session.fullName,
      email: session.email,
      phone: session.phone || "",
      age: profile.age,
      gender: profile.gender,
      qualification: profile.qualification,
      specialization: profile.specialization,
      experience_years: profile.experienceYears,
      registration_number: profile.registrationNumber,
      issuing_council: profile.issuingCouncil,
      clinic_name: profile.clinicName || null,
      proof_file_name: profile.proofFileName,
      proof_file_type: profile.proofFileType,
      proof_file_size: profile.proofFileSize,
      proof_data_url: profile.proofDataUrl,
      submitted_at: profile.submittedAt,
    })
    .catch(() => {
      // Offline / standalone fallback remains intact
    });

  return { storedLocallyWithProof };
}

export function updateDoctorVerificationStatus(
  application: Pick<DoctorApplication, "uid" | "email">,
  newStatus: DoctorProfile["verificationStatus"],
  reviewNote?: string
) {
  const reviewedAt = newStatus === "PENDING_REVIEW" ? undefined : new Date().toISOString();
  const targetEmail = application.email.toLowerCase().trim();

  // 1. Update shared doctor applications registry
  const existing = getDoctorApplications();
  const updated = existing.map((a) =>
    a.uid === application.uid || a.email.toLowerCase().trim() === targetEmail
      ? {
          ...a,
          verificationStatus: newStatus,
          reviewedAt,
          reviewNote: reviewNote ?? a.reviewNote,
        }
      : a
  );
  try {
    localStorage.setItem(DOCTOR_APPLICATIONS_KEY, JSON.stringify(updated));
  } catch {
    // ignore quota error
  }

  // 2. Update doctor's individual profile key so open tabs / next logins reflect status
  const profileKey = getDoctorProfileStorageKey(application.uid, application.email);
  const rawProfile = localStorage.getItem(profileKey);
  if (rawProfile) {
    try {
      const parsed = JSON.parse(rawProfile) as DoctorProfile;
      localStorage.setItem(
        profileKey,
        JSON.stringify({
          ...parsed,
          verificationStatus: newStatus,
          reviewedAt,
          reviewNote: reviewNote ?? parsed.reviewNote,
        })
      );
      emitStorageSync(profileKey);
    } catch {
      // ignore malformed cache
    }
  }

  emitStorageSync(DOCTOR_APPLICATIONS_KEY);

  // 3. Persist decision to backend API (non-blocking)
  void api
    .updateDoctorApplicationStatus(application.email || application.uid, newStatus, reviewNote)
    .catch(() => {
      // Offline fallback stays intact
    });
}
