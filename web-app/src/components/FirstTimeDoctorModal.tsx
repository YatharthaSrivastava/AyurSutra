import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  Stethoscope,
  Sparkles,
  AlertCircle,
  UploadCloud,
  FileCheck2,
  ShieldCheck,
  X,
} from "lucide-react";

const MAX_PROOF_BYTES = 2 * 1024 * 1024; // 2 MB

export function FirstTimeDoctorModal() {
  const { session, updateDoctorProfile } = useAuth();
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

  // Only prompt doctors (VAIDYA) on first sign-in until onboarding & proof are submitted
  if (!session || session.role !== "VAIDYA" || session.doctorProfile) {
    return null;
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
    <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white max-w-xl w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
          <div className="w-11 h-11 rounded-2xl bg-[#1b4332] text-[#d4a373] flex items-center justify-center shrink-0">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#b45309]">
              <Sparkles className="w-3 h-3" />
              <span>Doctor Verification & Onboarding</span>
            </div>
            <h2 className="font-serif font-bold text-xl text-[#1b4332]">
              Complete Your Vaidya Profile
            </h2>
          </div>
        </div>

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

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-lg transition-all cursor-pointer"
          >
            Submit Proof & Enter Clinical Desk
          </button>
        </form>
      </div>
    </div>
  );
}
