import React from 'react';
import { ShieldAlert, Eye, Lock, Network, Sparkles, FileCheck2, CheckCircle2 } from 'lucide-react';
import DisclaimerBanner from '../components/DisclaimerBanner';

export default function AboutPage() {
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <DisclaimerBanner />

      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-violet-700 text-xs font-semibold">
          <Eye className="w-3.5 h-3.5" />
          <span>DR-Guard • Project Overview & Ethics</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          Privacy-Preserving Diabetic Retinopathy Detection with Explainable AI and Image Quality Assessment
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          DR-Guard is a final-year B.Tech engineering research and educational prototype demonstrating how automated retinal image quality gating, explainable deep learning (Grad-CAM), bilateral eye comparison, human-in-the-loop clinician verification, and privacy-preserving federated learning with differential privacy work together in a modern healthcare architecture.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
            <FileCheck2 className="w-4 h-4 text-violet-600" />
            <span>Image Quality Assessment (IQA)</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Uses OpenCV Laplacian variance, mean grayscale intensity, RMS contrast, and resolution checks to reject blurry, dark, overexposed, or blank images before running AI classification.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
            <Sparkles className="w-4 h-4 text-violet-600" />
            <span>Explainable AI (Grad-CAM)</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Computes spatial gradients from the final convolutional layer of the MobileNetV2 classifier trained on APTOS 2019 to visualize regions influencing the prediction. It is an interpretability aid, not a confirmed lesion segmentation.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
            <Network className="w-4 h-4 text-violet-600" />
            <span>Simulated Federated Learning</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Demonstrates FedAvg across three simulated hospital partitions (Hospital 1, 2, and 3 Simulated) of the public APTOS 2019 dataset. These are academic client partitions, not real hospital partnerships.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
            <Lock className="w-4 h-4 text-violet-600" />
            <span>Differential Privacy & Data Governance</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Implements per-sample L2 gradient clipping and Gaussian noise perturbation with Rényi Differential Privacy (ε, δ) accounting, alongside Supabase Authentication, Row Level Security (RLS), private Storage buckets, and audit logging.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-red-200 p-6 space-y-3">
        <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
          <ShieldAlert className="w-5 h-5" />
          <span>Important Clinical & Academic Disclaimers</span>
        </div>
        <ul className="space-y-2 text-xs text-slate-700">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>DR-Guard is not a certified medical device and holds no regulatory approval (FDA/CDSCO/CE).</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>Standard mobile or laptop cameras are not validated fundus cameras; meaningful retinal screening requires compatible fundus imaging optics.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>AI predictions and bilateral asymmetry alerts are research support outputs and must never replace examination by a qualified ophthalmologist.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>Data Retention: Authenticated patients may delete uploaded retinal images from their examination session; all screening files are stored in private, signed-URL-protected storage buckets.</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
