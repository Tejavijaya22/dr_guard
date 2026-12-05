import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Eye,
  Camera,
  FileCheck2,
  BrainCircuit,
  Activity,
  Network,
  ShieldCheck,
  FileText,
  Stethoscope,
  Lock,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { isAuthenticated, role } = useAuth();

  if (isAuthenticated && role) {
    const target =
      role === 'admin'
        ? '/admin'
        : role === 'doctor'
        ? '/doctor'
        : role === 'hospital'
        ? '/hospital'
        : '/patient';
    return <Navigate to={target} replace />;
  }

  const workflowCards = [
    {
      title: 'Live Camera Capture',
      desc: 'Capture retinal images with a circular eye-region crop or upload existing fundus photographs.',
      badge: 'Circular eye crop',
      badgeStyle: 'bg-violet-50 text-violet-700 border-violet-200',
      icon: Camera,
    },
    {
      title: 'Image Quality Assessment',
      desc: 'Automated OpenCV sharpness, brightness, RMS contrast, and fundus-domain checks before inference.',
      badge: 'Real OpenCV IQA',
      badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: FileCheck2,
    },
    {
      title: 'DR Severity Prediction',
      desc: 'Five-class MobileNetV2 grading (No DR to Proliferative DR) trained on APTOS 2019.',
      badge: 'APTOS 2019 Model',
      badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: BrainCircuit,
    },
    {
      title: 'Grad-CAM Explainability',
      desc: 'GradientTape heatmap visualization showing retinal regions influencing the model prediction.',
      badge: 'Real GradientTape',
      badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: Activity,
    },
    {
      title: 'Federated Learning',
      desc: 'Three simulated hospital partitions train locally and aggregate model updates via FedAvg.',
      badge: 'Simulated (3 Clients)',
      badgeStyle: 'bg-amber-50 text-amber-700 border-amber-200',
      icon: Network,
    },
    {
      title: 'Differential Privacy',
      desc: 'Per-sample L2 gradient clipping and Gaussian noise with Rényi DP (ε, δ) accounting.',
      badge: 'DP-SGD Implemented',
      badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: ShieldCheck,
    },
    {
      title: 'PDF & Email Reports',
      desc: 'Downloadable examination reports with images, quality metrics, Grad-CAM, and email delivery.',
      badge: 'Working feature',
      badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: FileText,
    },
    {
      title: 'Role-Based Dashboards',
      desc: 'Separate Patient, Doctor, Hospital, and Admin views protected by Supabase Auth & RLS.',
      badge: 'Working feature',
      badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: Stethoscope,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 h-14 bg-[#0b1229] text-white border-b border-slate-800/80 px-4 sm:px-8 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-violet-600/20 border border-violet-500/40 flex items-center justify-center text-violet-400">
            <Eye className="w-5 h-5" />
          </div>
          <span className="font-bold text-base tracking-tight text-white">DR-Guard</span>
        </Link>

        <div className="flex items-center gap-3">
          <Link to="/login" className="text-xs font-semibold text-slate-300 hover:text-white px-3 py-1.5">
            Login
          </Link>
          <Link
            to="/register"
            className="text-xs font-semibold px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors"
          >
            Register
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-b from-[#060b22] via-[#0c163a] to-[#0b1229] text-white py-20 px-4 text-center">
        <div className="max-w-3xl mx-auto space-y-5">
          <span className="inline-block px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-slate-200">
            Privacy-Preserving Medical AI
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Diabetic Retinopathy Detection with{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-indigo-400">
              Explainable AI
            </span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            DR-Guard combines retinal image quality assessment, five-class DR severity prediction, Grad-CAM explainability, bilateral OD/OS comparison, federated learning, and differential privacy into one screening platform.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold shadow-lg transition-colors"
            >
              <span>Create Account</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold transition-colors"
            >
              <span>Sign In</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Complete Screening Workflow */}
      <section className="py-16 px-4 sm:px-8 bg-[#f8fafc] flex-1">
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold text-slate-900">Complete Screening Workflow</h2>
            <p className="text-xs sm:text-sm text-slate-500 max-w-xl mx-auto">
              From image capture to a downloadable and emailable medical report, every step of the pipeline is built into the platform.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {workflowCards.map((c) => {
              const Icon = c.icon;
              return (
                <div
                  key={c.title}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    <div className="w-9 h-9 rounded-lg bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{c.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{c.desc}</p>
                  </div>
                  <div>
                    <span className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${c.badgeStyle}`}>
                      {c.badge}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Privacy Architecture Footer Banner */}
      <section className="bg-[#0b1229] text-white py-14 px-4 text-center">
        <div className="max-w-2xl mx-auto space-y-4">
          <div className="w-10 h-10 rounded-xl bg-violet-600/20 border border-violet-500/40 text-violet-400 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="text-2xl font-bold">Privacy-Preserving Architecture</h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            In the simulated federated learning workflow, each hospital partition trains on its own local data and shares only model weight updates. Differential privacy adds clipped, noise-protected updates before aggregation, while patient records are isolated via Supabase Row Level Security.
          </p>
          <p className="text-[11px] text-slate-500 pt-2">
            DR-Guard is a research and education tool, not a medical device.
          </p>
        </div>
      </section>
    </div>
  );
}
