import React, { useState } from 'react';
import { Download, ShieldAlert, Sparkles, Upload } from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArtifactBanner } from '../components/ArtifactBanner';
import { downloadCsv, formatPercent } from '../lib/format';
import { api, VantaraApiError } from '../services/api';
import type { ApiErrorPayload } from '../types/api';

const EXACT_FEATURES = [
  'Recency',
  'Frequency',
  'Monetary',
  'Avg_Order_Value',
  'Unique_Products',
  'Total_Quantity',
] as const;

export const ChurnPrediction: React.FC = () => {
  const [form, setForm] = useState({
    customer_id: '12347',
    Recency: '39',
    Frequency: '6',
    Monetary: '3402.39',
    Avg_Order_Value: '567.07',
    Unique_Products: '107',
    Total_Quantity: '2099',
  });
  const [lowMax, setLowMax] = useState(0.35);
  const [medMax, setMedMax] = useState(0.65);

  const [result, setResult] = useState<any>(null);
  const [batchResults, setBatchResults] = useState<any[]>([]);
  const [err, setErr] = useState<ApiErrorPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr(null);
    setResult(null);
    try {
      const res = await api.predictChurn(
        {
          customer_id: form.customer_id ? Number(form.customer_id) : undefined,
          Recency: Number(form.Recency),
          Frequency: Number(form.Frequency),
          Monetary: Number(form.Monetary),
          Avg_Order_Value: Number(form.Avg_Order_Value),
          Unique_Products: Number(form.Unique_Products),
          Total_Quantity: Number(form.Total_Quantity),
        },
        lowMax,
        medMax
      );
      setResult(res);
    } catch (error) {
      if (error instanceof VantaraApiError) setErr(error.payload);
      else setErr({ error: 'Unable to reach prediction endpoint.' });
    } finally {
      setLoading(false);
    }
  };

  const handleBatch = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setErr(null);
    try {
      const res = await api.predictChurnBatch(file, lowMax, medMax);
      setBatchResults(res.predictions || []);
    } catch (error) {
      if (error instanceof VantaraApiError) setErr(error.payload);
      else setErr({ error: 'Batch upload failed.' });
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Proxy Notice */}
      <div className="rounded-2xl border border-[#007BA7]/35 bg-[#007BA7]/10 px-4 py-3 text-xs text-sky-200 backdrop-blur-xl">
        <strong>90-Day No-Purchase Churn Proxy:</strong> In <span className="font-mono">Vantara_Final.ipynb</span>,
        churn is defined as having zero purchases during the 90-day future window following cutoff{' '}
        <span className="font-mono">2011-09-10</span>. Model estimates historical proxy risk, not a guarantee of future behaviour.
      </div>

      {err && <ArtifactBanner error={err} />}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form */}
        <form onSubmit={handlePredict} className="glass-panel space-y-4 p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">
              Individual Customer Scoring
            </h2>
            <span className="pill-model">XGBoost</span>
          </div>
          <p className="text-[11px] text-slate-400">
            Exact notebook feature order: <span className="font-mono text-slate-300">{EXACT_FEATURES.join(', ')}</span>
          </p>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Customer ID (optional)</label>
            <input
              type="number"
              className="glass-input"
              value={form.customer_id}
              onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {EXACT_FEATURES.map((key) => (
              <div key={key}>
                <label className="mb-1 block text-xs text-slate-300">{key}</label>
                <input
                  type="number"
                  step="any"
                  required
                  className="glass-input"
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                />
              </div>
            ))}
          </div>

          {/* Configurable risk thresholds */}
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Risk Tier Thresholds
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="text-slate-300">
                Low Risk &lt; <span className="font-mono text-emerald-300">{lowMax.toFixed(2)}</span>
                <input
                  type="range"
                  min={0.1}
                  max={0.49}
                  step={0.05}
                  value={lowMax}
                  onChange={(e) => setLowMax(Number(e.target.value))}
                  className="mt-1 w-full accent-emerald-400"
                />
              </label>
              <label className="text-slate-300">
                Medium Risk &lt; <span className="font-mono text-amber-300">{medMax.toFixed(2)}</span>
                <input
                  type="range"
                  min={0.5}
                  max={0.9}
                  step={0.05}
                  value={medMax}
                  onChange={(e) => setMedMax(Number(e.target.value))}
                  className="mt-1 w-full accent-[#FF2D95]"
                />
              </label>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-rose w-full">
            <ShieldAlert className="h-4 w-4" />
            {loading ? 'Scoring...' : 'Predict Churn Probability'}
          </button>
        </form>

        {/* Output */}
        <div className="space-y-5 lg:col-span-7">
          <div className="glass-panel p-6">
            <h3 className="font-display text-base font-semibold text-white">Prediction Result</h3>
            {!result ? (
              <div className="mt-4 flex h-44 items-center justify-center rounded-xl border border-dashed border-white/15 text-xs text-slate-400">
                Submit customer features to run live inference against <span className="ml-1 font-mono text-slate-200">models/final_churn_model.pkl</span>
              </div>
            ) : (
              <div className="mt-4 space-y-5">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-4">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">Churn Probability</p>
                    <p className="mt-1 font-display text-3xl font-bold text-[#FF6CB5]">
                      {formatPercent(result.churn_probability)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-4">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">Predicted Class</p>
                    <p className="mt-1 font-display text-xl font-bold text-white">
                      {result.predicted_churn === 1 ? 'Churned (1)' : 'Active (0)'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-4">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">Risk Category</p>
                    <p className="mt-1 font-display text-xl font-bold text-sky-300">
                      {result.risk_category}
                    </p>
                  </div>
                </div>

                {result.explanation && result.explanation.length > 0 && (
                  <div>
                    <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                      <Sparkles className="h-3.5 w-3.5 text-[#FF6CB5]" />
                      SHAP Contribution Breakdown
                    </h4>
                    <div className="h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={result.explanation} layout="vertical" margin={{ left: 12, right: 16 }}>
                          <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                          <YAxis type="category" dataKey="feature" width={115} tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                          <Tooltip
                            contentStyle={{ background: '#0A0A0A', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12, fontSize: 12 }}
                          />
                          <Bar dataKey="shap_value" radius={[4, 4, 4, 4]}>
                            {result.explanation.map((item: any, idx: number) => (
                              <Cell key={idx} fill={item.shap_value >= 0 ? '#FF2D95' : '#007BA7'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Batch Upload */}
          <div className="glass-panel p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">Batch CSV Prediction</h3>
                <p className="text-xs text-slate-400">
                  Upload CSV with required columns (+ optional <span className="font-mono">Customer ID</span>).
                </p>
              </div>
              <label className="btn-ghost cursor-pointer">
                <Upload className="h-4 w-4" />
                Upload CSV
                <input type="file" accept=".csv" onChange={handleBatch} className="hidden" />
              </label>
            </div>

            {batchResults.length > 0 && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-300">{batchResults.length} rows scored</span>
                  <button
                    onClick={() =>
                      downloadCsv(
                        'vantara_churn_batch_results.csv',
                        batchResults.map((r) => ({
                          Customer_ID: r.customer_id,
                          Churn_Probability: r.churn_probability,
                          Predicted_Churn: r.predicted_churn,
                          Risk_Category: r.risk_category,
                        }))
                      )
                    }
                    className="btn-primary !py-1.5 !text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Results
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-white/[0.08]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/[0.04] text-slate-400">
                      <tr>
                        <th className="px-3 py-2">Customer ID</th>
                        <th className="px-3 py-2">Probability</th>
                        <th className="px-3 py-2">Class</th>
                        <th className="px-3 py-2">Risk</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {batchResults.slice(0, 50).map((r, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2 font-mono">{r.customer_id ?? '—'}</td>
                          <td className="px-3 py-2 font-mono">{formatPercent(r.churn_probability)}</td>
                          <td className="px-3 py-2">{r.predicted_churn}</td>
                          <td className="px-3 py-2">{r.risk_category}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
