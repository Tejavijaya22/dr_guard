import React, { useEffect, useState } from 'react';
import { Network, Play, Loader2, Info } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { getFederatedLearning, runFederatedLearning } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function FederatedLearningPage() {
  const { role } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [rounds, setRounds] = useState(3);
  const [noise, setNoise] = useState(0.5);
  const [liveRun, setLiveRun] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    getFederatedLearning()
      .then((res) => setData(res.available ? res.data : null))
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  const canTrigger = role === 'admin' || role === 'hospital';

  const handleRun = async () => {
    setErr('');
    setRunning(true);
    try {
      const res = await runFederatedLearning({ num_rounds: rounds, noise_multiplier: noise });
      setLiveRun(res);
    } catch (e) {
      setErr(e.message);
    } finally {
      setRunning(false);
    }
  };

  const displayRounds = liveRun?.rounds || data?.fedavg_rounds || [];
  const chartData = displayRounds.map((r) => ({
    round: `Round ${r.round_number}`,
    accuracy: Number((r.global_accuracy * 100).toFixed(2)),
    macroF1: Number((r.global_macro_f1 * 100).toFixed(2)),
  }));

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Network className="w-6 h-6 text-violet-600" />
          <span>Simulated Federated Learning Demonstration (FedAvg)</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          3 simulated hospital partitions train local classification heads on APTOS 2019 embeddings and aggregate weights centrally without pooling raw images.
        </p>
      </div>

      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

      {canTrigger && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Rounds (1-10)</label>
            <input
              type="number"
              min="1"
              max="10"
              value={rounds}
              onChange={(e) => setRounds(Number(e.target.value))}
              className="w-28 px-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">DP Noise Multiplier (σ)</label>
            <input
              type="number"
              min="0"
              max="2.5"
              step="0.1"
              value={noise}
              onChange={(e) => setNoise(Number(e.target.value))}
              className="w-32 px-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
          </div>
          <button
            onClick={handleRun}
            disabled={running}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>Run Live FedAvg Simulation</span>
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
          <span>Loading federated training rounds...</span>
        </div>
      ) : displayRounds.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Federated learning metrics have not been generated yet. Run the APTOS training script first.
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Global Aggregated Model Convergence Across Rounds (%)</h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="round" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="accuracy" name="Global Test Accuracy (%)" stroke="#7c3aed" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="macroF1" name="Global Macro F1 (%)" stroke="#10b981" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="p-3.5 font-semibold">Round</th>
                  <th className="p-3.5 font-semibold">Global Accuracy</th>
                  <th className="p-3.5 font-semibold">Global Macro F1</th>
                  <th className="p-3.5 font-semibold">Simulated Clients Participating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayRounds.map((r) => (
                  <tr key={r.round_number}>
                    <td className="p-3.5 font-bold text-slate-900">Round {r.round_number}</td>
                    <td className="p-3.5 font-mono">{(r.global_accuracy * 100).toFixed(2)}%</td>
                    <td className="p-3.5 font-mono">{(r.global_macro_f1 * 100).toFixed(2)}%</td>
                    <td className="p-3.5">
                      <div className="flex flex-wrap gap-2">
                        {(r.clients || []).map((c) => (
                          <span key={c.client_name} className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                            <strong>{c.client_name}</strong>: n={c.local_sample_count}, acc={(c.local_accuracy * 100).toFixed(1)}%
                          </span>
                        ))}
                      </div>
                    </td>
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
