<p align="center">
  <img src="web-app/public/assets/images/ayursutra_logo.png" alt="AyurSutra Logo" width="128" />
</p>

<h1 align="center">AyurSutra (आयुसूत्र)</h1>

<p align="center">
  <strong>Digital Panchakarma & Ayurvedic Hospital Management Platform</strong><br />
  Connecting classical Ayurvedic care protocols with modern scheduling, patient tracking, billing, and clinical operations.
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-19-1b4332?style=flat-square&logo=react" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.7-1b4332?style=flat-square&logo=typescript" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-6-2d6a4f?style=flat-square&logo=vite" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4-2d6a4f?style=flat-square&logo=tailwindcss" />
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-0.115-d4a373?style=flat-square&logo=fastapi&logoColor=1b4332" />
  <img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-Motor-1b4332?style=flat-square&logo=mongodb" />
</p>

---

## Overview

**AyurSutra** is a full-stack web platform built for Panchakarma centers and Ayurvedic hospitals. It pairs a role-based React frontend with a FastAPI + MongoDB backend supporting four distinct clinical roles:

| Role | Access & Capabilities |
| :--- | :--- |
| **Patient** | Booking-first scheduler (for self or someone else), post-booking payment choice, upcoming session reminders on the dashboard, read-only treatment care plan, completed-only therapy history, itemized billing, synced alerts, Prakriti quiz, AI care assistant |
| **Doctor (Vaidya)** | Full multi-resource schedule chart (Timeline, Cards, Kanban), patient clinical console, treatment care plan prescriptions & protocol completion sign-off, therapist vitals, workload, billing, alerts, audit logs |
| **Therapist** | Schedule view, touch-friendly vitals logging (BP, Nadi pulse, Agni), workload balance monitoring, treatment care, therapy history |
| **Admin (Hospital Manager)** | Master configuration, full scheduler, workload balancing, billing & invoicing, notifications, audit logs, patient onboarding |

---

## Key Features

### Patient Portal
- **No Autofill / Credential-First Profile:** Phone numbers come strictly from sign-in credentials. First-time patients are prompted for their age immediately after sign-in (`FirstTimeAgeModal`), persisted per user.
- **Booking-Only Scheduler (`SchedulePage`):** Patients see a focused booking form (no clinical schedule chart—that is reserved for doctors/staff) with a **Myself / Booking for Someone Else** toggle that captures the other person's name, age, mobile number, gender, and optional relationship.
- **Post-Booking Payment Choice:** Confirming a booking opens a payment modal offering **Pay Online Right Now** (UPI / Card / Net Banking checkout simulation) or **Pay on Visit**. Payment status (`Paid Online` / `Pay on Visit`) stays synced across bookings, billing, alerts, and reminders.
- **Dashboard Booking Reminder Popup:** Whenever a patient with an active booking opens `/dashboard`, an AyurSutra-themed reminder popup highlights upcoming session dates, times, suites, therapists, payment status, and recipient details.
- **Synced Modules (Empty Until Booked):**
  - **Treatment Care** updates automatically when a session is booked; protocol completion checkboxes are **doctor-only** (read-only for patients).
  - **Therapy History** displays **only** booked sessions that have been marked `COMPLETED`.
  - **Billing** generates itemized GST invoices strictly from booked sessions, showing paid online totals and balance due on visit.
  - **Alerts** sync directly with the current user's bookings and completion/payment updates.
- **Prakriti Assessment & AI Care Assistant:** Tripartite Vata–Pitta–Kapha diagnostic quiz with visual breakdown and a 24/7 Samsarjana Krama recovery assistant.

