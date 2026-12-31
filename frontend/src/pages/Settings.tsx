import React, { useEffect, useState } from 'react';
import { CheckCircle2, Database, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import { api } from '../services/api';
import type { HealthResponse } from '../types/api';

export const Settings: React.FC = () => {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.health().then(setHealth).catch(() => setHealth(null)).finally(() => setLoading(false));
  };

  useEffect(load, []);

  return (
    <div className="space-y-6">
      {/* System Overview */}
      <div className="glass-panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              System &amp; Artifact Registry Status
            </h2>
            <p className="text-xs text-slate-400">
              Live check against FastAPI `/health` — shows exact model, scaler, and CSV presence.
            </p>
          </div>
          <button onClick={load} className="btn-ghost" disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {health && (
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4 text-xs">
              <div className="flex items-center gap-2 text-slate-400">
                <Database className="h-4 w-4 text-sky-300" /> Database
              </div>
              <p className="mt-1 font-mono text-base font-semibold text-white">
                {health.database.dialect} ({health.database.connected ? 'connected' : 'offline'})
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4 text-xs">
              <p className="text-slate-400">Churn Risk Thresholds</p>
              <p className="mt-1 font-mono text-sm font-semibold text-white">
                Low &lt; {health.risk_thresholds.low_max} · Med &lt; {health.risk_thresholds.medium_max}
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4 text-xs">
              <p className="text-slate-400">Missing Artifacts</p>
              <p className="mt-1 font-mono text-base font-semibold text-[#FF6CB5]">
                {health.missing_artifact_count}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Model Artifacts Matrix */}
      {health && (
        <div className="glass-panel overflow-hidden">
          <div className="border-b border-white/[0.08] px-6 py-4">
            <h3 className="font-display text-base font-semibold text-white">Trained Model &amp; Scaler Inventory</h3>
          </div>
          <div className="divide-y divide-white/[0.05]">
            {Object.entries(health.artifacts).map(([key, info]) => (
              <div key={key} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-xs">
                <div className="min-w-0">
                  <p className="font-mono font-medium text-white">{info.file}</p>
                  {info.note && <p className="mt-0.5 text-[11px] text-slate-400">{info.note}</p>}
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    info.status === 'ready'
                      ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#FF2D95]/35 bg-[#FF2D95]/15 text-[#FF99CC]'
                  }`}
                >
                  {info.status === 'ready' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  {info.status === 'ready' ? 'Loaded' : info.status === 'load_failed' ? 'Load Failed' : 'Awaiting Export'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Planned Future Enhancement: Personalized Product Recommendations */}
      <div className="glass-panel border-dashed border-white/20 p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] text-sky-300">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-semibold text-white">
                Personalized Product Recommendations
              </h3>
              <span className="pill-model">Planned · Future Enhancement</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Although the overview docstring of <span className="font-mono text-slate-200">Vantara_Final.ipynb</span> lists
              a product recommendation module, no collaborative filtering or association-rule model was trained or exported
              in the notebook. This UI slot is intentionally reserved for a future release — no fake recommendations are generated.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
