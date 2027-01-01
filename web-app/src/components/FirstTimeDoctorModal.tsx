import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { emitStorageSync } from "@/lib/useStorageSync";
import {
  Stethoscope,
  Sparkles,
  AlertCircle,
  UploadCloud,
  FileCheck2,
  ShieldCheck,
  Clock,
  ArrowLeft,
  RotateCcw,
  Lock,
  X,
} from "lucide-react";

const MAX_PROOF_BYTES = 2 * 1024 * 1024; // 2 MB
const SKIP_GRACE_MS = 3 * 60 * 1000; // 3 minutes from sign-up

const RESTRICTED_ROUTES: Array<{ path: string; label: string }> = [
  { path: "/schedule", label: "Scheduler" },
  { path: "/vaidya/patients", label: "Patient Log" },
  { path: "/therapy-tracker", label: "Patient Therapy Log" },
];

const getOnboardingStartedKey = (accountKey: string) =>
  `ayursutra_doctor_onboarding_started_${accountKey}`;
const getOnboardingSkippedKey = (accountKey: string) =>
  `ayursutra_doctor_onboarding_skipped_${accountKey}`;
const getOnboardingLimitedKey = (accountKey: string) =>
  `ayursutra_doctor_onboarding_limited_${accountKey}`;

function getOrInitStartedAt(accountKey: string): number {
  const key = getOnboardingStartedKey(accountKey);
  const raw = localStorage.getItem(key);
  if (raw) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  const now = Date.now();
  try {
    localStorage.setItem(key, String(now));
  } catch {
    // ignore storage errors
  }
  return now;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function FirstTimeDoctorModal() {
  const {
    session,
    updateDoctorProfile,
    clearDoctorProfile,
    doctorModalOpen,
    closeDoctorModal,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isDoctor = Boolean(session && session.role === "VAIDYA");
  const isEditMode = Boolean(isDoctor && session?.doctorProfile && doctorModalOpen);
  const needsOnboarding = Boolean(isDoctor && !session?.doctorProfile);
  const accountKey = session
    ? (session.email || session.uid).toLowerCase().trim()
    : "";

  const [startedAt, setStartedAt] = useState<number>(() =>
    needsOnboarding && accountKey ? getOrInitStartedAt(accountKey) : Date.now()
  );
  const [skipped, setSkipped] = useState<boolean>(() =>
    needsOnboarding && accountKey
      ? localStorage.getItem(getOnboardingSkippedKey(accountKey)) === "true"
      : false
  );
  const [limitedAccess, setLimitedAccess] = useState<boolean>(() =>
    needsOnboarding && accountKey
      ? localStorage.getItem(getOnboardingLimitedKey(accountKey)) === "true"
      : false
  );
  const [interactionBlockedPrompt, setInteractionBlockedPrompt] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [qualification, setQualification] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [experienceYears, setExperienceYears] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [issuingCouncil, setIssuingCouncil] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [proofFileName, setProofFileName] = useState("");
  const [proofFileType, setProofFileType] = useState("");
  const [proofFileSize, setProofFileSize] = useState(0);
  const [proofDataUrl, setProofDataUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Sync onboarding timer & skip flag whenever the active doctor account changes
  useEffect(() => {
    if (!needsOnboarding || !accountKey) return;
    const initStarted = getOrInitStartedAt(accountKey);
    const currentNow = Date.now();
    const isExpired = currentNow - initStarted >= SKIP_GRACE_MS;
    setStartedAt(initStarted);
    setNowMs(currentNow);
    if (isExpired) {
      localStorage.removeItem(getOnboardingSkippedKey(accountKey));
      setSkipped(false);
      setLimitedAccess(localStorage.getItem(getOnboardingLimitedKey(accountKey)) === "true");
    } else {
      setSkipped(localStorage.getItem(getOnboardingSkippedKey(accountKey)) === "true");
      setLimitedAccess(false);
    }
  }, [needsOnboarding, accountKey]);

  // Tick every second while onboarding is pending so the modal auto-reopens when grace expires
  useEffect(() => {
    if (!needsOnboarding || !accountKey) return;
    const interval = window.setInterval(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);
      if (currentNow - startedAt >= SKIP_GRACE_MS) {
        localStorage.removeItem(getOnboardingSkippedKey(accountKey));
        setSkipped(false);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [needsOnboarding, accountKey, startedAt]);

  // If a doctor clicks "Doctor Details" in the navbar while skipped or in limited mode, immediately reopen onboarding
  useEffect(() => {
    if (needsOnboarding && doctorModalOpen && accountKey) {
      localStorage.removeItem(getOnboardingSkippedKey(accountKey));
      localStorage.removeItem(getOnboardingLimitedKey(accountKey));
      setSkipped(false);
      setLimitedAccess(false);
      emitStorageSync(getOnboardingLimitedKey(accountKey));
      closeDoctorModal();
    }
  }, [needsOnboarding, doctorModalOpen, accountKey, closeDoctorModal]);

  // Populate form when opening in edit mode, or clear form when resetting to fresh onboarding
  useEffect(() => {
    if (isEditMode && session?.doctorProfile) {
      const p = session.doctorProfile;
      setAge(String(p.age ?? ""));
      setGender(p.gender || "");
      setQualification(p.qualification || "");
      setSpecialization(p.specialization || "");
      setExperienceYears(String(p.experienceYears ?? ""));
      setRegistrationNumber(p.registrationNumber || "");
      setIssuingCouncil(p.issuingCouncil || "");
      setClinicName(p.clinicName || "");
      setProofFileName(p.proofFileName || "");
      setProofFileType(p.proofFileType || "");
      setProofFileSize(p.proofFileSize || 0);
      setProofDataUrl(p.proofDataUrl || "");
      setError(null);
    } else if (needsOnboarding) {
      setAge("");
      setGender("");
      setQualification("");
      setSpecialization("");
      setExperienceYears("");
      setRegistrationNumber("");
      setIssuingCouncil("");
      setClinicName("");
      setProofFileName("");
      setProofFileType("");
      setProofFileSize(0);
      setProofDataUrl("");
      setError(null);
    }
  }, [isEditMode, needsOnboarding, accountKey, session?.doctorProfile]);

  // In Limited Access Mode (skip window expired + user chose Continue),
  // allow free BROWSING across every page, but intercept mutating/interactive actions
  // and immediately pop open this modal.
  const isReadOnlyBrowsing = Boolean(
    !isEditMode &&
      needsOnboarding &&
      nowMs - startedAt >= SKIP_GRACE_MS &&
      limitedAccess &&
      !interactionBlockedPrompt
  );

  useEffect(() => {
    if (!isReadOnlyBrowsing) return;

    const isSafeReadOnlyControl = (el: HTMLElement): boolean => {
      if (el.closest("[data-onboarding-modal='true']")) return true;
      if (el.closest("[data-onboarding-pill='true']")) return true;
      if (el.closest("[data-allow-limited='true']")) return true;
      if (el.closest("header") || el.closest("aside")) return true;
      if (el.closest("a[href]") && !el.closest("a[download]")) return true;
      return false;
    };

    const isSafeBrowseButton = (btn: HTMLButtonElement): boolean => {
      const label = (
        btn.innerText ||
        btn.getAttribute("aria-label") ||
        btn.getAttribute("title") ||
        ""
      )
        .trim()
        .toLowerCase();
      if (!label) return false;
      return /^(view|close|cancel|timeline|cards|kanban|all\b|prev|previous|next|back\b|find\b|refresh|clinical journey|session logs|slide)/.test(
        label
      );
    };

    const isSearchField = (el: HTMLElement): boolean => {
      const type = (el.getAttribute("type") || "").toLowerCase();
      const ph = (el.getAttribute("placeholder") || "").toLowerCase();
      return (
        type === "search" ||
        ph.includes("search") ||
        ph.includes("filter") ||
        ph.includes("bill number")
      );
    };

    const blockInteraction = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      setInteractionBlockedPrompt(true);
    };

    const onClickCapture = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || isSafeReadOnlyControl(target)) return;
      const btn = target.closest("button") as HTMLButtonElement | null;
      if (!btn) return;
      if (isSafeBrowseButton(btn)) return;
      blockInteraction(e);
    };

    const onSubmitCapture = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target || isSafeReadOnlyControl(target)) return;
      blockInteraction(e);
    };

    const onFocusOrChangeCapture = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target || isSafeReadOnlyControl(target)) return;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        if (isSearchField(target)) return;
        if (target instanceof HTMLSelectElement && e.type === "focusin") return;
        blockInteraction(e);
      }
    };

    document.addEventListener("click", onClickCapture, true);
    document.addEventListener("submit", onSubmitCapture, true);
    document.addEventListener("change", onFocusOrChangeCapture, true);
    document.addEventListener("input", onFocusOrChangeCapture, true);
    return () => {
      document.removeEventListener("click", onClickCapture, true);
      document.removeEventListener("submit", onSubmitCapture, true);
      document.removeEventListener("change", onFocusOrChangeCapture, true);
      document.removeEventListener("input", onFocusOrChangeCapture, true);
    };
  }, [isReadOnlyBrowsing]);

  // Only render for doctors (VAIDYA) who either need onboarding OR explicitly clicked to edit details
  if (!session || session.role !== "VAIDYA" || (session.doctorProfile && !doctorModalOpen)) {
    return null;
  }

  const remainingMs = Math.max(0, startedAt + SKIP_GRACE_MS - nowMs);
  const graceExpired = !isEditMode && remainingMs <= 0;
  const restrictedMatch = RESTRICTED_ROUTES.find(
    (route) =>
      location.pathname === route.path ||
      location.pathname.startsWith(`${route.path}/`)
  );
  // During the skip window, Scheduler & Patient Log prompt immediately.
  // After skip window expires, browsing is allowed freely in Limited Access Mode —
  // the modal only pops up when the user tries to INTERACT with a feature.
  const isRestrictedRoute = !isEditMode && !graceExpired && Boolean(restrictedMatch);

  const handleSkipForNow = () => {
    if (isEditMode || graceExpired || isRestrictedRoute) return;
    try {
      localStorage.setItem(getOnboardingSkippedKey(accountKey), "true");
    } catch {
      // ignore storage errors
    }
    setSkipped(true);
  };

  const handleContinueLimited = () => {
    if (isEditMode) return;
    try {
      localStorage.removeItem(getOnboardingSkippedKey(accountKey));
      localStorage.setItem(getOnboardingLimitedKey(accountKey), "true");
    } catch {
      // ignore storage errors
    }
    setSkipped(false);
    setLimitedAccess(true);
    setInteractionBlockedPrompt(false);
    emitStorageSync(getOnboardingLimitedKey(accountKey));
  };

  const handleReturnToDashboard = () => {
    if (isEditMode) return;
    try {
      localStorage.setItem(getOnboardingSkippedKey(accountKey), "true");
      setSkipped(true);
    } catch {
      // ignore storage errors
    }
    navigate("/dashboard");
  };

  const handleReopenModal = () => {
    localStorage.removeItem(getOnboardingSkippedKey(accountKey));
    localStorage.removeItem(getOnboardingLimitedKey(accountKey));
    setSkipped(false);
    setLimitedAccess(false);
    setInteractionBlockedPrompt(false);
    emitStorageSync(getOnboardingLimitedKey(accountKey));
  };

  // While skipped during the grace window (and NOT on a restricted route), hide modal & show countdown pill
  if (!isEditMode && skipped && !graceExpired && !isRestrictedRoute) {
    return (
      <div
        data-onboarding-pill="true"
        role="status"
        aria-live="polite"
        className="fixed bottom-20 left-4 right-4 sm:bottom-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-max sm:max-w-md z-[60] bg-[#1b4332] text-white border border-[#d4a373]/60 rounded-2xl shadow-2xl px-4 py-3 flex items-center gap-3 print:hidden"
      >
        <div className="w-9 h-9 rounded-xl bg-[#d4a373]/20 text-[#d4a373] flex items-center justify-center shrink-0">
          <Clock className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold leading-tight truncate">
            Doctor profile skipped{" "}
            <span className="font-mono text-[#d4a373]">
              • {formatCountdown(remainingMs)} left
            </span>
          </p>
          <p className="text-[10px] text-white/75 truncate">
            Required for Scheduler & Patient Log
          </p>
        </div>
        <button
          type="button"
          onClick={handleReopenModal}
          className="px-3 py-1.5 rounded-lg bg-[#d4a373] hover:bg-[#c5925f] text-[#1b4332] text-[10px] font-black uppercase tracking-wide shrink-0 cursor-pointer transition-colors"
        >
          Complete
        </button>
      </div>
    );
  }

  // After skip window expires, user may freely BROWSE all pages in Read-Only Mode.
  // Clicking any interactive action pops the modal back open.
  if (isReadOnlyBrowsing) {
    return (
      <div
        data-onboarding-pill="true"
        role="status"
        aria-live="polite"
        className="fixed bottom-20 left-4 right-4 sm:bottom-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-max sm:max-w-md z-[60] bg-[#1b4332] text-[#faf6f1] border border-[#d4a373]/70 rounded-2xl shadow-2xl px-4 py-3 flex items-center gap-3 print:hidden"
      >
        <div className="w-9 h-9 rounded-xl bg-[#d4a373]/20 text-[#d4a373] flex items-center justify-center shrink-0">
          <Lock className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold leading-tight truncate text-white">
            Read-Only Browsing Mode
          </p>
          <p className="text-[10px] text-[#f6d59a] truncate">
            Complete details to perform actions
          </p>
        </div>
        <button
          type="button"
          onClick={handleReopenModal}
          className="px-3 py-1.5 rounded-lg bg-[#d4a373] hover:bg-[#c5925f] text-[#1b4332] text-[10px] font-black uppercase tracking-wide shrink-0 cursor-pointer transition-colors"
        >
          Complete
        </button>
      </div>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ["application/pdf", "image/png", "image/jpeg", "image/jpg", "image/webp"];
    if (!allowed.includes(file.type)) {
      setError("Please upload a PDF, PNG, JPG, or WEBP document as proof of medical registration.");
      return;
    }

    if (file.size > MAX_PROOF_BYTES) {
      setError("Proof file must be 2 MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setProofFileName(file.name);
      setProofFileType(file.type);
      setProofFileSize(file.size);
      setProofDataUrl(typeof reader.result === "string" ? reader.result : "");
    };
    reader.onerror = () => {
      setError("Could not read the selected file. Please try again.");
    };
    reader.readAsDataURL(file);
  };

  const clearProof = () => {
    setProofFileName("");
    setProofFileType("");
    setProofFileSize(0);
    setProofDataUrl("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAge = Number(age.trim());
    if (!age.trim() || !Number.isInteger(parsedAge) || parsedAge < 21 || parsedAge > 100) {
      setError("Please enter a valid doctor age between 21 and 100.");
      return;
    }
    if (!gender) {
      setError("Please select your gender.");
      return;
    }
    if (!qualification.trim()) {
      setError("Please enter your medical qualification (e.g., BAMS, MD Ayurveda).");
      return;
    }
    if (!specialization.trim()) {
      setError("Please enter your specialization.");
      return;
    }
    const parsedExp = Number(experienceYears.trim());
    if (experienceYears.trim() === "" || !Number.isFinite(parsedExp) || parsedExp < 0 || parsedExp > 75) {
      setError("Please enter valid years of clinical experience (0–75).");
      return;
    }
    if (!registrationNumber.trim()) {
      setError("Please enter your Medical / AYUSH Registration Number.");
      return;
    }
    if (!issuingCouncil.trim()) {
      setError("Please enter the issuing medical council or board.");
      return;
    }
    if (!proofFileName || !proofDataUrl) {
      setError("Please upload proof that you are a qualified doctor (medical license, degree, or registration certificate).");
      return;
    }

    localStorage.removeItem(getOnboardingStartedKey(accountKey));
    localStorage.removeItem(getOnboardingSkippedKey(accountKey));
    localStorage.removeItem(getOnboardingLimitedKey(accountKey));
    emitStorageSync(getOnboardingLimitedKey(accountKey));

    updateDoctorProfile({
      age: parsedAge,
      gender,
      qualification: qualification.trim(),
      specialization: specialization.trim(),
      experienceYears: parsedExp,
      registrationNumber: registrationNumber.trim(),
      issuingCouncil: issuingCouncil.trim(),
      clinicName: clinicName.trim() || undefined,
      proofFileName,
      proofFileType,
      proofFileSize,
      proofDataUrl,
      submittedAt: new Date().toISOString(),
      verificationStatus: "PENDING_REVIEW",
    });
  };

  return (
    <div data-onboarding-modal="true" className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white max-w-xl w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#1b4332] text-[#d4a373] flex items-center justify-center shrink-0">
              <Stethoscope className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#b45309]">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>Doctor Verification & Onboarding</span>
              </div>
              <h2 className="font-serif font-bold text-xl text-[#1b4332]">
                {isEditMode ? "Update Your Vaidya Profile" : "Complete Your Vaidya Profile"}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isEditMode && !graceExpired && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-mono font-bold">
                <Clock className="w-3 h-3 text-[#b45309]" />
                <span>{formatCountdown(remainingMs)}</span>
              </div>
            )}

            {isEditMode && (
              <button
                type="button"
                onClick={closeDoctorModal}
                aria-label="Close doctor profile modal"
                className="p-2 rounded-full text-gray-500 hover:text-[#1b4332] hover:bg-gray-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {!isEditMode && (graceExpired || isRestrictedRoute) && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>
              {graceExpired ? (
                <>
                  <strong>{interactionBlockedPrompt ? "Action locked — complete your profile:" : "Skip window expired:"}</strong>{" "}
                  You can continue <strong>browsing in Read-Only Mode</strong>, or complete your doctor details to interact with features.
                </>
              ) : (
                <>
                  <strong>Verification required for {restrictedMatch?.label}:</strong> Please complete your doctor profile and upload proof before accessing the {restrictedMatch?.label}.
                </>
              )}
            </span>
          </div>
        )}

        <div className="text-xs text-gray-600 space-y-1 bg-[#faf6f1] p-3.5 rounded-2xl border border-[#1b4332]/10">
          <p>
            Signed in as <strong className="text-[#1b4332]">{session.fullName}</strong>
          </p>
          <p>
            Email: <strong className="text-[#1b4332]">{session.email}</strong>
          </p>
          <p>
            Mobile Number:{" "}
            <strong className="text-[#1b4332]">
              {session.phone ? session.phone : "Not provided during sign-in"}
            </strong>
          </p>
        </div>

        <p className="text-xs text-gray-600 leading-relaxed">
          Please provide your practitioner details and upload valid proof of medical registration (BAMS/MD degree, AYUSH/NCISM certificate, or hospital ID) to unlock your clinical desk.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="doc-age" className="block font-bold text-[#1b4332] mb-1">
                Age (Years) *
              </label>
              <input
                id="doc-age"
                type="number"
                min={21}
                max={100}
                required
                placeholder="Enter your age"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-bold text-[#1b4332]"
              />
            </div>

            <div>
              <label htmlFor="doc-gender" className="block font-bold text-[#1b4332] mb-1">
                Gender *
              </label>
              <select
                id="doc-gender"
                required
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-bold text-[#1b4332]"
              >
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="doc-qual" className="block font-bold text-[#1b4332] mb-1">
                Qualification *
              </label>
              <input
                id="doc-qual"
                type="text"
                required
                placeholder="e.g. BAMS, MD (Ayurveda)"
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-medium"
              />
            </div>

            <div>
              <label htmlFor="doc-spec" className="block font-bold text-[#1b4332] mb-1">
                Specialization *
              </label>
              <input
                id="doc-spec"
                type="text"
                required
                placeholder="e.g. Panchakarma & Kayachikitsa"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="doc-reg" className="block font-bold text-[#1b4332] mb-1">
                Registration / License Number *
              </label>
              <input
                id="doc-reg"
                type="text"
                required
                placeholder="e.g. AYUSH / NCISM Reg. No."
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-mono font-bold"
              />
            </div>

            <div>
              <label htmlFor="doc-exp" className="block font-bold text-[#1b4332] mb-1">
                Years of Experience *
              </label>
              <input
                id="doc-exp"
                type="number"
                min={0}
                max={75}
                required
                placeholder="e.g. 5"
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="doc-council" className="block font-bold text-[#1b4332] mb-1">
                Issuing Council / Board *
              </label>
              <input
                id="doc-council"
                type="text"
                required
                placeholder="e.g. NCISM / State Ayush Board"
                value={issuingCouncil}
                onChange={(e) => setIssuingCouncil(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-medium"
              />
            </div>

            <div>
              <label htmlFor="doc-clinic" className="block font-bold text-[#1b4332] mb-1">
                Clinic / Hospital Name
              </label>
              <input
                id="doc-clinic"
                type="text"
                placeholder="Optional"
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-medium"
              />
            </div>
          </div>

          {/* Proof Upload */}
          <div className="space-y-2">
            <label className="block font-bold text-[#1b4332]">
              Proof of Doctor Credentials (PDF / PNG / JPG, max 2 MB) *
            </label>

            {proofFileName ? (
              <div className="p-3.5 bg-emerald-50 border-2 border-emerald-200 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {proofFileType.startsWith("image/") && proofDataUrl ? (
                    <img
                      src={proofDataUrl}
                      alt="Doctor proof preview"
                      className="w-12 h-12 rounded-xl object-cover border border-emerald-300 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                      <FileCheck2 className="w-6 h-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-bold text-emerald-900 truncate">{proofFileName}</p>
                    <p className="text-[10px] text-emerald-700">
                      {(proofFileSize / 1024).toFixed(1)} KB • Attached for verification
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearProof}
                  aria-label="Remove uploaded proof"
                  className="p-1.5 rounded-full text-emerald-800 hover:bg-emerald-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label
                htmlFor="doc-proof-upload"
                className="flex flex-col items-center justify-center gap-2 p-5 border-2 border-dashed border-[#1b4332]/30 hover:border-[#1b4332] rounded-2xl bg-[#faf6f1] cursor-pointer transition-colors text-center"
              >
                <UploadCloud className="w-7 h-7 text-[#b45309]" />
                <div>
                  <span className="font-bold text-[#1b4332] block">
                    Click to upload Medical License / Degree Certificate
                  </span>
                  <span className="text-[10px] text-gray-500">
                    Accepted formats: PDF, PNG, JPG, WEBP (up to 2 MB)
                  </span>
                </div>
                <input
                  id="doc-proof-upload"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#b45309] shrink-0" />
            <span>
              Your proof document is stored locally with your account with status <strong>Pending Review</strong>.
            </span>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-2.5">
            {isEditMode && (
              <>
                <button
                  type="button"
                  onClick={closeDoctorModal}
                  className="sm:w-auto px-4 py-3 rounded-xl border-2 border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={clearDoctorProfile}
                  className="sm:w-auto px-4 py-3 rounded-xl border-2 border-rose-200 hover:border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear & Start Fresh</span>
                </button>
              </>
            )}

            {!isEditMode && !graceExpired && !isRestrictedRoute && (
              <button
                type="button"
                onClick={handleSkipForNow}
                className="sm:w-auto px-4 py-3 rounded-xl border-2 border-[#1b4332]/20 hover:border-[#1b4332]/50 bg-white hover:bg-[#faf6f1] text-[#1b4332] text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5 text-[#b45309]" />
                <span>Skip for Now ({formatCountdown(remainingMs)})</span>
              </button>
            )}

            {!isEditMode && graceExpired && (
              <button
                type="button"
                onClick={handleContinueLimited}
                className="sm:w-auto px-4 py-3 rounded-xl border-2 border-[#d4a373] hover:bg-[#d4a373]/15 bg-[#faf6f1] text-[#1b4332] text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5 text-[#b45309]" />
                <span>{interactionBlockedPrompt ? "Continue Browsing" : "Browse Only (Limited)"}</span>
              </button>
            )}

            {!isEditMode && !graceExpired && isRestrictedRoute && (
              <button
                type="button"
                onClick={handleReturnToDashboard}
                className="sm:w-auto px-4 py-3 rounded-xl border-2 border-[#1b4332]/20 hover:border-[#1b4332]/50 bg-white hover:bg-[#faf6f1] text-[#1b4332] text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Dashboard</span>
              </button>
            )}

            <button
              type="submit"
              className="flex-1 py-3 px-4 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-lg transition-all cursor-pointer"
            >
              {isEditMode ? "Save & Resubmit for Verification" : "Submit Proof & Enter Clinical Desk"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
