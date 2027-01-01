import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api-client";
import { useStorageSync } from "@/lib/useStorageSync";
import {
  DEFAULT_HOSPITAL,
  HOSPITAL_CENTERS,
  getDoctorApplications,
  getDoctorDisplayName,
  getManagerHospital,
  getManagerHospitalStorageKey,
  getPatientStorageKeys,
  isLegacySeedAppointment,
  matchesHospitalScope,
  removePatientBookingFromModules,
  syncBookingStatusToPatient,
  syncPatientBookingToModules,
  updatePatientBookingPayment,
  THERAPY_META,
} from "@/lib/patientBookingStore";
import {
  Calendar as CalendarIcon,
  Clock,
  Plus,
  CheckCircle2,
  Sparkles,
  X,
  Play,
  Search,
  Trash2,
  CalendarDays,
  Check,
  AlertTriangle,
  CreditCard,
  Building2,
  ShieldCheck,
  Stethoscope,
  Lock,
} from "lucide-react";

export interface Appointment {
  id: string;
  date?: string;
  patientName: string;
  patientGender: "MALE" | "FEMALE";
  patientAge?: number;
  doshaPrakriti?: "VATA" | "PITTA" | "KAPHA" | "VATA_PITTA" | "TRIDOSHIC";
  contactPhone?: string;
  therapyName: string;
  roomName: string;
  droniId: string;
  therapistName: string;
  therapistGender: "MALE" | "FEMALE";
  startTime: string; // e.g. "09:00"
  durationMins: number; // e.g. 45
  sanitationMins: number; // 15 mins buffer
  status: "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  chiefVaidyaOverride?: boolean;
  notes?: string;
  bookedFor?: "SELF" | "OTHER";
  bookedByUid?: string;
  bookedByName?: string;
  relationship?: string;
  paymentMethod?: "ONLINE" | "PAY_ON_VISIT";
  paymentStatus?: "PAID" | "PENDING_ON_VISIT";
  hospitalName?: string;
  doctorName?: string;
  doctorUid?: string;
}

const THERAPIES_PRESETS: Record<string, { duration: number; sanitation: number; droni: string; recommendedSuite: string }> = {
  "Shirodhara (Taila Dhara)": { duration: 45, sanitation: 15, droni: "DRONI-02 (Bronze Basin)", recommendedSuite: "Suite 2 - Shirodhara Droni" },
  "Abhyanga & Swedana (Purvakarma)": { duration: 60, sanitation: 15, droni: "DRONI-01 (Teakwood)", recommendedSuite: "Suite 1 - Snehana Droni" },
  "Kashaya Basti (Pradhanakarma)": { duration: 45, sanitation: 15, droni: "DRONI-03 (Basti Recliner)", recommendedSuite: "Suite 3 - Basti Karma Unit" },
  "Nasya Karma & Mukha Abhyanga": { duration: 30, sanitation: 15, droni: "DRONI-01 (Teakwood)", recommendedSuite: "Suite 1 - Snehana Droni" },
  "Vamana Karma (Emesis Protocol)": { duration: 90, sanitation: 20, droni: "DRONI-04 (VIP Herbal)", recommendedSuite: "Suite 4 - Panchakarma VIP Room" },
  "Takradhara (Cooling Buttermilk)": { duration: 45, sanitation: 15, droni: "DRONI-02 (Bronze Basin)", recommendedSuite: "Suite 2 - Shirodhara Droni" },
  "Udvartana (Dry Herbal Scrub)": { duration: 45, sanitation: 15, droni: "DRONI-01 (Teakwood)", recommendedSuite: "Suite 1 - Snehana Droni" },
  "Janu / Kati Basti (Local Pool)": { duration: 40, sanitation: 15, droni: "DRONI-03 (Basti Recliner)", recommendedSuite: "Suite 3 - Basti Karma Unit" },
};

const THERAPISTS = [
  { name: "Sunita Verma (Sr. Lead Therapist)", gender: "FEMALE" as const, exp: "8 yrs", specialty: "Shirodhara & Takradhara" },
  { name: "Meera Nair (Female Therapist)", gender: "FEMALE" as const, exp: "5 yrs", specialty: "Abhyanga & Swedana" },
  { name: "Kavita Joshi (Female Therapist)", gender: "FEMALE" as const, exp: "4 yrs", specialty: "Nasya & Basti" },
  { name: "Ramesh Kumar (Sr. Lead Therapist)", gender: "MALE" as const, exp: "9 yrs", specialty: "Abhyanga & Vamana" },
  { name: "Anil Joshi (Male Therapist)", gender: "MALE" as const, exp: "6 yrs", specialty: "Kashaya Basti & Raktamokshana" },
  { name: "Deepak Sharma (Male Therapist)", gender: "MALE" as const, exp: "4 yrs", specialty: "Udvartana & Snehana" },
];

const ROOMS_LIST = [
  { id: "Suite 1 - Snehana Droni", name: "Suite 1", type: "Snehana & Swedana", droni: "DRONI-01 (Teakwood)", color: "emerald" },
  { id: "Suite 2 - Shirodhara Droni", name: "Suite 2", type: "Shirodhara & Takradhara", droni: "DRONI-02 (Bronze Basin)", color: "amber" },
  { id: "Suite 3 - Basti Karma Unit", name: "Suite 3", type: "Basti & Virechana", droni: "DRONI-03 (Basti Recliner)", color: "sky" },
  { id: "Suite 4 - Panchakarma VIP Room", name: "Suite 4", type: "All-in-One VIP", droni: "DRONI-04 (VIP Herbal)", color: "purple" },
];

const TIME_SLOTS = [
  "08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00"
];

export default function SchedulePage() {
  const { session } = useAuth();
  const [searchParams] = useSearchParams();
  const isPatient = session?.role === "PATIENT";

  if (!session) return null;

  if (isPatient) {
    return <PatientBookingView session={session} initialTherapy={searchParams.get("therapy")} />;
  }

  return <StaffSchedulerView session={session} searchParams={searchParams} />;
}

