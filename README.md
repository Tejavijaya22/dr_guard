# DR-Guard
> **Privacy-Preserving Diabetic Retinopathy Detection with Explainable AI and Image Quality Assessment**
> Final-Year B.Tech Research & Educational Prototype

---

## Overview

**DR-Guard** is a full-stack healthcare AI prototype integrating:
- **Supabase Authentication, PostgreSQL & Row Level Security (RLS)** across 4 roles (`patient`, `doctor`, `hospital`, `admin`).
- **Private Supabase Storage** (`retinal-images`, `gradcam-heatmaps`, `pdf-reports`) accessed via signed URLs.
- **OpenCV Image Quality Assessment (IQA)** gating (`Good`, `Acceptable`, `Poor`, `Unsuitable`) for Right Eye (`OD`) and Left Eye (`OS`) independently.
- **5-Class Diabetic Retinopathy Classification** (`MobileNetV2` trained on APTOS 2019: `No DR`, `Mild`, `Moderate`, `Severe`, `Proliferative DR`).
- **Real Explainable AI (Grad-CAM)** via TensorFlow `GradientTape` over the final convolutional layer.
- **Bilateral OD/OS Comparison** (`|OD - OS|`) and **Patient Progression Tracking**.
- **Doctor Human-in-the-Loop (HITL) Review** storing independent clinician grades and comments separately from AI predictions.
- **Downloadable PDF Examination Reports** generated from live examination records with ReportLab.
- **Educational Medical Information Assistant** powered by Gemini API (`gemini-3.5-flash-lite`) in English, Telugu, and Hindi.
- **Simulated Federated Learning (FedAvg across 3 Simulated Hospital Partitions)** and **Differential Privacy (DP-SGD with per-sample L2 gradient clipping, Gaussian noise, and Rényi DP accounting)**.
- **Multilingual UI (English, Telugu, Hindi)** & **Accessibility** (Text-to-Speech, font scaling, high contrast, keyboard focus rings).

---

## Setup Instructions

### 1. Supabase Database & Storage Setup (Required Once)
1. Open your Supabase project (`https://ptliwnzlrqrgdiaaqrxv.supabase.co`).
2. Go to **SQL Editor** -> **New Query**.
3. Copy and run the entire contents of `supabase/schema.sql`.
   This creates all 13 tables, constraints, indexes, automatic Patient-only signup triggers, role-escalation protection triggers, Row Level Security policies, and the 3 private storage buckets.
4. In **Authentication -> URL Configuration**, add `http://localhost:5173/verify-email` and `http://localhost:5173/reset-password` to Redirect URLs.
5. *(Recommended for Admin User Provisioning)* Copy your Supabase `service_role` secret key (`sb_secret_...`) from **Project Settings -> API** into `backend/.env` as `SUPABASE_SERVICE_ROLE_KEY=...`.
6. To create your first Admin account: register normally through `/register`, verify your email, then run in Supabase SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin@example.com';
   ```

### 2. Backend Setup (Flask + Python 3.10+)
```powershell
cd backend
copy .env.example .env   # Fill in SUPABASE_SERVICE_ROLE_KEY and GEMINI_API_KEY
pip install -r requirements.txt
```

#### Train / Verify the APTOS 2019 DR Model, Evaluation Metrics & FL/DP Experiments
```powershell
cd backend
python -u ai/train_aptos_model.py
```
Artifacts generated in `backend/ai/models/`:
- `dr_mobilenetv2_aptos.keras`
- `evaluation_metrics.json`
- `fl_dp_results.json`

#### Start Backend Server
```powershell
cd backend
python app.py
```
Backend runs at `http://127.0.0.1:5000`.

### 3. Frontend Setup (React + Vite + Tailwind CSS)
```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

---

## Testing

```powershell
cd backend
pytest tests/test_dr_guard.py -v
```

```powershell
cd frontend
npm run build
```

---

## Medical & Research Disclaimer
> DR-Guard is an educational and research prototype designed to demonstrate diabetic retinopathy screening support using artificial intelligence. It is not a medical device and must not be used as a substitute for professional examination or diagnosis by a qualified ophthalmologist.
