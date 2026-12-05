import React from 'react';
import { Link } from 'react-router-dom';
import {
  FileCheck2,
  BrainCircuit,
  Columns2,
  Network,
  ShieldCheck,
  Stethoscope,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function HomePage() {
  const { profile, role } = useAuth();

  const primaryRoute =
    role === 'admin'
      ? '/admin'
      : role === 'doctor'
      ? '/doctor'
      : role === 'hospital'
      ? '/hospital'
      : '/patient';

  const features = [
    {
      title: 'OpenCV Image Quality Assessment',
      desc: 'Automated blur (Laplacian variance), brightness, RMS contrast, and resolution gating before AI inference.',
      icon: FileCheck2,
      to: '/quality',
    },
    {
      title: 'APTOS 2019 5-Class DR Screening & Grad-CAM',
      desc: 'MobileNetV2 classification across grades 0-4 with genuine GradientTape spatial attribution maps.',
      icon: BrainCircuit,
      to: '/prediction',
    },
    {
      title: 'Bilateral OD & OS Comparison',
      desc: 'Side-by-side right and left eye evaluation with absolute inter-eye grade difference tracking.',
      icon: Columns2,
      to: '/bilateral',
    },
    {
      title: 'Simulated Federated Learning & DP',
      desc: '3 simulated hospital partitions using FedAvg and Rényi Differential Privacy gradient perturbation.',
      icon: Network,
      to: '/federated-learning',
    },
    {
      title: 'Doctor Human-in-the-Loop Review',
      desc: 'Ophthalmologists verify AI outputs per eye, record disagreements separately, and sign off reports.',
      icon: Stethoscope,
      to: role === 'doctor' || role === 'admin' ? '/doctor' : '/about',
    },
    {
      title: 'Supabase Auth, RLS & Audit Trail',
      desc: 'Role-based isolation across Patient, Doctor, Hospital, and Admin accounts with private storage.',
      icon: ShieldCheck,
      to: '/about',
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="bg-gradient-to-r from-[#0b1229] via-[#171c42] to-[#2e1065] rounded-2xl p-6 sm:p-8 text-white shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Privacy-Preserving Diabetic Retinopathy Detection with Explainable AI
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Welcome, <strong className="text-white">{profile?.full_name || 'User'}</strong>. Explore retinal image quality gating, bilateral OD/OS screening, Grad-CAM explainability, clinician review, and privacy-preserving federated AI.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            to={primaryRoute}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm shadow-lg transition-colors"
          >
            <span>Open My Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          {role === 'patient' && (
            <Link
              to="/upload"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/20 transition-colors"
            >
              <span>Start New Screening</span>
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {features.map((f) => {
          const Icon = f.icon;
          return (
            <Link
              key={f.title}
              to={f.to}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs hover:shadow-md hover:border-violet-300 transition-all space-y-2.5 group"
            >
              <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center group-hover:bg-violet-600 group-hover:text-white transition-colors">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">{f.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{f.desc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
