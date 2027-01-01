import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useStorageSync } from "@/lib/useStorageSync";
import { ROLE_LABELS } from "@/lib/types";
import { FloatingChatbot } from "@/components/FloatingChatbot";
import { ThemeToggleButton } from "@/components/ThemeToggleButton";
import {
  LayoutDashboard,
  Calendar,
  Activity,
  UserCheck,
  FileText,
  HeartPulse,
  LogOut,
  User,
  Shield,
  ClipboardList,
  MessageSquare,
  Sliders,
  ShieldCheck,
  History,
  Leaf,
  Menu,
  X,
  Clock,
  AlertCircle,
  Stethoscope,
  RotateCcw,
  Pin,
  PinOff,
  Building2,
  Lock,
} from "lucide-react";

const PANCHAKARMA_MESSAGES = [
  "Harmonize Vata, Pitta & Kapha through five sacred therapies.",
  "Purvakarma prepares the body with warm oils & gentle steam.",
  "Abhyanga oil therapy nourishes tissues & restores smooth flow.",
  "Shirodhara's warm stream calms the mind for deeper sleep.",
  "Balanced Agni is the true root of lasting Ayurvedic health.",
  "Samsarjana diet gently rebuilds strength after deep detox.",
  "Clear Ama toxins from subtle channels for lasting clarity.",
  "Basti nourishes the colon & gently grounds aggravated Vata.",
  "Nasya clears the sinuses & sharpens breath and calm focus.",
  "Vamana & Virechana restore balance to Kapha and Pitta.",
  "Daily Dinacharya rhythm deepens every therapy's lasting benefit.",
  "Rasayana rejuvenation rebuilds Ojas, glow & natural immunity.",
];

