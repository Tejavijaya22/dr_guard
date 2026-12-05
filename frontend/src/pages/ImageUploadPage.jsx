import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  PlusCircle,
  Eye,
  Loader2,
} from 'lucide-react';
import { useScreening } from '../context/ScreeningContext';
import { uploadEyeImage, deleteEyeImage } from '../services/api';
import SmartGuidancePanel from '../components/SmartGuidancePanel';

function EyeUploadSlot({
  eyeSide,
  eyeTitle,
  existingEye,
  examId,
  onUploaded,
  onDeleted,
}) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');

  const handleFilePick = (picked) => {
    setErr('');
    if (!picked) return;
    const ext = picked.name.split('.').pop()?.toLowerCase();
    if (!['jpg', 'jpeg', 'png'].includes(ext)) {
      setErr('Unsupported file type. Only JPG, JPEG, and PNG images are allowed.');
      return;
    }
    if (picked.size > 16 * 1024 * 1024) {
      setErr('File size exceeds 16 MB limit.');
      return;
    }
    setFile(picked);
    setConfirmed(false);
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result);
    reader.readAsDataURL(picked);
  };

  const handleSubmit = async () => {
    if (!file) return setErr('Please select an image first.');
    if (!confirmed) return setErr(`Please confirm this image belongs to ${eyeTitle} (${eyeSide}).`);
    setErr('');
    setUploading(true);
    setProgress(0);

    try {
      const fd = new FormData();
      fd.append('image', file, file.name);
      fd.append('eye_side', eyeSide);
      fd.append('eye_confirmed', 'true');
      fd.append('upload_source', 'upload');
      await uploadEyeImage(examId, fd, (ev) => {
        if (ev.total) setProgress(Math.round((ev.loaded / ev.total) * 100));
      });
      setFile(null);
      setPreview(null);
      setConfirmed(false);
      await onUploaded();
    } catch (error) {
      setErr(error.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteExisting = async () => {
    if (!existingEye?.image?.id) return;
    setUploading(true);
    try {
      await deleteEyeImage(examId, existingEye.image.id);
      await onDeleted();
    } catch (error) {
      setErr(error.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200">
            {eyeSide}
          </span>
          <h3 className="text-base font-bold text-slate-900 mt-1">{eyeTitle}</h3>
        </div>
        {existingEye?.image && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" /> Uploaded
          </span>
        )}
      </div>

      {err && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{err}</span>
        </div>
      )}

      {existingEye?.image && !preview ? (
        <div className="space-y-3">
          <div className="rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border border-slate-200">
            {existingEye.image.signed_url ? (
              <img
                src={existingEye.image.signed_url}
                alt={`${eyeTitle} retinal scan`}
                className="max-h-56 object-contain"
              />
            ) : (
              <span className="text-xs text-slate-400">Stored securely ({existingEye.image.original_filename})</span>
            )}
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{existingEye.image.original_filename} ({existingEye.image.width}×{existingEye.image.height})</span>
            <button
              type="button"
              onClick={handleDeleteExisting}
              disabled={uploading}
              className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          </div>
          <label className="block text-center py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
            Replace {eyeSide} Image
            <input
              type="file"
              accept=".jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
          </label>
        </div>
      ) : preview ? (
        <div className="space-y-3">
          <div className="rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border border-slate-200">
            <img src={preview} alt={`${eyeTitle} preview`} className="max-h-56 object-contain" />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="truncate">{file?.name}</span>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setPreview(null);
                setConfirmed(false);
              }}
              className="text-red-600 font-semibold hover:underline"
            >
              Remove
            </button>
          </div>

          <label className="flex items-start gap-2 p-2.5 rounded-lg bg-violet-50/70 border border-violet-200 text-xs text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-violet-600"
            />
            <span>
              I confirm this retinal image is for the <strong>{eyeTitle} ({eyeSide})</strong>.
            </span>
          </label>

          {uploading && (
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
              <div className="bg-violet-600 h-2 transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={uploading || !confirmed}
            className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Upload & Confirm {eyeSide}</span>
          </button>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-violet-400 rounded-xl p-8 text-center cursor-pointer bg-slate-50/60 hover:bg-violet-50/30 transition-colors">
          <Upload className="w-7 h-7 text-violet-600" />
          <span className="text-xs font-semibold text-slate-800">
            Select or drop {eyeTitle} ({eyeSide}) fundus image
          </span>
          <span className="text-[11px] text-slate-500">JPG, JPEG or PNG • Max 16 MB</span>
          <input
            type="file"
            accept=".jpg,.jpeg,.png"
            className="hidden"
            onChange={(e) => handleFilePick(e.target.files?.[0])}
          />
        </label>
      )}
    </div>
  );
}

export default function ImageUploadPage() {
  const { activeExam, startNewExamination, reloadActiveExam } = useScreening();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  const ensureSession = async () => {
    setCreating(true);
    try {
      await startNewExamination();
    } finally {
      setCreating(false);
    }
  };

  const hasAnyEye = Boolean(activeExam?.eyes?.OD?.image || activeExam?.eyes?.OS?.image);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Retinal Image Upload</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload Right Eye (OD), Left Eye (OS), or both for bilateral screening under one secure examination session.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={ensureSession}
            disabled={creating}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PlusCircle className="w-3.5 h-3.5 text-violet-600" />}
            <span>New Session</span>
          </button>

          {hasAnyEye && (
            <button
              onClick={() => navigate('/quality')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm"
            >
              <span>Run Quality Assessment</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <SmartGuidancePanel />

      {!activeExam ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
          <Eye className="w-10 h-10 text-violet-600 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Start an Examination Session</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Create an examination session to securely link your Right Eye (OD) and Left Eye (OS) retinal images to your account.
          </p>
          <button
            onClick={ensureSession}
            disabled={creating}
            className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
          >
            {creating ? 'Creating Session...' : 'Create Examination Session'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              Active Session: <strong className="font-mono text-violet-700">{activeExam.examination.session_code}</strong>
            </span>
            <span className="text-slate-500">
              Single-eye or bilateral (OD + OS) supported • Stored in private Supabase Storage
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <EyeUploadSlot
              eyeSide="OD"
              eyeTitle="Right Eye"
              existingEye={activeExam.eyes?.OD}
              examId={activeExam.examination.id}
              onUploaded={() => reloadActiveExam(activeExam.examination.id)}
              onDeleted={() => reloadActiveExam(activeExam.examination.id)}
            />
            <EyeUploadSlot
              eyeSide="OS"
              eyeTitle="Left Eye"
              existingEye={activeExam.eyes?.OS}
              examId={activeExam.examination.id}
              onUploaded={() => reloadActiveExam(activeExam.examination.id)}
              onDeleted={() => reloadActiveExam(activeExam.examination.id)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
