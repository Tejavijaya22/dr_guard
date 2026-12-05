import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, ClipboardCheck } from 'lucide-react';
import { getDoctorCases, getExamination, submitDoctorReview } from '../services/api';

const DR_OPTIONS = [
  { grade: 0, label: '0 — No DR' },
  { grade: 1, label: '1 — Mild NPDR' },
  { grade: 2, label: '2 — Moderate NPDR' },
  { grade: 3, label: '3 — Severe NPDR' },
  { grade: 4, label: '4 — Proliferative DR' },
];

function EyeReviewPanel({ examId, eyeSide, eyeData, onSubmitted }) {
  const pred = eyeData?.prediction;
  const rev = eyeData?.review;

  const [agreement, setAgreement] = useState(rev?.agreement_status || 'agree');
  const [reviewedGrade, setReviewedGrade] = useState(rev?.reviewed_grade ?? pred?.predicted_grade ?? 0);
  const [comments, setComments] = useState(rev?.comments || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  if (!eyeData?.image) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-5 text-xs text-slate-500">
        <strong className="text-slate-800 block mb-1">{eyeSide === 'OD' ? 'Right Eye (OD)' : 'Left Eye (OS)'}</strong>
        No retinal image provided for this eye.
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSaving(true);
    try {
      await submitDoctorReview(examId, {
        eye_side: eyeSide,
        agreement_status: agreement,
        reviewed_grade: agreement === 'agree' ? pred.predicted_grade : Number(reviewedGrade),
        comments,
      });
      setMsg(`Saved independent doctor review for ${eyeSide}.`);
      await onSubmitted();
    } catch (error) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-slate-900">
          {eyeSide === 'OD' ? 'Right Eye (OD)' : 'Left Eye (OS)'}
        </h3>
        {rev && (
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
            Reviewed: {rev.reviewed_label}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <div className="text-[11px] font-semibold text-slate-500">Original Fundus</div>
          <div className="rounded-lg bg-slate-950 h-44 flex items-center justify-center overflow-hidden">
            {eyeData.image?.signed_url && (
              <img src={eyeData.image.signed_url} alt={`${eyeSide} fundus`} className="max-h-44 object-contain" />
            )}
          </div>
        </div>
        <div className="space-y-1">
          <div className="text-[11px] font-semibold text-slate-500">Grad-CAM Overlay</div>
          <div className="rounded-lg bg-slate-950 h-44 flex items-center justify-center overflow-hidden">
            {eyeData.gradcam?.overlay_signed_url ? (
              <img src={eyeData.gradcam.overlay_signed_url} alt={`${eyeSide} gradcam`} className="max-h-44 object-contain" />
            ) : (
              <span className="text-[11px] text-slate-400">No Grad-CAM</span>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
        <div>
          <span className="text-slate-400 block">IQA Quality</span>
          <strong>{eyeData.quality ? `${eyeData.quality.quality_status} (${eyeData.quality.overall_score}/100)` : 'N/A'}</strong>
        </div>
        <div>
          <span className="text-slate-400 block">AI Predicted Grade</span>
          <strong>{pred ? `${pred.predicted_label} (Grade ${pred.predicted_grade})` : 'Not run'}</strong>
        </div>
      </div>

      {pred && (
        <form onSubmit={handleSubmit} className="space-y-3 pt-1 border-t border-slate-100">
          {msg && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> {msg}
            </div>
          )}
          {err && <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs">{err}</div>}

          <div className="flex items-center gap-4 text-xs">
            <span className="font-semibold text-slate-700">AI Assessment:</span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name={`agree-${eyeSide}`}
                checked={agreement === 'agree'}
                onChange={() => setAgreement('agree')}
                className="accent-violet-600"
              />
              <span>Agree ({pred.predicted_label})</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name={`agree-${eyeSide}`}
                checked={agreement === 'disagree'}
                onChange={() => setAgreement('disagree')}
                className="accent-violet-600"
              />
              <span>Disagree (Override)</span>
            </label>
          </div>

          {agreement === 'disagree' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Doctor-Reviewed DR Grade</label>
              <select
                value={reviewedGrade}
                onChange={(e) => setReviewedGrade(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
              >
                {DR_OPTIONS.map((opt) => (
                  <option key={opt.grade} value={opt.grade}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Clinical Comments (Optional)</label>
            <textarea
              rows="2"
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Observations on microaneurysms, exudates, image artifacts..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ClipboardCheck className="w-3.5 h-3.5" />}
            <span>Submit {eyeSide} Review</span>
          </button>
        </form>
      )}
    </div>
  );
}

export default function DoctorCaseReviewPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      let targetId = examId;
      if (!targetId) {
        const list = await getDoctorCases();
        targetId = list.cases?.[0]?.examination?.id;
      }
      if (!targetId) {
        setDetail(null);
      } else {
        const res = await getExamination(targetId);
        setDetail(res);
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [examId]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/doctor')}
          className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Doctor Case Review</h1>
          <p className="text-xs text-slate-500">
            AI predictions and doctor-reviewed grades are stored separately; feedback never triggers unverified automatic retraining.
          </p>
        </div>
      </div>

      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
          <span>Loading case details...</span>
        </div>
      ) : !detail ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          No patient examinations available to review.
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div>
              <span className="text-slate-400">Session: </span>
              <strong className="font-mono text-violet-700">{detail.examination.session_code}</strong>
            </div>
            <div>
              <span className="text-slate-400">Patient: </span>
              <strong>{detail.patient?.full_name || 'Patient'}</strong> (Age: {detail.patient?.age ?? 'N/A'})
            </div>
            <div>
              <span className="text-slate-400">Bilateral Difference: </span>
              <strong>
                {detail.bilateral?.grade_difference != null
                  ? `|OD - OS| = ${detail.bilateral.grade_difference}`
                  : detail.bilateral?.comparison_status || 'N/A'}
              </strong>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <EyeReviewPanel examId={detail.examination.id} eyeSide="OD" eyeData={detail.eyes?.OD} onSubmitted={load} />
            <EyeReviewPanel examId={detail.examination.id} eyeSide="OS" eyeData={detail.eyes?.OS} onSubmitted={load} />
          </div>
        </>
      )}
    </div>
  );
}
