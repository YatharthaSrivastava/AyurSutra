import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api-client";
import { emitStorageSync } from "@/lib/useStorageSync";
import { HOSPITAL_CENTERS } from "@/lib/patientBookingStore";
import {
  Building2,
  Sparkles,
  AlertCircle,
  UploadCloud,
  FileCheck2,
  Clock,
  ArrowLeft,
  RotateCcw,
  Loader2,
  Lock,
  X,
} from "lucide-react";

const MAX_PROOF_BYTES = 2 * 1024 * 1024; // 2 MB
const SKIP_GRACE_MS = 10 * 60 * 1000; // 10 minutes from sign-up

const RESTRICTED_ROUTES: Array<{ path: string; label: string }> = [
  { path: "/schedule", label: "Scheduler" },
  { path: "/treatment-plans", label: "Treatment Care" },
  { path: "/billing", label: "Billing" },
];

const getOnboardingStartedKey = (accountKey: string) =>
  `ayursutra_manager_onboarding_started_${accountKey}`;
const getOnboardingSkippedKey = (accountKey: string) =>
  `ayursutra_manager_onboarding_skipped_${accountKey}`;
const getOnboardingLimitedKey = (accountKey: string) =>
  `ayursutra_manager_onboarding_limited_${accountKey}`;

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

