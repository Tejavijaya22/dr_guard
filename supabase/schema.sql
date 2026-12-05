-- ============================================================================
-- DR-Guard: Complete PostgreSQL Schema, Constraints, Triggers, RLS & Storage
-- Run this script in your Supabase Dashboard -> SQL Editor
-- ============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. PROFILES TABLE (Linked to Supabase Auth auth.users)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    age INTEGER CHECK (age IS NULL OR (age >= 1 AND age <= 120)),
    role TEXT NOT NULL DEFAULT 'patient' CHECK (role IN ('patient', 'doctor', 'hospital', 'admin')),
    account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'pending')),
    email_verified BOOLEAN NOT NULL DEFAULT false,
    consent_given BOOLEAN NOT NULL DEFAULT false,
    consent_at TIMESTAMPTZ,
    hospital_label TEXT,
    preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'te', 'hi')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_auth_user_id ON public.profiles(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- Helper functions for RLS (SECURITY DEFINER avoids infinite recursion on profiles)
CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE auth_user_id = auth.uid() AND role = 'admin' AND account_status = 'active'
    );
$$;

-- Trigger: auto-create Patient profile on Supabase Auth signup (ALWAYS defaults role to 'patient')
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_full_name TEXT;
    v_phone TEXT;
    v_age INTEGER;
    v_consent BOOLEAN;
BEGIN
    v_full_name := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1));
    v_phone := NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '');
    BEGIN
        v_age := NULLIF(TRIM(NEW.raw_user_meta_data->>'age'), '')::INTEGER;
    EXCEPTION WHEN OTHERS THEN
        v_age := NULL;
    END;
    v_consent := COALESCE((NEW.raw_user_meta_data->>'consent_given')::BOOLEAN, false);

    INSERT INTO public.profiles (
        auth_user_id, full_name, email, phone, age, role,
        account_status, email_verified, consent_given,
        consent_at
    ) VALUES (
        NEW.id,
        v_full_name,
        NEW.email,
        v_phone,
        v_age,
        'patient', -- Public registration MUST create a Patient account
        'active',
        (NEW.email_confirmed_at IS NOT NULL),
        v_consent,
        CASE WHEN v_consent THEN now() ELSE NULL END
    )
    ON CONFLICT (auth_user_id) DO UPDATE SET
        email = EXCLUDED.email,
        email_verified = (NEW.email_confirmed_at IS NOT NULL),
        updated_at = now();

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Trigger: sync email verification when user confirms email
CREATE OR REPLACE FUNCTION public.handle_auth_user_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.profiles
    SET
        email_verified = (NEW.email_confirmed_at IS NOT NULL),
        email = NEW.email,
        updated_at = now()
    WHERE auth_user_id = NEW.id;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
CREATE TRIGGER on_auth_user_updated
    AFTER UPDATE OF email_confirmed_at, email ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_updated();

-- Trigger: prevent non-admin users from escalating their own role or account_status
CREATE OR REPLACE FUNCTION public.prevent_role_self_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Allow service_role or Postgres admin
    IF current_setting('role', true) = 'service_role' OR current_user = 'postgres' THEN
        NEW.updated_at := now();
        RETURN NEW;
    END IF;

    IF NOT public.is_admin() THEN
        IF NEW.role IS DISTINCT FROM OLD.role THEN
            RAISE EXCEPTION 'Unauthorized role change: only admins can modify roles';
        END IF;
        IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
            RAISE EXCEPTION 'Unauthorized status change: only admins can modify account status';
        END IF;
    END IF;

    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_self_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_self_escalation
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.prevent_role_self_escalation();

-- Backfill profiles for any users who registered in auth.users before schema.sql was run
INSERT INTO public.profiles (
    auth_user_id, full_name, email, phone, age, role,
    account_status, email_verified, consent_given, consent_at
)
SELECT
    u.id,
    COALESCE(NULLIF(TRIM(u.raw_user_meta_data->>'full_name'), ''), split_part(u.email, '@', 1)),
    u.email,
    NULLIF(TRIM(u.raw_user_meta_data->>'phone'), ''),
    CASE
        WHEN (u.raw_user_meta_data->>'age') ~ '^[0-9]+$'
         AND (u.raw_user_meta_data->>'age')::INTEGER BETWEEN 1 AND 120
        THEN (u.raw_user_meta_data->>'age')::INTEGER
        ELSE NULL
    END,
    'patient',
    'active',
    (u.email_confirmed_at IS NOT NULL),
    COALESCE((u.raw_user_meta_data->>'consent_given')::BOOLEAN, false),
    CASE WHEN COALESCE((u.raw_user_meta_data->>'consent_given')::BOOLEAN, false) THEN now() ELSE NULL END
