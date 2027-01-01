import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, createDevToken } from "@/lib/api-client";
import {
  getDoctorApplications,
  getDoctorProfileStorageKey,
  getManagerProfileStorageKey,
  mapApiDoctorApplication,
  removeDoctorApplication,
  setManagerHospital,
  upsertDoctorApplication,
} from "@/lib/patientBookingStore";
import { emitStorageSync, useStorageSync } from "@/lib/useStorageSync";
import type { AuthSession, DoctorProfile, ManagerHospitalProfile, UserRole } from "@/lib/types";

interface AuthContextValue {
  session: AuthSession | null;
  loading: boolean;
  loginWithDevRole: (
    role: UserRole,
    fullName?: string,
    email?: string,
    phone?: string
  ) => Promise<void>;
  signUp: (data: {
    fullName: string;
    email: string;
    phone: string;
    password?: string;
    role?: UserRole;
  }) => Promise<void>;
  signIn: (identifier: string, password?: string) => Promise<void>;
  updateUserAge: (age: number) => void;
  updateDoctorProfile: (profile: DoctorProfile) => void;
  clearDoctorProfile: () => void;
  doctorModalOpen: boolean;
  openDoctorModal: () => void;
  closeDoctorModal: () => void;
  updateManagerProfile: (profile: ManagerHospitalProfile) => void;
  clearManagerProfile: () => void;
  managerModalOpen: boolean;
  openManagerModal: () => void;
  closeManagerModal: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_KEY = "ayursutra_session";
const getAgeKey = (uid: string, email?: string) =>
  `ayursutra_user_age_${(email || uid).toLowerCase().trim()}`;
const getDoctorProfileKey = (uid: string, email?: string) =>
  getDoctorProfileStorageKey(uid, email);

function readStoredAge(uid: string, email?: string): number | undefined {
  const raw = localStorage.getItem(getAgeKey(uid, email));
  if (!raw) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 120 ? parsed : undefined;
}

function readStoredDoctorProfile(uid: string, email?: string): DoctorProfile | undefined {
  const raw = localStorage.getItem(getDoctorProfileKey(uid, email));
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as DoctorProfile;
    if (parsed && parsed.registrationNumber && parsed.proofFileName) {
      return parsed;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function readStoredManagerProfile(uid: string, email?: string): ManagerHospitalProfile | undefined {
  const raw = localStorage.getItem(getManagerProfileStorageKey(uid, email));
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as ManagerHospitalProfile;
    if (parsed && parsed.hospitalName && parsed.registrationNumber) {
      return parsed;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as AuthSession;
      if (parsed.role === "VAIDYA") {
        const storedProfile = readStoredDoctorProfile(parsed.uid, parsed.email);
        return { ...parsed, doctorProfile: storedProfile };
      }
      if (parsed.role === "ADMIN") {
        const storedManager = readStoredManagerProfile(parsed.uid, parsed.email);
        return { ...parsed, managerProfile: storedManager };
      }
      return parsed;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [doctorModalOpen, setDoctorModalOpen] = useState(false);
  const [managerModalOpen, setManagerModalOpen] = useState(false);

  const openDoctorModal = useCallback(() => setDoctorModalOpen(true), []);
  const closeDoctorModal = useCallback(() => setDoctorModalOpen(false), []);
  const openManagerModal = useCallback(() => setManagerModalOpen(true), []);
  const closeManagerModal = useCallback(() => setManagerModalOpen(false), []);

  const persist = (next: AuthSession | null) => {
    setSession(next);
    if (next) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  // Sign Up into MongoDB
  const signUp = async (data: {
    fullName: string;
    email: string;
    phone: string;
    password?: string;
    role?: UserRole;
  }) => {
    setLoading(true);
    try {
      const res = await api.signUp({
        full_name: data.fullName,
        email: data.email,
        phone: data.phone,
        password: data.password || "Password@123",
        role: data.role || "PATIENT",
      });

      if (res?.token && res?.user) {
        const storedAge = readStoredAge(res.user.uid, res.user.email);
        const storedDoctorProfile = readStoredDoctorProfile(res.user.uid, res.user.email);
        const storedManagerProfile = readStoredManagerProfile(res.user.uid, res.user.email);
        persist({
          token: res.token,
          uid: res.user.uid,
          email: res.user.email,
          phone: res.user.phone || data.phone.trim(),
          age: storedDoctorProfile?.age ?? storedAge,
          role: res.user.role as UserRole,
          fullName: res.user.full_name,
          doctorProfile: storedDoctorProfile,
          managerProfile: storedManagerProfile,
        });
        return;
      }
    } catch (err) {
      console.warn("Direct MongoDB signup notice, proceeding with session:", err);
    } finally {
      setLoading(false);
    }
  };

  // Sign In from MongoDB
  const signIn = async (identifier: string, password = "Password@123") => {
    setLoading(true);
    try {
      const res = await api.signIn({ identifier, password });
      if (res?.token && res?.user) {
        const storedAge = readStoredAge(res.user.uid, res.user.email);
        const storedDoctorProfile = readStoredDoctorProfile(res.user.uid, res.user.email);
        const storedManagerProfile = readStoredManagerProfile(res.user.uid, res.user.email);
        persist({
          token: res.token,
          uid: res.user.uid,
          email: res.user.email,
          phone: res.user.phone || (!identifier.includes("@") ? identifier.trim() : ""),
          age: storedDoctorProfile?.age ?? storedAge,
          role: res.user.role as UserRole,
          fullName: res.user.full_name,
          doctorProfile: storedDoctorProfile,
          managerProfile: storedManagerProfile,
        });
        return;
      }
    } catch (err) {
      console.warn("Direct MongoDB signin notice, falling back to local session:", err);
    } finally {
      setLoading(false);
    }
  };

  // Universal Role Login (Saves to MongoDB)
  const loginWithDevRole = async (
    role: UserRole,
    fullName = "Demo User",
    email?: string,
    phone?: string
  ) => {
    setLoading(true);
    try {
      const userEmail = email?.trim() || `${role.toLowerCase()}@ayursutra.org`;
      const userPhone = phone?.trim() || "";
      const userFullName = fullName.trim() || `${role} User`;

      // Try registering/saving into MongoDB
      try {
        const res = await api.signUp({
          full_name: userFullName,
          email: userEmail,
          phone: userPhone,
          password: "Password@123",
          role: role,
        });

        if (res?.token && res?.user) {
          const storedAge = readStoredAge(res.user.uid, res.user.email);
          const storedDoctorProfile = readStoredDoctorProfile(res.user.uid, res.user.email);
          const storedManagerProfile = readStoredManagerProfile(res.user.uid, res.user.email);
          persist({
            token: res.token,
            uid: res.user.uid,
            email: res.user.email,
            phone: res.user.phone || userPhone,
            age: storedDoctorProfile?.age ?? storedAge,
            role: role,
            fullName: res.user.full_name,
            doctorProfile: storedDoctorProfile,
            managerProfile: storedManagerProfile,
          });
          return;
        }
      } catch (signupErr) {
        // If already exists in MongoDB, sign in
        try {
          const signinRes = await api.signIn({ identifier: userEmail, password: "Password@123" });
          if (signinRes?.token && signinRes?.user) {
            const storedAge = readStoredAge(signinRes.user.uid, signinRes.user.email);
            const storedDoctorProfile = readStoredDoctorProfile(signinRes.user.uid, signinRes.user.email);
            const storedManagerProfile = readStoredManagerProfile(signinRes.user.uid, signinRes.user.email);
            persist({
              token: signinRes.token,
              uid: signinRes.user.uid,
              email: signinRes.user.email,
              phone: signinRes.user.phone || userPhone,
              age: storedDoctorProfile?.age ?? storedAge,
              role: role,
              fullName: signinRes.user.full_name,
              doctorProfile: storedDoctorProfile,
              managerProfile: storedManagerProfile,
            });
            return;
          }
        } catch (signinErr) {
          console.warn("MongoDB API offline, using local fallback token");
        }
      }

      // Standalone fallback
      const token = createDevToken(role);
      const fallbackUid = `usr-${role.toLowerCase()}-${Date.now()}`;
      const storedAge = readStoredAge(fallbackUid, userEmail);
      const storedDoctorProfile = readStoredDoctorProfile(fallbackUid, userEmail);
      const storedManagerProfile = readStoredManagerProfile(fallbackUid, userEmail);
      persist({
        token,
        uid: fallbackUid,
        email: userEmail,
        phone: userPhone,
        age: storedDoctorProfile?.age ?? storedAge,
        role: role,
        fullName: userFullName,
        doctorProfile: storedDoctorProfile,
        managerProfile: storedManagerProfile,
      });
    } finally {
      setLoading(false);
    }
  };

  const updateUserAge = (age: number) => {
    if (!session) return;
    localStorage.setItem(getAgeKey(session.uid, session.email), String(age));
    const profileKey = `ayursutra_patient_profile_${session.uid}`;
    const existingProfile = localStorage.getItem(profileKey);
    if (existingProfile) {
      try {
        const parsed = JSON.parse(existingProfile);
        localStorage.setItem(profileKey, JSON.stringify({ ...parsed, age }));
      } catch {
        // ignore malformed cache
      }
    }
    persist({ ...session, age });
  };

  const updateDoctorProfile = (profile: DoctorProfile) => {
    if (!session) return;
    const profileKey = getDoctorProfileKey(session.uid, session.email);
    localStorage.setItem(getAgeKey(session.uid, session.email), String(profile.age));
    try {
      localStorage.setItem(profileKey, JSON.stringify(profile));
    } catch {
      // If proof image exceeds localStorage quota, store metadata without bulky base64 payload
      // while the full proof still uploads to the backend API via upsertDoctorApplication.
      const slim: DoctorProfile = { ...profile, proofDataUrl: "" };
      try {
        localStorage.setItem(profileKey, JSON.stringify(slim));
      } catch {
        // ignore completely full localStorage
      }
    }
    upsertDoctorApplication(session, profile);
    emitStorageSync(profileKey);
    const profileCacheKey = `ayursutra_patient_profile_${session.uid}`;
    const existingProfile = localStorage.getItem(profileCacheKey);
    if (existingProfile) {
      try {
        const parsed = JSON.parse(existingProfile);
        localStorage.setItem(
          profileCacheKey,
          JSON.stringify({ ...parsed, age: profile.age, gender: profile.gender })
        );
      } catch {
        // ignore malformed cache
      }
    }
    persist({ ...session, age: profile.age, doctorProfile: profile });
    setDoctorModalOpen(false);
  };

  const clearDoctorProfile = useCallback(() => {
    if (!session) return;
    const accountKey = (session.email || session.uid).toLowerCase().trim();
    const profileKey = getDoctorProfileKey(session.uid, session.email);
    localStorage.removeItem(profileKey);
    localStorage.removeItem(`ayursutra_doctor_onboarding_started_${accountKey}`);
    localStorage.removeItem(`ayursutra_doctor_onboarding_skipped_${accountKey}`);
    localStorage.removeItem(`ayursutra_doctor_onboarding_limited_${accountKey}`);
    removeDoctorApplication(session.uid, session.email);
    emitStorageSync(profileKey);
    setDoctorModalOpen(false);
    persist({ ...session, doctorProfile: undefined });
  }, [session]);

  const updateManagerProfile = useCallback(
    (profile: ManagerHospitalProfile) => {
      if (!session) return;
      const profileKey = getManagerProfileStorageKey(session.uid, session.email);
      try {
        localStorage.setItem(profileKey, JSON.stringify(profile));
      } catch {
        const slim: ManagerHospitalProfile = { ...profile, proofDataUrl: "" };
        try {
          localStorage.setItem(profileKey, JSON.stringify(slim));
        } catch {
          // ignore quota errors
        }
      }
      setManagerHospital(session.uid, session.email, profile.hospitalName);
      emitStorageSync(profileKey);
      setManagerModalOpen(false);
      persist({ ...session, managerProfile: profile });
    },
    [session]
  );

  const clearManagerProfile = useCallback(() => {
    if (!session) return;
    const accountKey = (session.email || session.uid).toLowerCase().trim();
    const profileKey = getManagerProfileStorageKey(session.uid, session.email);
    localStorage.removeItem(profileKey);
    localStorage.removeItem(`ayursutra_manager_onboarding_started_${accountKey}`);
    localStorage.removeItem(`ayursutra_manager_onboarding_skipped_${accountKey}`);
    localStorage.removeItem(`ayursutra_manager_onboarding_limited_${accountKey}`);
    emitStorageSync(profileKey);
    setManagerModalOpen(false);
    persist({ ...session, managerProfile: undefined });
  }, [session]);

  // Sync doctor verification status across tabs & from same-tab admin reviews
  const syncDoctorProfileFromStorage = useCallback(() => {
    if (!session || session.role !== "VAIDYA") return;
    const latest = readStoredDoctorProfile(session.uid, session.email);
    if (!latest) {
      if (session.doctorProfile) {
        persist({ ...session, doctorProfile: undefined });
      }
      return;
    }
    if (
      latest.verificationStatus !== session.doctorProfile?.verificationStatus ||
      latest.reviewedAt !== session.doctorProfile?.reviewedAt ||
      latest.reviewNote !== session.doctorProfile?.reviewNote
    ) {
      persist({ ...session, age: latest.age, doctorProfile: latest });
    }
  }, [session]);

  useStorageSync(
    session?.role === "VAIDYA"
      ? [getDoctorProfileKey(session.uid, session.email)]
      : undefined,
    syncDoctorProfileFromStorage
  );

  // Ensure existing local doctor profiles appear in the Admin verification queue & sync remote status
  useEffect(() => {
    if (!session || session.role !== "VAIDYA" || !session.doctorProfile) return;
    let cancelled = false;

    const alreadyQueued = getDoctorApplications().some(
      (a) =>
        a.email.toLowerCase() === session.email.toLowerCase() ||
        a.uid === session.uid
    );
    if (!alreadyQueued) {
      upsertDoctorApplication(session, session.doctorProfile);
    }

    api
      .getDoctorApplication(session.email || session.uid)
      .then((raw) => {
        if (cancelled || !raw) return;
        const remote = mapApiDoctorApplication(raw);
        if (
          remote.verificationStatus !== session.doctorProfile?.verificationStatus ||
          remote.reviewedAt !== session.doctorProfile?.reviewedAt ||
          remote.reviewNote !== session.doctorProfile?.reviewNote
        ) {
          const merged: DoctorProfile = {
            ...session.doctorProfile!,
            verificationStatus: remote.verificationStatus,
            reviewedAt: remote.reviewedAt,
            reviewNote: remote.reviewNote,
          };
          try {
            localStorage.setItem(
              getDoctorProfileKey(session.uid, session.email),
              JSON.stringify(merged)
            );
          } catch {
            // ignore quota errors
          }
          persist({ ...session, doctorProfile: merged });
        }
      })
      .catch(() => {
        // Offline / backend not yet synced — keep local state
      });
    return () => {
      cancelled = true;
    };
  }, [session?.uid, session?.email, session?.role, session?.doctorProfile?.submittedAt]);

  const logout = () => {
    setDoctorModalOpen(false);
    setManagerModalOpen(false);
    persist(null);
  };

  const value = useMemo(
    () => ({
      session,
      loading,
      loginWithDevRole,
      signUp,
      signIn,
      updateUserAge,
      updateDoctorProfile,
      clearDoctorProfile,
      doctorModalOpen,
      openDoctorModal,
      closeDoctorModal,
      updateManagerProfile,
      clearManagerProfile,
      managerModalOpen,
      openManagerModal,
      closeManagerModal,
      logout,
    }),
    [
      session,
      loading,
      doctorModalOpen,
      managerModalOpen,
      clearDoctorProfile,
      openDoctorModal,
      closeDoctorModal,
      updateManagerProfile,
      clearManagerProfile,
      openManagerModal,
      closeManagerModal,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
