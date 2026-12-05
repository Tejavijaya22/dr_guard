import React, { useEffect, useState } from 'react';
import { BarChart3, Loader2, Info } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { getModelMetrics } from '../services/api';

export default function ModelPerformancePage() {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    getModelMetrics()
      .then((res) => setMetrics(res.available ? res.metrics : null))
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  const distData = metrics?.class_distribution
    ? Object.entries(metrics.class_distribution).map(([name, count]) => ({ name, count }))
    : [];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-violet-600" />
          <span>Model Performance & Dataset Evaluation</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Real evaluation metrics computed on the held-out APTOS 2019 test split. Not a clinical validation claim.
        </p>
      </div>

      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
          <span>Loading evaluated model metrics...</span>
        </div>
      ) : !metrics ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Model evaluation metrics are not yet available. Run <code>backend/ai/train_aptos_model.py</code> to train and evaluate on APTOS 2019.
        </div>
      ) : (
        <>
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <span>
              <strong>Dataset & Split:</strong> {metrics.dataset_name} • Model: <code>{metrics.model_version}</code> • Train: {metrics.train_size}, Val: {metrics.val_size}, Test: {metrics.test_size}. {metrics.split_note}
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="rounded-xl p-4 bg-gradient-to-br from-violet-600 to-indigo-600 text-white">
              <span className="text-[11px] uppercase text-violet-100">Test Accuracy</span>
              <div className="text-2xl font-bold mt-1">{(metrics.accuracy * 100).toFixed(2)}%</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-[11px] uppercase text-slate-400">Macro Precision</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{(metrics.macro_precision * 100).toFixed(2)}%</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-[11px] uppercase text-slate-400">Macro Recall (Sens.)</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{(metrics.macro_recall * 100).toFixed(2)}%</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-[11px] uppercase text-slate-400">Mean Specificity</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{(metrics.mean_specificity * 100).toFixed(2)}%</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-[11px] uppercase text-slate-400">Macro F1-Score</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{(metrics.macro_f1 * 100).toFixed(2)}%</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Per-class table */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3 overflow-x-auto">
              <h2 className="text-sm font-bold text-slate-900">Per-Class Test Set Metrics</h2>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="p-2.5">Class</th>
                    <th className="p-2.5">Precision</th>
                    <th className="p-2.5">Recall</th>
                    <th className="p-2.5">Specificity</th>
                    <th className="p-2.5">F1</th>
                    <th className="p-2.5">Support</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.per_class_metrics.map((c) => (
                    <tr key={c.grade}>
                      <td className="p-2.5 font-semibold">{c.grade}: {c.label}</td>
                      <td className="p-2.5 font-mono">{(c.precision * 100).toFixed(1)}%</td>
                      <td className="p-2.5 font-mono">{(c.recall * 100).toFixed(1)}%</td>
                      <td className="p-2.5 font-mono">{(c.specificity * 100).toFixed(1)}%</td>
                      <td className="p-2.5 font-mono">{(c.f1_score * 100).toFixed(1)}%</td>
                      <td className="p-2.5 font-mono">{c.support}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Class distribution chart */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">APTOS 2019 Dataset Class Distribution</h2>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={distData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Confusion Matrix */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3 overflow-x-auto">
            <h2 className="text-sm font-bold text-slate-900">5×5 Test Set Confusion Matrix (Rows = Actual, Columns = Predicted)</h2>
            <table className="text-xs border-collapse">
              <thead>
                <tr>
                  <th className="p-2.5 border border-slate-200 bg-slate-50">Actual \ Pred</th>
                  {metrics.per_class_metrics.map((c) => (
                    <th key={c.grade} className="p-2.5 border border-slate-200 bg-slate-50">{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {metrics.confusion_matrix.map((row, ri) => (
                  <tr key={ri}>
                    <td className="p-2.5 border border-slate-200 font-semibold bg-slate-50">
                      {metrics.per_class_metrics[ri]?.label || ri}
                    </td>
                    {row.map((val, ci) => (
                      <td
                        key={ci}
                        className={`p-2.5 border border-slate-200 text-center font-mono ${
                          ri === ci ? 'bg-violet-50 font-bold text-violet-800' : ''
                        }`}
                      >
                        {val}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
