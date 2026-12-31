import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { ROLE_LABELS } from "@/lib/types";
import { FloatingChatbot } from "@/components/FloatingChatbot";
import { ThemeToggleButton } from "@/components/ThemeToggleButton";
import {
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
  AlertCircle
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
  const { session, logout } = useAuth();
  const location = useLocation();
  const [msgIndex, setMsgIndex] = useState(0);
  const [msgVisible, setMsgVisible] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  if (!session) return null;

  const isActive = (path: string) => location.pathname === path;

  const navLinks = [
    { path: "/dashboard", label: "Dashboard", icon: Activity, roles: ["PATIENT", "VAIDYA", "ADMIN", "THERAPIST"] },
    { path: "/schedule", label: "Scheduler", icon: Calendar, roles: ["PATIENT", "VAIDYA", "ADMIN", "THERAPIST"] },
    { path: "/therapy-tracker", label: "Therapy History", icon: History, roles: ["PATIENT", "VAIDYA", "ADMIN", "THERAPIST"] },
    { path: "/treatment-plans", label: "Treatment Care", icon: ClipboardList, roles: ["PATIENT", "VAIDYA", "ADMIN", "THERAPIST"] },
    { path: "/vaidya/patients", label: "Vaidya Clinical", icon: UserCheck, roles: ["VAIDYA", "ADMIN"] },
    { path: "/therapist/vitals", label: "Therapist Vitals", icon: HeartPulse, roles: ["THERAPIST", "VAIDYA"] },
    { path: "/therapist/workload", label: "Workload", icon: Activity, roles: ["ADMIN", "THERAPIST"] },
    { path: "/notifications", label: "Alerts", icon: MessageSquare, roles: ["ADMIN", "VAIDYA", "PATIENT"] },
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
                  return (
                    <Link
                      key={link.path}
                      to={link.path}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs transition-colors ${
                        active
                          ? "bg-[#d4a373] text-[#1b4332] font-bold shadow-sm"
                          : "text-white/90 hover:text-white hover:bg-white/10 font-medium"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{link.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          )}
        </div>
      </header>

      {/* Desktop Hover & Keyboard-Focus Expanding Side Navigation Rail */}
      <aside
        data-ayur-sidebar="true"
        aria-label="Primary Sidebar Navigation"
        className="group hidden lg:flex flex-col justify-between fixed top-16 left-0 bottom-0 z-40 w-16 hover:w-60 focus-within:w-60 bg-[#1b4332] text-white border-r border-emerald-900/60 shadow-lg hover:shadow-2xl focus-within:shadow-2xl transition-[width] duration-200 ease-out overflow-hidden print:hidden"
      >
        <nav className="flex flex-col gap-1.5 px-2.5 py-4 overflow-y-auto overflow-x-hidden">
          {filteredLinks.map((link) => {
            const Icon = link.icon;
            const active = isActive(link.path);
            return (
              <Link
                key={link.path}
                to={link.path}
                title={link.label}
                aria-current={active ? "page" : undefined}
                className={`flex items-center h-11 rounded-xl transition-colors overflow-hidden shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a373] ${
                  active
                    ? "bg-[#d4a373] text-[#1b4332] shadow-sm font-bold"
                    : "text-white/85 hover:text-white hover:bg-white/10 font-semibold"
                }`}
              >
                <span className="w-11 h-11 shrink-0 flex items-center justify-center">
                  <Icon className="w-[18px] h-[18px]" />
                </span>
                <span className="text-xs whitespace-nowrap pr-3 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150">
                  {link.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom Sign Out inside Sidebar Rail */}
        <div className="px-2.5 py-3 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={logout}
            title="Sign Out"
            className="w-full flex items-center h-11 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a373]"
          >
            <span className="w-11 h-11 shrink-0 flex items-center justify-center">
              <LogOut className="w-[18px] h-[18px]" />
            </span>
            <span className="text-xs font-semibold whitespace-nowrap pr-3 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150">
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
          </div>
        )}

      <FloatingChatbot />
    </>
  );
}
