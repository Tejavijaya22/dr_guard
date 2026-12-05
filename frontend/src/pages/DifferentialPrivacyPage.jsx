import React, { useEffect, useState } from 'react';
import { ShieldCheck, Loader2, Info } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { getDifferentialPrivacy } from '../services/api';

export default function DifferentialPrivacyPage() {
  const [dpData, setDpData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    getDifferentialPrivacy()
      .then((res) => setDpData(res))
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  const exps = dpData?.dp_mechanism?.experiments || [];
  const chartData = exps.map((e) => ({
    label: e.epsilon != null ? `ε=${e.epsilon}` : 'No DP (σ=0)',
    accuracy: Number((e.test_accuracy * 100).toFixed(2)),
    macroF1: Number((e.test_macro_f1 * 100).toFixed(2)),
  }));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-violet-600" />
          <span>Differential Privacy (DP-SGD) Evaluation</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Measured privacy-utility trade-off using per-sample L2 gradient clipping and Gaussian noise with Rényi DP accounting.
        </p>
      </div>

      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
          <span>Loading Differential Privacy measurements...</span>
        </div>
      ) : !dpData?.implemented ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Differential privacy results have not been generated yet. Run the APTOS training/evaluation script first.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-slate-400 block">Privacy Mechanism</span>
              <strong className="text-slate-900 mt-1 block">{dpData.dp_mechanism.name}</strong>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-slate-400 block">Accountant</span>
              <strong className="text-slate-900 mt-1 block">{dpData.dp_mechanism.accounting}</strong>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-slate-400 block">Fixed Parameters</span>
              <strong className="text-slate-900 mt-1 block">
                Clip Norm C = {dpData.dp_mechanism.clip_norm} • δ = {dpData.dp_mechanism.delta}
              </strong>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <span>
              <strong>Privacy-Utility Trade-off:</strong> Smaller privacy budget ε (achieved via larger Gaussian noise multiplier σ) provides stronger formal protection against training-data membership inference on the linear classification head, at the cost of reduced classification accuracy.
            </span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Measured Accuracy & Macro F1 vs Privacy Budget (ε)</h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="accuracy" name="Test Accuracy (%)" stroke="#7c3aed" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="macroF1" name="Macro F1 (%)" stroke="#f59e0b" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="p-3.5 font-semibold">Noise Multiplier (σ)</th>
                  <th className="p-3.5 font-semibold">Clip Norm (C)</th>
                  <th className="p-3.5 font-semibold">Epsilon (ε)</th>
                  <th className="p-3.5 font-semibold">Delta (δ)</th>
                  <th className="p-3.5 font-semibold">Held-out Accuracy</th>
                  <th className="p-3.5 font-semibold">Held-out Macro F1</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exps.map((e, idx) => (
                  <tr key={idx}>
                    <td className="p-3.5 font-mono font-semibold">{e.noise_multiplier}</td>
                    <td className="p-3.5 font-mono">{e.clip_norm ?? 'None'}</td>
                    <td className="p-3.5 font-mono">{e.epsilon ?? '∞ (Non-private)'}</td>
                    <td className="p-3.5 font-mono">{e.epsilon != null ? e.delta : 'N/A'}</td>
                    <td className="p-3.5 font-mono">{(e.test_accuracy * 100).toFixed(2)}%</td>
                    <td className="p-3.5 font-mono">{(e.test_macro_f1 * 100).toFixed(2)}%</td>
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