function PatientBookingView({
  session,
  initialTherapy,
}: {
  session: NonNullable<ReturnType<typeof useAuth>["session"]>;
  initialTherapy: string | null;
}) {
  const storageKeys = getPatientStorageKeys(session.uid);

  const [bookings, setBookings] = useState<Appointment[]>(() => {
    const saved = localStorage.getItem(storageKeys.schedules);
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

  useEffect(() => {
    localStorage.setItem(storageKeys.schedules, JSON.stringify(bookings));
  }, [bookings, storageKeys.schedules]);

  const reloadPatientBookings = useCallback(() => {
    const saved = localStorage.getItem(storageKeys.schedules);
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) setBookings(parsed);
    } catch {
      // ignore malformed cache
    }
  }, [storageKeys.schedules]);

  useStorageSync([storageKeys.schedules], reloadPatientBookings);

  const defaultTherapy =
    initialTherapy && THERAPIES_PRESETS[initialTherapy]
      ? initialTherapy
      : "Shirodhara (Taila Dhara)";
  const defaultPreset = THERAPIES_PRESETS[defaultTherapy];

  const [bookedFor, setBookedFor] = useState<"SELF" | "OTHER">("SELF");
  const [otherName, setOtherName] = useState<string>("");
  const [otherAge, setOtherAge] = useState<string>("");
  const [otherPhone, setOtherPhone] = useState<string>("");
  const [otherRelationship, setOtherRelationship] = useState<string>("");

  const [patientGender, setPatientGender] = useState<"MALE" | "FEMALE">("MALE");
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    new Date().toISOString().split("T")[0]
  );
  const [hospitalName, setHospitalName] = useState<string>(DEFAULT_HOSPITAL);
  const availableDoctors = useMemo(() => {
    const apps = getDoctorApplications();
    return apps.map((d) => ({
      uid: d.uid,
      name: getDoctorDisplayName(d.fullName),
      clinicName: d.clinicName || "",
      specialization: d.specialization || "",
      verified: d.verificationStatus === "VERIFIED",
    }));
  }, []);
  const [selectedDoctor, setSelectedDoctor] = useState<string>("Hospital Assigned Vaidya");
  const [therapyName, setTherapyName] = useState<string>(defaultTherapy);
  const [roomName, setRoomName] = useState<string>(defaultPreset.recommendedSuite);
  const [therapistName, setTherapistName] = useState<string>(
    THERAPISTS.find((t) => t.gender === "MALE")?.name || THERAPISTS[0].name
  );
  const [startTime, setStartTime] = useState<string>("09:00");
  const [durationMins, setDurationMins] = useState<number>(defaultPreset.duration);
  const [sanitationMins, setSanitationMins] = useState<number>(defaultPreset.sanitation);
  const [notes, setNotes] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Payment choice modal state after confirming booking
  const [paymentModalBooking, setPaymentModalBooking] = useState<Appointment | null>(null);
  const [paymentStep, setPaymentStep] = useState<"CHOICE" | "ONLINE_CHECKOUT">("CHOICE");
  const [onlineMethod, setOnlineMethod] = useState<"UPI" | "CARD" | "NETBANKING">("UPI");

  const handleGenderChange = (nextGender: "MALE" | "FEMALE") => {
    setPatientGender(nextGender);
    const matching = THERAPISTS.find((t) => t.gender === nextGender);
    if (matching) setTherapistName(matching.name);
  };

  const handleTherapyChange = (therapy: string) => {
    setTherapyName(therapy);
    const preset = THERAPIES_PRESETS[therapy];
    if (preset) {
      setRoomName(preset.recommendedSuite);
      setDurationMins(preset.duration);
      setSanitationMins(preset.sanitation);
    }
  };

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (bookedFor === "OTHER") {
      if (!otherName.trim()) {
        setError("Please enter the full name of the person you are booking for.");
        return;
      }
      const parsedAge = Number(otherAge.trim());
      if (!otherAge.trim() || !Number.isInteger(parsedAge) || parsedAge < 1 || parsedAge > 120) {
        setError("Please enter a valid age (1–120) for the person you are booking for.");
        return;
      }
      if (!otherPhone.trim()) {
        setError("Please enter the mobile number of the person you are booking for.");
        return;
      }
    }

    const thObj = THERAPISTS.find((t) => t.name === therapistName) || THERAPISTS[0];
    if (patientGender !== thObj.gender) {
      setError(
        `Please select a ${patientGender.toLowerCase()} therapist to match the selected gender protocol.`
      );
      return;
    }

    const targetName = bookedFor === "OTHER" ? otherName.trim() : session.fullName;
    const targetAge = bookedFor === "OTHER" ? Number(otherAge.trim()) : session.age;
    const targetPhone = bookedFor === "OTHER" ? otherPhone.trim() : session.phone || "";

    const matchedDoc = availableDoctors.find((d) => d.name === selectedDoctor);

    const newBooking: Appointment = {
      id: `APT-${Date.now().toString().slice(-5)}`,
      date: selectedDate,
      patientName: targetName,
      patientGender,
      patientAge: targetAge,
      contactPhone: targetPhone,
      therapyName,
      roomName,
      droniId: THERAPIES_PRESETS[therapyName]?.droni || "DRONI-01",
      therapistName,
      therapistGender: thObj.gender,
      startTime,
      durationMins: Number(durationMins),
      sanitationMins: Number(sanitationMins),
      status: "SCHEDULED",
      notes: notes.trim(),
      bookedFor,
      bookedByUid: session.uid,
      bookedByName: session.fullName,
      relationship: bookedFor === "OTHER" ? otherRelationship.trim() || undefined : undefined,
      paymentMethod: "PAY_ON_VISIT",
      paymentStatus: "PENDING_ON_VISIT",
      hospitalName,
      doctorName: selectedDoctor || "Hospital Assigned Vaidya",
      doctorUid: matchedDoc?.uid,
    };

    setBookings((prev) => [newBooking, ...prev]);
    syncPatientBookingToModules(session, {
      ...newBooking,
      date: selectedDate,
      contactPhone: targetPhone,
    });
    setNotes("");
    if (bookedFor === "OTHER") {
      setOtherName("");
      setOtherAge("");
      setOtherPhone("");
      setOtherRelationship("");
    }
    setPaymentStep("CHOICE");
    setPaymentModalBooking(newBooking);
  };

  const handleSelectPayOnVisit = () => {
    if (!paymentModalBooking) return;
    const baseFee = THERAPY_META[paymentModalBooking.therapyName]?.fee ?? 1800;
    const totalAmount = baseFee + Math.round(baseFee * 0.18);
    setBookings((prev) =>
      prev.map((b) =>
        b.id === paymentModalBooking.id
          ? { ...b, paymentMethod: "PAY_ON_VISIT", paymentStatus: "PENDING_ON_VISIT" }
          : b
      )
    );
    updatePatientBookingPayment(
      session.uid,
      paymentModalBooking.id,
      "PAY_ON_VISIT",
      "PENDING_ON_VISIT",
      {
        therapyName: paymentModalBooking.therapyName,
        patientName: paymentModalBooking.patientName,
        phone: paymentModalBooking.contactPhone || "",
        totalAmount,
      }
    );
    setSuccessMsg(
      `Booking confirmed for ${paymentModalBooking.patientName} on ${paymentModalBooking.date} at ${paymentModalBooking.startTime}. Payment set to Pay on Visit (₹${totalAmount.toLocaleString()} incl. GST).`
    );
    setPaymentModalBooking(null);
  };

  const handleCompleteOnlinePayment = () => {
    if (!paymentModalBooking) return;
    const baseFee = THERAPY_META[paymentModalBooking.therapyName]?.fee ?? 1800;
    const totalAmount = baseFee + Math.round(baseFee * 0.18);
    setBookings((prev) =>
      prev.map((b) =>
        b.id === paymentModalBooking.id
          ? { ...b, paymentMethod: "ONLINE", paymentStatus: "PAID" }
          : b
      )
    );
    updatePatientBookingPayment(
      session.uid,
      paymentModalBooking.id,
      "ONLINE",
      "PAID",
      {
        therapyName: paymentModalBooking.therapyName,
        patientName: paymentModalBooking.patientName,
        phone: paymentModalBooking.contactPhone || "",
        totalAmount,
      }
    );
    setSuccessMsg(
      `Booking confirmed & ₹${totalAmount.toLocaleString()} paid online via ${onlineMethod} for ${paymentModalBooking.patientName} on ${paymentModalBooking.date} at ${paymentModalBooking.startTime}.`
    );
    setPaymentModalBooking(null);
  };

  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);

  const handleCancelBooking = (id: string) => {
    setPendingCancelId(id);
  };

  const confirmCancelBooking = () => {
    if (!pendingCancelId) return;
    setBookings((prev) => prev.filter((b) => b.id !== pendingCancelId));
    removePatientBookingFromModules(session.uid, pendingCancelId);
    setPendingCancelId(null);
  };

  const matchingTherapists = THERAPISTS.filter((t) => t.gender === patientGender);
  const selectedFee = THERAPY_META[therapyName]?.fee ?? 1800;

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans selection:bg-[#d4a373]/30">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-1">
          <div className="flex items-center gap-2 text-xs font-black tracking-widest text-[#b45309] uppercase">
            <Sparkles className="w-4 h-4 text-[#d4a373]" />
            <span>AyurSutra Patient Portal • Therapy Booking</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#1b4332] tracking-tight">
            Book a Panchakarma Therapy Session
          </h1>
          <p className="text-xs text-gray-600 font-medium">
            Book for yourself or someone else. Treatment Care, Billing, and Alerts update automatically, and completed sessions appear in Therapy History.
          </p>
        </div>

        {/* Booking Form */}
        <form
          onSubmit={handleBook}
          className="bg-white p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-5 text-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-[#d4a373]" />
              <h2 className="font-serif font-bold text-lg text-[#1b4332]">New Session Details</h2>
            </div>

            {/* Booking For Toggle */}
            <div className="inline-flex items-center p-1 rounded-2xl bg-[#faf6f1] border border-[#1b4332]/20">
              <button
                type="button"
                onClick={() => {
                  setBookedFor("SELF");
                  setError(null);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  bookedFor === "SELF"
                    ? "bg-[#1b4332] text-white shadow-xs"
                    : "text-gray-600 hover:text-[#1b4332]"
                }`}
              >
                Myself
              </button>
              <button
                type="button"
                onClick={() => {
                  setBookedFor("OTHER");
                  setError(null);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  bookedFor === "OTHER"
                    ? "bg-[#1b4332] text-white shadow-xs"
                    : "text-gray-600 hover:text-[#1b4332]"
                }`}
              >
                Booking for Someone Else
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {bookedFor === "SELF" ? (
            /* Sign-in credential summary (no autofill fakes) */
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#faf6f1] border border-[#1b4332]/10">
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Patient Name</span>
                <p className="font-bold text-[#1b4332] text-sm mt-0.5">{session.fullName}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Mobile Number (Sign-In)</span>
                <p className="font-bold text-[#1b4332] text-sm mt-0.5">
                  {session.phone || "Not provided"}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Age</span>
                <p className="font-bold text-[#1b4332] text-sm mt-0.5">
                  {session.age ? `${session.age} Years` : "Not specified"}
                </p>
              </div>
            </div>
          ) : (
            /* Someone Else Patient Details (never autofilled) */
            <div className="p-4 sm:p-5 rounded-2xl bg-[#faf6f1] border-2 border-[#d4a373]/40 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif font-bold text-sm text-[#1b4332]">
                  Details of the Person You Are Booking For
                </h3>
                <span className="text-[10px] font-bold text-[#b45309] uppercase">Required Info</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter person's full name"
                    value={otherName}
                    onChange={(e) => setOtherName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border-2 border-gray-200 rounded-xl font-bold text-[#1b4332] focus:border-[#1b4332] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Age (Years) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={120}
                    placeholder="Enter age"
                    value={otherAge}
                    onChange={(e) => setOtherAge(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border-2 border-gray-200 rounded-xl font-bold text-[#1b4332] focus:border-[#1b4332] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    placeholder="Enter mobile number"
                    value={otherPhone}
                    onChange={(e) => setOtherPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border-2 border-gray-200 rounded-xl font-bold text-[#1b4332] focus:border-[#1b4332] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Relationship (optional)</label>
                  <select
                    value={otherRelationship}
                    onChange={(e) => setOtherRelationship(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border-2 border-gray-200 rounded-xl font-bold text-gray-800 focus:border-[#1b4332] focus:outline-none"
                  >
                    <option value="">Select relationship</option>
                    <option value="Parent">Parent</option>
                    <option value="Spouse">Spouse</option>
                    <option value="Child">Child</option>
                    <option value="Sibling">Sibling</option>
                    <option value="Friend">Friend</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-gray-700 mb-1">
                {bookedFor === "OTHER" ? "Person's Gender *" : "Your Gender *"}
              </label>
              <select
                value={patientGender}
                onChange={(e) => handleGenderChange(e.target.value as "MALE" | "FEMALE")}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800 focus:border-[#1b4332] focus:outline-none"
              >
                <option value="MALE">Male (पुरुष)</option>
                <option value="FEMALE">Female (स्त्री)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-gray-700 mb-1">Preferred Date *</label>
              <input
                type="date"
                required
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332] focus:border-[#1b4332] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-gray-700 mb-1">Hospital / Center *</label>
              <select
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332] focus:border-[#1b4332] focus:outline-none"
              >
                {HOSPITAL_CENTERS.map((center) => (
                  <option key={center} value={center}>
                    {center}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-gray-700 mb-1">Select Doctor (Vaidya) *</label>
              <select
                value={selectedDoctor}
                onChange={(e) => setSelectedDoctor(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332] focus:border-[#1b4332] focus:outline-none"
              >
                <option value="Hospital Assigned Vaidya">Hospital Assigned Vaidya (Auto-assign)</option>
                {availableDoctors.map((doc) => (
                  <option key={doc.uid} value={doc.name}>
                    {doc.name}
                    {doc.specialization ? ` — ${doc.specialization}` : ""}
                    {doc.verified ? " ✓" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-gray-700 mb-1">Therapy Protocol *</label>
            <select
              value={therapyName}
              onChange={(e) => handleTherapyChange(e.target.value)}
              className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332] focus:border-[#1b4332] focus:outline-none"
            >
              {Object.keys(THERAPIES_PRESETS).map((t) => (
                <option key={t} value={t}>
                  {t} — ₹{(THERAPY_META[t]?.fee ?? 1800).toLocaleString()}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-gray-700 mb-1">Suite & Droni</label>
              <select
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800 focus:border-[#1b4332] focus:outline-none"
              >
                {ROOMS_LIST.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} - {r.type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-gray-700 mb-1">Assigned Therapist</label>
              <select
                value={therapistName}
                onChange={(e) => setTherapistName(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800 focus:border-[#1b4332] focus:outline-none"
              >
                {matchingTherapists.map((th) => (
                  <option key={th.name} value={th.name}>
                    {th.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-gray-700 mb-1">Start Time *</label>
              <select
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-mono font-bold text-gray-800 focus:border-[#1b4332] focus:outline-none"
              >
                {TIME_SLOTS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-gray-700 mb-1">Notes / Preferences (optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Share any symptoms, oil sensitivities, or requests for your therapist..."
              className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-medium focus:border-[#1b4332] focus:outline-none"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-gray-100">
            <p className="text-xs text-gray-600 font-medium">
              Estimated session fee: <strong className="text-[#1b4332] font-mono">₹{selectedFee.toLocaleString()}</strong> ({durationMins} mins + {sanitationMins} mins sanitation)
            </p>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-lg transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#d4a373]" />
              <span>Confirm Booking</span>
            </button>
          </div>
        </form>

        {/* Patient's own booked sessions list (no schedule chart / matrix) */}
        <div className="bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h3 className="font-serif font-bold text-lg text-[#1b4332]">
              Your Booked Sessions ({bookings.length})
            </h3>
          </div>

          {bookings.length === 0 ? (
            <div className="p-10 text-center space-y-2 text-gray-500">
              <CalendarIcon className="w-10 h-10 mx-auto text-gray-300" />
              <p className="text-sm font-bold text-[#1b4332]">No sessions booked yet</p>
              <p className="text-xs">
                Use the booking form above to schedule your first Panchakarma therapy session.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bookings.map((apt) => (
                <div
                  key={apt.id}
                  className="p-5 rounded-2xl bg-[#faf6f1] border border-[#1b4332]/15 space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-gray-400">{apt.id}</span>
                      <h4 className="font-serif font-bold text-base text-[#1b4332]">{apt.therapyName}</h4>
                      {apt.bookedFor === "OTHER" && (
                        <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                          For: {apt.patientName}{apt.relationship ? ` (${apt.relationship})` : ""}
                          {apt.patientAge ? ` • ${apt.patientAge} yrs` : ""}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase bg-emerald-100 text-emerald-900 border border-emerald-200">
                      {apt.status}
                    </span>
                  </div>
                  <p className="text-gray-700">Patient: <strong>{apt.patientName}</strong>{apt.contactPhone ? ` • ${apt.contactPhone}` : ""}</p>
                  <p className="text-gray-700">Date: <strong>{apt.date || "Scheduled"}</strong> • Time: <strong className="font-mono">{apt.startTime}</strong> ({apt.durationMins} mins)</p>
                  <p className="text-gray-700">Suite: {apt.roomName}</p>
                  <p className="text-gray-700">Therapist: {apt.therapistName}</p>
                  {apt.notes && <p className="text-gray-500 italic">"{apt.notes}"</p>}
                  <div className="pt-2 border-t border-black/5 flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                        apt.paymentStatus === "PAID"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {apt.paymentStatus === "PAID" ? "Paid Online" : "Pay on Visit"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCancelBooking(apt.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-red-600 hover:bg-red-50 font-bold text-[11px] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Cancel Booking</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Post-Booking Payment Choice Modal */}
      {paymentModalBooking && (() => {
        const baseFee = THERAPY_META[paymentModalBooking.therapyName]?.fee ?? 1800;
        const gst = Math.round(baseFee * 0.18);
        const totalPayable = baseFee + gst;

        return (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white max-w-md w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#1b4332] text-[#d4a373] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#b45309] block">
                      Booking Confirmed
                    </span>
                    <h2 className="font-serif font-bold text-xl text-[#1b4332]">
                      {paymentStep === "CHOICE" ? "Choose Payment Method" : "Complete Online Payment"}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSelectPayOnVisit}
                  className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                  title="Close (Pay on Visit)"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#faf6f1] border border-[#1b4332]/15 text-xs space-y-1.5">
                <p className="font-serif font-bold text-sm text-[#1b4332]">
                  {paymentModalBooking.therapyName}
                </p>
                <p className="text-gray-700">
                  Patient: <strong>{paymentModalBooking.patientName}</strong>
                  {paymentModalBooking.bookedFor === "OTHER" && paymentModalBooking.relationship
                    ? ` (${paymentModalBooking.relationship})`
                    : ""}
                </p>
                <p className="text-gray-700">
                  Date: <strong>{paymentModalBooking.date}</strong> • Time:{" "}
                  <strong className="font-mono">{paymentModalBooking.startTime}</strong>
                </p>
                <div className="pt-2 mt-2 border-t border-[#1b4332]/10 space-y-1">
                  <div className="flex justify-between text-gray-600">
                    <span>Session Fee</span>
                    <span className="font-mono">₹{baseFee.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>GST (18%)</span>
                    <span className="font-mono">₹{gst.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between font-bold text-[#1b4332] text-sm pt-1">
                    <span>Total Payable</span>
                    <span className="font-mono">₹{totalPayable.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {paymentStep === "CHOICE" ? (
                <div className="space-y-3">
                  <p className="text-xs text-gray-600 font-medium text-center">
                    Would you like to pay online right now, or pay at the clinic during your visit?
                  </p>
                  <button
                    type="button"
                    onClick={() => setPaymentStep("ONLINE_CHECKOUT")}
                    className="w-full py-3.5 px-4 rounded-2xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4 text-[#d4a373]" />
                    <span>Pay Online Right Now (₹{totalPayable.toLocaleString()})</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectPayOnVisit}
                    className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-[#faf6f1] text-[#1b4332] border-2 border-[#1b4332]/25 hover:border-[#1b4332] text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Building2 className="w-4 h-4 text-[#b45309]" />
                    <span>Pay on Visit</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="space-y-2">
                    <label className="block font-bold text-gray-700">Select Online Payment Option</label>
                    <div className="grid grid-cols-3 gap-2">
                      {(["UPI", "CARD", "NETBANKING"] as const).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setOnlineMethod(method)}
                          className={`py-2.5 px-2 rounded-xl border-2 font-bold transition-all cursor-pointer ${
                            onlineMethod === method
                              ? "bg-[#1b4332] text-white border-[#1b4332]"
                              : "bg-white text-gray-700 border-gray-200 hover:border-[#1b4332]/40"
                          }`}
                        >
                          {method === "NETBANKING" ? "Net Bank" : method}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px]">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>Demo checkout — updates your booking & billing status instantly.</span>
                  </div>

                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setPaymentStep("CHOICE")}
                      className="px-4 py-3 rounded-xl border-2 border-gray-200 text-gray-700 font-bold hover:bg-gray-50 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={handleCompleteOnlinePayment}
                      className="flex-1 py-3 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white font-black uppercase tracking-wider shadow-lg cursor-pointer"
                    >
                      Pay ₹{totalPayable.toLocaleString()} Now
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}
      <ConfirmDialog
        open={Boolean(pendingCancelId)}
        title="Cancel Booked Session?"
        description="This will remove the session from your Schedule, Treatment Care, Billing, and Alerts."
        confirmLabel="Cancel Session"
        cancelLabel="Keep Booking"
        onConfirm={confirmCancelBooking}
        onCancel={() => setPendingCancelId(null)}
      />
    </div>
  );
}

function StaffSchedulerView({
  session,
  searchParams,
}: {
  session: NonNullable<ReturnType<typeof useAuth>["session"]>;
  searchParams: ReturnType<typeof useSearchParams>[0];
}) {
  const isManager = session.role === "ADMIN";
  const isDoctor = session.role === "VAIDYA";
  const isTherapist = session.role === "THERAPIST";
  const [onlyAssignedToMe, setOnlyAssignedToMe] = useState(false);
  const [managerHospital, setManagerHospitalState] = useState<string>(() =>
    getManagerHospital(session.uid, session.email)
  );

  useStorageSync(
    [getManagerHospitalStorageKey(session.uid, session.email)],
    useCallback(() => {
      setManagerHospitalState(getManagerHospital(session.uid, session.email));
    }, [session.uid, session.email])
  );

  const availableDoctors = useMemo(() => {
    const apps = getDoctorApplications();
    return apps.map((d) => ({
      uid: d.uid,
      name: getDoctorDisplayName(d.fullName),
      specialization: d.specialization || "",
      verified: d.verificationStatus === "VERIFIED",
    }));
  }, []);

  // Selected date state (defaults to today's date)
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const d = new Date();
    return d.toISOString().split("T")[0];
  });

  const [selectedRoom, setSelectedRoom] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [viewMode, setViewMode] = useState<"TABLE" | "TIMELINE" | "CARDS" | "KANBAN">(
    isManager || isTherapist ? "TABLE" : "TIMELINE"
  );

  // Modal State
  const [showBookingModal, setShowBookingModal] = useState<boolean>(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);

  // User-driven appointments list (zero hardcoded mock patients)
  const [appointments, setAppointments] = useState<Appointment[]>(() => {
    const saved = localStorage.getItem("ayursutra_schedules");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((item: Appointment) => !isLegacySeedAppointment(item));
        }
      } catch (e) {}
    }
    return [];
  });

  useEffect(() => {
    localStorage.setItem("ayursutra_schedules", JSON.stringify(appointments));
  }, [appointments]);

  const reloadSharedSchedules = useCallback(() => {
    const saved = localStorage.getItem("ayursutra_schedules");
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        setAppointments(parsed.filter((item: Appointment) => !isLegacySeedAppointment(item)));
      }
    } catch {
      // ignore malformed cache
    }
  }, []);

  useStorageSync(["ayursutra_schedules"], reloadSharedSchedules);

  // Merge any schedules stored in the FastAPI backend (MongoDB / memory fallback)
  useEffect(() => {
    let cancelled = false;
    api
      .getSchedules()
      .then((remote) => {
        if (cancelled || !Array.isArray(remote) || remote.length === 0) return;
        const mapped: Appointment[] = remote.map((r: any) => ({
          id: r.id,
          date: r.date,
          patientName: r.patient_name,
          patientGender: r.patient_gender === "FEMALE" ? "FEMALE" : "MALE",
          patientAge: r.patient_age ?? undefined,
          contactPhone: r.contact_phone || "",
          therapyName: r.therapy_name,
          roomName: r.room_name,
          droniId: r.droni_id,
          therapistName: r.therapist_name,
          therapistGender: r.therapist_gender === "FEMALE" ? "FEMALE" : "MALE",
          startTime: r.start_time,
          durationMins: r.duration_mins ?? 45,
          sanitationMins: r.sanitation_mins ?? 15,
          status: r.status || "SCHEDULED",
          notes: r.notes || "",
          bookedFor: r.booked_for || "SELF",
          bookedByUid: r.booked_by_uid || undefined,
          bookedByName: r.booked_by_name || undefined,
          relationship: r.relationship || undefined,
          paymentMethod: r.payment_method || "PAY_ON_VISIT",
          paymentStatus: r.payment_status || "PENDING_ON_VISIT",
          hospitalName: r.hospital_name || DEFAULT_HOSPITAL,
          doctorName: r.doctor_name || "Hospital Assigned Vaidya",
          doctorUid: r.doctor_uid || undefined,
        }));
        setAppointments((prev) => {
          const byId = new Map<string, Appointment>();
          for (const a of prev) byId.set(a.id, a);
          for (const a of mapped) {
            if (!byId.has(a.id)) byId.set(a.id, a);
          }
          return Array.from(byId.values());
        });
      })
      .catch(() => {
        // Offline / standalone fallback stays intact
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Form Fields in Booking Modal (never autofilled with fake patients)
  const [modalPatientName, setModalPatientName] = useState<string>("");
  const [modalPatientGender, setModalPatientGender] = useState<"MALE" | "FEMALE">("MALE");
  const [modalPatientAge, setModalPatientAge] = useState<number>(30);
  const [modalPatientPhone, setModalPatientPhone] = useState<string>("");
  const [modalTherapy, setModalTherapy] = useState<string>("Shirodhara (Taila Dhara)");
  const [modalRoom, setModalRoom] = useState<string>("Suite 2 - Shirodhara Droni");
  const [modalTherapist, setModalTherapist] = useState<string>("Sunita Verma (Sr. Lead Therapist)");
  const [modalTime, setModalTime] = useState<string>("09:00");
  const [modalDuration, setModalDuration] = useState<number>(45);
  const [modalSanitation, setModalSanitation] = useState<number>(15);
  const [modalOverride, setModalOverride] = useState<boolean>(false);
  const [modalNotes, setModalNotes] = useState<string>("");
  const [modalHospital, setModalHospital] = useState<string>(() =>
    isManager ? managerHospital : DEFAULT_HOSPITAL
  );
  const [modalDoctor, setModalDoctor] = useState<string>(() =>
    isDoctor ? getDoctorDisplayName(session.fullName) : "Hospital Assigned Vaidya"
  );
  const [conflictError, setConflictError] = useState<string | null>(null);

  useEffect(() => {
    if (isManager) {
      setModalHospital(managerHospital);
    }
  }, [isManager, managerHospital]);

  // Check URL query param to pre-select therapy if passed
  useEffect(() => {
    const therapyParam = searchParams.get("therapy");
    if (therapyParam && THERAPIES_PRESETS[therapyParam]) {
      setModalTherapy(therapyParam);
      const preset = THERAPIES_PRESETS[therapyParam];
      setModalRoom(preset.recommendedSuite);
      setModalDuration(preset.duration);
      setModalSanitation(preset.sanitation);
      setShowBookingModal(true);
    }
  }, [searchParams]);

  // Handle Preset Changes
  const handleTherapyChange = (therapy: string) => {
    setModalTherapy(therapy);
    if (THERAPIES_PRESETS[therapy]) {
      const preset = THERAPIES_PRESETS[therapy];
      setModalRoom(preset.recommendedSuite);
      setModalDuration(preset.duration);
      setModalSanitation(preset.sanitation);
    }
  };

  // Open modal for click-to-book on empty grid slot
  const handleSlotClick = (roomName: string, time: string) => {
    setEditingAppointment(null);
    setConflictError(null);
    setModalRoom(roomName);
    setModalTime(time);
    setModalPatientName("");
    setModalPatientPhone("");
    setModalHospital(isManager ? managerHospital : DEFAULT_HOSPITAL);
    setModalDoctor(isDoctor ? getDoctorDisplayName(session.fullName) : "Hospital Assigned Vaidya");
    setShowBookingModal(true);
  };

  // Save or Update Appointment
  const handleSaveAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    setConflictError(null);

    // Selected therapist object
    const thObj = THERAPISTS.find((t) => t.name === modalTherapist) || THERAPISTS[0];

    // Gender Guardrail Warning check
    if (modalPatientGender !== thObj.gender && !modalOverride) {
      setConflictError(
        `Gender Protocol Guardrail: Patient is ${modalPatientGender} but therapist is ${thObj.gender}. Please match therapist gender or enable Chief Vaidya Override.`
      );
      return;
    }

    const matchedDoc = availableDoctors.find((d) => d.name === modalDoctor);
    const effectiveHospital = isManager ? managerHospital : modalHospital || DEFAULT_HOSPITAL;
    const effectiveDoctor = modalDoctor.trim() || "Hospital Assigned Vaidya";

    if (editingAppointment) {
      // Update existing
      setAppointments((prev) =>
        prev.map((apt) =>
          apt.id === editingAppointment.id
            ? {
                ...apt,
                patientName: modalPatientName,
                patientGender: modalPatientGender,
                patientAge: modalPatientAge,
                contactPhone: modalPatientPhone,
                therapyName: modalTherapy,
                roomName: modalRoom,
                droniId: THERAPIES_PRESETS[modalTherapy]?.droni || "DRONI-01",
                therapistName: modalTherapist,
                therapistGender: thObj.gender,
                startTime: modalTime,
                durationMins: Number(modalDuration),
                sanitationMins: Number(modalSanitation),
                chiefVaidyaOverride: modalOverride,
                notes: modalNotes,
                hospitalName: effectiveHospital,
                doctorName: effectiveDoctor,
                doctorUid: matchedDoc?.uid,
              }
            : apt
        )
      );
    } else {
      // Create new
      const newApt: Appointment = {
        id: `APT-${Date.now().toString().slice(-4)}`,
        date: selectedDate,
        patientName: modalPatientName,
        patientGender: modalPatientGender,
        patientAge: modalPatientAge,
        contactPhone: modalPatientPhone,
        therapyName: modalTherapy,
        roomName: modalRoom,
        droniId: THERAPIES_PRESETS[modalTherapy]?.droni || "DRONI-01",
        therapistName: modalTherapist,
        therapistGender: thObj.gender,
        startTime: modalTime,
        durationMins: Number(modalDuration),
        sanitationMins: Number(modalSanitation),
        status: "SCHEDULED",
        chiefVaidyaOverride: modalOverride,
        notes: modalNotes,
        hospitalName: effectiveHospital,
        doctorName: effectiveDoctor,
        doctorUid: matchedDoc?.uid,
      };
      setAppointments((prev) => [...prev, newApt]);
    }

    setShowBookingModal(false);
    setEditingAppointment(null);
  };

  // Status transitions
  const handleUpdateStatus = (id: string, newStatus: Appointment["status"]) => {
    setAppointments((prev) =>
      prev.map((apt) => {
        if (apt.id !== id) return apt;
        const updated = { ...apt, status: newStatus };
        if (apt.bookedByUid) {
          syncBookingStatusToPatient(
            {
              ...updated,
              date: updated.date || selectedDate,
              contactPhone: updated.contactPhone || "",
            },
            newStatus
          );
        }
        return updated;
      })
    );
  };

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Delete appointment
  const handleDelete = (id: string) => {
    setPendingDeleteId(id);
  };

  const confirmDelete = () => {
    if (!pendingDeleteId) return;
    setAppointments((prev) => prev.filter((apt) => apt.id !== pendingDeleteId));
    setPendingDeleteId(null);
  };

  // Filtered Appointments (scoped to hospital for ADMIN; optional "Assigned to Me" filter for THERAPIST)
  const scopedAppointments = useMemo(() => {
    if (isManager) {
      return appointments.filter((apt) => matchesHospitalScope(apt.hospitalName, managerHospital));
    }
    if (isTherapist && onlyAssignedToMe) {
      const cleanName = (session.fullName || "").toLowerCase().trim();
      return appointments.filter(
        (apt) => cleanName && (apt.therapistName || "").toLowerCase().includes(cleanName)
      );
    }
    return appointments;
  }, [appointments, isManager, managerHospital, isTherapist, onlyAssignedToMe, session.fullName]);

  const filteredAppointments = useMemo(() => {
    return scopedAppointments
      .filter((apt) => {
        const matchRoom = selectedRoom === "ALL" || apt.roomName === selectedRoom;
        const matchStatus = statusFilter === "ALL" || apt.status === statusFilter;
        const q = searchQuery.toLowerCase().trim();
        const matchSearch =
          !q ||
          apt.patientName.toLowerCase().includes(q) ||
          apt.therapyName.toLowerCase().includes(q) ||
          apt.therapistName.toLowerCase().includes(q) ||
          (apt.doctorName || "").toLowerCase().includes(q) ||
          (apt.contactPhone || "").toLowerCase().includes(q);
        return matchRoom && matchStatus && matchSearch;
      })
      .sort((a, b) =>
        `${a.date || ""} ${a.startTime}`.localeCompare(`${b.date || ""} ${b.startTime}`)
      );
  }, [scopedAppointments, selectedRoom, statusFilter, searchQuery]);

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans selection:bg-[#d4a373]/30">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* ========================================================================= */}
        {/* TOP HEADER & CONTROL ACTIONS                                              */}
        {/* ========================================================================= */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-black tracking-widest text-[#b45309] uppercase">
              <Sparkles className="w-4 h-4 text-[#d4a373]" />
              <span>AyurSutra Panchakarma OS • Multi-Resource Scheduler</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#1b4332] tracking-tight">
              {isManager
                ? "Hospital Scheduled Timeslots & Appointments"
                : isTherapist
                ? "Therapy Execution Schedule"
                : "Zero-Conflict Clinical Therapy Scheduler"}
            </h1>
            <p className="text-xs text-gray-600 font-medium">
              {isManager
                ? "All scheduled timeslots, patient details, and appointed doctors strictly scoped to your hospital."
                : isTherapist
                ? "Start and complete scheduled Panchakarma sessions. Completed sessions sync automatically to Therapy History."
                : "Synchronized scheduling for Dronis, Suites, and Gender-Matched Therapists with +15m Sanitation Buffers."}
            </p>
            {isTherapist && (
              <div className="inline-flex items-center p-1 mt-2 rounded-2xl bg-[#faf6f1] border border-[#1b4332]/20 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setOnlyAssignedToMe(false)}
                  className={`px-3 py-1 rounded-xl cursor-pointer ${
                    !onlyAssignedToMe ? "bg-[#1b4332] text-white" : "text-gray-600"
                  }`}
                >
                  All Sessions
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyAssignedToMe(true)}
                  className={`px-3 py-1 rounded-xl cursor-pointer ${
                    onlyAssignedToMe ? "bg-[#1b4332] text-white" : "text-gray-600"
                  }`}
                >
                  Assigned to Me
                </button>
              </div>
            )}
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
            {/* View Mode Toggle */}
            <div className="flex items-center p-1 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/20 flex-wrap">
              <button
                type="button"
                onClick={() => setViewMode("TABLE")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  viewMode === "TABLE" ? "bg-[#1b4332] text-white shadow-xs" : "text-gray-600 hover:text-[#1b4332]"
                }`}
              >
                All Timeslots
              </button>
              <button
                type="button"
                onClick={() => setViewMode("TIMELINE")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  viewMode === "TIMELINE" ? "bg-[#1b4332] text-white shadow-xs" : "text-gray-600 hover:text-[#1b4332]"
                }`}
              >
                Timeline Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode("CARDS")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  viewMode === "CARDS" ? "bg-[#1b4332] text-white shadow-xs" : "text-gray-600 hover:text-[#1b4332]"
                }`}
              >
                Cards View
              </button>
              <button
                type="button"
                onClick={() => setViewMode("KANBAN")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  viewMode === "KANBAN" ? "bg-[#1b4332] text-white shadow-xs" : "text-gray-600 hover:text-[#1b4332]"
                }`}
              >
                Kanban Flow
              </button>
            </div>

            {/* Book Button (hidden for Therapist execution view) */}
            {!isTherapist && (
              <button
                type="button"
                onClick={() => {
                  setEditingAppointment(null);
                  setConflictError(null);
                  setModalPatientName("");
                  setModalPatientPhone("");
                  setModalHospital(isManager ? managerHospital : DEFAULT_HOSPITAL);
                  setModalDoctor(isDoctor ? getDoctorDisplayName(session.fullName) : "Hospital Assigned Vaidya");
                  setShowBookingModal(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer border-2 border-[#1b4332]"
              >
                <Plus className="w-4 h-4 text-[#d4a373]" />
                <span>Book New Session</span>
              </button>
            )}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* FILTER & DATE CONTROLS BAR                                                */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs items-center">
          {/* Date Picker */}
          <div className="md:col-span-3 flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-[#b45309] shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full text-xs font-bold px-3 py-2 rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none bg-[#faf6f1]"
            />
          </div>

          {/* Suite Filter */}
          <div className="md:col-span-3">
            <select
              value={selectedRoom}
              onChange={(e) => setSelectedRoom(e.target.value)}
              className="w-full text-xs font-bold px-3 py-2 rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none bg-white"
            >
              <option value="ALL">All Suites & Dronis (4 Suites)</option>
              {ROOMS_LIST.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} - {r.type}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full text-xs font-bold px-3 py-2 rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          {/* Search Bar */}
          <div className="md:col-span-4 relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search patient, therapy, therapist..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none bg-white font-medium"
            />
          </div>
        </div>

        {/* ========================================================================= */}
        {/* VIEW 0: ALL SCHEDULED TIMESLOTS TABLE (Default for Hospital Manager)      */}
        {/* ========================================================================= */}
        {viewMode === "TABLE" && (
          <div className="bg-white rounded-3xl border-2 border-[#1b4332]/15 shadow-sm overflow-hidden p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#b45309]" />
                <h3 className="font-serif font-bold text-base text-[#1b4332]">
                  All Scheduled Timeslots ({filteredAppointments.length})
                </h3>
              </div>
              {isManager && (
                <span className="text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
                  Scoped to: {managerHospital}
                </span>
              )}
            </div>

            {filteredAppointments.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <CalendarDays className="w-10 h-10 text-gray-300 mx-auto" />
                <p className="font-serif font-bold text-base text-[#1b4332]">
                  No Scheduled Timeslots Found
                </p>
                <p className="text-xs text-gray-500">
                  {isManager
                    ? `No appointments are currently booked for ${managerHospital}.`
                    : "No scheduled appointments match the current filters."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse min-w-[920px]">
                  <thead>
                    <tr className="border-b-2 border-gray-200 text-gray-500 uppercase text-[10px] font-bold">
                      <th className="py-3 px-3">Date & Timeslot</th>
                      <th className="py-3 px-3">Patient Details</th>
                      <th className="py-3 px-3">Appointed Doctor (Vaidya)</th>
                      <th className="py-3 px-3">Therapy & Suite</th>
                      <th className="py-3 px-3">Therapist</th>
                      <th className="py-3 px-3">Status & Payment</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredAppointments.map((apt) => (
                      <tr key={apt.id} className="hover:bg-[#faf6f1]/70 transition-colors align-top">
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="font-mono font-black text-sm text-[#b45309]">{apt.startTime}</div>
                          <div className="text-[11px] font-bold text-[#1b4332]">{apt.date || selectedDate}</div>
                          <div className="text-[10px] text-gray-500">
                            {apt.durationMins}m + {apt.sanitationMins}m buffer
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-[#1b4332] text-sm">{apt.patientName}</div>
                          <div className="text-[11px] text-gray-600">
                            {apt.patientGender}
                            {apt.patientAge ? ` • ${apt.patientAge} yrs` : ""}
                            {apt.contactPhone ? ` • ${apt.contactPhone}` : ""}
                          </div>
                          {apt.bookedFor === "OTHER" && apt.bookedByName && (
                            <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                              Booked by {apt.bookedByName}{apt.relationship ? ` (${apt.relationship})` : ""}
                            </span>
                          )}
                          <div className="text-[10px] font-mono text-gray-400 mt-0.5">{apt.id}</div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 font-bold">
                            <Stethoscope className="w-3.5 h-3.5 text-[#1b4332] shrink-0" />
                            <span>{apt.doctorName || "Hospital Assigned Vaidya"}</span>
                          </div>
                          <div className="text-[10px] text-gray-500 mt-1">
                            {apt.hospitalName || DEFAULT_HOSPITAL}
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-[#1b4332]">{apt.therapyName}</div>
                          <div className="text-[11px] text-gray-600">{apt.roomName}</div>
                          <div className="text-[10px] font-mono text-gray-400">{apt.droniId}</div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-semibold text-gray-800">{apt.therapistName}</div>
                          <div className="text-[10px] text-gray-500">{apt.therapistGender}</div>
                        </td>
                        <td className="py-3.5 px-3 space-y-1.5 whitespace-nowrap">
                          <span
                            className={`inline-block text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase border ${
                              apt.status === "COMPLETED"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                : apt.status === "IN_PROGRESS"
                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                : "bg-gray-100 text-gray-700 border-gray-300"
                            }`}
                          >
                            {apt.status}
                          </span>
                          <div>
                            <span
                              className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                apt.paymentStatus === "PAID"
                                  ? "bg-emerald-100 text-emerald-900"
                                  : "bg-amber-100 text-amber-900"
                              }`}
                            >
                              {apt.paymentStatus === "PAID" ? "Paid Online" : "Pay on Visit"}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {apt.status !== "IN_PROGRESS" && apt.status !== "COMPLETED" && (
                              <button
                                type="button"
                                onClick={() => handleUpdateStatus(apt.id, "IN_PROGRESS")}
                                className="p-1.5 rounded-lg bg-amber-500 text-white hover:bg-amber-600 cursor-pointer"
                                title="Start Session"
                              >
                                <Play className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {apt.status !== "COMPLETED" && (
                              <button
                                type="button"
                                onClick={() => handleUpdateStatus(apt.id, "COMPLETED")}
                                className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                                title="Complete Session"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {!isTherapist && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingAppointment(apt);
                                    setModalPatientName(apt.patientName);
                                    setModalPatientGender(apt.patientGender);
                                    setModalPatientAge(apt.patientAge || 30);
                                    setModalPatientPhone(apt.contactPhone || "");
                                    setModalTherapy(apt.therapyName);
                                    setModalRoom(apt.roomName);
                                    setModalTherapist(apt.therapistName);
                                    setModalTime(apt.startTime);
                                    setModalDuration(apt.durationMins);
                                    setModalSanitation(apt.sanitationMins);
                                    setModalHospital(apt.hospitalName || DEFAULT_HOSPITAL);
                                    setModalDoctor(apt.doctorName || "Hospital Assigned Vaidya");
                                    setModalNotes(apt.notes || "");
                                    setShowBookingModal(true);
                                  }}
                                  className="px-2 py-1 rounded-lg border border-gray-200 hover:border-[#1b4332] text-[10px] font-bold text-[#1b4332] cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(apt.id)}
                                  className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg cursor-pointer"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 1: TIMELINE GRID VIEW                                                */}
        {/* ========================================================================= */}
        {viewMode === "TIMELINE" && (
          <div className="bg-white rounded-3xl border-2 border-[#1b4332]/15 shadow-sm overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#b45309]" />
                <h3 className="font-serif font-bold text-base text-[#1b4332]">
                  Daily Suite & Droni Occupancy Matrix
                </h3>
              </div>
              <span className="text-[11px] text-gray-500 font-medium">
                Click any empty slot to instant-book.<span className="md:hidden"> Swipe sideways to view all time slots.</span>
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b-2 border-gray-200 text-gray-500 uppercase text-[10px] font-bold">
                    <th className="py-3 px-4 w-44 sticky left-0 z-10 bg-white border-r border-gray-100">Treatment Suite</th>
                    {TIME_SLOTS.map((time) => (
                      <th key={time} className="py-3 px-2 text-center font-mono w-24">
                        {time}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {ROOMS_LIST.map((room) => (
                    <tr key={room.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="py-4 px-4 font-bold text-[#1b4332] bg-[#faf6f1] sticky left-0 z-10 border-r border-gray-100">
                        <div className="text-xs font-serif font-bold">{room.name}</div>
                        <div className="text-[10px] text-gray-500 font-normal">{room.type}</div>
                        <div className="text-[9px] text-[#b45309] font-mono mt-0.5">{room.droni}</div>
                      </td>

                      {TIME_SLOTS.map((time) => {
                        const slotApt = filteredAppointments.find(
                          (apt) => apt.roomName === room.id && apt.startTime === time
                        );

                        if (slotApt) {
                          const isCompleted = slotApt.status === "COMPLETED";
                          const isInProgress = slotApt.status === "IN_PROGRESS";

                          return (
                            <td key={time} className="p-1.5 align-top">
                              <div
                                onClick={() => {
                                  setEditingAppointment(slotApt);
                                  setModalPatientName(slotApt.patientName);
                                  setModalPatientGender(slotApt.patientGender);
                                  setModalPatientAge(slotApt.patientAge || 30);
                                  setModalPatientPhone(slotApt.contactPhone || "");
                                  setModalTherapy(slotApt.therapyName);
                                  setModalRoom(slotApt.roomName);
                                  setModalTherapist(slotApt.therapistName);
                                  setModalTime(slotApt.startTime);
                                  setModalDuration(slotApt.durationMins);
                                  setModalSanitation(slotApt.sanitationMins);
                                  setModalHospital(slotApt.hospitalName || DEFAULT_HOSPITAL);
                                  setModalDoctor(slotApt.doctorName || "Hospital Assigned Vaidya");
                                  setModalNotes(slotApt.notes || "");
                                  setShowBookingModal(true);
                                }}
                                className={`p-2 rounded-xl border text-[11px] space-y-1 cursor-pointer transition-all hover:scale-102 shadow-xs ${
                                  isCompleted
                                    ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                                    : isInProgress
                                    ? "bg-amber-50 border-amber-300 text-amber-950 ring-2 ring-amber-200 animate-pulse"
                                    : "bg-[#1b4332]/10 border-[#1b4332]/30 text-[#1b4332]"
                                }`}
                              >
                                <p className="font-bold truncate">{slotApt.patientName}</p>
                                <p className="text-[10px] truncate text-gray-600">{slotApt.therapyName.split(" (")[0]}</p>
                                <p className="text-[9px] truncate font-semibold text-emerald-800">
                                  🩺 {slotApt.doctorName || "Assigned Vaidya"}
                                </p>
                                <div className="flex items-center justify-between text-[9px] text-gray-500 pt-1 border-t border-black/10">
                                  <span>{slotApt.durationMins}m</span>
                                  <span className="font-bold uppercase text-[8px]">{slotApt.status}</span>
                                </div>
                              </div>
                            </td>
                          );
                        }

                        return (
                          <td key={time} className="p-1.5 align-middle text-center">
                            {isTherapist ? (
                              <div className="w-full h-14 rounded-xl border border-dashed border-gray-200 text-gray-400 text-[10px] flex items-center justify-center font-medium">
                                Open
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSlotClick(room.id, time)}
                                className="w-full h-14 rounded-xl border border-dashed border-gray-300 hover:border-[#1b4332] hover:bg-[#faf6f1] text-gray-400 hover:text-[#1b4332] text-[10px] flex items-center justify-center transition-all cursor-pointer font-bold"
                              >
                                + Book
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 2: DETAILED CARDS VIEW                                               */}
        {/* ========================================================================= */}
        {viewMode === "CARDS" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAppointments.map((apt) => (
              <div
                key={apt.id}
                className="bg-white p-5 rounded-3xl border-2 border-[#1b4332]/15 shadow-xs hover:border-[#1b4332]/40 transition-all space-y-3"
              >
                <div className="flex items-start justify-between gap-2 border-b border-gray-100 pb-2.5">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-gray-400 block">{apt.id}</span>
                    <h4 className="font-serif font-bold text-base text-[#1b4332]">{apt.patientName}</h4>
                    <p className="text-[11px] text-gray-500 font-medium">{apt.patientGender} • {apt.contactPhone || "No phone"}</p>
                    {apt.bookedFor === "OTHER" && apt.bookedByName && (
                      <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                        Booked by {apt.bookedByName}{apt.relationship ? ` (${apt.relationship})` : ""}
                      </span>
                    )}
                  </div>

                  <span
                    className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase border ${
                      apt.status === "COMPLETED"
                        ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                        : apt.status === "IN_PROGRESS"
                        ? "bg-amber-50 text-amber-800 border-amber-300 animate-pulse"
                        : "bg-gray-100 text-gray-700 border-gray-300"
                    }`}
                  >
                    {apt.status}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs text-gray-700">
                  <p className="font-bold text-[#1b4332]">{apt.therapyName}</p>
                  <p className="text-[11px] font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5">
                    <Stethoscope className="w-3.5 h-3.5 text-[#1b4332] shrink-0" />
                    <span>Doctor: {apt.doctorName || "Hospital Assigned Vaidya"}</span>
                  </p>
                  <p className="text-[11px] text-gray-600">🏥 {apt.hospitalName || DEFAULT_HOSPITAL}</p>
                  <p className="text-[11px] text-gray-600">🏛️ {apt.roomName} ({apt.droniId})</p>
                  <p className="text-[11px] text-gray-600">👤 Therapist: {apt.therapistName}</p>
                  <p className="text-[11px] font-mono font-bold text-[#b45309]">
                    ⏰ {apt.date ? `${apt.date} • ` : ""}{apt.startTime} ({apt.durationMins}m therapy + {apt.sanitationMins}m buffer)
                  </p>
                  {apt.notes && <p className="text-[10px] text-gray-500 italic bg-[#faf6f1] p-2 rounded-lg">"{apt.notes}"</p>}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                  <div className="flex items-center gap-1.5">
                    {apt.status !== "IN_PROGRESS" && apt.status !== "COMPLETED" && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(apt.id, "IN_PROGRESS")}
                        className="p-1.5 rounded-lg bg-amber-500 text-white hover:bg-amber-600 cursor-pointer"
                        title="Start Session"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {apt.status !== "COMPLETED" && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(apt.id, "COMPLETED")}
                        className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                        title="Complete Session"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {!isTherapist && (
                    <button
                      type="button"
                      onClick={() => handleDelete(apt.id)}
                      className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 3: KANBAN FLOW VIEW                                                  */}
        {/* ========================================================================= */}
        {viewMode === "KANBAN" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(["SCHEDULED", "IN_PROGRESS", "COMPLETED"] as const).map((statusKey) => {
              const columnApts = filteredAppointments.filter((a) => a.status === statusKey);
              return (
                <div key={statusKey} className="bg-white p-5 rounded-3xl border-2 border-[#1b4332]/15 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <h4 className="font-serif font-bold text-sm text-[#1b4332] uppercase tracking-wide">
                      {statusKey} ({columnApts.length})
                    </h4>
                  </div>

                  <div className="space-y-3">
                    {columnApts.map((apt) => (
                      <div key={apt.id} className="p-3.5 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/15 space-y-2 text-xs">
                        <div className="flex justify-between items-start">
                          <p className="font-bold text-[#1b4332]">{apt.patientName}</p>
                          <span className="font-mono text-[10px] text-[#b45309] font-bold">{apt.startTime}</span>
                        </div>
                        <p className="text-[11px] text-gray-700">{apt.therapyName}</p>
                        <p className="text-[10px] font-bold text-emerald-900">🩺 {apt.doctorName || "Hospital Assigned Vaidya"}</p>
                        <p className="text-[10px] text-gray-500">{apt.roomName} • {apt.patientGender}{apt.patientAge ? `, ${apt.patientAge}y` : ""}</p>
                        <div className="flex justify-end gap-1.5 pt-1 border-t border-black/5">
                          {statusKey === "SCHEDULED" && (
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(apt.id, "IN_PROGRESS")}
                              className="px-2 py-1 rounded bg-amber-500 text-white font-bold text-[10px] cursor-pointer"
                            >
                              Start
                            </button>
                          )}
                          {statusKey === "IN_PROGRESS" && (
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(apt.id, "COMPLETED")}
                              className="px-2 py-1 rounded bg-emerald-600 text-white font-bold text-[10px] cursor-pointer"
                            >
                              Complete
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ========================================================================= */}
      {/* BOOKING / EDIT MODAL                                                      */}
      {/* ========================================================================= */}
      {showBookingModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2 text-[#1b4332]">
                <CalendarDays className="w-5 h-5 text-[#d4a373]" />
                <h2 className="font-serif font-bold text-xl text-[#1b4332]">
                  {editingAppointment ? "Edit Scheduled Session" : "Book Panchakarma Therapy Session"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowBookingModal(false)}
                className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {conflictError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{conflictError}</span>
              </div>
            )}

            <form onSubmit={handleSaveAppointment} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Patient Name *</label>
                  <input
                    type="text"
                    required
                    value={modalPatientName}
                    onChange={(e) => setModalPatientName(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Patient Gender *</label>
                  <select
                    value={modalPatientGender}
                    onChange={(e) => setModalPatientGender(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                  >
                    <option value="MALE">Male (पुरुष)</option>
                    <option value="FEMALE">Female (स्त्री)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Patient Age</label>
                  <input
                    type="number"
                    min={1}
                    max={110}
                    value={modalPatientAge}
                    onChange={(e) => setModalPatientAge(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Contact Phone</label>
                  <input
                    type="tel"
                    value={modalPatientPhone}
                    onChange={(e) => setModalPatientPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Hospital / Center *</label>
                  {isManager ? (
                    <div className="w-full px-3.5 py-2.5 border-2 border-amber-200 bg-amber-50 rounded-xl font-bold text-amber-950 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#b45309] shrink-0" />
                      <span className="truncate">{managerHospital}</span>
                    </div>
                  ) : (
                    <select
                      value={modalHospital}
                      onChange={(e) => setModalHospital(e.target.value)}
                      className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                    >
                      {HOSPITAL_CENTERS.map((center) => (
                        <option key={center} value={center}>
                          {center}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Appointed Doctor (Vaidya) *</label>
                  <input
                    type="text"
                    list="ayursutra-doctors-list"
                    value={modalDoctor}
                    onChange={(e) => setModalDoctor(e.target.value)}
                    placeholder="Select or enter doctor name"
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                  />
                  <datalist id="ayursutra-doctors-list">
                    <option value="Hospital Assigned Vaidya" />
                    {availableDoctors.map((doc) => (
                      <option key={doc.uid} value={doc.name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Therapy Protocol *</label>
                <select
                  value={modalTherapy}
                  onChange={(e) => handleTherapyChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                >
                  {Object.keys(THERAPIES_PRESETS).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Assigned Suite & Droni *</label>
                  <select
                    value={modalRoom}
                    onChange={(e) => setModalRoom(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                  >
                    {ROOMS_LIST.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} - {r.type}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Assigned Therapist *</label>
                  <select
                    value={modalTherapist}
                    onChange={(e) => setModalTherapist(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                  >
                    {THERAPISTS.map((th) => (
                      <option key={th.name} value={th.name}>
                        {th.name} ({th.gender})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Start Time</label>
                  <select
                    value={modalTime}
                    onChange={(e) => setModalTime(e.target.value)}
                    className="w-full px-2 py-2 border-2 border-gray-200 rounded-xl font-mono font-bold"
                  >
                    {TIME_SLOTS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Duration (m)</label>
                  <input
                    type="number"
                    value={modalDuration}
                    onChange={(e) => setModalDuration(Number(e.target.value))}
                    className="w-full px-2 py-2 border-2 border-gray-200 rounded-xl font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Sanitation (m)</label>
                  <input
                    type="number"
                    value={modalSanitation}
                    onChange={(e) => setModalSanitation(Number(e.target.value))}
                    className="w-full px-2 py-2 border-2 border-gray-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Clinical Notes / Taila Specification</label>
                <textarea
                  rows={2}
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  placeholder="e.g. Warm Ksheerabala 101 taila, monitor BP before and after..."
                  className="w-full px-3.5 py-2 border-2 border-gray-200 rounded-xl font-medium"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="override"
                  checked={modalOverride}
                  onChange={(e) => setModalOverride(e.target.checked)}
                  className="rounded text-[#1b4332] focus:ring-[#1b4332]"
                />
                <label htmlFor="override" className="text-gray-600 text-[11px] font-medium cursor-pointer">
                  Chief Vaidya Override (Bypass strict gender guardrails if emergency)
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowBookingModal(false)}
                  className="px-5 py-2.5 rounded-xl border-2 border-gray-200 text-gray-700 font-bold hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white font-extrabold shadow-lg cursor-pointer"
                >
                  {editingAppointment ? "Save Changes" : "Confirm Appointment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        title="Remove Scheduled Session?"
        description="Are you sure you want to cancel and remove this scheduled session from the clinical calendar?"
        confirmLabel="Remove Session"
        cancelLabel="Keep Session"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  );
}
