import { useCallback, useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api-client";
import {
  DOCTOR_APPLICATIONS_KEY,
  HOSPITAL_CENTERS,
  getDoctorApplications,
  getManagerHospital,
  mapApiDoctorApplication,
  setManagerHospital,
  updateDoctorVerificationStatus,
} from "@/lib/patientBookingStore";
import { useStorageSync } from "@/lib/useStorageSync";
import type { DoctorApplication, DoctorProfile } from "@/lib/types";
import {
  Sliders,
  Shield,
  Building,
  Check,
  X,
  Sparkles,
  Bot,
  MessageSquare,
  Stethoscope,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  FileCheck2,
  Download,
  Eye,
  AlertCircle,
} from "lucide-react";

function mergeApplications(localApps: DoctorApplication[], remoteApps: DoctorApplication[]): DoctorApplication[] {
  const map = new Map<string, DoctorApplication>();

  for (const app of localApps) {
    const key = (app.email || app.uid).toLowerCase().trim();
    map.set(key, app);
  }

  for (const remote of remoteApps) {
    const key = (remote.email || remote.uid).toLowerCase().trim();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, remote);
    } else {
      map.set(key, {
        ...existing,
        ...remote,
        proofDataUrl: remote.proofDataUrl || existing.proofDataUrl,
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );
}

export default function AdminMasterPage() {
  const { session } = useAuth();
  const [activeCenter, setActiveCenter] = useState<string>(() =>
    getManagerHospital(session?.uid, session?.email)
  );

  const handleCenterChange = (hospital: string) => {
    setActiveCenter(hospital);
    if (session?.uid) {
      setManagerHospital(session.uid, session.email, hospital);
    }
  };
  const [featureToggles, setFeatureToggles] = useState({
    aiAssistant: true,
    whatsappAlerts: true,
    strictGenderMatching: true,
    fernetEncryption: true,
    autoSanitationBuffer: true,
  });

  const [applications, setApplications] = useState<DoctorApplication[]>(() => getDoctorApplications());
  const [statusFilter, setStatusFilter] = useState<"ALL" | DoctorProfile["verificationStatus"]>("ALL");
  const [loadingApps, setLoadingApps] = useState(false);
  const [previewApp, setPreviewApp] = useState<DoctorApplication | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    setLoadingApps(true);
    const localApps = getDoctorApplications();
    try {
      const remoteRaw = await api.getDoctorApplications();
      const remoteApps = Array.isArray(remoteRaw) ? remoteRaw.map(mapApiDoctorApplication) : [];
      setApplications(mergeApplications(localApps, remoteApps));
    } catch {
      setApplications(localApps);
    } finally {
      setLoadingApps(false);
    }
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  useStorageSync([DOCTOR_APPLICATIONS_KEY], () => {
    void loadApplications();
  });

  const handleStatusChange = (
    app: DoctorApplication,
    newStatus: DoctorProfile["verificationStatus"]
  ) => {
    const key = (app.email || app.uid).toLowerCase().trim();
    const note = reviewNotes[key]?.trim() || undefined;
    updateDoctorVerificationStatus(app, newStatus, note);
    setApplications((prev) =>
      prev.map((item) =>
        (item.email || item.uid).toLowerCase().trim() === key
          ? {
              ...item,
              verificationStatus: newStatus,
              reviewedAt: newStatus === "PENDING_REVIEW" ? undefined : new Date().toISOString(),
              reviewNote: note ?? item.reviewNote,
            }
          : item
      )
    );
    const label =
      newStatus === "VERIFIED"
        ? "verified"
        : newStatus === "REJECTED"
        ? "marked for changes / rejected"
        : "reset to pending review";
    setFeedback(`Dr. ${app.fullName} has been ${label}.`);
    setTimeout(() => setFeedback(null), 4000);
  };

  const counts = useMemo(() => {
    return {
      ALL: applications.length,
      PENDING_REVIEW: applications.filter((a) => a.verificationStatus === "PENDING_REVIEW").length,
      VERIFIED: applications.filter((a) => a.verificationStatus === "VERIFIED").length,
      REJECTED: applications.filter((a) => a.verificationStatus === "REJECTED").length,
    };
  }, [applications]);

  const filteredApplications = useMemo(() => {
    if (statusFilter === "ALL") return applications;
    return applications.filter((a) => a.verificationStatus === statusFilter);
  }, [applications, statusFilter]);

  const toggleFeature = (key: keyof typeof featureToggles) => {
    setFeatureToggles((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const centers = HOSPITAL_CENTERS;

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200 pb-6">
          <div>
            <div className="flex items-center gap-2 text-[#1b4332] text-xs font-semibold tracking-wider uppercase mb-1">
              <Sliders className="w-4 h-4 text-[#d4a373]" />
              <span>Phase 3 Sprint 3.2 Master Command Desk</span>
            </div>
            <h1 className="text-3xl font-bold font-serif text-[#1b4332]">
              Super Admin Master Console & Feature Switcher
            </h1>
            <p className="text-gray-600 text-sm mt-1">
              Global feature toggles, doctor credential verification queue, and multi-center system configurations.
            </p>
          </div>
        </div>

        {/* Center Selector Bar */}
        <div className="ayur-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1b4332]">
            <Building className="w-4 h-4 text-[#d4a373]" />
            <span>Active Healthcare Center:</span>
          </div>

          <select
            value={activeCenter}
            onChange={(e) => handleCenterChange(e.target.value)}
            className="rounded-xl border border-gray-200 text-xs font-bold text-gray-900 px-4 py-2 focus:border-[#1b4332] focus:outline-none w-full sm:w-auto"
          >
            {centers.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* Doctor Verification & Credential Review Queue */}
        <section className="ayur-card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1b4332] text-[#d4a373] flex items-center justify-center shrink-0">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif font-bold text-lg text-[#1b4332]">
                  Doctor Verification Queue
                </h2>
                <p className="text-xs text-gray-600 mt-0.5">
                  Review submitted AYUSH/NCISM registration details and proof documents before marking Vaidyas verified.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadApplications()}
              disabled={loadingApps}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 hover:border-[#1b4332] text-xs font-bold text-[#1b4332] transition-colors cursor-pointer self-start sm:self-auto disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingApps ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>

          {feedback && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-2">
            {(["ALL", "PENDING_REVIEW", "VERIFIED", "REJECTED"] as const).map((key) => {
              const active = statusFilter === key;
              const label =
                key === "ALL"
                  ? "All"
                  : key === "PENDING_REVIEW"
                  ? "Pending Review"
                  : key === "VERIFIED"
                  ? "Verified"
                  : "Rejected";
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer border ${
                    active
                      ? "bg-[#1b4332] text-white border-[#1b4332]"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:border-[#1b4332]"
                  }`}
                >
                  {label} ({counts[key]})
                </button>
              );
            })}
          </div>

          {filteredApplications.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-[#faf6f1] border border-dashed border-[#1b4332]/20 space-y-2">
              <Stethoscope className="w-8 h-8 text-[#d4a373] mx-auto" />
              <p className="text-sm font-bold text-[#1b4332]">
                No doctor applications in this view
              </p>
              <p className="text-xs text-gray-500 max-w-md mx-auto">
                When a Vaidya completes first-time onboarding and uploads proof of registration, their credential record appears here for approval.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredApplications.map((app) => {
                const appKey = (app.email || app.uid).toLowerCase().trim();
                const badgeClass =
                  app.verificationStatus === "VERIFIED"
                    ? "bg-emerald-100 text-emerald-900 border-emerald-200"
                    : app.verificationStatus === "REJECTED"
                    ? "bg-rose-100 text-rose-900 border-rose-200"
                    : "bg-amber-100 text-amber-900 border-amber-200";
                const StatusIcon =
                  app.verificationStatus === "VERIFIED"
                    ? CheckCircle2
                    : app.verificationStatus === "REJECTED"
                    ? XCircle
                    : Clock;
                const statusLabel =
                  app.verificationStatus === "VERIFIED"
                    ? "Verified"
                    : app.verificationStatus === "REJECTED"
                    ? "Rejected"
                    : "Pending Review";

                return (
                  <div
                    key={appKey}
                    className="p-4 sm:p-5 rounded-2xl bg-[#faf6f1] border border-[#1b4332]/15 space-y-4"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-sm text-[#1b4332]">{app.fullName}</h3>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeClass}`}
                          >
                            <StatusIcon className="w-3 h-3" />
                            <span>{statusLabel}</span>
                          </span>
                        </div>
                        <p className="text-xs text-gray-600">
                          {app.qualification} • {app.specialization} • {app.experienceYears} yrs exp
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-600">
                          <span>
                            Reg: <strong className="font-mono text-[#1b4332]">{app.registrationNumber}</strong>
                          </span>
                          <span>
                            Council: <strong className="text-[#1b4332]">{app.issuingCouncil}</strong>
                          </span>
                          {app.clinicName && (
                            <span>
                              Clinic: <strong className="text-[#1b4332]">{app.clinicName}</strong>
                            </span>
                          )}
                          <span>Email: {app.email}</span>
                          {app.phone && <span>Phone: {app.phone}</span>}
                        </div>
                        <p className="text-[11px] text-gray-500">
                          Submitted: {new Date(app.submittedAt).toLocaleString()}
                          {app.reviewedAt && ` • Reviewed: ${new Date(app.reviewedAt).toLocaleString()}`}
                        </p>
                        {app.reviewNote && (
                          <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 inline-block mt-1">
                            Note: {app.reviewNote}
                          </p>
                        )}
                      </div>

                      {/* Proof Card */}
                      <div className="p-3 rounded-xl bg-white border border-gray-200 flex items-center gap-3 shrink-0 w-full lg:w-auto lg:max-w-xs">
                        <FileCheck2 className="w-6 h-6 text-[#1b4332] shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#1b4332] truncate">{app.proofFileName}</p>
                          <p className="text-[10px] text-gray-500">
                            {app.proofFileSize ? `${(app.proofFileSize / 1024).toFixed(1)} KB` : "Attached"}
                          </p>
                        </div>
                        {app.proofDataUrl ? (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewApp(app)}
                              title="Preview proof"
                              className="p-1.5 rounded-lg hover:bg-gray-100 text-[#1b4332] cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <a
                              href={app.proofDataUrl}
                              download={app.proofFileName}
                              title="Download proof"
                              className="p-1.5 rounded-lg hover:bg-gray-100 text-[#1b4332]"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          </div>
                        ) : (
                          <span
                            title="Proof payload omitted from browser storage due to size limit; sync with backend server running."
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 shrink-0"
                          >
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>No preview</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Review Controls */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2 border-t border-[#1b4332]/10">
                      <input
                        type="text"
                        placeholder="Optional reviewer note (e.g., License verified with NCISM)"
                        value={reviewNotes[appKey] ?? ""}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [appKey]: e.target.value }))
                        }
                        className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs focus:border-[#1b4332] focus:outline-none bg-white"
                      />
                      <div className="flex flex-wrap gap-2 shrink-0">
                        {app.verificationStatus !== "VERIFIED" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(app, "VERIFIED")}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Verify Doctor</span>
                          </button>
                        )}
                        {app.verificationStatus !== "REJECTED" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(app, "REJECTED")}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        )}
                        {app.verificationStatus !== "PENDING_REVIEW" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(app, "PENDING_REVIEW")}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-300 hover:bg-gray-100 text-xs font-bold text-gray-700 cursor-pointer transition-colors"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>Set Pending</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Feature Switches Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <ToggleCard
            title="24/7 AI Patient Care Assistant"
            description="Enables interactive Paschatkarma dietary guidance chatbot for active patients."
            enabled={featureToggles.aiAssistant}
            onToggle={() => toggleFeature("aiAssistant")}
            icon={Bot}
          />
          <ToggleCard
            title="Twilio WhatsApp Reminders"
            description="Automated dietary alert dispatches for Purvakarma ghee protocols."
            enabled={featureToggles.whatsappAlerts}
            onToggle={() => toggleFeature("whatsappAlerts")}
            icon={MessageSquare}
          />
          <ToggleCard
            title="Strict Gender Guard Enforcement"
            description="Enforces male-to-male and female-to-female therapist matching on scheduler."
            enabled={featureToggles.strictGenderMatching}
            onToggle={() => toggleFeature("strictGenderMatching")}
            icon={Shield}
          />
          <ToggleCard
            title="Fernet AES-256 Field Encryption"
            description="Encrypts patient Nadi pulse, BP, and vitals at rest before database storage."
            enabled={featureToggles.fernetEncryption}
            onToggle={() => toggleFeature("fernetEncryption")}
            icon={Sparkles}
          />
        </div>
      </main>

      {/* Proof Preview Modal */}
      {previewApp && (
        <div
          className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewApp(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3">
              <div className="min-w-0">
                <h3 className="font-serif font-bold text-lg text-[#1b4332] truncate">
                  {previewApp.fullName} — Proof Document
                </h3>
                <p className="text-xs text-gray-500 truncate">{previewApp.proofFileName}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewApp(null)}
                aria-label="Close proof preview"
                className="p-2 rounded-full hover:bg-gray-100 text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-center min-h-[260px]">
              {previewApp.proofFileType.startsWith("image/") ? (
                <img
                  src={previewApp.proofDataUrl}
                  alt={`Proof for ${previewApp.fullName}`}
                  className="max-h-[60vh] w-auto object-contain rounded-xl"
                />
              ) : (
                <iframe
                  src={previewApp.proofDataUrl}
                  title={`Proof PDF for ${previewApp.fullName}`}
                  className="w-full h-[60vh] rounded-xl"
                />
              )}
            </div>

            <div className="flex justify-end gap-2">
              <a
                href={previewApp.proofDataUrl}
                download={previewApp.proofFileName}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1b4332] text-white text-xs font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Download Proof</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ToggleCard({
  title,
  description,
  enabled,
  onToggle,
  icon: Icon,
}: {
  title: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
  icon: any;
}) {
  return (
    <div className="ayur-card p-6 flex items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#1b4332]/10 flex items-center justify-center text-[#1b4332] shrink-0 mt-0.5">
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-bold text-sm text-[#1b4332]">{title}</h3>
          <p className="text-xs text-gray-500 mt-0.5">{description}</p>
        </div>
      </div>

      <button
        onClick={onToggle}
        className={`w-14 h-8 rounded-full p-1 transition-colors flex items-center shrink-0 cursor-pointer ${
          enabled ? "bg-[#1b4332] justify-end" : "bg-gray-200 justify-start"
        }`}
      >
        <div className="w-6 h-6 rounded-full bg-white shadow flex items-center justify-center text-xs">
          {enabled ? <Check className="w-3.5 h-3.5 text-[#1b4332]" /> : <X className="w-3.5 h-3.5 text-gray-400" />}
        </div>
      </button>
    </div>
  );
}
