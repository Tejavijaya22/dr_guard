import React, { useEffect, useState } from 'react';
import { Building2, Users, Database, GitBranch, ShieldCheck, Info, Loader2 } from 'lucide-react';
import { getFederatedLearning } from '../services/api';

export default function HospitalDashboardPage() {
  const [flData, setFlData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getFederatedLearning()
      .then((res) => setFlData(res.available ? res.data : null))
      .catch(() => setFlData(null))
      .finally(() => setLoading(false));
  }, []);

  const defaultClients = [
    { client_name: 'Hospital 1 (Simulated)', local_samples: 855, city: 'Demo Partition A, Simulation' },
    { client_name: 'Hospital 2 (Simulated)', local_samples: 854, city: 'Demo Partition B, Simulation' },
    { client_name: 'Hospital 3 (Simulated)', local_samples: 854, city: 'Demo Partition C, Simulation' },
  ];

  const clients = flData?.client_summary
    ? flData.client_summary.map((c, idx) => ({
        ...c,
        city: `Demo Partition ${['A', 'B', 'C'][idx] || idx + 1}, Simulation`,
      }))
    : defaultClients;

  const latestRound = flData?.fedavg_rounds?.[flData.fedavg_rounds.length - 1];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hospital / Simulated Federated Clients Dashboard</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Simulated Federated Learning Demonstration across three academic partitions of APTOS 2019 — not real hospital partnerships.
          </p>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <span>
          <strong>Academic Simulation Notice:</strong> Hospital 1, Hospital 2, and Hospital 3 are simulated federated client partitions created from the public APTOS 2019 dataset for engineering demonstration. No real hospitals or external medical institutions are connected.
        </span>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
          <span>Loading simulated hospital client state...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {clients.map((client) => (
            <div key={client.client_name} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">{client.client_name}</h2>
                <p className="text-xs text-slate-500">{client.city}</p>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-slate-500">
                    <Building2 className="w-3.5 h-3.5" /> Status
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                    Active (simulated)
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-slate-500">
                    <Users className="w-3.5 h-3.5" /> Local partition samples
                  </span>
                  <span className="font-bold text-slate-900">{client.local_samples}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-slate-500">
                    <Database className="w-3.5 h-3.5" /> Local image dataset
                  </span>
                  <span className="text-slate-700 font-medium">Partitioned locally in simulation</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-slate-500">
                    <GitBranch className="w-3.5 h-3.5" /> Federated training
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                    Round {latestRound?.round_number || 0}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-slate-500">
                    <ShieldCheck className="w-3.5 h-3.5" /> Model update status
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200 font-semibold">
                    {flData ? 'FedAvg Aggregated' : 'Awaiting Simulation Run'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
