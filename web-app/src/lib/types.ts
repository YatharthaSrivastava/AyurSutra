export type UserRole = "PATIENT" | "VAIDYA" | "ADMIN" | "THERAPIST";

export interface DoctorProfile {
  age: number;
  gender: string;
  qualification: string;
  specialization: string;
  experienceYears: number;
  registrationNumber: string;
  issuingCouncil: string;
  clinicName?: string;
  proofFileName: string;
  proofFileType: string;
  proofFileSize: number;
  proofDataUrl: string;
  submittedAt: string;
  verificationStatus: "PENDING_REVIEW" | "VERIFIED" | "REJECTED";
  reviewedAt?: string;
  reviewNote?: string;
}

export interface DoctorApplication extends DoctorProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
}

export interface ManagerHospitalProfile {
  hospitalName: string;
  facilityType: string;
  ownershipType: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  contactPhone: string;
  contactEmail: string;
  totalBeds: number;
  therapyRooms: number;
  operatingHours?: string;
  accreditationStatus: string;
  registrationNumber: string;
  issuingAuthority: string;
  gstin?: string;
  bmwAuthNumber?: string;
  fireNocNumber?: string;
  drugLicenseNumber?: string;
  designation: string;
  proofFileName: string;
  proofFileType: string;
  proofFileSize: number;
  proofDataUrl: string;
  submittedAt: string;
  verificationStatus: "PENDING_REVIEW" | "VERIFIED" | "REJECTED";
  verificationSource?: "GEMINI_API" | "NOT_CONFIGURED" | "API_ERROR";
  verificationNote?: string;
  matchedLocation?: string;
}

export interface AuthSession {
  token: string;
  uid: string;
  email: string;
  phone?: string;
  age?: number;
  role: UserRole;
  fullName: string;
  doctorProfile?: DoctorProfile;
  managerProfile?: ManagerHospitalProfile;
}

export interface PrakritiAssessment {
  vata_score: number;
  pitta_score: number;
  kapha_score: number;
  dominant_dosha: string;
}

export interface PatientProfile {
  patient_id: string;
  firebase_uid: string;
  full_name: string;
  gender: string;
  age: number;
  prakriti_assessment?: PrakritiAssessment;
  active_treatment_plan?: {
    protocol_name: string;
    current_phase: string;
    start_date: string;
    end_date: string;
  };
}

export interface PrakritiQuestion {
  id: string;
  text: string;
  doshaHint: string;
}

export const PRAKRITI_QUESTIONS: PrakritiQuestion[] = [
  { id: "q1", text: "My body frame tends to be thin or variable.", doshaHint: "Vata" },
  { id: "q2", text: "I feel warm easily and prefer cooler environments.", doshaHint: "Pitta" },
  { id: "q3", text: "I have steady energy and deep, long sleep.", doshaHint: "Kapha" },
  { id: "q4", text: "My digestion is irregular with bloating.", doshaHint: "Vata" },
  { id: "q5", text: "My appetite is strong and I get irritable when hungry.", doshaHint: "Pitta" },
  { id: "q6", text: "I am calm, steady, and slow to anger.", doshaHint: "Kapha" },
  { id: "q7", text: "I experience anxiety or restlessness often.", doshaHint: "Vata" },
  { id: "q8", text: "I am competitive and sharp-minded.", doshaHint: "Pitta" },
  { id: "q9", text: "I tend toward lethargy or procrastination.", doshaHint: "Kapha" },
];

export const ROLE_LABELS: Record<UserRole, string> = {
  PATIENT: "Patient",
  VAIDYA: "Doctor (Vaidya)",
  ADMIN: "Hospital Manager",
  THERAPIST: "Therapist",
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  PATIENT: "View therapy schedules, treatment care, and diet instructions",
  VAIDYA: "Consultation desk, therapy prescription, clinical progress",
  ADMIN: "Resource management, rosters, billing & invoicing",
  THERAPIST: "Daily therapy execution and vital logging",
};
