import React, { useEffect, useState } from 'react';
import { Award, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';

export const ModelPerformance: React.FC = () => {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api.modelPerformance().then(setData).catch(() => {});
  }, []);

  if (!data) {
    return <div className="glass-panel h-72 animate-pulse" />;
  }

  const churnModels = data.churn_models || [];
  const clvModels = data.clv_models || [];
  const segComp = data.segmentation?.comparison || [];
  const shapSample = data.explainability_samples?.shap_high_risk_12737 || [];
  const limeSample = data.explainability_samples?.lime_high_risk_12737 || [];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#007BA7]/35 bg-[#007BA7]/10 px-4 py-3 text-xs text-sky-200">
        <strong>Verified Evaluation Source:</strong>{' '}
        <span className="font-mono">{data.source}</span>. Evaluation split: stratified 80/20 test set
        (<span className="font-mono">n=1,057</span>, train <span className="font-mono">n=4,224</span>).
        Target thresholds: Churn ROC-AUC ≥ 0.80 (<strong className="text-emerald-300">XGBoost 0.804 ✓</strong>) ·
        90D Revenue Proxy R² ≥ 0.60 (<strong className="text-emerald-300">Corrected Two-Stage 0.611 ✓</strong>).
      </div>

      {/* Churn Comparison Chart */}
      <div className="glass-panel p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Churn Model Comparison (8 Trained Models)
            </h2>
            <p className="text-xs text-slate-400">ROC-AUC, F1, and Recall on stratified holdout set (n=1,057)</p>
          </div>
          <span className="pill-historical inline-flex items-center gap-1">
            <Award className="h-3.5 w-3.5" /> Best: XGBoost (0.804)
          </span>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={churnModels}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="model" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <YAxis domain={[0.6, 0.88]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#0A0A0A', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="roc_auc" name="ROC-AUC" fill="#38BDF8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="recall" name="Recall" fill="#FF2D95" radius={[6, 6, 0, 0]} />
              <Bar dataKey="f1" name="F1 Score" fill="rgba(255,255,255,0.45)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Full Metrics Table */}
        <div className="mt-6 overflow-x-auto rounded-xl border border-white/[0.08]">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/[0.04] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Model</th>
                <th className="px-4 py-3">Accuracy</th>
                <th className="px-4 py-3">Precision</th>
                <th className="px-4 py-3">Recall</th>
                <th className="px-4 py-3">F1</th>
                <th className="px-4 py-3">ROC-AUC</th>
                <th className="px-4 py-3">5-Fold CV ROC-AUC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {churnModels.map((m: any) => (
                <tr key={m.model} className={m.is_selected ? 'bg-[#007BA7]/10' : ''}>
                  <td className="px-4 py-2.5 font-medium text-white">
                    {m.model}
                    {m.is_selected && <span className="ml-2 pill-historical">Selected</span>}
                  </td>
                  <td className="px-4 py-2.5 font-mono">{m.accuracy.toFixed(4)}</td>
                  <td className="px-4 py-2.5 font-mono">{m.precision.toFixed(4)}</td>
                  <td className="px-4 py-2.5 font-mono">{m.recall.toFixed(4)}</td>
                  <td className="px-4 py-2.5 font-mono">{m.f1.toFixed(4)}</td>
                  <td className="px-4 py-2.5 font-mono font-semibold text-sky-300">{m.roc_auc.toFixed(4)}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">
                    {m.cv_roc_auc_mean ? `${m.cv_roc_auc_mean.toFixed(4)} ± ${m.cv_roc_auc_std.toFixed(4)}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* CLV / 90D Revenue Experiments */}
      <div className="glass-panel p-6">
        <div className="mb-4">
          <h2 className="font-display text-lg font-bold text-white">
            Predicted 90-Day Revenue Experiments (CLV Proxy)
          </h2>
          <p className="text-xs text-slate-400">
            Includes full-population baseline, positive-spender subsets, misaligned diagnostic, and final corrected Two-Stage model.
          </p>
        </div>
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="h-64 lg:col-span-6">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={clvModels} layout="vertical" margin={{ left: 10, right: 16 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
                <XAxis type="number" domain={[0, 0.7]} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis type="category" dataKey="model" width={155} tick={{ fill: '#cbd5e1', fontSize: 10 }} />
                <Tooltip contentStyle={{ background: '#0A0A0A', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="r2" name="R² Score" radius={[0, 6, 6, 0]}>
                  {clvModels.map((m: any, i: number) => (
                    <Cell key={i} fill={m.is_selected ? '#FF2D95' : '#007BA7'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto rounded-xl border border-white/[0.08] lg:col-span-6">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.04] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Model</th>
                  <th className="px-3 py-2.5">MAE</th>
                  <th className="px-3 py-2.5">RMSE</th>
                  <th className="px-3 py-2.5">R²</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {clvModels.map((m: any) => (
                  <tr key={m.model} className={m.is_selected ? 'bg-[#FF2D95]/10' : ''}>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-white">{m.model}</p>
                      <p className="text-[10px] text-slate-400">{m.stage}</p>
                    </td>
                    <td className="px-3 py-2.5 font-mono">{m.mae.toFixed(2)}</td>
                    <td className="px-3 py-2.5 font-mono">{m.rmse.toFixed(2)}</td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#FF6CB5]">{m.r2.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Clustering + Confusion Matrices + SHAP/LIME */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="glass-panel p-5">
          <h3 className="mb-3 font-display text-base font-semibold text-white">Clustering Comparison</h3>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] text-slate-400">
              <tr>
                <th className="py-2">Algorithm</th>
                <th className="py-2">K</th>
                <th className="py-2">Silhouette</th>
                <th className="py-2">DB</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {segComp.map((c: any) => (
                <tr key={c.algorithm}>
                  <td className="py-2.5 font-medium text-white">{c.algorithm}</td>
                  <td className="py-2.5 font-mono">{c.clusters}</td>
                  <td className="py-2.5 font-mono text-sky-300">{c.silhouette !== null ? c.silhouette.toFixed(4) : 'N/A'}</td>
                  <td className="py-2.5 font-mono">{c.davies_bouldin !== null ? c.davies_bouldin.toFixed(4) : 'N/A'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[11px] text-slate-400">
            DBSCAN collapsed to 1 cluster across eps 0.8–3.0 (64 noise pts at eps=0.8). K-Means (K=2) achieved the strongest separation.
          </p>
        </div>

        {/* Confusion Matrices (Saved exact counts for ANN & LSTM) */}
        <div className="glass-panel p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-white">Saved Confusion Matrices</h3>
          {['ANN', 'LSTM'].map((name) => {
            const m = churnModels.find((x: any) => x.model === name);
            if (!m?.confusion_matrix) return null;
            const [[tn, fp], [fn, tp]] = m.confusion_matrix;
            return (
              <div key={name}>
                <p className="mb-1.5 text-xs font-medium text-slate-300">{name} (Test n=1,057)</p>
                <div className="grid grid-cols-2 gap-1.5 text-center font-mono text-xs">
                  <div className="rounded-lg bg-[#007BA7]/25 p-2 text-sky-200">TN {tn}</div>
                  <div className="rounded-lg bg-white/[0.06] p-2 text-slate-300">FP {fp}</div>
                  <div className="rounded-lg bg-white/[0.06] p-2 text-slate-300">FN {fn}</div>
                  <div className="rounded-lg bg-[#FF2D95]/25 p-2 text-[#FF99CC]">TP {tp}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* SHAP & LIME Verified Sample */}
        <div className="glass-panel p-5">
          <h3 className="mb-1 flex items-center gap-1.5 font-display text-base font-semibold text-white">
            <Sparkles className="h-4 w-4 text-[#FF6CB5]" />
            SHAP vs LIME (Customer #12737)
          </h3>
          <p className="mb-3 text-[11px] text-slate-400">High-risk sample · P(Churn) = 0.9815</p>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={shapSample} layout="vertical" margin={{ left: 6, right: 10 }}>
                <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis type="category" dataKey="feature" width={100} tick={{ fill: '#cbd5e1', fontSize: 10 }} />
                <Tooltip contentStyle={{ background: '#0A0A0A', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12, fontSize: 11 }} />
                <Bar dataKey="abs_importance" name="|SHAP|" fill="#38BDF8" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1 text-[10px] text-slate-400">
            {limeSample.slice(0, 3).map((l: any) => (
              <div key={l.rule} className="flex justify-between font-mono">
                <span className="truncate text-slate-300">{l.rule}</span>
                <span className={l.weight >= 0 ? 'text-[#FF6CB5]' : 'text-sky-300'}>
                  {l.weight >= 0 ? '+' : ''}{l.weight.toFixed(4)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
