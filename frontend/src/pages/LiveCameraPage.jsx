import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Upload,
  VideoOff,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useScreening } from '../context/ScreeningContext';
import { uploadEyeImage } from '../services/api';
import SmartGuidancePanel from '../components/SmartGuidancePanel';

export default function LiveCameraPage() {
  const { activeExam, startNewExamination, reloadActiveExam } = useScreening();
  const navigate = useNavigate();

  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [permissionAccepted, setPermissionAccepted] = useState(false);
  const [streamActive, setStreamActive] = useState(false);
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [facingMode, setFacingMode] = useState('environment');
  const [capturedDataUrl, setCapturedDataUrl] = useState(null);
  const [eyeSide, setEyeSide] = useState('OD');
  const [eyeConfirmed, setEyeConfirmed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    setStreamActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async (overrideFacing) => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Live camera capture is unavailable in this browser/context. Please use Image Upload as a fallback.');
      return;
    }
    stopCamera();
    try {
      const mode = overrideFacing || facingMode;
      const constraints = {
        video: selectedDeviceId
          ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 720 } },
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStreamActive(true);
      setPermissionAccepted(true);

      const allDevs = await navigator.mediaDevices.enumerateDevices();
      const vids = allDevs.filter((d) => d.kind === 'videoinput');
      setDevices(vids);
    } catch (err) {
      setError(
        err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Enable camera access or use the Retinal Image Upload page instead.'
          : `Could not start camera: ${err.message}. Use Image Upload as a fallback.`
      );
    }
  };

  const captureFrame = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const cropSize = Math.round(Math.min(vw, vh) * 0.72);
    const sx = Math.round((vw - cropSize) / 2);
    const sy = Math.round((vh - cropSize) / 2);

    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = cropSize;
    canvas.height = cropSize;
    const ctx = canvas.getContext('2d');

    // Black background + circular aperture clip so only the centered eye/retinal region is captured
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, cropSize, cropSize);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cropSize / 2, cropSize / 2, cropSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(video, sx, sy, cropSize, cropSize, 0, 0, cropSize, cropSize);
    ctx.restore();

    const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
    setCapturedDataUrl(dataUrl);
    stopCamera();
  };

  const handleUseImage = async () => {
    if (!capturedDataUrl) return;
    if (!eyeConfirmed) {
      setError(`Please confirm whether this image is Right Eye (OD) or Left Eye (OS).`);
      return;
    }
    setUploading(true);
    setError('');
    try {
      let exam = activeExam;
      if (!exam) {
        exam = await startNewExamination();
      }
      await uploadEyeImage(exam.examination.id, {
        image_base64: capturedDataUrl,
        eye_side: eyeSide,
        eye_confirmed: true,
        upload_source: 'camera',
        filename: `camera_${eyeSide}_${Date.now()}.jpg`,
      });
      await reloadActiveExam(exam.examination.id);
      navigate('/quality');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Live Camera Capture</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Frames are NOT uploaded or stored until you capture, review, and confirm the eye side.
          </p>
        </div>
        <button
          onClick={() => navigate('/upload')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Switch to File Upload Fallback</span>
        </button>
      </div>

      <SmartGuidancePanel />

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
          <VideoOff className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        {!permissionAccepted && !streamActive && !capturedDataUrl ? (
          <div className="py-10 text-center space-y-4 max-w-lg mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-violet-50 border border-violet-200 text-violet-600 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h2 className="text-base font-bold text-slate-900">Camera Privacy & Permission</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              DR-Guard requests camera access only when you click <strong>Open Camera</strong>. No live video frames are transmitted or stored before you click Capture and Confirm.
            </p>
            <button
              onClick={() => startCamera()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm"
            >
              <Camera className="w-4 h-4" />
              <span>Open Camera</span>
            </button>
          </div>
        ) : capturedDataUrl ? (
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center max-h-[420px]">
              <img src={capturedDataUrl} alt="Captured retinal preview" className="max-h-[420px] object-contain" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-700">Eye Side:</span>
                {['OD', 'OS'].map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => {
                      setEyeSide(side);
                      setEyeConfirmed(false);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border ${
                      eyeSide === side
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {side === 'OD' ? 'Right Eye (OD)' : 'Left Eye (OS)'}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={eyeConfirmed}
                  onChange={(e) => setEyeConfirmed(e.target.checked)}
                  className="w-4 h-4 accent-violet-600"
                />
                <span>
                  Confirm capture is <strong>{eyeSide === 'OD' ? 'Right Eye (OD)' : 'Left Eye (OS)'}</strong>
                </span>
              </label>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => {
                  setCapturedDataUrl(null);
                  setEyeConfirmed(false);
                  startCamera();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retake
              </button>
              <button
                onClick={handleUseImage}
                disabled={uploading || !eyeConfirmed}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Use This Image & Assess Quality</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center">
              <video ref={videoRef} playsInline muted className="w-full max-h-[420px] object-contain" />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-48 h-48 rounded-full border-2 border-dashed border-violet-400/70" />
              </div>
            </div>
            <canvas ref={canvasRef} className="hidden" />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {devices.length > 1 && (
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => {
                      setSelectedDeviceId(e.target.value);
                      startCamera();
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
                  >
                    {devices.map((d, i) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Camera ${i + 1}`}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const next = facingMode === 'environment' ? 'user' : 'environment';
                    setFacingMode(next);
                    setSelectedDeviceId('');
                    startCamera(next);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Switch Camera
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Stop Camera
                </button>
                <button
                  type="button"
                  onClick={captureFrame}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm"
                >
                  <Camera className="w-4 h-4" /> Capture
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