export function FirstTimeManagerModal() {
  const {
    session,
    updateManagerProfile,
    clearManagerProfile,
    managerModalOpen,
    closeManagerModal,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isManager = Boolean(session && session.role === "ADMIN");
  const isEditMode = Boolean(isManager && session?.managerProfile && managerModalOpen);
  const needsOnboarding = Boolean(isManager && !session?.managerProfile);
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

  // Core Facility & Location Details
  const [hospitalName, setHospitalName] = useState("");
  const [facilityType, setFacilityType] = useState("AYUSH Hospital (Inpatient + OPD)");
  const [ownershipType, setOwnershipType] = useState("Private Limited");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");

  // Infrastructure & Operations
  const [totalBeds, setTotalBeds] = useState("0");
  const [therapyRooms, setTherapyRooms] = useState("4");
  const [operatingHours, setOperatingHours] = useState("08:00 AM – 07:00 PM");
  const [accreditationStatus, setAccreditationStatus] = useState("State AYUSH Certified");

  // Regulatory & Statutory Licenses (Clinical Establishments Act / AYUSH / NABH)
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [issuingAuthority, setIssuingAuthority] = useState("");
  const [gstin, setGstin] = useState("");
  const [bmwAuthNumber, setBmwAuthNumber] = useState("");
  const [fireNocNumber, setFireNocNumber] = useState("");
  const [drugLicenseNumber, setDrugLicenseNumber] = useState("");

  // Authorized Manager Role & Proof Upload
  const [designation, setDesignation] = useState("Hospital Manager");
  const [proofFileName, setProofFileName] = useState("");
  const [proofFileType, setProofFileType] = useState("");
  const [proofFileSize, setProofFileSize] = useState(0);
  const [proofDataUrl, setProofDataUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [unconfiguredNotice, setUnconfiguredNotice] = useState<string | null>(null);

  // Sync onboarding timer & skip flag whenever active manager account changes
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

  // Tick every second while onboarding is pending so modal reopens on expiry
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

  // If manager clicks "Hospital Details" in navbar while skipped or in limited mode, immediately reopen onboarding
  useEffect(() => {
    if (needsOnboarding && managerModalOpen && accountKey) {
      localStorage.removeItem(getOnboardingSkippedKey(accountKey));
      localStorage.removeItem(getOnboardingLimitedKey(accountKey));
      setSkipped(false);
      setLimitedAccess(false);
      emitStorageSync(getOnboardingLimitedKey(accountKey));
      closeManagerModal();
    }
  }, [needsOnboarding, managerModalOpen, accountKey, closeManagerModal]);

  // Prefill in edit mode or reset when starting fresh onboarding
  useEffect(() => {
    if (isEditMode && session?.managerProfile) {
      const p = session.managerProfile;
      setHospitalName(p.hospitalName || "");
      setFacilityType(p.facilityType || "AYUSH Hospital (Inpatient + OPD)");
      setOwnershipType(p.ownershipType || "Private Limited");
      setAddress(p.address || "");
      setCity(p.city || "");
      setStateName(p.state || "");
      setPincode(p.pincode || "");
      setContactPhone(p.contactPhone || "");
      setContactEmail(p.contactEmail || "");
      setTotalBeds(String(p.totalBeds ?? 0));
      setTherapyRooms(String(p.therapyRooms ?? 4));
      setOperatingHours(p.operatingHours || "08:00 AM – 07:00 PM");
      setAccreditationStatus(p.accreditationStatus || "State AYUSH Certified");
      setRegistrationNumber(p.registrationNumber || "");
      setIssuingAuthority(p.issuingAuthority || "");
      setGstin(p.gstin || "");
      setBmwAuthNumber(p.bmwAuthNumber || "");
      setFireNocNumber(p.fireNocNumber || "");
      setDrugLicenseNumber(p.drugLicenseNumber || "");
      setDesignation(p.designation || "Hospital Manager");
      setProofFileName(p.proofFileName || "");
      setProofFileType(p.proofFileType || "");
      setProofFileSize(p.proofFileSize || 0);
      setProofDataUrl(p.proofDataUrl || "");
      setError(null);
    } else if (needsOnboarding) {
      setHospitalName("");
      setFacilityType("AYUSH Hospital (Inpatient + OPD)");
      setOwnershipType("Private Limited");
      setAddress("");
      setCity("");
      setStateName("");
      setPincode("");
      setContactPhone(session?.phone || "");
      setContactEmail(session?.email || "");
      setTotalBeds("0");
      setTherapyRooms("4");
      setOperatingHours("08:00 AM – 07:00 PM");
      setAccreditationStatus("State AYUSH Certified");
      setRegistrationNumber("");
      setIssuingAuthority("");
      setGstin("");
      setBmwAuthNumber("");
      setFireNocNumber("");
      setDrugLicenseNumber("");
      setDesignation("Hospital Manager");
      setProofFileName("");
      setProofFileType("");
      setProofFileSize(0);
      setProofDataUrl("");
      setError(null);
    }
  }, [isEditMode, needsOnboarding, accountKey, session?.managerProfile, session?.phone, session?.email]);

  // Allow free BROWSING across every page after skip window expiry;
  // block interactive / mutating actions until hospital details are submitted.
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
      return /^(view|close|cancel|timeline|cards|kanban|all\b|prev|previous|next|back\b|find\b|refresh|clinical journey|session logs)/.test(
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

  if (!session || session.role !== "ADMIN" || (session.managerProfile && !managerModalOpen)) {
    return null;
  }

  const remainingMs = Math.max(0, startedAt + SKIP_GRACE_MS - nowMs);
  const graceExpired = !isEditMode && remainingMs <= 0;
  const restrictedMatch = RESTRICTED_ROUTES.find(
    (route) =>
      location.pathname === route.path ||
      location.pathname.startsWith(`${route.path}/`)
  );
  // During the skip window, core operational routes prompt immediately.
  // After skip window expires, browsing is allowed freely in Read-Only Mode —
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
            Hospital details skipped{" "}
            <span className="font-mono text-[#d4a373]">
              • {formatCountdown(remainingMs)} left
            </span>
          </p>
          <p className="text-[10px] text-white/75 truncate">
            Required for Scheduler, Treatment Care & Billing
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

  // After skip window expires, allow free browsing with persistent Read-Only Mode pill.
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
      setError("Please upload a PDF, PNG, JPG, or WEBP document.");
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

  const saveProfile = (
    status: "VERIFIED" | "PENDING_REVIEW",
    verificationSource?: "GEMINI_API" | "NOT_CONFIGURED" | "API_ERROR",
    verificationNote?: string,
    matchedLocation?: string
  ) => {
    localStorage.removeItem(getOnboardingStartedKey(accountKey));
    localStorage.removeItem(getOnboardingSkippedKey(accountKey));
    localStorage.removeItem(getOnboardingLimitedKey(accountKey));
    emitStorageSync(getOnboardingLimitedKey(accountKey));

    updateManagerProfile({
      hospitalName: hospitalName.trim(),
      facilityType,
      ownershipType,
      address: address.trim(),
      city: city.trim(),
      state: stateName.trim(),
      pincode: pincode.trim(),
      contactPhone: contactPhone.trim(),
      contactEmail: contactEmail.trim(),
      totalBeds: Math.floor(Number(totalBeds) || 0),
      therapyRooms: Number(therapyRooms) || 1,
      operatingHours: operatingHours.trim() || undefined,
      accreditationStatus,
      registrationNumber: registrationNumber.trim(),
      issuingAuthority: issuingAuthority.trim(),
      gstin: gstin.trim() || undefined,
      bmwAuthNumber: bmwAuthNumber.trim() || undefined,
      fireNocNumber: fireNocNumber.trim() || undefined,
      drugLicenseNumber: drugLicenseNumber.trim() || undefined,
      designation: designation.trim(),
      proofFileName,
      proofFileType,
      proofFileSize,
      proofDataUrl,
      submittedAt: new Date().toISOString(),
      verificationStatus: status,
      verificationSource,
      verificationNote,
      matchedLocation,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUnconfiguredNotice(null);

    if (!hospitalName.trim()) {
      setError("Please enter your Hospital / Panchakarma Center name.");
      return;
    }
    if (!address.trim() || !city.trim() || !stateName.trim() || !pincode.trim()) {
      setError("Please enter the complete hospital location (address, city, state, and PIN code).");
      return;
    }
    if (!contactPhone.trim()) {
      setError("Please enter the official hospital contact phone number.");
      return;
    }
    if (!contactEmail.trim() || !contactEmail.includes("@")) {
      setError("Please enter a valid official hospital email address.");
      return;
    }
    const parsedRooms = Number(therapyRooms);
    if (!Number.isInteger(parsedRooms) || parsedRooms < 1) {
      setError("Please enter at least 1 Panchakarma therapy room / droni.");
      return;
    }
    const parsedBeds = Number(totalBeds);
    if (!Number.isFinite(parsedBeds) || parsedBeds < 0) {
      setError("Total inpatient beds must be 0 or more.");
      return;
    }
    if (!registrationNumber.trim()) {
      setError("Please enter your Clinical Establishment / AYUSH Registration Number.");
      return;
    }
    if (!issuingAuthority.trim()) {
      setError("Please enter the issuing health authority or board.");
      return;
    }
    if (!designation.trim()) {
      setError("Please enter your designation (e.g., Hospital Manager, Medical Superintendent).");
      return;
    }
    if (!proofFileName || !proofDataUrl) {
      setError("Please upload proof of hospital registration or manager authorization letter.");
      return;
    }

    setVerifying(true);
    try {
      const result = await api.verifyHospital({
        hospital_name: hospitalName.trim(),
        address: address.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
        registration_number: registrationNumber.trim(),
      });

      if (result.verified) {
        saveProfile("VERIFIED", "GEMINI_API", result.reason, result.matched_location);
        return;
      }

      if (result.verification_source === "GEMINI_API") {
        setError(
          `Hospital verification failed: ${result.reason} Please check the hospital name, address, city, state, and PIN code.`
        );
        return;
      }

      // GEMINI_API_KEY not configured or temporary API error — show clear inline notice without any review popup
      setUnconfiguredNotice(result.reason);
    } catch {
      setUnconfiguredNotice(
        "Could not reach the backend verification endpoint right now. Ensure the backend server is running and GEMINI_API_KEY is set in backend/.env."
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div data-onboarding-modal="true" className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white max-w-2xl w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#1b4332] text-[#d4a373] flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#b45309]">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>Hospital Verification & Facility Onboarding</span>
              </div>
              <h2 className="font-serif font-bold text-xl text-[#1b4332]">
                {isEditMode ? "Update Hospital & Manager Details" : "Register Your Hospital Profile"}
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
                onClick={closeManagerModal}
                aria-label="Close hospital details modal"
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
                  <strong>{interactionBlockedPrompt ? "Action locked — complete your hospital details:" : "Skip window expired:"}</strong>{" "}
                  You can continue <strong>browsing in Read-Only Mode</strong>, or complete your hospital details to interact with features.
                </>
              ) : (
                <>
                  <strong>Hospital setup required for {restrictedMatch?.label}:</strong> Please register your hospital name, location, and license details before accessing {restrictedMatch?.label}.
                </>
              )}
            </span>
          </div>
        )}

        <div className="text-xs text-gray-600 space-y-1 bg-[#faf6f1] p-3.5 rounded-2xl border border-[#1b4332]/10">
          <p>
            Signed in as <strong className="text-[#1b4332]">{session.fullName}</strong> (Hospital Manager)
          </p>
          <p>
            Account Email: <strong className="text-[#1b4332]">{session.email}</strong>
          </p>
          <p className="text-[11px] text-gray-500 pt-0.5">
            Based on Indian AYUSH, Clinical Establishments Act &amp; NABH hospital onboarding standards. Submitting automatically scopes your portal to this hospital.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 text-xs">
          {/* SECTION 1: HOSPITAL IDENTITY & LOCATION */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-black uppercase tracking-wider text-[#b45309] border-b border-gray-100 pb-1">
              1. Hospital Identity &amp; Location
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="mgr-hospital-name" className="block font-bold text-[#1b4332] mb-1">
                  Hospital / Panchakarma Center Name *
                </label>
                <input
                  id="mgr-hospital-name"
                  type="text"
                  list="ayursutra-hospitals-list"
                  required
                  placeholder="Select existing center or enter your hospital name"
                  value={hospitalName}
                  onChange={(e) => setHospitalName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-bold text-[#1b4332]"
                />
                <datalist id="ayursutra-hospitals-list">
                  {HOSPITAL_CENTERS.map((center) => (
                    <option key={center} value={center} />
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="mgr-facility-type" className="block font-bold text-[#1b4332] mb-1">
                  Facility Type *
                </label>
                <select
                  id="mgr-facility-type"
                  value={facilityType}
                  onChange={(e) => setFacilityType(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-bold text-[#1b4332]"
                >
                  <option value="AYUSH Hospital (Inpatient + OPD)">AYUSH Hospital (Inpatient + OPD)</option>
                  <option value="Panchakarma Day-Care Center">Panchakarma Day-Care Center</option>
                  <option value="Ayurvedic Wellness & Retreat">Ayurvedic Wellness &amp; Retreat</option>
                  <option value="Clinic / Consultation Center">Clinic / Consultation Center</option>
                </select>
              </div>

              <div>
                <label htmlFor="mgr-ownership" className="block font-bold text-[#1b4332] mb-1">
                  Ownership / Entity Type *
                </label>
                <select
                  id="mgr-ownership"
                  value={ownershipType}
                  onChange={(e) => setOwnershipType(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-bold text-[#1b4332]"
                >
                  <option value="Private Limited">Private Limited (Pvt. Ltd.)</option>
                  <option value="LLP / Partnership">LLP / Partnership</option>
                  <option value="Proprietorship">Proprietorship</option>
                  <option value="Trust / Society">Trust / Society</option>
                  <option value="Government / Aided">Government / Aided</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="mgr-address" className="block font-bold text-[#1b4332] mb-1">
                Full Street Address / Location *
              </label>
              <input
                id="mgr-address"
                type="text"
                required
                placeholder="Building, street, landmark"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="mgr-city" className="block font-bold text-[#1b4332] mb-1">
                  City *
                </label>
                <input
                  id="mgr-city"
                  type="text"
                  required
                  placeholder="e.g. Mumbai"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-medium"
                />
              </div>

              <div>
                <label htmlFor="mgr-state" className="block font-bold text-[#1b4332] mb-1">
                  State *
                </label>
                <input
                  id="mgr-state"
                  type="text"
                  required
                  placeholder="e.g. Maharashtra"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-medium"
                />
              </div>

              <div>
                <label htmlFor="mgr-pin" className="block font-bold text-[#1b4332] mb-1">
                  PIN Code *
                </label>
                <input
                  id="mgr-pin"
                  type="text"
                  required
                  placeholder="e.g. 400001"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-mono font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mgr-phone" className="block font-bold text-[#1b4332] mb-1">
                  Hospital Contact Phone / Emergency Line *
                </label>
                <input
                  id="mgr-phone"
                  type="tel"
                  required
                  placeholder="e.g. +91 22 2345 6789"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-bold"
                />
              </div>

              <div>
                <label htmlFor="mgr-email" className="block font-bold text-[#1b4332] mb-1">
                  Official Hospital Email *
                </label>
                <input
                  id="mgr-email"
                  type="email"
                  required
                  placeholder="admin@yourhospital.org"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-medium"
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: INFRASTRUCTURE & OPERATIONS */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-black uppercase tracking-wider text-[#b45309] border-b border-gray-100 pb-1">
              2. Infrastructure &amp; Operations
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="mgr-beds" className="block font-bold text-[#1b4332] mb-1">
                  Inpatient Beds
                </label>
                <input
                  id="mgr-beds"
                  type="number"
                  min={0}
                  value={totalBeds}
                  onChange={(e) => setTotalBeds(e.target.value)}
                  className="w-full px-3 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-mono font-bold"
                />
              </div>

              <div>
                <label htmlFor="mgr-rooms" className="block font-bold text-[#1b4332] mb-1">
                  Therapy Rooms *
                </label>
                <input
                  id="mgr-rooms"
                  type="number"
                  min={1}
                  required
                  value={therapyRooms}
                  onChange={(e) => setTherapyRooms(e.target.value)}
                  className="w-full px-3 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-mono font-bold"
                />
              </div>

              <div className="col-span-2">
                <label htmlFor="mgr-hours" className="block font-bold text-[#1b4332] mb-1">
                  Operating Hours
                </label>
                <input
                  id="mgr-hours"
                  type="text"
                  placeholder="e.g. 08:00 AM – 07:00 PM"
                  value={operatingHours}
                  onChange={(e) => setOperatingHours(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mgr-accred" className="block font-bold text-[#1b4332] mb-1">
                  NABH / AYUSH Accreditation Status
                </label>
                <select
                  id="mgr-accred"
                  value={accreditationStatus}
                  onChange={(e) => setAccreditationStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-bold text-[#1b4332]"
                >
                  <option value="State AYUSH Certified">State AYUSH Certified</option>
                  <option value="Entry-Level NABH Certified">Entry-Level NABH Certified</option>
                  <option value="Full NABH Accredited">Full NABH Accredited</option>
                  <option value="Not Accredited Yet">Not Accredited Yet</option>
                </select>
              </div>

              <div>
                <label htmlFor="mgr-designation" className="block font-bold text-[#1b4332] mb-1">
                  Your Designation *
                </label>
                <input
                  id="mgr-designation"
                  type="text"
                  required
                  placeholder="e.g. Hospital Manager / Medical Superintendent"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-medium"
                />
              </div>
            </div>
          </div>

          {/* SECTION 3: STATUTORY LICENSES & COMPLIANCE */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-black uppercase tracking-wider text-[#b45309] border-b border-gray-100 pb-1">
              3. Statutory Licenses &amp; Regulatory Compliance
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mgr-reg" className="block font-bold text-[#1b4332] mb-1">
                  Clinical Establishment / AYUSH Reg. No. *
                </label>
                <input
                  id="mgr-reg"
                  type="text"
                  required
                  placeholder="e.g. CEA/MH/AYUSH/2026-0412"
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-mono font-bold"
                />
              </div>

              <div>
                <label htmlFor="mgr-authority" className="block font-bold text-[#1b4332] mb-1">
                  Issuing Health Authority / Board *
                </label>
                <input
                  id="mgr-authority"
                  type="text"
                  required
                  placeholder="e.g. State AYUSH Dept / Municipal Corp"
                  value={issuingAuthority}
                  onChange={(e) => setIssuingAuthority(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-medium"
                />
              </div>

              <div>
                <label htmlFor="mgr-gstin" className="block font-bold text-[#1b4332] mb-1">
                  GSTIN / Tax ID
                </label>
                <input
                  id="mgr-gstin"
                  type="text"
                  placeholder="Optional (e.g. 27AAAAA0000A1Z5)"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-mono font-bold"
                />
              </div>

              <div>
                <label htmlFor="mgr-bmw" className="block font-bold text-[#1b4332] mb-1">
                  Bio-Medical Waste (BMW) Auth. ID
                </label>
                <input
                  id="mgr-bmw"
                  type="text"
                  placeholder="Optional (SPCB authorization)"
                  value={bmwAuthNumber}
                  onChange={(e) => setBmwAuthNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-mono"
                />
              </div>

              <div>
                <label htmlFor="mgr-fire" className="block font-bold text-[#1b4332] mb-1">
                  Fire Safety NOC No.
                </label>
                <input
                  id="mgr-fire"
                  type="text"
                  placeholder="Optional"
                  value={fireNocNumber}
                  onChange={(e) => setFireNocNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-mono"
                />
              </div>

              <div>
                <label htmlFor="mgr-drug" className="block font-bold text-[#1b4332] mb-1">
                  Ayurvedic Drug / Pharmacy License
                </label>
                <input
                  id="mgr-drug"
                  type="text"
                  placeholder="Optional (if dispensing on-site)"
                  value={drugLicenseNumber}
                  onChange={(e) => setDrugLicenseNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl font-mono"
                />
              </div>
            </div>
          </div>

          {/* SECTION 4: PROOF UPLOAD */}
          <div className="space-y-2">
            <label className="block font-bold text-[#1b4332]">
              Proof of Hospital Registration / Authorization Letter (PDF / PNG / JPG, max 2 MB) *
            </label>

            {proofFileName ? (
              <div className="p-3.5 bg-emerald-50 border-2 border-emerald-200 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {proofFileType.startsWith("image/") && proofDataUrl ? (
                    <img
                      src={proofDataUrl}
                      alt="Hospital registration proof preview"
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
                htmlFor="mgr-proof-upload"
                className="flex flex-col items-center justify-center gap-2 p-5 border-2 border-dashed border-[#1b4332]/30 hover:border-[#1b4332] rounded-2xl bg-[#faf6f1] cursor-pointer transition-colors text-center"
              >
                <UploadCloud className="w-7 h-7 text-[#b45309]" />
                <div>
                  <span className="font-bold text-[#1b4332] block">
                    Click to upload Clinical Establishment Certificate / Authorization Letter
                  </span>
                  <span className="text-[10px] text-gray-500">
                    Accepted formats: PDF, PNG, JPG, WEBP (up to 2 MB)
                  </span>
                </div>
                <input
                  id="mgr-proof-upload"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {unconfiguredNotice && (
            <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 text-xs space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#b45309]" />
                <span>{unconfiguredNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => saveProfile("PENDING_REVIEW", "NOT_CONFIGURED", unconfiguredNotice)}
                className="px-3.5 py-1.5 rounded-lg bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-[11px] font-bold cursor-pointer"
              >
                Save &amp; Continue to Portal
              </button>
            </div>
          )}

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
                  onClick={closeManagerModal}
                  className="sm:w-auto px-4 py-3 rounded-xl border-2 border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={clearManagerProfile}
                  className="sm:w-auto px-4 py-3 rounded-xl border-2 border-rose-200 hover:border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear &amp; Start Fresh</span>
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
              disabled={verifying}
              className="flex-1 py-3 px-4 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] disabled:opacity-70 text-white text-xs font-black uppercase tracking-wider shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              {verifying && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {verifying
                  ? "Verifying with Gemini..."
                  : isEditMode
                  ? "Verify & Save Hospital Details"
                  : "Verify with Gemini & Enter Portal"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
