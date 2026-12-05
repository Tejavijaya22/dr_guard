# DR-Guard REST API Documentation

All authenticated endpoints require `Authorization: Bearer <supabase_access_token>`. Role authorization is enforced server-side against `public.profiles`.

## Health & Standalone IQA
- `GET /api/health` — Returns API, OpenCV, DR model, Supabase, and Gemini readiness.
- `POST /api/assess-quality` — Standalone OpenCV IQA test endpoint.
- `GET /api/settings` — Returns active IQA and bilateral asymmetry thresholds.
- `POST /api/settings` — Updates thresholds (requires `admin` or `doctor` when authenticated).

## Profile
- `GET /api/profile/me` — Returns current authenticated user's profile and email verification status.
- `PATCH /api/profile/me` — Updates permitted self-fields (`full_name`, `phone`, `age`, `preferred_language`, `consent_given`). Role changes are blocked.

## Screening, IQA, Classification, Grad-CAM & Bilateral Analysis
- `POST /api/examinations` — Creates a new examination session for the authenticated patient.
- `GET /api/examinations` — Lists examinations belonging solely to the authenticated patient.
- `GET /api/examinations/<exam_id>` — Hydrates a single examination (images + signed URLs, IQA, predictions, Grad-CAM, bilateral comparison, reviews, reports).
- `POST /api/examinations/<exam_id>/upload` — Uploads `OD` or `OS` image (`JPG`/`JPEG`/`PNG`, max 16 MB, requires `eye_confirmed=true`) to private Supabase Storage.
- `DELETE /api/examinations/<exam_id>/images/<image_id>` — Deletes an uploaded image per retention policy.
- `POST /api/examinations/<exam_id>/assess-quality` — Runs OpenCV IQA on `OD` or `OS`.
- `POST /api/examinations/<exam_id>/predict` — Runs MobileNetV2 5-class classification and real `GradientTape` Grad-CAM (blocked with `422` if IQA status is `Poor` or `Unsuitable`).
- `GET /api/examinations/<exam_id>/bilateral` — Computes/returns `|OD - OS|` and comparison status.
- `GET /api/progression` — Chronological OD/OS recorded AI grades for the authenticated patient.

## Doctor Human-in-the-Loop Review
- `GET /api/doctor/cases` (`doctor`, `admin`) — Lists authorized patient cases.
- `POST /api/doctor/cases/<exam_id>/review` (`doctor`) — Submits independent `agree` or `disagree` + `reviewed_grade` (0–4) + comments per eye.
- `GET /api/doctor/stats` (`doctor`, `admin`) — Agreement percentage and confusion matrix (when `>= 5` reviewed eyes).

## PDF Reports
- `POST /api/reports/generate/<exam_id>` — Generates a ReportLab PDF from real DB records and uploads to private `pdf-reports` bucket.
- `GET /api/reports/<report_id>/download` — Streams authorized PDF download.

## Research (Model Metrics, Simulated FL & DP)
- `GET /api/research/model-metrics` — Returns APTOS 2019 held-out test metrics and 5×5 confusion matrix.
- `GET /api/research/federated-learning` — Returns 3-client simulated FedAvg round metrics.
- `POST /api/research/federated-learning/run` (`hospital`, `admin`) — Runs a live simulated FedAvg/DP-FedAvg experiment.
- `GET /api/research/differential-privacy` — Returns DP-SGD privacy-utility trade-off measurements and `(ε, δ)` accounting.

## Educational Medical Assistant
- `POST /api/assistant/chat` — Proxies educational Q&A to Gemini API (`en`, `te`, `hi`) with strict clinical safety guardrails.

## Admin Management & Audit Logs
- `GET /api/admin/stats` (`admin`) — Real database counts across users, examinations, reviews, and reports.
- `GET /api/admin/users` (`admin`) — Search/filter registered users from `profiles`.
- `PATCH /api/admin/users/<profile_id>` (`admin`) — Update user `role` or `account_status`.
- `POST /api/admin/users/provision-doctor` (`admin`) — Promote existing user or create verified doctor account.
- `GET /api/admin/examinations` (`admin`) — Examination status overview.
- `GET /api/admin/audit-logs` (`admin`) — Security and activity audit trail.
