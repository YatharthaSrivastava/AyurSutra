import { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { useStorageSync } from "@/lib/useStorageSync";
import { ROLE_LABELS } from "@/lib/types";
import {
  DOCTOR_APPLICATIONS_KEY,
  SHARED_BILLS_KEY,
  STAFF_ALERTS_KEY,
  getAllHospitalBills,
  getAllSharedBookings,
  getDoctorAlertsKey,
  getDoctorApplications,
  getDoctorDisplayName,
  getDoctorProfileStorageKey,
  getManagerHospital,
  getManagerHospitalStorageKey,
  getManagerProfileStorageKey,
  getPatientStorageKeys,
  matchesHospitalScope,
  type PatientBillingItem,
  type PatientBookingInput,
} from "@/lib/patientBookingStore";
import {
  Calendar,
  Activity,
  UserCheck,
  Bot,
  FileText,
  HeartPulse,
  Sparkles,
  ClipboardList,
  ArrowRight,
  UserPlus,
  MessageSquare,
  Sliders,
  ShieldCheck,
  History,
  ChevronLeft,
  ChevronRight,
  Leaf,
  Flame,
  Shield,
  Heart,
  ArrowUpRight,
  Award,
  CheckCircle,
  Eye,
  Clock,
  Building2,
  MapPin,
  Stethoscope,
  Lock,
  Receipt,
  Users,
  X
} from "lucide-react";

interface TherapySlide {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  therapyTarget: string;
  image: string;
  doshaTag: string;
  icon: any;
}

export default function DashboardPage() {
  const { session } = useAuth();
  const navigate = useNavigate();

  const therapySlides: TherapySlide[] = [
    {
      id: "shirodhara",
      name: "Shirodhara",
      subtitle: "Medicated Oil Stream",
      description: "Continuous warm medicated oil stream poured gently over the forehead to calm the mind, relieve insomnia, and pacify Vata dosha.",
      therapyTarget: "Shirodhara (Taila Dhara)",
      image: "/assets/images/shirodhara.webp",
      doshaTag: "Vata & Mind Calm",
      icon: Sparkles,
    },
    {
      id: "abhyanga",
      name: "Abhyanga & Swedana",
      subtitle: "Full Body Herb Massage & Steam",
      description: "Synchronized herbal oil massage followed by steam bath to nourish tissues, unblock body srotas, and release deep ama toxins.",
      therapyTarget: "Abhyanga & Swedana (Purvakarma)",
      image: "/assets/images/abhyanga.webp",
      doshaTag: "Nourish & Circulation",
      icon: Leaf,
    },
    {
      id: "katibasti",
      name: "Kati Basti",
      subtitle: "Lumbar Oil Reservoir Therapy",
      description: "Warm medicated oil retained in a herbal dough ring over the lumbosacral region to relieve chronic back pain and strengthen spine.",
      therapyTarget: "Kati Basti (Lumbar Therapy)",
      image: "/assets/images/katibasti.webp",
      doshaTag: "Spine & Joint Health",
      icon: Heart,
    },
    {
      id: "netrabasti",
      name: "Netra Tarpana (Basti)",
      subtitle: "Ocular Rejuvenation Therapy",
      description: "Ghee reservoir treatment for the eyes to improve vision, soothe strain, and nourish optic nerves.",
      therapyTarget: "Nasya Karma & Mukha Abhyanga",
      image: "/assets/images/hero_banner.webp",
      doshaTag: "Eye Care & Vision",
      icon: Eye,
    },
    {
      id: "virechana",
      name: "Virechana Karma",
      subtitle: "Therapeutic Herbal Purgation",
      description: "Pitta detoxification targeting the small intestine and liver for skin clarity, blood purification, and metabolic balance.",
      therapyTarget: "Virechana Karma Preparation",
      image: "/assets/images/hero_banner.webp",
      doshaTag: "Pitta Heat Clear",
      icon: Flame,
    },
    {
      id: "basti",
      name: "Kashaya Basti",
      subtitle: "Medicated Enema Therapy",
      description: "Herbal decoction enema procedure considered the half of all Ayurvedic treatments for colon health and Vata pacification.",
      therapyTarget: "Kashaya Basti (Pradhanakarma)",
      image: "/assets/images/shirodhara.webp",
      doshaTag: "Vata & Colon Balance",
      icon: Shield,
    },
  ];

  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [reminderDismissed, setReminderDismissed] = useState(false);
  const [syncVersion, setSyncVersion] = useState(0);

  const handleBookingSync = useCallback(() => {
    setSyncVersion((v) => v + 1);
  }, []);

  useStorageSync(
    session?.role === "PATIENT"
      ? [getPatientStorageKeys(session.uid).schedules]
      : undefined,
    handleBookingSync
  );

  // Load active upcoming bookings for the signed-in patient (Dashboard reminder popup)
  const upcomingBookings = useMemo<PatientBookingInput[]>(() => {
    if (!session || session.role !== "PATIENT") return [];
    const raw = localStorage.getItem(getPatientStorageKeys(session.uid).schedules);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (b: PatientBookingInput) =>
            b && b.status !== "COMPLETED" && b.status !== "CANCELLED"
        )
        .sort((a: PatientBookingInput, b: PatientBookingInput) =>
          (a.date || "").localeCompare(b.date || "")
        );
    } catch {
      return [];
    }
  }, [session?.uid, session?.role, syncVersion]);

  const showBookingReminder =
    Boolean(session && session.role === "PATIENT" && session.age) &&
    upcomingBookings.length > 0 &&
    !reminderDismissed;

  // Auto-advance slideshow timer
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % therapySlides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [therapySlides.length]);

  const handleNextSlide = () => {
    setCurrentSlideIndex((prev) => (prev + 1) % therapySlides.length);
  };

  const handlePrevSlide = () => {
    setCurrentSlideIndex((prev) => (prev - 1 + therapySlides.length) % therapySlides.length);
  };

  const handleTherapyClick = (targetTherapy: string) => {
    navigate(`/schedule?therapy=${encodeURIComponent(targetTherapy)}`);
  };

  if (!session) return null;

  if (session.role === "ADMIN") {
    return <HospitalManagerDashboardView session={session} />;
  }

  if (session.role === "VAIDYA") {
    return <DoctorDashboardView session={session} />;
  }

  if (session.role === "PATIENT") {
    return <PatientDashboardView session={session} therapySlides={therapySlides} />;
  }

  const activeSlide = therapySlides[currentSlideIndex];

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* ========================================================================= */}
        {/* 1. TOP FULL-WIDTH HERO SECTION (Book Appointment Box)                    */}
        {/* ========================================================================= */}
        <div className="ayur-card p-8 sm:p-10 rounded-3xl bg-white/90 shadow-xl relative overflow-hidden border-2 border-[#1b4332]/15">
          {/* Background High-Res AyurSutra Branding Image with clear visibility */}
          <div className="absolute inset-0 z-0 pointer-events-none">
            <img
              src="/assets/images/ayursutra_branding_hero.webp"
              alt="Ayurvedic Panchakarma Background"
              className="w-full h-full object-cover object-center scale-105 opacity-85"
            />
            {/* Horizontal gradient allowing right side to be crystal clear while preserving text contrast on the left */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#faf6f1]/95 via-[#faf6f1]/65 to-transparent"></div>
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Main Text Content */}
            <div className="lg:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#faedcd]/80 border border-[#d4a373] text-[#78350f] text-xs font-bold tracking-widest uppercase shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-[#b45309]" />
                <span>AYURVEDA × DIGITAL TECHNOLOGY</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-serif font-black text-[#1b4332] leading-tight">
                Smarter healthcare, <br />
                <span className="italic font-serif font-normal text-[#1b4332]">rooted in Ayurveda.</span>
              </h1>

              <p className="text-[#143628] text-sm sm:text-base leading-relaxed max-w-2xl font-semibold">
                Logged in as <strong className="text-[#1b4332] font-black">{session.fullName}</strong> ({ROLE_LABELS[session.role]}). A digital platform for Panchakarma management, connected patient care, zero-conflict therapy scheduling, and 24/7 AI-guided recovery.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/schedule"
                  className="px-6 py-3.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-bold shadow-xl transition-all flex items-center gap-2 group border-2 border-[#1b4332]"
                >
                  <Calendar className="w-4 h-4 text-[#d4a373]" />
                  <span>Book Appointment</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#d4a373] group-hover:translate-x-1 transition-transform" />
                </Link>

                <button
                  onClick={() => {
                    const el = document.getElementById("homepage-slideshow");
                    el?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="px-5 py-3.5 rounded-xl border-2 border-[#1b4332]/20 hover:border-[#1b4332] text-gray-800 text-xs font-bold bg-white/90 shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Leaf className="w-4 h-4 text-[#1b4332]" />
                  <span>Explore Therapies</span>
                </button>
              </div>
            </div>

            {/* Right Pillar Badges with crisp box outlines */}
            <div className="lg:col-span-4 grid grid-cols-2 gap-3.5">
              <div className="bg-white/90 backdrop-blur-md p-4.5 rounded-2xl border-2 border-[#1b4332]/15 text-center space-y-1.5 shadow-sm hover:border-[#1b4332] transition-colors">
                <div className="w-10 h-10 rounded-full bg-[#1b4332] text-[#d4a373] flex items-center justify-center mx-auto font-bold shadow-xs">
                  <Leaf className="w-4.5 h-4.5" />
                </div>
                <h4 className="text-xs font-serif font-bold text-[#1b4332]">Detoxify Body</h4>
                <p className="text-[10px] text-gray-600 font-medium">Purge toxins (Ama)</p>
              </div>

              <div className="bg-white/90 backdrop-blur-md p-4.5 rounded-2xl border-2 border-[#1b4332]/15 text-center space-y-1.5 shadow-sm hover:border-[#1b4332] transition-colors">
                <div className="w-10 h-10 rounded-full bg-[#1b4332] text-[#d4a373] flex items-center justify-center mx-auto font-bold shadow-xs">
                  <Flame className="w-4.5 h-4.5" />
                </div>
                <h4 className="text-xs font-serif font-bold text-[#1b4332]">Balance Doshas</h4>
                <p className="text-[10px] text-gray-600 font-medium">Vata - Pitta - Kapha</p>
              </div>

              <div className="bg-white/90 backdrop-blur-md p-4.5 rounded-2xl border-2 border-[#1b4332]/15 text-center space-y-1.5 shadow-sm hover:border-[#1b4332] transition-colors">
                <div className="w-10 h-10 rounded-full bg-[#1b4332] text-[#d4a373] flex items-center justify-center mx-auto font-bold shadow-xs">
                  <Sparkles className="w-4.5 h-4.5" />
                </div>
                <h4 className="text-xs font-serif font-bold text-[#1b4332]">Rejuvenate Mind</h4>
                <p className="text-[10px] text-gray-600 font-medium">Restore Manas peace</p>
              </div>

              <div className="bg-white/90 backdrop-blur-md p-4.5 rounded-2xl border-2 border-[#1b4332]/15 text-center space-y-1.5 shadow-sm hover:border-[#1b4332] transition-colors">
                <div className="w-10 h-10 rounded-full bg-[#1b4332] text-[#d4a373] flex items-center justify-center mx-auto font-bold shadow-xs">
                  <Heart className="w-4.5 h-4.5" />
                </div>
                <h4 className="text-xs font-serif font-bold text-[#1b4332]">Nurture Soul</h4>
                <p className="text-[10px] text-gray-600 font-medium">Holistic well-being</p>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 2. THERAPY SLIDESHOW SHOWCASE (Positioned DIRECTLY BELOW Hero Box)        */}
        {/* ========================================================================= */}
        <div id="homepage-slideshow" className="ayur-card p-6 sm:p-8 rounded-3xl bg-white shadow-xl space-y-6 border border-gray-200/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
            <div>
              <div className="flex items-center gap-2 text-[#1b4332] text-xs font-bold uppercase tracking-wider mb-1">
                <Sparkles className="w-4 h-4 text-[#d4a373]" />
                <span>Panchakarma Therapies for Holistic Healing</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#1b4332]">
                Therapy Showcase & Quick Scheduler
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-1 font-medium">
                Explore traditional therapies managed through AyurSutra. Click any slide to schedule your treatment session.
              </p>
            </div>

            {/* Slider Navigation Arrows */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handlePrevSlide}
                className="w-10 h-10 rounded-full bg-[#1b4332] hover:bg-[#2d6a4f] text-white flex items-center justify-center shadow-md transition-transform active:scale-95"
                title="Previous Therapy"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={handleNextSlide}
                className="w-10 h-10 rounded-full bg-[#1b4332] hover:bg-[#2d6a4f] text-white flex items-center justify-center shadow-md transition-transform active:scale-95"
                title="Next Therapy"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Featured Active Slide Banner */}
          <div
            onClick={() => handleTherapyClick(activeSlide.therapyTarget)}
            className="relative bg-[#faf6f1] rounded-2xl overflow-hidden shadow-lg border border-gray-200 cursor-pointer group transition-all duration-300 transform hover:scale-[1.005]"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 items-stretch min-h-[300px]">
              {/* Therapy Photo Left */}
              <div className="md:col-span-6 relative h-64 md:h-full min-h-[260px] overflow-hidden">
                <img
                  src={activeSlide.image}
                  alt={activeSlide.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-black/50 via-transparent to-transparent"></div>
                <span className="absolute top-4 left-4 text-xs font-bold px-3 py-1 rounded-full bg-[#1b4332] text-[#d4a373] border border-[#d4a373]/40 shadow-md">
                  {activeSlide.doshaTag}
                </span>
              </div>

              {/* Therapy Info Right */}
              <div className="md:col-span-6 p-6 sm:p-8 space-y-4 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#d4a373] uppercase tracking-wider">
                    <activeSlide.icon className="w-4 h-4 text-[#1b4332]" />
                    <span>{activeSlide.subtitle}</span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-serif font-extrabold text-[#1b4332] group-hover:text-[#2d6a4f] transition-colors flex items-center justify-between">
                    <span>{activeSlide.name}</span>
                    <ArrowUpRight className="w-5 h-5 text-gray-400 group-hover:text-[#1b4332] group-hover:translate-x-1 transition-all" />
                  </h3>

                  <p className="text-xs sm:text-sm text-gray-600 leading-relaxed font-medium">
                    {activeSlide.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-gray-200 flex items-center justify-between">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTherapyClick(activeSlide.therapyTarget);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1b4332] text-white text-xs font-bold shadow-md group-hover:bg-[#2d6a4f] transition-colors"
                  >
                    <span>Schedule {activeSlide.name}</span>
                    <ArrowRight className="w-4 h-4 text-[#d4a373]" />
                  </button>

                  <span className="text-xs font-mono text-gray-400 font-bold">
                    Slide {currentSlideIndex + 1} of {therapySlides.length}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Therapy Cards Selector Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
            {therapySlides.map((slide, idx) => (
              <div
                key={slide.id}
                onClick={() => {
                  setCurrentSlideIndex(idx);
                }}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer text-left shadow-sm ${
                  currentSlideIndex === idx
                    ? "bg-[#1b4332] text-white border-[#1b4332] ring-2 ring-[#1b4332]/30 shadow-md scale-105"
                    : "bg-white text-[#1b4332] border-gray-200 hover:border-[#1b4332]/50 hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded-full ${
                    currentSlideIndex === idx ? "bg-white/20 text-[#d4a373]" : "bg-gray-100 text-gray-600"
                  }`}>
                    0{idx + 1}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTherapyClick(slide.therapyTarget);
                    }}
                    title="Book Now"
                    className="hover:scale-110 transition-transform"
                  >
                    <ArrowUpRight className={`w-3.5 h-3.5 ${currentSlideIndex === idx ? "text-[#d4a373]" : "text-gray-400"}`} />
                  </button>
                </div>
                <h4 className="font-serif font-bold text-xs truncate">{slide.name}</h4>
                <p className={`text-[10px] truncate mt-0.5 ${currentSlideIndex === idx ? "text-white/80" : "text-gray-500"}`}>
                  {slide.subtitle}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 3. VALUE PILLARS ROW & FOOTER GUARANTEES BAR                             */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="ayur-card p-6 rounded-2xl bg-white shadow-md space-y-2 border border-gray-200">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-900 flex items-center justify-center font-bold">
              <Leaf className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-[#1b4332]">Natural Healing</h3>
            <p className="text-xs text-gray-600 leading-relaxed font-medium">
              Ayurveda uses pure medicated herbs, ghritas, and oils to restore dosha balance and promote long-term vitality.
            </p>
          </div>

          <div className="ayur-card p-6 rounded-2xl bg-white shadow-md space-y-2 border border-gray-200">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-[#1b4332]">Holistic Approach</h3>
            <p className="text-xs text-gray-600 leading-relaxed font-medium">
              Treats the root cause of imbalance, not just isolated symptoms — ensuring complete body, mind, and spirit harmony.
            </p>
          </div>

          <div className="ayur-card p-6 rounded-2xl bg-white shadow-md space-y-2 border border-gray-200">
            <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-900 flex items-center justify-center font-bold">
              <Heart className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-[#1b4332]">Personalized Care</h3>
            <p className="text-xs text-gray-600 leading-relaxed font-medium">
              Every Panchakarma treatment plan is tailored based on your unique Prakriti constitution and clinical evaluation.
            </p>
          </div>
        </div>

        {/* Quality Guarantees Bar (Bottom Bar of Reference Image) */}
        <div className="bg-[#1b4332] text-white p-6 rounded-2xl shadow-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#d4a373]/20 border border-[#d4a373]/40 text-[#d4a373] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">Safe & Traditional</h4>
              <p className="text-[11px] text-white/70">Rooted in ancient Shastras</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#d4a373]/20 border border-[#d4a373]/40 text-[#d4a373] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">Expert Practitioners</h4>
              <p className="text-[11px] text-white/70">Certified Ayurvedic Vaidyas</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#d4a373]/20 border border-[#d4a373]/40 text-[#d4a373] flex items-center justify-center shrink-0">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">Pure & Natural</h4>
              <p className="text-[11px] text-white/70">Highest quality formulations</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#d4a373]/20 border border-[#d4a373]/40 text-[#d4a373] flex items-center justify-center shrink-0">
              <Heart className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">Better Living</h4>
              <p className="text-[11px] text-white/70">Immunity & quality of life</p>
            </div>
          </div>
        </div>

        {/* Quick Stats Grid with Shadow Effects */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border-l-4 border-l-[#1b4332] border border-gray-200/80 shadow-md hover:shadow-xl transition-all space-y-1">
            <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Scheduler Engine</span>
            <p className="text-xl font-bold font-serif text-[#1b4332]">Zero Conflict</p>
            <p className="text-[11px] text-gray-500">+15m T_s Sanitation Buffer</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border-l-4 border-l-[#d4a373] border border-gray-200/80 shadow-md hover:shadow-xl transition-all space-y-1">
            <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Data Protection</span>
            <p className="text-xl font-bold font-serif text-[#1b4332]">AES-256 Fernet</p>
            <p className="text-[11px] text-gray-500">Field-Level Encryption</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border-l-4 border-l-[#2d6a4f] border border-gray-200/80 shadow-md hover:shadow-xl transition-all space-y-1">
            <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Therapy History Tracker</span>
            <p className="text-xl font-bold font-serif text-[#1b4332]">Prior Intake Log</p>
            <p className="text-[11px] text-gray-500">RBAC Gated (Patient & Doctors)</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border-l-4 border-l-[#16a34a] border border-gray-200/80 shadow-md hover:shadow-xl transition-all space-y-1">
            <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">AI Care Engine</span>
            <p className="text-xl font-bold font-serif text-[#1b4332]">24/7 Assistant</p>
            <p className="text-[11px] text-gray-500">Samsarjana Krama Diet Guidance</p>
          </div>
        </div>

        {/* Clinical & Operational Modules Grid */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold font-serif text-[#1b4332] flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#1b4332]" />
              <span>Panchakarma Management Suite</span>
            </h2>
            <span className="text-xs font-bold text-gray-500">Creamish Green Theme Palette</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Therapy History Tracker */}
            <ModuleCard
              title="Therapy History Tracker"
              description="Verify whether a patient has previously taken specific Panchakarma therapies with session counts & Vaidya notes."
              to="/therapy-tracker"
              icon={History}
              badge="MOD-02 / History"
              colorTheme="emerald"
            />

            {/* Multi-Resource Scheduler */}
            <ModuleCard
              title="Multi-Resource Scheduler"
              description="Zero-conflict scheduling for rooms, Dronis, and gender-matched therapists with 15-min sanitation buffer (T_s)."
              to="/schedule"
              icon={Calendar}
              badge="MOD-04"
              colorTheme="emerald"
            />

            {/* Panchakarma 3-Phase Progression */}
            <ModuleCard
              title="3-Phase Care Plan"
              description="Track patient lifecycle through Purvakarma preparation, Pradhanakarma main therapy, and Paschatkarma."
              to="/treatment-plans"
              icon={ClipboardList}
              badge="Sprint 1.3"
              colorTheme="amber"
            />

            {/* Vaidya Clinical Console */}
            {["VAIDYA", "ADMIN"].includes(session.role) && (
              <ModuleCard
                title="Vaidya Clinical Console"
                description="Consultation desk to inspect assigned patient EHRs, tripartite dosha scores, and add progress notes."
                to="/vaidya/patients"
                icon={UserCheck}
                badge="MOD-02"
                colorTheme="teal"
              />
            )}

            {/* Therapist Touch Vitals */}
            {["THERAPIST", "VAIDYA"].includes(session.role) && (
              <ModuleCard
                title="Therapist Quick Vitals"
                description="Single-tap BP, Nadi pulse, and Agni logging optimized for therapy room touchscreens."
                to="/therapist/vitals"
                icon={HeartPulse}
                badge="MOD-05"
                colorTheme="rose"
              />
            )}

            {/* Therapist Workload */}
            {["ADMIN", "THERAPIST"].includes(session.role) && (
              <ModuleCard
                title="Therapist Workload"
                description="Monitors shift hours vs assigned therapy hours to prevent therapist fatigue."
                to="/therapist/workload"
                icon={Activity}
                badge="Phase 2.2"
                colorTheme="emerald"
              />
            )}

            {/* WhatsApp Reminders */}
            {["ADMIN", "VAIDYA", "PATIENT"].includes(session.role) && (
              <ModuleCard
                title="WhatsApp & SMS Alerts"
                description="Automated Twilio reminder dispatches for Purvakarma Snehapana intake & diet protocols."
                to="/notifications"
                icon={MessageSquare}
                badge="MOD-06"
                colorTheme="whatsapp"
              />
            )}

            {/* AI Care Assistant */}
            <ModuleCard
              title="AI Patient Care Assistant"
              description="24/7 interactive chatbot for post-Panchakarma Samsarjana Krama diet queries and recovery rules."
              to="/patient/ai-assistant"
              icon={Bot}
              badge="Phase 3.2"
              colorTheme="purple"
            />

            {/* Tariff & Billing */}
            {["ADMIN", "PATIENT"].includes(session.role) && (
              <ModuleCard
                title="Dynamic Tariff & Billing"
                description="Calculate patient costs using T_c = B_c + D × C_h + M_c + T_tax and export itemized invoices."
                to="/billing"
                icon={FileText}
                badge="Phase 3.3"
                colorTheme="orange"
              />
            )}

            {/* Patient EHR Onboarding */}
            <ModuleCard
              title="Patient EHR Onboarding"
              description="Register new patient demographics, emergency contacts, and initialize clinical records."
              to="/patient/onboarding"
              icon={UserPlus}
              badge="MOD-02"
              colorTheme="jade"
            />
          </div>
        </div>
      </main>

      {/* Dashboard-only Booking Reminder Popup (matches dashboard palette) */}
      {showBookingReminder && (
        <div className="fixed inset-0 z-50 bg-[#1b4332]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#faf6f1] max-w-lg w-full rounded-3xl border-2 border-[#d4a373]/70 shadow-2xl overflow-hidden">
            {/* Forest Green Header */}
            <div className="bg-[#1b4332] px-6 py-5 flex items-start justify-between gap-4 border-b border-[#d4a373]/30">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#d4a373]/20 border border-[#d4a373]/60 text-[#d4a373] flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#d4a373] flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    <span>Upcoming Therapy Reminder</span>
                  </span>
                  <h2 className="font-serif font-bold text-xl text-white leading-tight">
                    You Have {upcomingBookings.length} Active Booking{upcomingBookings.length === 1 ? "" : "s"}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReminderDismissed(true)}
                className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close reminder"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cream Body with Upcoming Booking Cards */}
            <div className="p-6 space-y-4">
              <p className="text-xs text-[#143628] font-medium leading-relaxed">
                Namaste <strong className="text-[#1b4332]">{session.fullName}</strong>, here is a quick reminder of your scheduled Panchakarma session{upcomingBookings.length === 1 ? "" : "s"}:
              </p>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {upcomingBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-serif font-bold text-base text-[#1b4332]">
                          {booking.therapyName}
                        </h3>
                        {booking.bookedFor === "OTHER" && (
                          <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#faedcd] text-[#78350f] border border-[#d4a373]/60">
                            For: {booking.patientName}
                            {booking.relationship ? ` (${booking.relationship})` : ""}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${
                          booking.paymentStatus === "PAID"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        {booking.paymentStatus === "PAID" ? "Paid Online" : "Pay on Visit"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#1b4332] text-white font-bold text-[11px]">
                        <Calendar className="w-3.5 h-3.5 text-[#d4a373]" />
                        <span>{booking.date || "Scheduled"}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#faedcd] text-[#78350f] border border-[#d4a373]/60 font-mono font-bold text-[11px]">
                        <Clock className="w-3.5 h-3.5 text-[#b45309]" />
                        <span>{booking.startTime} ({booking.durationMins} mins)</span>
                      </span>
                    </div>

                    <p className="text-[11px] text-gray-600 font-medium">
                      {booking.roomName} • Therapist: {booking.therapistName}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#1b4332]/10">
                <button
                  type="button"
                  onClick={() => setReminderDismissed(true)}
                  className="px-5 py-2.5 rounded-xl border-2 border-[#1b4332]/20 hover:border-[#1b4332] bg-white text-[#1b4332] text-xs font-bold transition-all cursor-pointer"
                >
                  Got It
                </button>
                <Link
                  to="/schedule"
                  onClick={() => setReminderDismissed(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-md transition-all border-2 border-[#1b4332]"
                >
                  <span>View Bookings</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#d4a373]" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface ModuleTheme {
  cardBg: string;
  avatarBg: string;
  badgeBg: string;
  titleColor: string;
  hoverBorder: string;
}

const THEME_MAP: Record<string, ModuleTheme> = {
  emerald: {
    cardBg: "bg-gradient-to-br from-emerald-50 via-emerald-50/40 to-teal-50 border-emerald-200/80 shadow-md hover:shadow-xl dark:bg-none dark:bg-[#12231c] dark:border-emerald-800/50 dark:shadow-none dark:hover:shadow-none dark:hover:bg-[#162b22]",
    avatarBg: "bg-emerald-700 text-white shadow-emerald-200 dark:shadow-none",
    badgeBg: "bg-emerald-100 text-emerald-900 border-emerald-300 font-extrabold dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700/50",
    titleColor: "text-emerald-950 dark:text-[#eef3ef]",
    hoverBorder: "hover:border-emerald-600 dark:hover:border-emerald-500/70",
  },
  amber: {
    cardBg: "bg-gradient-to-br from-amber-50 via-orange-50/40 to-amber-100/40 border-amber-200/80 shadow-md hover:shadow-xl dark:bg-none dark:bg-[#12231c] dark:border-amber-800/45 dark:shadow-none dark:hover:shadow-none dark:hover:bg-[#162b22]",
    avatarBg: "bg-amber-600 text-white shadow-amber-200 dark:shadow-none",
    badgeBg: "bg-amber-100 text-amber-900 border-amber-300 font-extrabold dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700/50",
    titleColor: "text-amber-950 dark:text-[#eef3ef]",
    hoverBorder: "hover:border-amber-600 dark:hover:border-amber-500/70",
  },
  teal: {
    cardBg: "bg-gradient-to-br from-teal-50 via-cyan-50/40 to-teal-100/40 border-teal-200/80 shadow-md hover:shadow-xl dark:bg-none dark:bg-[#12231c] dark:border-teal-800/50 dark:shadow-none dark:hover:shadow-none dark:hover:bg-[#162b22]",
    avatarBg: "bg-teal-700 text-white shadow-teal-200 dark:shadow-none",
    badgeBg: "bg-teal-100 text-teal-900 border-teal-300 font-extrabold dark:bg-teal-950/70 dark:text-teal-200 dark:border-teal-700/50",
    titleColor: "text-teal-950 dark:text-[#eef3ef]",
    hoverBorder: "hover:border-teal-600 dark:hover:border-teal-500/70",
  },
  rose: {
    cardBg: "bg-gradient-to-br from-rose-50 via-red-50/40 to-rose-100/40 border-rose-200/80 shadow-md hover:shadow-xl dark:bg-none dark:bg-[#12231c] dark:border-rose-800/45 dark:shadow-none dark:hover:shadow-none dark:hover:bg-[#162b22]",
    avatarBg: "bg-rose-600 text-white shadow-rose-200 dark:shadow-none",
    badgeBg: "bg-rose-100 text-rose-900 border-rose-300 font-extrabold dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-700/50",
    titleColor: "text-rose-950 dark:text-[#eef3ef]",
    hoverBorder: "hover:border-rose-600 dark:hover:border-rose-500/70",
  },
  whatsapp: {
    cardBg: "bg-gradient-to-br from-emerald-50 via-green-50/50 to-emerald-100/50 border-emerald-300 shadow-md hover:shadow-xl dark:bg-none dark:bg-[#12231c] dark:border-emerald-800/55 dark:shadow-none dark:hover:shadow-none dark:hover:bg-[#162b22]",
    avatarBg: "bg-[#25D366] text-white shadow-emerald-200 dark:shadow-none",
    badgeBg: "bg-emerald-100 text-emerald-950 border-emerald-300 font-extrabold dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700/50",
    titleColor: "text-emerald-950 dark:text-[#eef3ef]",
    hoverBorder: "hover:border-emerald-600 dark:hover:border-emerald-500/70",
  },
  purple: {
    cardBg: "bg-gradient-to-br from-purple-50 via-violet-50/40 to-[#faf6f1] border-purple-200/80 shadow-md hover:shadow-xl dark:bg-none dark:bg-[#12231c] dark:border-purple-800/45 dark:shadow-none dark:hover:shadow-none dark:hover:bg-[#162b22]",
    avatarBg: "bg-purple-600 text-white shadow-purple-200 dark:shadow-none",
    badgeBg: "bg-purple-100 text-purple-900 border-purple-300 font-extrabold dark:bg-purple-950/60 dark:text-purple-200 dark:border-purple-700/50",
    titleColor: "text-purple-950 dark:text-[#eef3ef]",
    hoverBorder: "hover:border-purple-600 dark:hover:border-purple-500/70",
  },
  orange: {
    cardBg: "bg-gradient-to-br from-orange-50 via-amber-50/40 to-orange-100/40 border-orange-200/80 shadow-md hover:shadow-xl dark:bg-none dark:bg-[#12231c] dark:border-orange-800/45 dark:shadow-none dark:hover:shadow-none dark:hover:bg-[#162b22]",
    avatarBg: "bg-orange-600 text-white shadow-orange-200 dark:shadow-none",
    badgeBg: "bg-orange-100 text-orange-900 border-orange-300 font-extrabold dark:bg-orange-950/60 dark:text-orange-200 dark:border-orange-700/50",
    titleColor: "text-orange-950 dark:text-[#eef3ef]",
    hoverBorder: "hover:border-orange-600 dark:hover:border-orange-500/70",
  },
  yellow: {
    cardBg: "bg-gradient-to-br from-yellow-50 via-amber-50/50 to-yellow-100/40 border-yellow-200/80 shadow-md hover:shadow-xl dark:bg-none dark:bg-[#12231c] dark:border-yellow-800/45 dark:shadow-none dark:hover:shadow-none dark:hover:bg-[#162b22]",
    avatarBg: "bg-yellow-600 text-white shadow-yellow-200 dark:shadow-none",
    badgeBg: "bg-yellow-100 text-yellow-900 border-yellow-300 font-extrabold dark:bg-yellow-950/60 dark:text-yellow-200 dark:border-yellow-700/50",
    titleColor: "text-yellow-950 dark:text-[#eef3ef]",
    hoverBorder: "hover:border-yellow-600 dark:hover:border-yellow-500/70",
  },
  jade: {
    cardBg: "bg-gradient-to-br from-emerald-50 via-teal-50/40 to-emerald-100/40 border-emerald-200/80 shadow-md hover:shadow-xl dark:bg-none dark:bg-[#12231c] dark:border-emerald-800/50 dark:shadow-none dark:hover:shadow-none dark:hover:bg-[#162b22]",
    avatarBg: "bg-emerald-800 text-white shadow-emerald-200 dark:shadow-none",
    badgeBg: "bg-emerald-100 text-emerald-900 border-emerald-300 font-extrabold dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700/50",
    titleColor: "text-emerald-950 dark:text-[#eef3ef]",
    hoverBorder: "hover:border-emerald-600 dark:hover:border-emerald-500/70",
  },
};

function PatientDashboardView({
  session,
  therapySlides,
}: {
  session: NonNullable<ReturnType<typeof useAuth>["session"]>;
  therapySlides: TherapySlide[];
}) {
  const navigate = useNavigate();
  const [syncTick, setSyncTick] = useState(0);
  const [reminderDismissed, setReminderDismissed] = useState(false);

  const keys = getPatientStorageKeys(session.uid);
  const bumpSync = useCallback(() => setSyncTick((t) => t + 1), []);

  useStorageSync(
    [
      keys.schedules,
      keys.careTasks,
      keys.billing,
      keys.notifications,
      keys.historyLogs,
      keys.profile,
      SHARED_BILLS_KEY,
    ],
    bumpSync
  );

  const readArr = <T,>(k: string): T[] => {
    try {
      const raw = localStorage.getItem(k);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  };

  const bookings = useMemo(
    () =>
      readArr<PatientBookingInput>(keys.schedules).sort((a, b) =>
        `${a.date || ""} ${a.startTime || ""}`.localeCompare(`${b.date || ""} ${b.startTime || ""}`)
      ),
    [keys.schedules, syncTick]
  );

  const upcomingBookings = useMemo(
    () => bookings.filter((b) => b && b.status !== "COMPLETED" && b.status !== "CANCELLED"),
    [bookings]
  );

  const completedLogs = useMemo(
    () => readArr<{ id: string }>(keys.historyLogs),
    [keys.historyLogs, syncTick]
  );

  const careTasks = useMemo(
    () => readArr<{ id: string; completed?: boolean }>(keys.careTasks),
    [keys.careTasks, syncTick]
  );

  const billingItems = useMemo(
    () => readArr<PatientBillingItem>(keys.billing),
    [keys.billing, syncTick]
  );

  const alerts = useMemo(
    () => readArr<{ id: string }>(keys.notifications),
    [keys.notifications, syncTick]
  );

  const prakriti = useMemo(() => {
    try {
      const raw = localStorage.getItem(keys.profile);
      if (!raw) return "Not assessed yet";
      const parsed = JSON.parse(raw);
      return parsed?.prakriti || "Not assessed yet";
    } catch {
      return "Not assessed yet";
    }
  }, [keys.profile, syncTick]);

  const billingSummary = useMemo(() => {
    let total = 0;
    let paid = 0;
    for (const item of billingItems) {
      const medTotal = (item.medicines || []).reduce(
        (acc, m) => acc + (Number(m.quantity) || 0) * (Number(m.unitPrice) || 0),
        0
      );
      const roomTotal = (Number(item.durationDays) || 0) * (Number(item.dailyRoomTariff) || 0);
      const subtotal = item.subtotal ?? item.unitFee + roomTotal + medTotal;
      const taxRate = item.taxRate ?? 18;
      const taxable = Math.max(0, subtotal - (item.discountAmount || 0));
      const taxAmount = item.taxAmount ?? Math.round((taxable * taxRate) / 100);
      const grand = item.totalAmount ?? taxable + taxAmount;
      total += grand;
      if (item.paymentStatus === "PAID") paid += grand;
    }
    return { total, paid, due: Math.max(0, total - paid) };
  }, [billingItems]);

  const completedTasksCount = careTasks.filter((t) => t.completed).length;

  const showBookingReminder =
    Boolean(session.age) && upcomingBookings.length > 0 && !reminderDismissed;

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* HERO WELLNESS HEADER */}
        <section className="rounded-3xl bg-[#1b4332] text-white p-6 sm:p-8 shadow-xl border-2 border-emerald-800 relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#d4a373] text-[#1b4332] text-[10px] font-black uppercase tracking-widest">
                  <Leaf className="w-3 h-3" />
                  <span>AyurSutra Patient Portal</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-[10px] font-bold text-[#f6d59a]">
                  <Sparkles className="w-3 h-3" />
                  <span>Prakriti: {prakriti}</span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-serif font-black tracking-tight leading-tight">
                Namaste, {session.fullName}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/80 font-medium">
                <span>Age: <strong className="text-white">{session.age ? `${session.age} yrs` : "Not set"}</strong></span>
                <span>• Mobile: <strong className="text-white">{session.phone || "Not provided"}</strong></span>
                {upcomingBookings.length > 0 && (
                  <span className="text-[#f6d59a] font-semibold">
                    • Next visit: {upcomingBookings[0].date} at {upcomingBookings[0].startTime}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/schedule"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#d4a373] hover:bg-[#c5925f] text-[#1b4332] text-xs font-black uppercase tracking-wide shadow-md transition-colors"
              >
                <Calendar className="w-4 h-4" />
                <span>Book Therapy</span>
              </Link>
              <Link
                to="/treatment-plans"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-bold transition-colors"
              >
                <ClipboardList className="w-4 h-4 text-[#d4a373]" />
                <span>Care Plan</span>
              </Link>
              <Link
                to="/billing"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-bold transition-colors"
              >
                <Receipt className="w-4 h-4 text-[#d4a373]" />
                <span>My Invoices</span>
              </Link>
            </div>
          </div>
        </section>

        {/* PERSONAL LIVE KPI GRID */}
        <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-gray-500">Upcoming Sessions</p>
            <p className="text-2xl font-serif font-black text-[#1b4332]">{upcomingBookings.length}</p>
            <p className="text-[10px] text-amber-800 font-semibold">active bookings</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-emerald-200 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-emerald-800">Completed</p>
            <p className="text-2xl font-serif font-black text-emerald-900">{completedLogs.length}</p>
            <p className="text-[10px] text-emerald-700 font-semibold">therapy history</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-gray-500">Care Tasks</p>
            <p className="text-2xl font-serif font-black text-[#1b4332]">
              {completedTasksCount} / {careTasks.length}
            </p>
            <p className="text-[10px] text-gray-500 font-medium">done by Vaidya</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-[#d4a373]/40 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-[#b45309]">Invoices ({billingItems.length})</p>
            <p className="text-xl font-mono font-black text-[#1b4332] truncate">
              ₹{billingSummary.due > 0 ? billingSummary.due.toLocaleString() : billingSummary.paid.toLocaleString()}
            </p>
            <p className="text-[10px] text-emerald-700 font-semibold truncate">
              {billingSummary.due > 0 ? "due on visit" : billingItems.length > 0 ? "paid in full" : "no charges"}
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-1 col-span-2 lg:col-span-1">
            <p className="text-[10px] font-bold uppercase text-gray-500">Alerts &amp; Notes</p>
            <p className="text-2xl font-serif font-black text-[#1b4332]">{alerts.length}</p>
            <p className="text-[10px] text-gray-500 font-medium">reminders &amp; Rx</p>
          </div>
        </section>

        {/* LIVE PERSONAL SNAPSHOT */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Upcoming Booked Therapies */}
          <div className="lg:col-span-7 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#b45309]" />
                <h2 className="font-serif font-bold text-lg text-[#1b4332]">
                  Your Upcoming Therapies
                </h2>
              </div>
              <Link
                to="/schedule"
                className="text-xs font-bold text-[#1b4332] hover:text-[#b45309] inline-flex items-center gap-1"
              >
                <span>{upcomingBookings.length > 0 ? "Manage Bookings" : "Book Now"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {upcomingBookings.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <Leaf className="w-10 h-10 text-emerald-300 mx-auto" />
                <div className="space-y-1">
                  <p className="font-serif font-bold text-base text-[#1b4332]">No Therapies Booked Yet</p>
                  <p className="text-xs text-gray-500 max-w-sm mx-auto">
                    Book a Panchakarma session for yourself or a family member to automatically generate your care plan, bill, and reminders.
                  </p>
                </div>
                <Link
                  to="/schedule"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-bold shadow-md"
                >
                  <Calendar className="w-4 h-4 text-[#d4a373]" />
                  <span>Book Your First Session</span>
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {upcomingBookings.slice(0, 5).map((booking) => (
                  <Link
                    key={booking.id}
                    to="/schedule"
                    className="block p-3.5 rounded-2xl bg-[#faf6f1] border border-[#1b4332]/10 hover:border-[#1b4332]/40 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-[#1b4332]">{booking.therapyName}</span>
                          {booking.bookedFor === "OTHER" && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                              For: {booking.patientName}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-emerald-800 font-semibold flex items-center gap-1 flex-wrap">
                          <Stethoscope className="w-3 h-3 shrink-0" />
                          <span>{booking.doctorName || "Hospital Assigned Vaidya"}</span>
                          <span className="text-gray-400">•</span>
                          <span className="text-gray-600 font-normal">{booking.roomName}</span>
                        </p>
                        <p className="text-[11px] text-gray-600 truncate">
                          Therapist: {booking.therapistName}
                          {booking.hospitalName ? ` • ${booking.hospitalName}` : ""}
                        </p>
                      </div>
                      <div className="text-left sm:text-right shrink-0 space-y-0.5">
                        <div className="font-mono font-black text-sm text-[#b45309]">{booking.startTime}</div>
                        <div className="text-[11px] font-bold text-[#1b4332]">{booking.date}</div>
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            booking.paymentStatus === "PAID"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {booking.paymentStatus === "PAID" ? "Paid Online" : "Pay on Visit"}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Right: Billing Snapshot & Quick Actions */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                <h2 className="font-serif font-bold text-base text-[#1b4332] flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#b45309]" />
                  <span>Billing Snapshot</span>
                </h2>
                <Link to="/billing" className="text-xs font-bold text-[#1b4332] hover:text-[#b45309]">
                  View Bills
                </Link>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs text-center">
                <div className="p-2.5 rounded-xl bg-[#faf6f1] border border-[#1b4332]/10">
                  <span className="text-[10px] font-bold uppercase text-gray-500 block">Total</span>
                  <p className="font-mono font-bold text-[#1b4332] mt-0.5">₹{billingSummary.total.toLocaleString()}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] font-bold uppercase text-emerald-800 block">Paid</span>
                  <p className="font-mono font-bold text-emerald-900 mt-0.5">₹{billingSummary.paid.toLocaleString()}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                  <span className="text-[10px] font-bold uppercase text-amber-800 block">Due</span>
                  <p className="font-mono font-bold text-amber-900 mt-0.5">₹{billingSummary.due.toLocaleString()}</p>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-3">
              <h2 className="font-serif font-bold text-base text-[#1b4332]">Quick Actions</h2>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <Link
                  to="/schedule"
                  className="p-3 rounded-xl bg-[#faf6f1] hover:bg-emerald-50 border border-[#1b4332]/15 font-bold text-[#1b4332] flex items-center gap-2 transition-colors"
                >
                  <Calendar className="w-4 h-4 text-[#b45309] shrink-0" />
                  <span className="truncate">Book Session</span>
                </Link>
                <Link
                  to="/treatment-plans"
                  className="p-3 rounded-xl bg-[#faf6f1] hover:bg-emerald-50 border border-[#1b4332]/15 font-bold text-[#1b4332] flex items-center gap-2 transition-colors"
                >
                  <ClipboardList className="w-4 h-4 text-[#b45309] shrink-0" />
                  <span className="truncate">Care Plan</span>
                </Link>
                <Link
                  to="/therapy-tracker"
                  className="p-3 rounded-xl bg-[#faf6f1] hover:bg-emerald-50 border border-[#1b4332]/15 font-bold text-[#1b4332] flex items-center gap-2 transition-colors"
                >
                  <History className="w-4 h-4 text-[#b45309] shrink-0" />
                  <span className="truncate">History</span>
                </Link>
                <Link
                  to="/patient/ai-assistant"
                  className="p-3 rounded-xl bg-[#faf6f1] hover:bg-emerald-50 border border-[#1b4332]/15 font-bold text-[#1b4332] flex items-center gap-2 transition-colors"
                >
                  <Bot className="w-4 h-4 text-[#b45309] shrink-0" />
                  <span className="truncate">AI Assistant</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* QUICK-BOOK FEATURED THERAPIES STRIP */}
        <section className="bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#b45309]" />
              <h2 className="font-serif font-bold text-lg text-[#1b4332]">
                Explore &amp; Quick-Book Panchakarma Therapies
              </h2>
            </div>
            <span className="text-[11px] font-medium text-gray-500 hidden sm:inline">
              Click any therapy to pre-select in Scheduler
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {therapySlides.map((slide) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => navigate(`/schedule?therapy=${encodeURIComponent(slide.therapyTarget)}`)}
                className="group p-3 rounded-2xl bg-[#faf6f1] hover:bg-[#1b4332] hover:text-white border border-[#1b4332]/15 transition-all text-left space-y-1.5 cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-[#1b4332] group-hover:bg-[#d4a373] text-[#d4a373] group-hover:text-[#1b4332] flex items-center justify-center transition-colors">
                  <slide.icon className="w-4 h-4" />
                </div>
                <p className="font-serif font-bold text-xs truncate">{slide.name}</p>
                <p className="text-[10px] text-gray-500 group-hover:text-white/80 truncate">{slide.doshaTag}</p>
              </button>
            ))}
          </div>
        </section>

        {/* PATIENT MODULES GRID */}
        <section className="space-y-4">
          <h2 className="text-xl font-bold font-serif text-[#1b4332] flex items-center gap-2">
            <Leaf className="w-5 h-5 text-[#1b4332]" />
            <span>Your Health &amp; Care Modules</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <ModuleCard
              title="Book Therapy"
              description="Schedule Panchakarma sessions for yourself or family, select your hospital & doctor, and choose payment."
              to="/schedule"
              icon={Calendar}
              badge="Scheduler"
              colorTheme="emerald"
            />
            <ModuleCard
              title="Treatment Care Plan"
              description="View therapy instructions, formulations, dietary rules, and Vaidya-updated prescriptions & task progress."
              to="/treatment-plans"
              icon={ClipboardList}
              badge="Care Plan"
              colorTheme="amber"
            />
            <ModuleCard
              title="Therapy History"
              description="Access records of your completed Panchakarma sessions, formulations, and outcomes."
              to="/therapy-tracker"
              icon={History}
              badge="Completed Only"
              colorTheme="emerald"
            />
            <ModuleCard
              title="Billing & Invoices"
              description="View itemized GST invoices with unique Bill Numbers, manager updates, paid totals, and balance due."
              to="/billing"
              icon={FileText}
              badge="Invoices"
              colorTheme="orange"
            />
            <ModuleCard
              title="Alerts & Reminders"
              description="Check booking confirmations, therapist updates, doctor notes, prescriptions, and diet reminders."
              to="/notifications"
              icon={MessageSquare}
              badge="Alerts"
              colorTheme="whatsapp"
            />
            <ModuleCard
              title="AI Care Assistant"
              description="24/7 interactive guide for post-Panchakarma Samsarjana Krama diet and recovery routines."
              to="/patient/ai-assistant"
              icon={Bot}
              badge="24/7 AI"
              colorTheme="purple"
            />
          </div>
        </section>
      </main>

      {/* Upcoming Booking Reminder Popup */}
      {showBookingReminder && (
        <div className="fixed inset-0 z-50 bg-[#1b4332]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#faf6f1] max-w-lg w-full rounded-3xl border-2 border-[#d4a373]/70 shadow-2xl overflow-hidden">
            <div className="bg-[#1b4332] px-6 py-5 flex items-start justify-between gap-4 border-b border-[#d4a373]/30">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#d4a373]/20 border border-[#d4a373]/60 text-[#d4a373] flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#d4a373] flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    <span>Upcoming Therapy Reminder</span>
                  </span>
                  <h2 className="font-serif font-bold text-xl text-white leading-tight">
                    You Have {upcomingBookings.length} Active Booking{upcomingBookings.length === 1 ? "" : "s"}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReminderDismissed(true)}
                className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close reminder"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-[#143628] font-medium leading-relaxed">
                Namaste <strong className="text-[#1b4332]">{session.fullName}</strong>, here is a quick reminder of your scheduled Panchakarma session{upcomingBookings.length === 1 ? "" : "s"}:
              </p>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {upcomingBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-serif font-bold text-base text-[#1b4332]">
                          {booking.therapyName}
                        </h3>
                        {booking.bookedFor === "OTHER" && (
                          <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#faedcd] text-[#78350f] border border-[#d4a373]/60">
                            For: {booking.patientName}
                            {booking.relationship ? ` (${booking.relationship})` : ""}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${
                          booking.paymentStatus === "PAID"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        {booking.paymentStatus === "PAID" ? "Paid Online" : "Pay on Visit"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#1b4332] text-white font-bold text-[11px]">
                        <Calendar className="w-3.5 h-3.5 text-[#d4a373]" />
                        <span>{booking.date || "Scheduled"}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#faedcd] text-[#78350f] border border-[#d4a373]/60 font-mono font-bold text-[11px]">
                        <Clock className="w-3.5 h-3.5 text-[#b45309]" />
                        <span>{booking.startTime} ({booking.durationMins} mins)</span>
                      </span>
                    </div>

                    <p className="text-[11px] text-gray-600 font-medium">
                      {booking.roomName} • Therapist: {booking.therapistName}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#1b4332]/10">
                <button
                  type="button"
                  onClick={() => setReminderDismissed(true)}
                  className="px-5 py-2.5 rounded-xl border-2 border-[#1b4332]/20 hover:border-[#1b4332] bg-white text-[#1b4332] text-xs font-bold transition-all cursor-pointer"
                >
                  Got It
                </button>
                <Link
                  to="/schedule"
                  onClick={() => setReminderDismissed(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-md transition-all border-2 border-[#1b4332]"
                >
                  <span>View Bookings</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#d4a373]" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DoctorDashboardView({
  session,
}: {
  session: NonNullable<ReturnType<typeof useAuth>["session"]>;
}) {
  const { openDoctorModal } = useAuth();
  const [syncTick, setSyncTick] = useState(0);
  const [showAllBookings, setShowAllBookings] = useState(true);

  const doctorDisplayName = getDoctorDisplayName(session.fullName);
  const accountKey = (session.email || session.uid).toLowerCase().trim();
  const limitedKey = `ayursutra_doctor_onboarding_limited_${accountKey}`;
  const startedKey = `ayursutra_doctor_onboarding_started_${accountKey}`;
  const docInboxEmailKey = getDoctorAlertsKey(session.email || session.uid);
  const docInboxUidKey = getDoctorAlertsKey(session.uid);
  const docProfileKey = getDoctorProfileStorageKey(session.uid, session.email);

  const bumpSync = useCallback(() => setSyncTick((t) => t + 1), []);

  useStorageSync(
    [
      "ayursutra_schedules",
      "ayursutra_vaidya_records",
      STAFF_ALERTS_KEY,
      docInboxEmailKey,
      docInboxUidKey,
      docProfileKey,
      limitedKey,
      startedKey,
    ],
    bumpSync
  );

  const isLimitedMode = useMemo(() => {
    if (session.doctorProfile) return false;
    if (localStorage.getItem(limitedKey) === "true") return true;
    const started = Number(localStorage.getItem(startedKey) || 0);
    return started > 0 && Date.now() - started >= 3 * 60 * 1000;
  }, [session.doctorProfile, limitedKey, startedKey, syncTick]);

  const isCardLocked = (path: string) => {
    if (session.doctorProfile) return false;
    // After skip window expires, browsing all sections is allowed freely — only actions are locked
    if (isLimitedMode) return false;
    return ["/schedule", "/vaidya/patients", "/therapy-tracker"].includes(path);
  };

  const allBookings = useMemo(
    () =>
      getAllSharedBookings()
        .filter((b) => b.status !== "CANCELLED")
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [syncTick]
  );

  const myBookings = useMemo(
    () =>
      allBookings.filter(
        (b) =>
          (b.doctorUid && b.doctorUid === session.uid) ||
          (b.doctorName || "").toLowerCase().trim() === doctorDisplayName.toLowerCase().trim() ||
          (b.doctorName || "").toLowerCase().trim() === (session.fullName || "").toLowerCase().trim()
      ),
    [allBookings, session.uid, session.fullName, doctorDisplayName]
  );

  const visibleBookings = showAllBookings ? allBookings : myBookings;

  const rxCount = useMemo(() => {
    try {
      const raw = localStorage.getItem("ayursutra_vaidya_records");
      const parsed = raw ? JSON.parse(raw) : {};
      return Object.values(parsed as Record<string, { prescriptions?: unknown[] }>).reduce(
        (acc, rec) => acc + (Array.isArray(rec?.prescriptions) ? rec.prescriptions.length : 0),
        0
      );
    } catch {
      return 0;
    }
  }, [syncTick]);

  const alertCount = useMemo(() => {
    const ids = new Set<string>();
    const addFrom = (key: string) => {
      try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item?.id) ids.add(String(item.id));
          }
        }
      } catch {
        // ignore malformed cache
      }
    };
    addFrom(docInboxEmailKey);
    if (docInboxUidKey !== docInboxEmailKey) addFrom(docInboxUidKey);
    addFrom(STAFF_ALERTS_KEY);
    return ids.size;
  }, [docInboxEmailKey, docInboxUidKey, syncTick]);

  const metrics = useMemo(() => {
    const uniquePatients = new Set(
      allBookings.map(
        (b) => `${b.patientName.toLowerCase()}__${(b.contactPhone || b.bookedByUid || b.id).toLowerCase()}`
      )
    ).size;
    return {
      assignedCount: myBookings.length,
      totalCount: allBookings.length,
      scheduledCount: visibleBookings.filter((b) => b.status === "SCHEDULED").length,
      inProgressCount: visibleBookings.filter((b) => b.status === "IN_PROGRESS").length,
      completedCount: visibleBookings.filter((b) => b.status === "COMPLETED").length,
      uniquePatients,
    };
  }, [allBookings, myBookings, visibleBookings]);

  const upcomingSlots = useMemo(
    () =>
      visibleBookings
        .filter((b) => b.status === "SCHEDULED" || b.status === "IN_PROGRESS")
        .slice(0, 6),
    [visibleBookings]
  );

  const dp = session.doctorProfile;

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* HERO CLINICAL COMMAND HEADER */}
        <section className="rounded-3xl bg-[#1b4332] text-white p-6 sm:p-8 shadow-xl border-2 border-emerald-800 relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#d4a373] text-[#1b4332] text-[10px] font-black uppercase tracking-widest">
                  <Stethoscope className="w-3 h-3" />
                  <span>Vaidya Clinical Desk</span>
                </span>
                {dp ? (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                      dp.verificationStatus === "VERIFIED"
                        ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                        : dp.verificationStatus === "REJECTED"
                        ? "bg-rose-500/20 border-rose-400/40 text-rose-200"
                        : "bg-amber-400/20 border-amber-300/40 text-[#f6d59a]"
                    }`}
                  >
                    <CheckCircle className="w-3 h-3" />
                    <span>
                      {dp.verificationStatus === "VERIFIED"
                        ? "Verified Practitioner"
                        : dp.verificationStatus === "REJECTED"
                        ? "Needs Attention"
                        : "Pending Review"}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/25 text-[10px] font-bold text-[#f6d59a]">
                    <Clock className="w-3 h-3" />
                    <span>Profile Incomplete</span>
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-4xl font-serif font-black tracking-tight leading-tight">
                Namaste, {doctorDisplayName}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/80 font-medium">
                {dp ? (
                  <>
                    <span>{dp.qualification} • {dp.specialization}</span>
                    <span>• {dp.experienceYears} yrs exp</span>
                    <span className="font-mono text-[#d4a373]">Reg: {dp.registrationNumber}</span>
                    {dp.clinicName && <span>• {dp.clinicName}</span>}
                  </>
                ) : (
                  <span>
                    Complete your practitioner credentials and upload registration proof to unlock full clinical actions.
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/vaidya/patients"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#d4a373] hover:bg-[#c5925f] text-[#1b4332] text-xs font-black uppercase tracking-wide shadow-md transition-colors"
              >
                <UserCheck className="w-4 h-4" />
                <span>Patient Console</span>
              </Link>
              <Link
                to="/schedule"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-bold transition-colors"
              >
                <Calendar className="w-4 h-4 text-[#d4a373]" />
                <span>Scheduler</span>
              </Link>
              <button
                type="button"
                data-allow-limited="true"
                onClick={openDoctorModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Stethoscope className="w-4 h-4 text-[#d4a373]" />
                <span>{dp ? "Doctor Details" : "Complete Profile"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* READ-ONLY BROWSING MODE NOTICE */}
        {isLimitedMode && !dp && (
          <div className="p-4 rounded-2xl bg-[#1b4332] border-2 border-[#d4a373] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#faf6f1] shadow-md">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#d4a373]/20 text-[#d4a373] flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <strong className="block text-white text-sm font-serif">
                  Read-Only Browsing Mode Active
                </strong>
                <span className="text-[#f6d59a] font-medium">
                  You can browse all clinical sections freely, but adding notes, prescriptions, and updates is locked until your doctor details are submitted.
                </span>
              </div>
            </div>
            <button
              type="button"
              data-allow-limited="true"
              onClick={openDoctorModal}
              className="px-4 py-2 rounded-xl bg-[#d4a373] hover:bg-[#c5925f] text-[#1b4332] font-black uppercase tracking-wide shrink-0 cursor-pointer transition-colors"
            >
              Complete Details
            </button>
          </div>
        )}

        {/* LIVE CLINICAL KPI GRID */}
        <section className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-gray-500">Assigned to You</p>
            <p className="text-2xl font-serif font-black text-[#1b4332]">{metrics.assignedCount}</p>
            <p className="text-[10px] text-gray-500 font-medium">of {metrics.totalCount} total</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-gray-500">Upcoming Visits</p>
            <p className="text-2xl font-serif font-black text-[#1b4332]">{metrics.scheduledCount}</p>
            <p className="text-[10px] text-amber-800 font-semibold">scheduled</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-emerald-200 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-emerald-800">Active / Done</p>
            <p className="text-2xl font-serif font-black text-emerald-900">
              {metrics.inProgressCount} / {metrics.completedCount}
            </p>
            <p className="text-[10px] text-emerald-700 font-semibold">therapy sessions</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-gray-500">Patients</p>
            <p className="text-2xl font-serif font-black text-[#1b4332]">{metrics.uniquePatients}</p>
            <p className="text-[10px] text-gray-500 font-medium">unique patients</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-[#d4a373]/40 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-[#b45309]">Prescriptions</p>
            <p className="text-2xl font-serif font-black text-[#1b4332]">{rxCount}</p>
            <p className="text-[10px] text-gray-500 font-medium">logged Rx items</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-gray-500">Alerts Inbox</p>
            <p className="text-2xl font-serif font-black text-[#1b4332]">{alertCount}</p>
            <p className="text-[10px] text-gray-500 font-medium">updates &amp; notices</p>
          </div>
        </section>

        {/* LIVE CLINICAL SNAPSHOT */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Upcoming Patient Sessions */}
          <div className="lg:col-span-7 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#b45309]" />
                <h2 className="font-serif font-bold text-lg text-[#1b4332]">
                  Upcoming Patient Sessions
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex p-0.5 rounded-xl bg-[#faf6f1] border border-[#1b4332]/15 text-[10px] font-bold">
                  <button
                    type="button"
                    data-allow-limited="true"
                    onClick={() => setShowAllBookings(true)}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                      showAllBookings ? "bg-[#1b4332] text-white" : "text-gray-600"
                    }`}
                  >
                    All ({allBookings.length})
                  </button>
                  <button
                    type="button"
                    data-allow-limited="true"
                    onClick={() => setShowAllBookings(false)}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                      !showAllBookings ? "bg-[#1b4332] text-white" : "text-gray-600"
                    }`}
                  >
                    Assigned ({myBookings.length})
                  </button>
                </div>
                <Link
                  to="/schedule"
                  className="text-xs font-bold text-[#1b4332] hover:text-[#b45309] inline-flex items-center gap-1"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {upcomingSlots.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Calendar className="w-10 h-10 text-gray-300 mx-auto" />
                <p className="font-serif font-bold text-base text-[#1b4332]">
                  {showAllBookings ? "No Upcoming Sessions Yet" : "No Sessions Assigned Directly to You Yet"}
                </p>
                <p className="text-xs text-gray-500">
                  Booked patient sessions appear here live with their therapy protocol, therapist, and suite timing.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {upcomingSlots.map((apt) => (
                  <Link
                    key={apt.id}
                    to="/vaidya/patients"
                    className="block p-3.5 rounded-2xl bg-[#faf6f1] border border-[#1b4332]/10 hover:border-[#1b4332]/40 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-[#1b4332]">{apt.patientName}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600">
                            {apt.patientGender}{apt.patientAge ? `, ${apt.patientAge}y` : ""}
                          </span>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                              apt.status === "IN_PROGRESS"
                                ? "bg-amber-100 text-amber-900"
                                : "bg-emerald-100 text-emerald-900"
                            }`}
                          >
                            {apt.status}
                          </span>
                        </div>
                        <p className="text-xs text-gray-700 font-medium truncate">{apt.therapyName}</p>
                        <p className="text-[11px] text-emerald-800 font-semibold truncate">
                          Therapist: {apt.therapistName} • {apt.roomName}
                        </p>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <div className="font-mono font-black text-sm text-[#b45309]">{apt.startTime}</div>
                        <div className="text-[11px] font-bold text-[#1b4332]">{apt.date}</div>
                        <div className="text-[10px] text-gray-500">
                          {apt.doctorName || "Hospital Assigned Vaidya"}
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Right: Practitioner Profile Snapshot & Quick Clinical Actions */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                <h2 className="font-serif font-bold text-base text-[#1b4332] flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-[#b45309]" />
                  <span>Practitioner Profile</span>
                </h2>
                <button
                  type="button"
                  data-allow-limited="true"
                  onClick={openDoctorModal}
                  className="text-xs font-bold text-[#1b4332] hover:text-[#b45309] cursor-pointer"
                >
                  {dp ? "Edit" : "Setup"}
                </button>
              </div>

              {dp ? (
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#faf6f1] border border-[#1b4332]/10">
                    <span className="text-[10px] font-bold uppercase text-gray-500 block">Qualification</span>
                    <p className="font-bold text-[#1b4332] truncate">{dp.qualification}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#faf6f1] border border-[#1b4332]/10">
                    <span className="text-[10px] font-bold uppercase text-gray-500 block">Experience</span>
                    <p className="font-bold text-[#1b4332]">{dp.experienceYears} years</p>
                  </div>
                  <div className="col-span-2 p-2.5 rounded-xl bg-[#faf6f1] border border-[#1b4332]/10">
                    <span className="text-[10px] font-bold uppercase text-gray-500 block">Specialization</span>
                    <p className="font-bold text-[#1b4332]">{dp.specialization}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#faf6f1] border border-[#1b4332]/10">
                    <span className="text-[10px] font-bold uppercase text-gray-500 block">Reg. No.</span>
                    <p className="font-mono font-bold text-[#1b4332] truncate">{dp.registrationNumber}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#faf6f1] border border-[#1b4332]/10">
                    <span className="text-[10px] font-bold uppercase text-gray-500 block">Council</span>
                    <p className="font-bold text-[#1b4332] truncate">{dp.issuingCouncil}</p>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#faf6f1] border border-dashed border-[#1b4332]/25 text-xs space-y-2.5">
                  <p className="text-gray-600 font-medium">
                    Qualification, specialization, registration number, and proof document have not been submitted yet.
                  </p>
                  <button
                    type="button"
                    data-allow-limited="true"
                    onClick={openDoctorModal}
                    className="px-4 py-2 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white font-bold cursor-pointer"
                  >
                    Enter Doctor Details
                  </button>
                </div>
              )}
            </div>

            <div className="bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-3">
              <h2 className="font-serif font-bold text-base text-[#1b4332]">Quick Clinical Actions</h2>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <Link
                  to="/vaidya/patients"
                  className="p-3 rounded-xl bg-[#faf6f1] hover:bg-emerald-50 border border-[#1b4332]/15 font-bold text-[#1b4332] flex items-center gap-2 transition-colors"
                >
                  <UserCheck className="w-4 h-4 text-[#b45309] shrink-0" />
                  <span className="truncate">Notes &amp; Rx</span>
                </Link>
                <Link
                  to="/treatment-plans"
                  className="p-3 rounded-xl bg-[#faf6f1] hover:bg-emerald-50 border border-[#1b4332]/15 font-bold text-[#1b4332] flex items-center gap-2 transition-colors"
                >
                  <ClipboardList className="w-4 h-4 text-[#b45309] shrink-0" />
                  <span className="truncate">Care Plans</span>
                </Link>
                <Link
                  to="/therapist/vitals"
                  className="p-3 rounded-xl bg-[#faf6f1] hover:bg-emerald-50 border border-[#1b4332]/15 font-bold text-[#1b4332] flex items-center gap-2 transition-colors"
                >
                  <HeartPulse className="w-4 h-4 text-[#b45309] shrink-0" />
                  <span className="truncate">Log Vitals</span>
                </Link>
                <Link
                  to="/notifications"
                  className="p-3 rounded-xl bg-[#faf6f1] hover:bg-emerald-50 border border-[#1b4332]/15 font-bold text-[#1b4332] flex items-center gap-2 transition-colors"
                >
                  <MessageSquare className="w-4 h-4 text-[#b45309] shrink-0" />
                  <span className="truncate">Send Alerts</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* DOCTOR CLINICAL MODULES GRID */}
        <section className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-xl font-bold font-serif text-[#1b4332] flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-[#1b4332]" />
              <span>Clinical Practice Modules</span>
            </h2>
            <span className="text-xs font-bold text-gray-500">
              Synced live with patients &amp; hospital desk
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <ModuleCard
              title="Vaidya Clinical Console"
              description="Inspect patient EHRs, add timestamped clinical notes, and prescribe herbs synced straight to patients."
              to="/vaidya/patients"
              icon={UserCheck}
              badge="Notes & Rx"
              colorTheme="teal"
              locked={isCardLocked("/vaidya/patients")}
            />
            <ModuleCard
              title="Multi-Resource Scheduler"
              description="View and manage Panchakarma suite slots, patient appointments, and session statuses."
              to="/schedule"
              icon={Calendar}
              badge="Schedule"
              colorTheme="emerald"
              locked={isCardLocked("/schedule")}
            />
            <ModuleCard
              title="3-Phase Care Plans"
              description="Prescribe Purvakarma, Pradhanakarma, and Paschatkarma tasks and sign off protocol completion."
              to="/treatment-plans"
              icon={ClipboardList}
              badge="Care Plan"
              colorTheme="amber"
              locked={isCardLocked("/treatment-plans")}
            />
            <ModuleCard
              title="Therapy History Tracker"
              description="Review completed Panchakarma sessions, formulations, outcomes, and longitudinal records."
              to="/therapy-tracker"
              icon={History}
              badge="History"
              colorTheme="emerald"
              locked={isCardLocked("/therapy-tracker")}
            />
            <ModuleCard
              title="Therapist Quick Vitals"
              description="Review and log BP, Nadi pulse, temperature, SpO2, and Agni status."
              to="/therapist/vitals"
              icon={HeartPulse}
              badge="Vitals"
              colorTheme="rose"
              locked={isCardLocked("/therapist/vitals")}
            />
            <ModuleCard
              title="Patient & Doctor Alerts"
              description="Receive hospital notices and dispatch reminders directly to booked patients."
              to="/notifications"
              icon={MessageSquare}
              badge="Alerts"
              colorTheme="whatsapp"
              locked={isCardLocked("/notifications")}
            />
            <ModuleCard
              title="AI Care Assistant"
              description="Reference 24/7 Samsarjana Krama diet protocols, contraindications, and recovery guidelines."
              to="/patient/ai-assistant"
              icon={Bot}
              badge="AI Guide"
              colorTheme="purple"
              locked={isCardLocked("/patient/ai-assistant")}
            />
          </div>
        </section>
      </main>
    </div>
  );
}

function HospitalManagerDashboardView({
  session,
}: {
  session: NonNullable<ReturnType<typeof useAuth>["session"]>;
}) {
  const { openManagerModal } = useAuth();
  const [syncTick, setSyncTick] = useState(0);

  const accountKey = (session.email || session.uid).toLowerCase().trim();
  const limitedKey = `ayursutra_manager_onboarding_limited_${accountKey}`;
  const startedKey = `ayursutra_manager_onboarding_started_${accountKey}`;

  const bumpSync = useCallback(() => setSyncTick((t) => t + 1), []);

  useStorageSync(
    [
      "ayursutra_schedules",
      SHARED_BILLS_KEY,
      DOCTOR_APPLICATIONS_KEY,
      STAFF_ALERTS_KEY,
      getManagerHospitalStorageKey(session.uid, session.email),
      getManagerProfileStorageKey(session.uid, session.email),
      limitedKey,
      startedKey,
    ],
    bumpSync
  );

  const managerHospital = useMemo(
    () => getManagerHospital(session.uid, session.email),
    [session.uid, session.email, syncTick]
  );

  const isLimitedMode = useMemo(() => {
    if (session.managerProfile) return false;
    if (localStorage.getItem(limitedKey) === "true") return true;
    const started = Number(localStorage.getItem(startedKey) || 0);
    return started > 0 && Date.now() - started >= 10 * 60 * 1000;
  }, [session.managerProfile, limitedKey, startedKey, syncTick]);

  const isCardLocked = (path: string) => {
    if (session.managerProfile) return false;
    // After skip window expires, browsing all sections is allowed — only interactive actions are locked
    if (isLimitedMode) return false;
    return ["/schedule", "/treatment-plans", "/billing"].includes(path);
  };

  const bookings = useMemo(
    () =>
      getAllSharedBookings()
        .filter((b) => matchesHospitalScope(b.hospitalName, managerHospital))
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [managerHospital, syncTick]
  );

  const bills = useMemo(
    () => getAllHospitalBills(managerHospital),
    [managerHospital, syncTick]
  );

  const doctorApps = useMemo(() => getDoctorApplications(), [syncTick]);

  const alertCount = useMemo(() => {
    try {
      const raw = localStorage.getItem(STAFF_ALERTS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.length : 0;
    } catch {
      return 0;
    }
  }, [syncTick]);

  const metrics = useMemo(() => {
    const activeBookings = bookings.filter((b) => b.status !== "CANCELLED");
    const uniquePatients = new Set(
      activeBookings.map(
        (b) => `${b.patientName.toLowerCase()}__${(b.contactPhone || b.bookedByUid || b.id).toLowerCase()}`
      )
    ).size;
    const scheduledCount = activeBookings.filter((b) => b.status === "SCHEDULED").length;
    const inProgressCount = activeBookings.filter((b) => b.status === "IN_PROGRESS").length;
    const completedCount = activeBookings.filter((b) => b.status === "COMPLETED").length;

    const totalRevenue = bills.reduce((acc, b) => acc + b.totalAmount, 0);
    const paidRevenue = bills
      .filter((b) => b.paymentStatus === "PAID")
      .reduce((acc, b) => acc + b.totalAmount, 0);
    const pendingRevenue = Math.max(0, totalRevenue - paidRevenue);

    const pendingDoctors = doctorApps.filter((d) => d.verificationStatus === "PENDING_REVIEW").length;
    const verifiedDoctors = doctorApps.filter((d) => d.verificationStatus === "VERIFIED").length;

    return {
      totalBookings: activeBookings.length,
      uniquePatients,
      scheduledCount,
      inProgressCount,
      completedCount,
      totalRevenue,
      paidRevenue,
      pendingRevenue,
      totalDoctors: doctorApps.length,
      pendingDoctors,
      verifiedDoctors,
    };
  }, [bookings, bills, doctorApps]);

  const upcomingSlots = useMemo(
    () => bookings.filter((b) => b.status === "SCHEDULED" || b.status === "IN_PROGRESS").slice(0, 6),
    [bookings]
  );

  const mp = session.managerProfile;

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* HERO COMMAND HEADER */}
        <section className="rounded-3xl bg-[#1b4332] text-white p-6 sm:p-8 shadow-xl border-2 border-emerald-800 relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#d4a373] text-[#1b4332] text-[10px] font-black uppercase tracking-widest">
                  <Building2 className="w-3 h-3" />
                  <span>Hospital Manager Command Desk</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-[10px] font-bold text-white/90">
                  <Lock className="w-3 h-3 text-[#d4a373]" />
                  <span>Hospital-Scoped View</span>
                </span>
                {mp?.verificationSource === "GEMINI_API" && mp.verificationStatus === "VERIFIED" && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-200">
                    <CheckCircle className="w-3 h-3" />
                    <span>Gemini Verified</span>
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-4xl font-serif font-black tracking-tight leading-tight">
                {managerHospital}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/80 font-medium">
                <span>
                  Manager: <strong className="text-white">{session.fullName}</strong>
                  {mp?.designation ? ` (${mp.designation})` : ""}
                </span>
                {mp && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#d4a373]" />
                    <span>
                      {mp.city}, {mp.state} – {mp.pincode}
                    </span>
                  </span>
                )}
                {mp?.facilityType && <span>• {mp.facilityType}</span>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/schedule"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#d4a373] hover:bg-[#c5925f] text-[#1b4332] text-xs font-black uppercase tracking-wide shadow-md transition-colors"
              >
                <Calendar className="w-4 h-4" />
                <span>Open Scheduler</span>
              </Link>
              <Link
                to="/billing"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-bold transition-colors"
              >
                <Receipt className="w-4 h-4 text-[#d4a373]" />
                <span>Billing Desk</span>
              </Link>
              <button
                type="button"
                data-allow-limited="true"
                onClick={openManagerModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Building2 className="w-4 h-4 text-[#d4a373]" />
                <span>{mp ? "Hospital Details" : "Complete Setup"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* LIMITED ACCESS (READ-ONLY BROWSING) NOTICE */}
        {isLimitedMode && !mp && (
          <div className="p-4 rounded-2xl bg-[#1b4332] border-2 border-[#d4a373] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#faf6f1] shadow-md">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#d4a373]/20 text-[#d4a373] flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <strong className="block text-white text-sm font-serif">
                  Read-Only Browsing Mode Active
                </strong>
                <span className="text-[#f6d59a] font-medium">
                  You can browse all sections freely, but interactive actions and edits are locked until you complete your hospital details.
                </span>
              </div>
            </div>
            <button
              type="button"
              data-allow-limited="true"
              onClick={openManagerModal}
              className="px-4 py-2 rounded-xl bg-[#d4a373] hover:bg-[#c5925f] text-[#1b4332] font-black uppercase tracking-wide shrink-0 cursor-pointer transition-colors"
            >
              Complete Details
            </button>
          </div>
        )}

        {/* LIVE HOSPITAL KPI GRID */}
        <section className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-gray-500">Scheduled Slots</p>
            <p className="text-2xl font-serif font-black text-[#1b4332]">{metrics.totalBookings}</p>
            <p className="text-[10px] text-amber-800 font-semibold">{metrics.scheduledCount} upcoming</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-gray-500">Incoming Patients</p>
            <p className="text-2xl font-serif font-black text-[#1b4332]">{metrics.uniquePatients}</p>
            <p className="text-[10px] text-gray-500 font-medium">unique patients</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-emerald-200 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-emerald-800">Active / Done</p>
            <p className="text-2xl font-serif font-black text-emerald-900">
              {metrics.inProgressCount} / {metrics.completedCount}
            </p>
            <p className="text-[10px] text-emerald-700 font-semibold">live sessions</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-gray-500">Doctors Queue</p>
            <p className="text-2xl font-serif font-black text-[#1b4332]">{metrics.totalDoctors}</p>
            <p className="text-[10px] text-amber-800 font-semibold">
              {metrics.pendingDoctors} pending • {metrics.verifiedDoctors} verified
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-[#d4a373]/40 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-[#b45309]">Total Billed</p>
            <p className="text-xl font-mono font-black text-[#1b4332] truncate">
              ₹{metrics.totalRevenue.toLocaleString()}
            </p>
            <p className="text-[10px] text-emerald-700 font-semibold truncate">
              ₹{metrics.paidRevenue.toLocaleString()} paid
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15 shadow-xs space-y-1">
            <p className="text-[10px] font-bold uppercase text-gray-500">Alerts Sent</p>
            <p className="text-2xl font-serif font-black text-[#1b4332]">{alertCount}</p>
            <p className="text-[10px] text-gray-500 font-medium">patients &amp; doctors</p>
          </div>
        </section>

        {/* LIVE OPERATIONS SNAPSHOT */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Upcoming Scheduled Timeslots */}
          <div className="lg:col-span-7 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#b45309]" />
                <h2 className="font-serif font-bold text-lg text-[#1b4332]">
                  Upcoming Scheduled Timeslots
                </h2>
              </div>
              <Link
                to="/schedule"
                className="text-xs font-bold text-[#1b4332] hover:text-[#b45309] inline-flex items-center gap-1"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {upcomingSlots.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Calendar className="w-10 h-10 text-gray-300 mx-auto" />
                <p className="font-serif font-bold text-base text-[#1b4332]">No Upcoming Timeslots Yet</p>
                <p className="text-xs text-gray-500">
                  Patient bookings for {managerHospital} will appear here automatically with their appointed doctor and timing.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {upcomingSlots.map((apt) => (
                  <Link
                    key={apt.id}
                    to="/schedule"
                    className="block p-3.5 rounded-2xl bg-[#faf6f1] border border-[#1b4332]/10 hover:border-[#1b4332]/40 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-[#1b4332]">{apt.patientName}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600">
                            {apt.patientGender}{apt.patientAge ? `, ${apt.patientAge}y` : ""}
                          </span>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                              apt.status === "IN_PROGRESS"
                                ? "bg-amber-100 text-amber-900"
                                : "bg-emerald-100 text-emerald-900"
                            }`}
                          >
                            {apt.status}
                          </span>
                        </div>
                        <p className="text-xs text-gray-700 font-medium truncate">{apt.therapyName}</p>
                        <p className="text-[11px] text-emerald-800 font-semibold flex items-center gap-1">
                          <Stethoscope className="w-3 h-3 shrink-0" />
                          <span>{apt.doctorName || "Hospital Assigned Vaidya"}</span>
                          <span className="text-gray-400">•</span>
                          <span className="text-gray-600 font-normal truncate">{apt.roomName}</span>
                        </p>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <div className="font-mono font-black text-sm text-[#b45309]">{apt.startTime}</div>
                        <div className="text-[11px] font-bold text-[#1b4332]">{apt.date}</div>
                        <div className="text-[10px] text-gray-500">
                          {apt.paymentStatus === "PAID" ? "Paid Online" : "Pay on Visit"}
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Right: Facility Profile Snapshot & Quick Actions */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                <h2 className="font-serif font-bold text-base text-[#1b4332] flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#b45309]" />
                  <span>Facility Profile</span>
                </h2>
                <button
                  type="button"
                  data-allow-limited="true"
                  onClick={openManagerModal}
                  className="text-xs font-bold text-[#1b4332] hover:text-[#b45309] cursor-pointer"
                >
                  {mp ? "Edit" : "Setup"}
                </button>
              </div>

              {mp ? (
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="col-span-2 p-2.5 rounded-xl bg-[#faf6f1] border border-[#1b4332]/10">
                    <span className="text-[10px] font-bold uppercase text-gray-500 block">Location</span>
                    <p className="font-semibold text-[#1b4332] mt-0.5">
                      {mp.address}, {mp.city}, {mp.state} – {mp.pincode}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#faf6f1] border border-[#1b4332]/10">
                    <span className="text-[10px] font-bold uppercase text-gray-500 block">Reg. No.</span>
                    <p className="font-mono font-bold text-[#1b4332] truncate">{mp.registrationNumber}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#faf6f1] border border-[#1b4332]/10">
                    <span className="text-[10px] font-bold uppercase text-gray-500 block">Capacity</span>
                    <p className="font-bold text-[#1b4332]">
                      {mp.therapyRooms} rooms • {mp.totalBeds} beds
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#faf6f1] border border-[#1b4332]/10">
                    <span className="text-[10px] font-bold uppercase text-gray-500 block">Contact</span>
                    <p className="font-bold text-[#1b4332] truncate">{mp.contactPhone}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#faf6f1] border border-[#1b4332]/10">
                    <span className="text-[10px] font-bold uppercase text-gray-500 block">Accreditation</span>
                    <p className="font-bold text-[#1b4332] truncate">{mp.accreditationStatus}</p>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#faf6f1] border border-dashed border-[#1b4332]/25 text-xs space-y-2.5">
                  <p className="text-gray-600 font-medium">
                    Hospital location, license numbers, bed/room capacity, and verification proof have not been added yet.
                  </p>
                  <button
                    type="button"
                    data-allow-limited="true"
                    onClick={openManagerModal}
                    className="px-4 py-2 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white font-bold cursor-pointer"
                  >
                    Enter Hospital Details
                  </button>
                </div>
              )}
            </div>

            <div className="bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm space-y-3">
              <h2 className="font-serif font-bold text-base text-[#1b4332]">Quick Actions</h2>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <Link
                  to="/therapist/workload"
                  className="p-3 rounded-xl bg-[#faf6f1] hover:bg-emerald-50 border border-[#1b4332]/15 font-bold text-[#1b4332] flex items-center gap-2 transition-colors"
                >
                  <Activity className="w-4 h-4 text-[#b45309] shrink-0" />
                  <span className="truncate">Workload</span>
                </Link>
                <Link
                  to="/notifications"
                  className="p-3 rounded-xl bg-[#faf6f1] hover:bg-emerald-50 border border-[#1b4332]/15 font-bold text-[#1b4332] flex items-center gap-2 transition-colors"
                >
                  <MessageSquare className="w-4 h-4 text-[#b45309] shrink-0" />
                  <span className="truncate">Send Alerts</span>
                </Link>
                <Link
                  to="/admin/master"
                  className="p-3 rounded-xl bg-[#faf6f1] hover:bg-emerald-50 border border-[#1b4332]/15 font-bold text-[#1b4332] flex items-center gap-2 transition-colors"
                >
                  <Users className="w-4 h-4 text-[#b45309] shrink-0" />
                  <span className="truncate">Verify Doctors</span>
                </Link>
                <Link
                  to="/billing"
                  className="p-3 rounded-xl bg-[#faf6f1] hover:bg-emerald-50 border border-[#1b4332]/15 font-bold text-[#1b4332] flex items-center gap-2 transition-colors"
                >
                  <Receipt className="w-4 h-4 text-[#b45309] shrink-0" />
                  <span className="truncate">Find / Edit Bill</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* HOSPITAL MANAGER MODULES GRID */}
        <section className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-xl font-bold font-serif text-[#1b4332] flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#1b4332]" />
              <span>Hospital Management Modules</span>
            </h2>
            <span className="text-xs font-bold text-gray-500">
              Scoped to {managerHospital}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <ModuleCard
              title="Hospital Scheduler"
              description="View all scheduled timeslots with patient details and appointed doctors strictly for your hospital."
              to="/schedule"
              icon={Calendar}
              badge="All Timeslots"
              colorTheme="emerald"
              locked={isCardLocked("/schedule")}
            />
            <ModuleCard
              title="Incoming Treatment Care"
              description="Track every incoming patient, assigned Vaidya, therapy protocol, suite, and timing."
              to="/treatment-plans"
              icon={ClipboardList}
              badge="Live Roster"
              colorTheme="amber"
              locked={isCardLocked("/treatment-plans")}
            />
            <ModuleCard
              title="Vaidya Clinical Console"
              description="Inspect synced patient records, assigned doctors, clinical notes, and prescriptions."
              to="/vaidya/patients"
              icon={UserCheck}
              badge="Synced EHR"
              colorTheme="teal"
              locked={isCardLocked("/vaidya/patients")}
            />
            <ModuleCard
              title="Therapy History"
              description="Review completed Panchakarma sessions at your hospital (manager personal health removed)."
              to="/therapy-tracker"
              icon={History}
              badge="Completed Only"
              colorTheme="emerald"
              locked={isCardLocked("/therapy-tracker")}
            />
            <ModuleCard
              title="Therapist Workload"
              description="Monitor therapist hours and rebalance real patient bookings across patient, doctor & manager portals."
              to="/therapist/workload"
              icon={Activity}
              badge="Live Rebalance"
              colorTheme="emerald"
              locked={isCardLocked("/therapist/workload")}
            />
            <ModuleCard
              title="Patient & Doctor Alerts"
              description="Send targeted alerts directly to booked patients or registered doctors with live delivery sync."
              to="/notifications"
              icon={MessageSquare}
              badge="Targeted Alerts"
              colorTheme="whatsapp"
              locked={isCardLocked("/notifications")}
            />
            <ModuleCard
              title="Billing & Bill Lookup"
              description="Auto-generated numbered bills per therapy. Lookup by bill number, view, edit, and sync with patients."
              to="/billing"
              icon={FileText}
              badge="Bill Registry"
              colorTheme="orange"
              locked={isCardLocked("/billing")}
            />
            <ModuleCard
              title="Master & Doctor Verification"
              description="Review doctor proof documents, configure hospital center settings, and toggle platform features."
              to="/admin/master"
              icon={Sliders}
              badge="Admin Console"
              colorTheme="amber"
              locked={isCardLocked("/admin/master")}
            />
            <ModuleCard
              title="DISHA & HIPAA Audit Logs"
              description="Immutable audit trail logs for Fernet encryption access and Chief Vaidya overrides."
              to="/admin/audit-logs"
              icon={ShieldCheck}
              badge="Compliance"
              colorTheme="teal"
              locked={isCardLocked("/admin/audit-logs")}
            />
          </div>
        </section>
      </main>
    </div>
  );
}

function ModuleCard({
  title,
  description,
  to,
  icon: Icon,
  badge,
  colorTheme = "emerald",
  locked = false,
}: {
  title: string;
  description: string;
  to: string;
  icon: any;
  badge: string;
  colorTheme?: string;
  locked?: boolean;
}) {
  const theme = THEME_MAP[colorTheme] || THEME_MAP.emerald;

  return (
    <Link
      to={to}
      className={`p-6 rounded-2xl border transition-all duration-200 flex flex-col justify-between group ${theme.cardBg} ${theme.hoverBorder} ${
        locked ? "opacity-75" : ""
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold transition-transform group-hover:scale-110 ${theme.avatarBg}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-1.5">
            {locked && (
              <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                <Lock className="w-2.5 h-2.5" />
                <span>Locked</span>
              </span>
            )}
            <span className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full ${theme.badgeBg}`}>
              {badge}
            </span>
          </div>
        </div>

        <div>
          <h3 className={`font-serif font-bold text-lg transition-colors flex items-center justify-between ${theme.titleColor}`}>
            <span>{title}</span>
            <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-gray-900 dark:group-hover:text-[#eef3ef] group-hover:translate-x-1 transition-all" />
          </h3>
          <p className="text-xs text-gray-700 mt-1 leading-relaxed">{description}</p>
        </div>
      </div>

      <div className="mt-5 pt-3 border-t border-gray-200/60 dark:border-emerald-800/40 flex items-center justify-between text-[11px] font-bold text-gray-800">
        <span>{locked ? "Complete details to unlock" : "Launch Module"}</span>
        <span className="group-hover:translate-x-1 transition-transform">→</span>
      </div>
    </Link>
  );
}