FROM auth.users u
ON CONFLICT (auth_user_id) DO NOTHING;

-- ============================================================================
-- 2. EXAMINATIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.examinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    session_code TEXT UNIQUE NOT NULL,
    assigned_doctor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    hospital_client TEXT,
    examination_date TIMESTAMPTZ NOT NULL DEFAULT now(),
    status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'quality_failed', 'screened', 'pending_review', 'reviewed')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_examinations_patient ON public.examinations(patient_id, examination_date DESC);
CREATE INDEX IF NOT EXISTS idx_examinations_doctor ON public.examinations(assigned_doctor_id);
CREATE INDEX IF NOT EXISTS idx_examinations_status ON public.examinations(status);

-- ============================================================================
-- 3. RETINAL IMAGES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.retinal_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_id UUID NOT NULL REFERENCES public.examinations(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    eye_side TEXT NOT NULL CHECK (eye_side IN ('OD', 'OS')),
    eye_confirmed BOOLEAN NOT NULL DEFAULT false,
    storage_path TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    file_size_kb NUMERIC,
    width INTEGER,
    height INTEGER,
    mime_type TEXT,
    upload_source TEXT NOT NULL CHECK (upload_source IN ('upload', 'camera', 'sample')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (examination_id, eye_side)
);

CREATE INDEX IF NOT EXISTS idx_retinal_images_exam ON public.retinal_images(examination_id);
CREATE INDEX IF NOT EXISTS idx_retinal_images_patient ON public.retinal_images(patient_id);

-- ============================================================================
-- 4. IMAGE QUALITY RESULTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.image_quality_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    image_id UUID UNIQUE NOT NULL REFERENCES public.retinal_images(id) ON DELETE CASCADE,
    examination_id UUID NOT NULL REFERENCES public.examinations(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    blur_variance NUMERIC NOT NULL,
    blur_status TEXT NOT NULL,
    mean_brightness NUMERIC NOT NULL,
    brightness_status TEXT NOT NULL,
    rms_contrast NUMERIC NOT NULL,
    contrast_status TEXT NOT NULL,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    overall_score NUMERIC NOT NULL,
    quality_status TEXT NOT NULL CHECK (quality_status IN ('Good', 'Acceptable', 'Poor', 'Unsuitable')),
    issues JSONB NOT NULL DEFAULT '[]'::jsonb,
    recommendation TEXT,
    thresholds_used JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_iqa_exam ON public.image_quality_results(examination_id);

-- ============================================================================
-- 5. PREDICTIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    image_id UUID UNIQUE NOT NULL REFERENCES public.retinal_images(id) ON DELETE CASCADE,
    examination_id UUID NOT NULL REFERENCES public.examinations(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    eye_side TEXT NOT NULL CHECK (eye_side IN ('OD', 'OS')),
    model_version TEXT NOT NULL,
    is_demo_mode BOOLEAN NOT NULL DEFAULT false,
    predicted_grade INTEGER NOT NULL CHECK (predicted_grade BETWEEN 0 AND 4),
    predicted_label TEXT NOT NULL,
    confidence NUMERIC,
    class_probabilities JSONB,
    clinical_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_predictions_exam ON public.predictions(examination_id);
CREATE INDEX IF NOT EXISTS idx_predictions_patient ON public.predictions(patient_id);

-- ============================================================================
-- 6. GRAD-CAM RESULTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.gradcam_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    image_id UUID UNIQUE NOT NULL REFERENCES public.retinal_images(id) ON DELETE CASCADE,
    examination_id UUID NOT NULL REFERENCES public.examinations(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    heatmap_storage_path TEXT NOT NULL,
    overlay_storage_path TEXT NOT NULL,
    target_layer TEXT,
    method TEXT NOT NULL,
    explanation TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gradcam_exam ON public.gradcam_results(examination_id);

-- ============================================================================
-- 7. BILATERAL COMPARISONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.bilateral_comparisons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_id UUID UNIQUE NOT NULL REFERENCES public.examinations(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    od_grade INTEGER CHECK (od_grade BETWEEN 0 AND 4),
    os_grade INTEGER CHECK (os_grade BETWEEN 0 AND 4),
    od_label TEXT,
    os_label TEXT,
    od_quality_status TEXT,
    os_quality_status TEXT,
    grade_difference INTEGER,
    comparison_status TEXT NOT NULL CHECK (comparison_status IN ('complete', 'incomplete_missing_eye', 'incomplete_unsuitable_quality')),
    asymmetry_threshold INTEGER NOT NULL DEFAULT 2,
    review_suggested BOOLEAN NOT NULL DEFAULT false,
    summary_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 8. DOCTOR REVIEWS TABLE (Human-in-the-Loop)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.doctor_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_id UUID NOT NULL REFERENCES public.examinations(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    eye_side TEXT NOT NULL CHECK (eye_side IN ('OD', 'OS')),
    ai_grade INTEGER CHECK (ai_grade BETWEEN 0 AND 4),
    ai_label TEXT,
    agreement_status TEXT NOT NULL CHECK (agreement_status IN ('agree', 'disagree')),
    reviewed_grade INTEGER NOT NULL CHECK (reviewed_grade BETWEEN 0 AND 4),
    reviewed_label TEXT NOT NULL,
    comments TEXT,
    reviewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (examination_id, eye_side)
);

CREATE INDEX IF NOT EXISTS idx_reviews_exam ON public.doctor_reviews(examination_id);
CREATE INDEX IF NOT EXISTS idx_reviews_doctor ON public.doctor_reviews(doctor_id);

-- ============================================================================
-- 9. REPORTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_id UUID NOT NULL REFERENCES public.examinations(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    generated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    storage_path TEXT NOT NULL,
    file_name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reports_exam ON public.reports(examination_id);
CREATE INDEX IF NOT EXISTS idx_reports_patient ON public.reports(patient_id);

-- ============================================================================
-- 10. FEDERATED TRAINING ROUNDS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.federated_training_rounds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    round_number INTEGER NOT NULL,
    run_id TEXT NOT NULL,
    client_name TEXT NOT NULL,
    is_simulated BOOLEAN NOT NULL DEFAULT true,
    local_sample_count INTEGER NOT NULL,
    local_loss NUMERIC,
    local_accuracy NUMERIC,
    global_accuracy NUMERIC,
    global_macro_f1 NUMERIC,
    dp_enabled BOOLEAN NOT NULL DEFAULT false,
    dp_epsilon NUMERIC,
    dp_delta NUMERIC,
    model_version TEXT NOT NULL,
    aggregation_status TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 11. MODEL METRICS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.model_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model_version TEXT UNIQUE NOT NULL,
    dataset_name TEXT NOT NULL,
    train_size INTEGER NOT NULL,
    val_size INTEGER NOT NULL,
    test_size INTEGER NOT NULL,
    accuracy NUMERIC NOT NULL,
    macro_precision NUMERIC NOT NULL,
    macro_recall NUMERIC NOT NULL,
    macro_f1 NUMERIC NOT NULL,
    mean_specificity NUMERIC,
    per_class_metrics JSONB NOT NULL,
    confusion_matrix JSONB NOT NULL,
    class_distribution JSONB NOT NULL,
    bilateral_eval JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 12. AUDIT LOGS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    auth_user_id UUID,
    action TEXT NOT NULL,
    resource_type TEXT,
    record_id TEXT,
    outcome TEXT NOT NULL CHECK (outcome IN ('success', 'failure', 'denied')),
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON public.audit_logs(user_id);

-- ============================================================================
-- 13. APP SETTINGS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.app_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.app_settings (key, value)
VALUES (
    'iqa_thresholds',
    '{"min_width": 350, "min_height": 350, "min_blur_var": 15.0, "min_brightness": 35.0, "max_brightness": 215.0, "min_contrast": 25.0, "min_quality_score": 50.0, "bilateral_asymmetry_threshold": 2}'::jsonb
)
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.examinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retinal_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.image_quality_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gradcam_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bilateral_comparisons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.federated_training_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "profiles_select_own_or_admin_or_assigned_doctor" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin_or_assigned_doctor" ON public.profiles
FOR SELECT USING (
    auth_user_id = auth.uid()
    OR public.is_admin()
    OR (
        public.current_user_role() = 'doctor'
        AND EXISTS (
            SELECT 1 FROM public.examinations e
            WHERE e.patient_id = profiles.id
              AND (e.assigned_doctor_id = public.current_profile_id() OR e.assigned_doctor_id IS NULL)
        )
    )
);

DROP POLICY IF EXISTS "profiles_insert_own_patient" ON public.profiles;
CREATE POLICY "profiles_insert_own_patient" ON public.profiles
FOR INSERT WITH CHECK (
    (auth_user_id = auth.uid() AND role = 'patient') OR public.is_admin()
);

DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
FOR UPDATE USING (
    auth_user_id = auth.uid() OR public.is_admin()
)
WITH CHECK (
    auth_user_id = auth.uid() OR public.is_admin()
);

-- Examinations policies
DROP POLICY IF EXISTS "examinations_select" ON public.examinations;
CREATE POLICY "examinations_select" ON public.examinations
FOR SELECT USING (
    patient_id = public.current_profile_id()
    OR public.is_admin()
    OR (
        public.current_user_role() = 'doctor'
        AND (assigned_doctor_id = public.current_profile_id() OR assigned_doctor_id IS NULL)
    )
);

DROP POLICY IF EXISTS "examinations_insert_patient" ON public.examinations;
CREATE POLICY "examinations_insert_patient" ON public.examinations
FOR INSERT WITH CHECK (
    patient_id = public.current_profile_id() OR public.is_admin()
);

DROP POLICY IF EXISTS "examinations_update_authorized" ON public.examinations;
CREATE POLICY "examinations_update_authorized" ON public.examinations
FOR UPDATE USING (
    patient_id = public.current_profile_id()
    OR public.is_admin()
    OR (
        public.current_user_role() = 'doctor'
        AND (assigned_doctor_id = public.current_profile_id() OR assigned_doctor_id IS NULL)
    )
);

-- Retinal images policies
DROP POLICY IF EXISTS "retinal_images_select" ON public.retinal_images;
CREATE POLICY "retinal_images_select" ON public.retinal_images
FOR SELECT USING (
    patient_id = public.current_profile_id()
    OR public.is_admin()
    OR (
        public.current_user_role() = 'doctor'
        AND EXISTS (
            SELECT 1 FROM public.examinations e
            WHERE e.id = retinal_images.examination_id
              AND (e.assigned_doctor_id = public.current_profile_id() OR e.assigned_doctor_id IS NULL)
        )
    )
);

DROP POLICY IF EXISTS "retinal_images_insert_own" ON public.retinal_images;
CREATE POLICY "retinal_images_insert_own" ON public.retinal_images
FOR INSERT WITH CHECK (patient_id = public.current_profile_id() OR public.is_admin());

DROP POLICY IF EXISTS "retinal_images_update_own" ON public.retinal_images;
CREATE POLICY "retinal_images_update_own" ON public.retinal_images
FOR UPDATE USING (patient_id = public.current_profile_id() OR public.is_admin())
WITH CHECK (patient_id = public.current_profile_id() OR public.is_admin());

DROP POLICY IF EXISTS "retinal_images_delete_own" ON public.retinal_images;
CREATE POLICY "retinal_images_delete_own" ON public.retinal_images
FOR DELETE USING (patient_id = public.current_profile_id() OR public.is_admin());

-- IQA, Predictions, Grad-CAM, Bilateral Comparisons policies (same patient/assigned doctor/admin pattern)
DROP POLICY IF EXISTS "iqa_select" ON public.image_quality_results;
CREATE POLICY "iqa_select" ON public.image_quality_results
FOR SELECT USING (
    patient_id = public.current_profile_id()
    OR public.is_admin()
    OR (
        public.current_user_role() = 'doctor'
        AND EXISTS (
            SELECT 1 FROM public.examinations e
            WHERE e.id = image_quality_results.examination_id
              AND (e.assigned_doctor_id = public.current_profile_id() OR e.assigned_doctor_id IS NULL)
        )
    )
);

DROP POLICY IF EXISTS "iqa_insert_own" ON public.image_quality_results;
CREATE POLICY "iqa_insert_own" ON public.image_quality_results
FOR INSERT WITH CHECK (patient_id = public.current_profile_id() OR public.is_admin());

DROP POLICY IF EXISTS "iqa_update_own" ON public.image_quality_results;
CREATE POLICY "iqa_update_own" ON public.image_quality_results
FOR UPDATE USING (patient_id = public.current_profile_id() OR public.is_admin())
WITH CHECK (patient_id = public.current_profile_id() OR public.is_admin());

DROP POLICY IF EXISTS "predictions_select" ON public.predictions;
CREATE POLICY "predictions_select" ON public.predictions
FOR SELECT USING (
    patient_id = public.current_profile_id()
    OR public.is_admin()
    OR (
        public.current_user_role() = 'doctor'
        AND EXISTS (
            SELECT 1 FROM public.examinations e
            WHERE e.id = predictions.examination_id
              AND (e.assigned_doctor_id = public.current_profile_id() OR e.assigned_doctor_id IS NULL)
        )
    )
);

DROP POLICY IF EXISTS "predictions_insert_own" ON public.predictions;
CREATE POLICY "predictions_insert_own" ON public.predictions
FOR INSERT WITH CHECK (patient_id = public.current_profile_id() OR public.is_admin());

DROP POLICY IF EXISTS "predictions_update_own" ON public.predictions;
CREATE POLICY "predictions_update_own" ON public.predictions
FOR UPDATE USING (patient_id = public.current_profile_id() OR public.is_admin())
WITH CHECK (patient_id = public.current_profile_id() OR public.is_admin());

DROP POLICY IF EXISTS "gradcam_select" ON public.gradcam_results;
CREATE POLICY "gradcam_select" ON public.gradcam_results
FOR SELECT USING (
    patient_id = public.current_profile_id()
    OR public.is_admin()
    OR (
        public.current_user_role() = 'doctor'
        AND EXISTS (
            SELECT 1 FROM public.examinations e
            WHERE e.id = gradcam_results.examination_id
              AND (e.assigned_doctor_id = public.current_profile_id() OR e.assigned_doctor_id IS NULL)
        )
    )
);

DROP POLICY IF EXISTS "gradcam_insert_own" ON public.gradcam_results;
CREATE POLICY "gradcam_insert_own" ON public.gradcam_results
FOR INSERT WITH CHECK (patient_id = public.current_profile_id() OR public.is_admin());

DROP POLICY IF EXISTS "gradcam_update_own" ON public.gradcam_results;
CREATE POLICY "gradcam_update_own" ON public.gradcam_results
FOR UPDATE USING (patient_id = public.current_profile_id() OR public.is_admin())
WITH CHECK (patient_id = public.current_profile_id() OR public.is_admin());

DROP POLICY IF EXISTS "bilateral_select" ON public.bilateral_comparisons;
CREATE POLICY "bilateral_select" ON public.bilateral_comparisons
FOR SELECT USING (
    patient_id = public.current_profile_id()
    OR public.is_admin()
    OR (
        public.current_user_role() = 'doctor'
        AND EXISTS (
            SELECT 1 FROM public.examinations e
            WHERE e.id = bilateral_comparisons.examination_id
              AND (e.assigned_doctor_id = public.current_profile_id() OR e.assigned_doctor_id IS NULL)
        )
    )
);

DROP POLICY IF EXISTS "bilateral_upsert_own" ON public.bilateral_comparisons;
CREATE POLICY "bilateral_upsert_own" ON public.bilateral_comparisons
FOR ALL USING (patient_id = public.current_profile_id() OR public.is_admin())
WITH CHECK (patient_id = public.current_profile_id() OR public.is_admin());

-- Doctor Reviews policies
DROP POLICY IF EXISTS "doctor_reviews_select" ON public.doctor_reviews;
CREATE POLICY "doctor_reviews_select" ON public.doctor_reviews
FOR SELECT USING (
    patient_id = public.current_profile_id()
    OR doctor_id = public.current_profile_id()
    OR public.is_admin()
    OR public.current_user_role() = 'doctor'
);

DROP POLICY IF EXISTS "doctor_reviews_insert_doctor" ON public.doctor_reviews;
CREATE POLICY "doctor_reviews_insert_doctor" ON public.doctor_reviews
FOR INSERT WITH CHECK (
    public.current_user_role() = 'doctor' AND doctor_id = public.current_profile_id()
);

DROP POLICY IF EXISTS "doctor_reviews_update_doctor" ON public.doctor_reviews;
CREATE POLICY "doctor_reviews_update_doctor" ON public.doctor_reviews
FOR UPDATE USING (
    public.current_user_role() = 'doctor' AND doctor_id = public.current_profile_id()
);

-- Reports policies
DROP POLICY IF EXISTS "reports_select" ON public.reports;
CREATE POLICY "reports_select" ON public.reports
FOR SELECT USING (
    patient_id = public.current_profile_id()
    OR public.is_admin()
    OR (
        public.current_user_role() = 'doctor'
        AND EXISTS (
            SELECT 1 FROM public.examinations e
            WHERE e.id = reports.examination_id
              AND (e.assigned_doctor_id = public.current_profile_id() OR e.assigned_doctor_id IS NULL)
        )
    )
);

DROP POLICY IF EXISTS "reports_insert" ON public.reports;
CREATE POLICY "reports_insert" ON public.reports
FOR INSERT WITH CHECK (
    patient_id = public.current_profile_id()
    OR public.current_user_role() = 'doctor'
    OR public.is_admin()
);

DROP POLICY IF EXISTS "reports_delete_own" ON public.reports;
CREATE POLICY "reports_delete_own" ON public.reports
FOR DELETE USING (
    patient_id = public.current_profile_id() OR public.is_admin()
);

-- Research tables (authenticated read for hospital/doctor/admin/research, admin write)
DROP POLICY IF EXISTS "fl_rounds_select" ON public.federated_training_rounds;
CREATE POLICY "fl_rounds_select" ON public.federated_training_rounds
FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "fl_rounds_write_admin_or_hospital" ON public.federated_training_rounds;
CREATE POLICY "fl_rounds_write_admin_or_hospital" ON public.federated_training_rounds
FOR INSERT WITH CHECK (public.current_user_role() IN ('admin', 'hospital'));

DROP POLICY IF EXISTS "model_metrics_select" ON public.model_metrics;
CREATE POLICY "model_metrics_select" ON public.model_metrics
FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "model_metrics_write_admin" ON public.model_metrics;
CREATE POLICY "model_metrics_write_admin" ON public.model_metrics
FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Audit logs (Admin read-only; authenticated insert for own actions)
DROP POLICY IF EXISTS "audit_logs_select_admin" ON public.audit_logs;
CREATE POLICY "audit_logs_select_admin" ON public.audit_logs
FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "audit_logs_insert_authenticated" ON public.audit_logs;
CREATE POLICY "audit_logs_insert_authenticated" ON public.audit_logs
FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND auth_user_id = auth.uid());

-- App settings
DROP POLICY IF EXISTS "app_settings_select" ON public.app_settings;
CREATE POLICY "app_settings_select" ON public.app_settings
FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "app_settings_write_admin" ON public.app_settings;
CREATE POLICY "app_settings_write_admin" ON public.app_settings
FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- STORAGE BUCKETS (PRIVATE - NO PUBLIC ACCESS)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES
    ('retinal-images', 'retinal-images', false),
    ('gradcam-heatmaps', 'gradcam-heatmaps', false),
    ('pdf-reports', 'pdf-reports', false)
ON CONFLICT (id) DO UPDATE SET public = false;

-- Storage RLS: path convention `<auth_user_id>/<examination_id>/<filename>`
DROP POLICY IF EXISTS "storage_patient_read_own" ON storage.objects;
CREATE POLICY "storage_patient_read_own" ON storage.objects
FOR SELECT USING (
    bucket_id IN ('retinal-images', 'gradcam-heatmaps', 'pdf-reports')
    AND (
        (storage.foldername(name))[1] = auth.uid()::text
        OR public.is_admin()
        OR public.current_user_role() = 'doctor'
    )
);

DROP POLICY IF EXISTS "storage_patient_insert_own" ON storage.objects;
CREATE POLICY "storage_patient_insert_own" ON storage.objects
FOR INSERT WITH CHECK (
    bucket_id IN ('retinal-images', 'gradcam-heatmaps', 'pdf-reports')
    AND (
        (storage.foldername(name))[1] = auth.uid()::text
        OR public.is_admin()
        OR public.current_user_role() = 'doctor'
    )
);

DROP POLICY IF EXISTS "storage_patient_update_own" ON storage.objects;
CREATE POLICY "storage_patient_update_own" ON storage.objects
FOR UPDATE USING (
    bucket_id IN ('retinal-images', 'gradcam-heatmaps', 'pdf-reports')
    AND (
        (storage.foldername(name))[1] = auth.uid()::text
        OR public.is_admin()
        OR public.current_user_role() = 'doctor'
    )
)
WITH CHECK (
    bucket_id IN ('retinal-images', 'gradcam-heatmaps', 'pdf-reports')
    AND (
        (storage.foldername(name))[1] = auth.uid()::text
        OR public.is_admin()
        OR public.current_user_role() = 'doctor'
    )
);

DROP POLICY IF EXISTS "storage_patient_delete_own" ON storage.objects;
CREATE POLICY "storage_patient_delete_own" ON storage.objects
FOR DELETE USING (
    bucket_id IN ('retinal-images', 'gradcam-heatmaps', 'pdf-reports')
    AND (
        (storage.foldername(name))[1] = auth.uid()::text
        OR public.is_admin()
    )
);

-- ============================================================================
-- EXPLICIT ROLE GRANTS (Required when tables are created via SQL Editor)
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_profile_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;