### Clinical & Operations UI
- **Hover-Expanding Side Navigation:** Desktop navigation lives in a compact left icon rail (`w-16`) that smoothly expands on hover (`w-60`) over page content without layout shift, paired with a clean top bar featuring the AyurSutra circular lotus logo and a slowly cycling Panchakarma wisdom ticker.
- **Multi-Resource Scheduler (Staff View):** Timeline occupancy grid, Cards view, and Kanban flow for suites, Dronis, and gender-matched therapists with `+15m` sanitation buffers.
- **Doctor Clinical Console & Therapist Vitals:** Patient EHR review, Prakriti scores, and quick vital logging.
- **Security & Encryption:** FastAPI auth with Firebase Admin support and AES-256 Fernet field-level encryption utilities (`cryptography`).

---

## Project Structure

```text
ayursutra/
├── web-app/                     # Vite + React 19 + TypeScript + Tailwind CSS v4
│   ├── public/
│   │   ├── favicon.png          # App favicon (circular lotus emblem)
│   │   └── assets/images/       # Logo assets and therapy imagery
│   └── src/
│       ├── components/          # Navbar (hover sidebar + ticker), FirstTimeAgeModal, ProtectedRoute, etc.
│       ├── context/             # AuthContext (session, sign-in/up, per-user age persistence)
│       ├── lib/                 # api-client, types, patientBookingStore (cross-module sync)
│       └── pages/               # Dashboard, Schedule, TherapyTracker, TreatmentPlan, Billing, Notifications, etc.
├── backend/                     # FastAPI + Motor (MongoDB) + Firebase Admin
│   ├── main.py                  # FastAPI entry point
│   ├── requirements.txt         # Python dependencies
│   └── app/
│       ├── core/                # config, database, encryption, security
│       ├── models/              # Pydantic schemas
│       ├── routes/              # auth, health, patients, prakriti, schedules, billing
│       └── services/            # prakriti_engine
├── .env.example                 # Sample environment variables
├── vercel.json                  # Vercel build & API proxy config
└── package.json                 # Root helper scripts
```

---

## Getting Started

### Prerequisites
- **Node.js** 18+ and **npm**
- **Python** 3.11+
- **MongoDB** (optional in `DEV_MODE=true`; local fallback is supported)

### 1. Clone the repository

```powershell
git clone https://github.com/YatharthaSrivastava/AyurSutra.git
cd AyurSutra
```

### 2. Run the Backend (FastAPI)

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn main:app --reload --port 8000
```

API will be available at `http://127.0.0.1:8000` (interactive docs at `http://127.0.0.1:8000/docs`).

### 3. Run the Frontend (React + Vite)

In a new terminal:

```powershell
cd web-app
npm install
copy .env.example .env
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## Environment Variables

See [`.env.example`](.env.example) for all options:

| Location | Variable | Purpose |
| :--- | :--- | :--- |
| `backend/.env` | `MONGODB_URI` | MongoDB connection string |
| `backend/.env` | `MONGODB_DB` | Database name (default: `ayursutra`) |
| `backend/.env` | `FIREBASE_PROJECT_ID` | Firebase project ID |
| `backend/.env` | `FIREBASE_CREDENTIALS_PATH` | Path to Firebase service account JSON |
| `backend/.env` | `FLE_ENCRYPTION_KEY` | 32-byte base64 key for Fernet field-level encryption |
| `backend/.env` | `CORS_ORIGINS` | Comma-separated allowed frontend origins |
| `backend/.env` | `DEV_MODE` | Enables local development mode (`true`/`false`) |
| `web-app/.env` | `VITE_API_BASE_URL` | Backend API base URL (e.g. `http://localhost:8000/api/v1` or `/api/v1`) |

---

## Production Build & Deployment

From the repo root:

```powershell
npm run build
```

This installs `web-app` dependencies, builds the production bundle into `web-app/dist`, and copies it to root `dist/`.

The included [`vercel.json`](vercel.json) is configured to deploy the frontend to Vercel and proxy `/api/v1/*` requests to the hosted FastAPI backend.

---

<p align="center">
  <em>"स्वस्थस्य स्वास्थ्यरक्षणं आतुरस्य विकारप्रशमनं च ।" — Charaka Samhita</em>
</p>
