import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { api, createDevToken } from "@/lib/api-client";
import type { AuthSession, DoctorProfile, UserRole } from "@/lib/types";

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
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_KEY = "ayursutra_session";
const getAgeKey = (uid: string, email?: string) =>
  `ayursutra_user_age_${(email || uid).toLowerCase().trim()}`;
const getDoctorProfileKey = (uid: string, email?: string) =>
  `ayursutra_doctor_profile_${(email || uid).toLowerCase().trim()}`;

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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  });
  const [loading, setLoading] = useState(false);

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
        persist({
          token: res.token,
          uid: res.user.uid,
          email: res.user.email,
          phone: res.user.phone || data.phone.trim(),
          age: storedDoctorProfile?.age ?? storedAge,
          role: res.user.role as UserRole,
          fullName: res.user.full_name,
          doctorProfile: storedDoctorProfile,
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
        persist({
          token: res.token,
          uid: res.user.uid,
          email: res.user.email,
          phone: res.user.phone || (!identifier.includes("@") ? identifier.trim() : ""),
          age: storedDoctorProfile?.age ?? storedAge,
          role: res.user.role as UserRole,
          fullName: res.user.full_name,
          doctorProfile: storedDoctorProfile,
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
          persist({
            token: res.token,
            uid: res.user.uid,
            email: res.user.email,
            phone: res.user.phone || userPhone,
            age: storedDoctorProfile?.age ?? storedAge,
            role: role,
            fullName: res.user.full_name,
            doctorProfile: storedDoctorProfile,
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
            persist({
              token: signinRes.token,
              uid: signinRes.user.uid,
              email: signinRes.user.email,
              phone: signinRes.user.phone || userPhone,
              age: storedDoctorProfile?.age ?? storedAge,
              role: role,
              fullName: signinRes.user.full_name,
              doctorProfile: storedDoctorProfile,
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
      persist({
        token,
        uid: fallbackUid,
        email: userEmail,
        phone: userPhone,
        age: storedDoctorProfile?.age ?? storedAge,
        role: role,
        fullName: userFullName,
        doctorProfile: storedDoctorProfile,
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
    localStorage.setItem(getAgeKey(session.uid, session.email), String(profile.age));
    try {
      localStorage.setItem(getDoctorProfileKey(session.uid, session.email), JSON.stringify(profile));
    } catch {
      // If proof image exceeds localStorage quota, store metadata without bulky base64 payload
      const slim: DoctorProfile = { ...profile, proofDataUrl: "" };
      localStorage.setItem(getDoctorProfileKey(session.uid, session.email), JSON.stringify(slim));
    }
    const profileKey = `ayursutra_patient_profile_${session.uid}`;
    const existingProfile = localStorage.getItem(profileKey);
    if (existingProfile) {
      try {
        const parsed = JSON.parse(existingProfile);
        localStorage.setItem(
          profileKey,
          JSON.stringify({ ...parsed, age: profile.age, gender: profile.gender })
        );
      } catch {
        // ignore malformed cache
      }
    }
    persist({ ...session, age: profile.age, doctorProfile: profile });
  };

  const logout = () => persist(null);

  const value = useMemo(
    () => ({
      session,
      loading,
      loginWithDevRole,
      signUp,
      signIn,
      updateUserAge,
      updateDoctorProfile,
      logout,
    }),
    [session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
