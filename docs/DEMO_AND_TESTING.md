# DR-Guard — Testing, Demo & Implementation Status Guide

## 1. Implementation Status Summary (Honest Audit)

### Fully Implemented
- **Frontend UI & Routing (`frontend/`)**: 30+ routes built in React 18, Vite, Tailwind CSS, React Router, Axios, Recharts, and Lucide React, styled with the dark navy top bar, dark navy left sidebar, light blue-grey main area, and purple/violet primary accents.
- **Role-Based Access Control (Frontend & Backend)**: Separate dashboards and backend `@require_roles` enforcement for `patient`, `doctor`, `hospital`, and `admin`. Public registration creates `patient` accounts only.
- **Supabase Authentication & Database Schema (`supabase/schema.sql`)**: Real email/password registration, email verification, forgot/reset password, session persistence, 13 normalized PostgreSQL tables, auto-profile trigger, self-escalation prevention trigger, RLS policies, and 3 private Storage buckets (`retinal-images`, `gradcam-heatmaps`, `pdf-reports`).
- **OpenCV Image Quality Assessment (`backend/image_processing/quality_assessor.py`)**: Real Laplacian blur, mean illumination, RMS contrast, resolution, and solid-frame checks returning `Good`, `Acceptable`, `Poor`, or `Unsuitable`, gating DR prediction.
- **Live Camera Capture (`frontend/src/pages/LiveCameraPage.jsx`)**: Explicit permission prompt, device switching, capture/retake/confirm OD/OS flow, standard webcam disclaimer, and upload fallback.
- **Real DR Classifier & Grad-CAM (`backend/ai/`)**: MobileNetV2 trained on APTOS 2019 (3,662 images) + real `tf.GradientTape` Grad-CAM overlays and raw heatmaps.
- **Bilateral OD/OS Comparison & Progression Tracking**: Side-by-side comparison, `|OD - OS|`, incomplete comparison detection, and longitudinal chart.
- **Doctor Human-in-the-Loop Review**: Per-eye Agree/Disagree + independent doctor grade + comments stored separately from AI predictions, plus agreement stats and confusion matrix (`>= 5` reviewed eyes).
- **PDF Report Generation (`backend/reports/pdf_generator.py`)**: ReportLab PDF generation from live examination records with images, Grad-CAM, bilateral comparison, doctor review, and disclaimer.
- **Educational Medical Assistant (`backend/services/gemini_service.py`)**: Gemini API (`gemini-3.5-flash-lite`) with safety guardrails and EN/TE/HI support.
- **Simulated Federated Learning & Differential Privacy (`backend/federated_learning/fl_dp_service.py`)**: Real 3-partition FedAvg on APTOS 2019 embeddings (`Hospital 1/2/3 (Simulated)`) and real DP-SGD with per-sample L2 gradient clipping, Gaussian noise, and Rényi DP `(epsilon, delta)` accounting.
- **Multilingual (English, Telugu, Hindi) & Accessibility**: Header language switcher, Text-to-Speech (`speechSynthesis`), font scaling (`sm`/`md`/`lg`), high-contrast mode, and visible focus rings.

### Setup-Dependent (Requires User Action in Supabase Dashboard)
- **Applying `supabase/schema.sql`**: The provided `sb_publishable_...` key cannot execute PostgreSQL DDL over REST. Run `supabase/schema.sql` once in the Supabase SQL Editor to create all tables, RLS policies, triggers, and private storage buckets.
- **Admin Direct Account Creation (`SUPABASE_SERVICE_ROLE_KEY`)**: Optional for promoting existing registered users if Admin RLS is active, and required in `backend/.env` for creating brand-new verified Doctor accounts directly from the Admin UI.
- **Bilateral Validation Metrics**: APTOS 2019 provides one image per `id_code` without patient IDs, so `bilateral_eval` in `ModelPerformancePage` is explicitly marked unavailable from APTOS alone rather than fabricated.

---

## 2. Step-by-Step Verification & Demo Walkthrough

1. **Apply Database Schema**: Run `supabase/schema.sql` in Supabase Dashboard -> SQL Editor.
2. **Start Backend & Frontend**:
   - Backend: `cd backend && python app.py` (port `5000`)
   - Frontend: `cd frontend && npm run dev` (port `5173`)
3. **Register & Verify a Patient**:
   - Visit `http://localhost:5173/register`, fill in details + consent, verify email via inbox link, then sign in at `/login`.
4. **Test Patient Screening Workflow**:
   - Open **Patient Dashboard** -> click **New Screening**.
   - Upload Right Eye (OD) and Left Eye (OS) images (try both a clear retinal scan and `backend/sample_images/sample_unsuitable_blurry.jpg`).
   - Run **Quality Assessment** (blurry scan is blocked from DR prediction with corrective guidance).
   - Run **DR Prediction** & inspect **Grad-CAM Heatmap** and **Bilateral Comparison**.
   - Generate and download **PDF Report**.
5. **Test Doctor & Admin Flows**:
   - Promote a verified account to `doctor` or `admin` in Supabase SQL Editor (or via Admin User Management).
   - Sign in as Doctor -> review pending cases -> submit Agree/Disagree review.
   - Sign in as Admin -> verify real users, examination statuses, and audit logs.
6. **Test Research & Assistant**:
   - Visit **Hospital Dashboard**, **Federated Learning**, **Differential Privacy**, and **Model Performance**.
   - Ask educational questions in **Medical Information Assistant** and switch languages (EN / తెలుగు / हिन्दी).
