import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { UserCheck, Sparkles, AlertCircle } from "lucide-react";

export function FirstTimeAgeModal() {
  const { session, updateUserAge } = useAuth();
  const [ageInput, setAgeInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Only prompt patients on their first sign-in when age has not been provided yet
  if (!session || session.role !== "PATIENT" || session.age) {
    return null;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = Number(ageInput.trim());
    if (!ageInput.trim() || !Number.isInteger(parsed) || parsed < 1 || parsed > 120) {
      setError("Please enter a valid age between 1 and 120.");
      return;
    }
    updateUserAge(parsed);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white max-w-md w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5">
        <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
          <div className="w-11 h-11 rounded-2xl bg-[#1b4332] text-[#d4a373] flex items-center justify-center shrink-0">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#b45309]">
              <Sparkles className="w-3 h-3" />
              <span>Welcome to AyurSutra</span>
            </div>
            <h2 className="font-serif font-bold text-xl text-[#1b4332]">
              Complete Your Profile
            </h2>
          </div>
        </div>

        <div className="text-xs text-gray-600 space-y-1.5 bg-[#faf6f1] p-3.5 rounded-2xl border border-[#1b4332]/10">
          <p>
            Signed in as <strong className="text-[#1b4332]">{session.fullName}</strong>
          </p>
          <p>
            Mobile Number:{" "}
            <strong className="text-[#1b4332]">
              {session.phone ? session.phone : "Not provided during sign-in"}
            </strong>
          </p>
        </div>

        <p className="text-xs text-gray-600 leading-relaxed">
          Please enter your age to personalize your Panchakarma therapy bookings and health records. We won&apos;t ask again.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="first-time-age" className="block text-xs font-bold text-[#1b4332] mb-1.5">
              Your Age (Years) *
            </label>
            <input
              id="first-time-age"
              type="number"
              min={1}
              max={120}
              required
              autoFocus
              placeholder="Enter your age"
              value={ageInput}
              onChange={(e) => setAgeInput(e.target.value)}
              className="w-full px-4 py-3 border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none rounded-xl text-sm font-bold text-[#1b4332]"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-lg transition-all cursor-pointer"
          >
            Save Age & Continue
          </button>
        </form>
      </div>
    </div>
  );
}