export function Navbar() {
  const {
    session,
    logout,
    openDoctorModal,
    clearDoctorProfile,
    openManagerModal,
  } = useAuth();
  const location = useLocation();
  const [msgIndex, setMsgIndex] = useState(0);
  const [msgVisible, setMsgVisible] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarPinned, setSidebarPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem("ayursutra_sidebar_pinned") === "true";
    } catch {
      return false;
    }
  });

  const toggleSidebarPin = () => {
    setSidebarPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("ayursutra_sidebar_pinned", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let swapTimer: ReturnType<typeof setTimeout> | undefined;
    const interval = setInterval(() => {
      setMsgVisible(false);
      swapTimer = setTimeout(() => {
        setMsgIndex((prev) => (prev + 1) % PANCHAKARMA_MESSAGES.length);
        setMsgVisible(true);
      }, 800);
    }, 8500);

    return () => {
      clearInterval(interval);
      if (swapTimer) clearTimeout(swapTimer);
    };
  }, []);

  const accountKey = (session?.email || session?.uid || "").toLowerCase().trim();
  const limitedKey =
    session?.role === "VAIDYA"
      ? `ayursutra_doctor_onboarding_limited_${accountKey}`
      : session?.role === "ADMIN"
      ? `ayursutra_manager_onboarding_limited_${accountKey}`
      : "";
  const startedKey =
    session?.role === "VAIDYA"
      ? `ayursutra_doctor_onboarding_started_${accountKey}`
      : session?.role === "ADMIN"
      ? `ayursutra_manager_onboarding_started_${accountKey}`
      : "";

  const computeIsLimited = useCallback(() => {
    if (!session || !accountKey) return false;
    if (session.role === "VAIDYA" && !session.doctorProfile) {
      if (localStorage.getItem(limitedKey) === "true") return true;
      const started = Number(localStorage.getItem(startedKey) || 0);
      if (started > 0 && Date.now() - started >= 3 * 60 * 1000) return true;
    }
    if (session.role === "ADMIN" && !session.managerProfile) {
      if (localStorage.getItem(limitedKey) === "true") return true;
      const started = Number(localStorage.getItem(startedKey) || 0);
      if (started > 0 && Date.now() - started >= 10 * 60 * 1000) return true;
    }
    return false;
  }, [session, accountKey, limitedKey, startedKey]);

  const [isLimitedMode, setIsLimitedMode] = useState<boolean>(computeIsLimited);

  useEffect(() => {
    setIsLimitedMode(computeIsLimited());
  }, [computeIsLimited, location.pathname]);

  useStorageSync(
    limitedKey ? [limitedKey, startedKey] : undefined,
    useCallback(() => setIsLimitedMode(computeIsLimited()), [computeIsLimited])
  );

  if (!session) return null;

  const isNavLinkLocked = (path: string) => {
    if (path === "/dashboard") return false;
    // After skip window expires, browsing is allowed freely — only actions/edits are locked
    if (isLimitedMode) return false;
    if (session.role === "VAIDYA" && !session.doctorProfile) {
      return ["/schedule", "/vaidya/patients", "/therapy-tracker"].includes(path);
    }
    if (session.role === "ADMIN" && !session.managerProfile) {
      return ["/schedule", "/treatment-plans", "/billing"].includes(path);
    }
    return false;
  };

  const isActive = (path: string) => location.pathname === path;

  const navLinks = [
    { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["PATIENT", "VAIDYA", "ADMIN", "THERAPIST"] },
    { path: "/schedule", label: "Scheduler", icon: Calendar, roles: ["PATIENT", "VAIDYA", "ADMIN", "THERAPIST"] },
    { path: "/therapy-tracker", label: "Therapy History", icon: History, roles: ["PATIENT", "VAIDYA", "ADMIN", "THERAPIST"] },
    { path: "/treatment-plans", label: "Treatment Care", icon: ClipboardList, roles: ["PATIENT", "VAIDYA", "ADMIN", "THERAPIST"] },
    { path: "/vaidya/patients", label: "Vaidya Clinical", icon: UserCheck, roles: ["VAIDYA", "ADMIN"] },
    { path: "/therapist/vitals", label: "Therapist Vitals", icon: HeartPulse, roles: ["THERAPIST", "VAIDYA"] },
    { path: "/therapist/workload", label: "Workload", icon: Activity, roles: ["ADMIN", "THERAPIST"] },
    { path: "/notifications", label: "Alerts", icon: MessageSquare, roles: ["ADMIN", "VAIDYA", "PATIENT", "THERAPIST"] },
    { path: "/billing", label: "Billing", icon: FileText, roles: ["ADMIN", "PATIENT"] },
    { path: "/admin/master", label: "Master", icon: Sliders, roles: ["ADMIN"] },
    { path: "/admin/audit-logs", label: "Audit Logs", icon: ShieldCheck, roles: ["ADMIN"] },
  ];

  const filteredLinks = navLinks.filter((link) => link.roles.includes(session.role));

  return (
    <>
      {/* Fixed Full-Width Top Header on desktop, sticky natural height on mobile */}
      <header className="sticky top-0 lg:fixed lg:top-0 lg:left-0 lg:right-0 z-50 bg-[#1b4332] text-white shadow-lg border-b border-emerald-900/50 print:hidden">
        <div className="px-3 sm:px-6 lg:px-6">
          <div className="flex items-center justify-between h-16 gap-2 sm:gap-4">
            {/* Logo */}
            <Link to="/dashboard" className="flex items-center gap-2 sm:gap-2.5 shrink-0 min-w-0 group">
              <img
                src="/assets/images/ayursutra_logo.png"
                alt="AyurSutra"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover bg-white shadow-md shrink-0 ring-1 ring-[#d4a373]/60"
              />
              <div className="min-w-0">
                <span className="text-lg sm:text-xl font-bold font-serif text-white tracking-tight leading-none block truncate">
                  AyurSutra
                </span>
                <span className="hidden sm:block text-[10px] tracking-widest text-[#d4a373] uppercase font-bold font-sans mt-0.5">
                  आयुसूत्र PANCHAKARMA
                </span>
              </div>
            </Link>

            {/* Center Rotating Panchakarma Wisdom Ticker (replaces old top nav space) */}
            <div className="hidden lg:flex flex-1 items-center justify-center px-4 min-w-0">
              <div className="inline-flex items-center gap-2.5 px-5 py-1.5 rounded-full bg-white/5 border border-[#d4a373]/30 max-w-full overflow-hidden">
                <Leaf className="w-3.5 h-3.5 text-[#d4a373] shrink-0" />
                <span
                  key={msgIndex}
                  className={`text-xs font-serif italic text-[#faf6f1]/95 tracking-wide whitespace-nowrap truncate transition-all duration-700 ease-in-out ${
                    msgVisible ? "animate-ayur-ticker-in" : "opacity-0 -translate-y-2"
                  }`}
                >
                  {PANCHAKARMA_MESSAGES[msgIndex]}
                </span>
              </div>
            </div>

            {/* User Info & Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <ThemeToggleButton showLabel />

              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-semibold text-[#d4a373]">
                <Shield className="w-3.5 h-3.5" />
                <span>{ROLE_LABELS[session.role]}</span>
              </div>

              {session.role === "VAIDYA" && (
                <button
                  type="button"
                  onClick={openDoctorModal}
                  title="Enter or update doctor details"
                  aria-label="Enter or update doctor details"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#d4a373]/20 hover:bg-[#d4a373]/30 border border-[#d4a373]/50 text-[#d4a373] text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Doctor Details</span>
                </button>
              )}

              {session.role === "ADMIN" && (
                <button
                  type="button"
                  onClick={openManagerModal}
                  title="Enter or update hospital details"
                  aria-label="Enter or update hospital details"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#d4a373]/20 hover:bg-[#d4a373]/30 border border-[#d4a373]/50 text-[#d4a373] text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Hospital Details</span>
                </button>
              )}

              <div className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 border-l border-white/20">
                <div
                  title={session.fullName}
                  className="w-8 h-8 rounded-full bg-[#d4a373] text-[#1b4332] flex items-center justify-center text-xs font-bold shadow shrink-0"
                >
                  {session.fullName ? session.fullName.charAt(0).toUpperCase() : <User className="w-4 h-4" />}
                </div>
                <span className="hidden sm:inline text-xs font-bold text-white max-w-[120px] md:max-w-[140px] truncate">
                  {session.fullName}
                </span>
                <button
                  onClick={logout}
                  title="Sign Out"
                  className="hidden lg:inline-flex p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors ml-0.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>

              {/* Mobile / Tablet Drawer Toggle */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={mobileMenuOpen}
                className="lg:hidden p-2 rounded-xl text-white/90 hover:text-white hover:bg-white/10 border border-white/15 transition-colors cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Navigation Drawer (< lg screens — shows ALL role links cleanly) */}
          {mobileMenuOpen && (
            <div className="lg:hidden py-3 border-t border-white/15 space-y-3 max-h-[calc(100dvh-4rem)] overflow-y-auto">
              <div className="flex items-center justify-between px-2 pb-2 border-b border-white/10">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{session.fullName}</p>
                  <p className="text-[10px] text-[#d4a373] font-semibold flex items-center gap-1 mt-0.5">
                    <Shield className="w-3 h-3" />
                    <span>{ROLE_LABELS[session.role]}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              <nav className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {filteredLinks.map((link) => {
                  const Icon = link.icon;
                  const active = isActive(link.path);
                  const locked = isNavLinkLocked(link.path);
                  return (
                    <Link
                      key={link.path}
                      to={link.path}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs transition-colors ${
                        active
                          ? "bg-[#d4a373] text-[#1b4332] font-bold shadow-sm"
                          : locked
                          ? "text-white/50 hover:text-white/80 hover:bg-white/5 font-medium"
                          : "text-white/90 hover:text-white hover:bg-white/10 font-medium"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate flex-1">{link.label}</span>
                      {locked && <Lock className="w-3 h-3 text-[#d4a373] shrink-0" />}
                    </Link>
                  );
                })}
              </nav>
            </div>
          )}
        </div>
      </header>

      {/* Desktop Hover, Keyboard-Focus & Pinnable Side Navigation Rail */}
      <aside
        data-ayur-sidebar="true"
        data-ayur-sidebar-pinned={sidebarPinned ? "true" : "false"}
        aria-label="Primary Sidebar Navigation"
        className={`group hidden lg:flex flex-col fixed top-16 left-0 bottom-0 z-40 ${
          sidebarPinned ? "w-60 shadow-xl" : "w-16 hover:w-60 focus-within:w-60 shadow-lg hover:shadow-2xl focus-within:shadow-2xl"
        } bg-[#1b4332] text-white border-r border-emerald-900/60 transition-[width] duration-200 ease-out overflow-hidden print:hidden`}
      >
        {/* Subtle expanded header showing current role */}
        <div className="px-2 pt-3 pb-1.5 shrink-0 flex items-center h-9 overflow-hidden">
          <div className="w-12 shrink-0 flex items-center justify-center">
            <span className="w-2 h-2 rounded-full bg-[#d4a373]" />
          </div>
          <span
            className={`text-[10px] font-black uppercase tracking-widest text-[#d4a373] whitespace-nowrap pr-2 transition-opacity duration-150 ${
              sidebarPinned ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
            }`}
          >
            {ROLE_LABELS[session.role]}
          </span>
        </div>

        {/* Scrollable Navigation Links (scrollbar hidden so icons are never squeezed/clipped) */}
        <nav className="ayur-no-scrollbar flex-1 min-h-0 flex flex-col gap-1 px-2 py-1.5 overflow-y-auto overflow-x-hidden">
          {filteredLinks.map((link) => {
            const Icon = link.icon;
            const active = isActive(link.path);
            const locked = isNavLinkLocked(link.path);
            return (
              <Link
                key={link.path}
                to={link.path}
                title={locked ? `${link.label} (Complete profile to unlock)` : link.label}
                aria-current={active ? "page" : undefined}
                className={`flex items-center h-10 rounded-xl transition-colors overflow-hidden shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a373] ${
                  active
                    ? "bg-[#d4a373] text-[#1b4332] shadow-sm font-bold"
                    : locked
                    ? "text-white/45 hover:text-white/80 hover:bg-white/5 font-medium"
                    : "text-white/85 hover:text-white hover:bg-white/10 font-semibold"
                }`}
              >
                <span className="w-12 h-10 shrink-0 flex items-center justify-center relative">
                  <Icon className="w-[18px] h-[18px]" />
                  {locked && (
                    <Lock className="w-2.5 h-2.5 text-[#d4a373] absolute bottom-1.5 right-2 bg-[#1b4332] rounded-full" />
                  )}
                </span>
                <span
                  className={`text-xs whitespace-nowrap pr-2 flex-1 truncate transition-opacity duration-150 ${
                    sidebarPinned ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                  }`}
                >
                  {link.label}
                </span>
                {locked && (
                  <Lock
                    className={`w-3 h-3 text-[#d4a373]/90 mr-2.5 shrink-0 transition-opacity duration-150 ${
                      sidebarPinned ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                    }`}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Pin & Sign Out Controls inside Sidebar Rail */}
        <div className="px-2 py-2.5 border-t border-white/10 shrink-0 flex flex-col gap-1">
          <button
            type="button"
            onClick={toggleSidebarPin}
            title={sidebarPinned ? "Collapse sidebar" : "Pin sidebar open"}
            aria-label={sidebarPinned ? "Collapse sidebar" : "Pin sidebar open"}
            aria-pressed={sidebarPinned}
            className="w-full flex items-center h-10 rounded-xl text-white/75 hover:text-white hover:bg-white/10 transition-colors overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a373]"
          >
            <span className="w-12 h-10 shrink-0 flex items-center justify-center">
              {sidebarPinned ? <PinOff className="w-[17px] h-[17px] text-[#d4a373]" /> : <Pin className="w-[17px] h-[17px]" />}
            </span>
            <span
              className={`text-xs font-semibold whitespace-nowrap pr-3 transition-opacity duration-150 ${
                sidebarPinned ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
              }`}
            >
              {sidebarPinned ? "Collapse Sidebar" : "Pin Sidebar"}
            </span>
          </button>

          <button
            type="button"
            onClick={logout}
            title="Sign Out"
            className="w-full flex items-center h-10 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a373]"
          >
            <span className="w-12 h-10 shrink-0 flex items-center justify-center">
              <LogOut className="w-[18px] h-[18px]" />
            </span>
            <span
              className={`text-xs font-semibold whitespace-nowrap pr-3 transition-opacity duration-150 ${
                sidebarPinned ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
              }`}
            >
              Sign Out
            </span>
          </button>
        </div>
      </aside>

      {/* Spacer for fixed top header (desktop only) */}
      <div className="hidden lg:block lg:h-16 shrink-0 print:hidden" />

      {/* Doctor Credential Verification Status Banner */}
      {session.role === "VAIDYA" &&
        session.doctorProfile &&
        session.doctorProfile.verificationStatus !== "VERIFIED" && (
          <div
            className={`px-4 py-2.5 text-xs border-b print:hidden flex flex-wrap items-center justify-center gap-2 text-center ${
              session.doctorProfile.verificationStatus === "REJECTED"
                ? "bg-rose-50 border-rose-200 text-rose-900"
                : "bg-amber-50 border-amber-200 text-amber-900"
            }`}
          >
            {session.doctorProfile.verificationStatus === "REJECTED" ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-700" />
            ) : (
              <Clock className="w-4 h-4 shrink-0 text-amber-700" />
            )}
            <span>
              <strong>
                {session.doctorProfile.verificationStatus === "REJECTED"
                  ? "Credential Verification Needs Attention:"
                  : "Credential Verification Pending Review:"}
              </strong>{" "}
              Reg. <span className="font-mono font-bold">{session.doctorProfile.registrationNumber}</span>{" "}
              {session.doctorProfile.verificationStatus === "REJECTED"
                ? session.doctorProfile.reviewNote || "Please contact the Hospital Manager to re-verify your proof."
                : "is awaiting Hospital Manager approval in the Admin Console."}
            </span>

            <div className="inline-flex items-center gap-2 ml-1">
              <button
                type="button"
                onClick={openDoctorModal}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-[11px] font-bold transition-colors cursor-pointer"
              >
                <Stethoscope className="w-3 h-3" />
                <span>Update Details</span>
              </button>
              <button
                type="button"
                onClick={clearDoctorProfile}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-current/30 hover:bg-black/5 text-[11px] font-bold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset & Re-enter</span>
              </button>
            </div>
          </div>
        )}

      <FloatingChatbot />
    </>
  );
}
