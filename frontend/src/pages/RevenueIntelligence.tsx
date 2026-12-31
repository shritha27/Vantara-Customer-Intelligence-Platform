import React, { useState } from 'react';
import { Download, TrendingUp, Upload } from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArtifactBanner } from '../components/ArtifactBanner';
import { downloadCsv, formatCurrency, formatPercent } from '../lib/format';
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

export const RevenueIntelligence: React.FC = () => {
  const [form, setForm] = useState({
    customer_id: '12347',
    Recency: '39',
    Frequency: '6',
    Monetary: '3402.39',
    Avg_Order_Value: '567.07',
    Unique_Products: '107',
    Total_Quantity: '2099',
  });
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
      const res = await api.predictClv({
        customer_id: form.customer_id ? Number(form.customer_id) : undefined,
        Recency: Number(form.Recency),
        Frequency: Number(form.Frequency),
        Monetary: Number(form.Monetary),
        Avg_Order_Value: Number(form.Avg_Order_Value),
        Unique_Products: Number(form.Unique_Products),
        Total_Quantity: Number(form.Total_Quantity),
      });
      setResult(res);
    } catch (error) {
      if (error instanceof VantaraApiError) setErr(error.payload);
      else setErr({ error: 'Unable to reach 90-day revenue prediction endpoint.' });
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
      const res = await api.predictClvBatch(file);
      setBatchResults(res.predictions || []);
    } catch (error) {
      if (error instanceof VantaraApiError) setErr(error.payload);
      else setErr({ error: 'Batch upload failed.' });
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const compareData = result
    ? [
        { label: 'Historical Monetary', value: Number(form.Monetary) },
        { label: 'Cond. 90D Spend', value: result.expected_spending_conditional },
        { label: 'Predicted 90-Day Revenue', value: result.predicted_revenue_90d },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#007BA7]/35 bg-[#007BA7]/10 px-4 py-3 text-xs text-sky-200 backdrop-blur-xl">
        <strong>Terminology Notice — Predicted 90-Day Revenue:</strong> This two-stage model estimates
        expected revenue over the next <strong>90-day window</strong> (future revenue proxy), not true long-term
        Customer Lifetime Value (CLV). Formula:{' '}
        <span className="font-mono text-white">P(Purchase) × E[Spend | Purchase]</span>.
      </div>

      {err && <ArtifactBanner error={err} />}

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handlePredict} className="glass-panel space-y-4 p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">
              Two-Stage Revenue Estimator
            </h2>
            <span className="pill-historical">R² 0.611</span>
          </div>
          <p className="text-[11px] text-slate-400">
            Stage 1: LR Pipeline (<span className="font-mono">1 − P(Churn=1)</span>) · Stage 2: GBR Huber (<span className="font-mono">expm1</span>)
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

          <button type="submit" disabled={loading} className="btn-primary w-full">
            <TrendingUp className="h-4 w-4" />
            {loading ? 'Estimating...' : 'Estimate Predicted 90-Day Revenue'}
          </button>
        </form>

        <div className="space-y-5 lg:col-span-7">
          <div className="glass-panel p-6">
            <h3 className="font-display text-base font-semibold text-white">
              Predicted 90-Day Revenue Breakdown
            </h3>
            {!result ? (
              <div className="mt-4 flex h-48 items-center justify-center rounded-xl border border-dashed border-white/15 px-4 text-center text-xs text-slate-400">
                Submit features to invoke Stage 1 (<span className="mx-1 font-mono text-slate-200">clv_purchase_probability_model.pkl</span>)
                and Stage 2 (<span className="mx-1 font-mono text-slate-200">clv_spending_model.pkl</span>).
              </div>
            ) : (
              <div className="mt-4 space-y-5">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-4">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">Stage 1 · P(Purchase)</p>
                    <p className="mt-1 font-display text-2xl font-bold text-sky-300">
                      {formatPercent(result.purchase_probability)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-4">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">Stage 2 · Cond. Spend</p>
                    <p className="mt-1 font-display text-2xl font-bold text-white">
                      {formatCurrency(result.expected_spending_conditional)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#FF2D95]/35 bg-[#FF2D95]/10 p-4">
                    <p className="text-[11px] uppercase tracking-wider text-[#FF99CC]">Predicted 90-Day Revenue</p>
                    <p className="mt-1 font-display text-2xl font-bold text-white">
                      {formatCurrency(result.predicted_revenue_90d)}
                    </p>
                  </div>
                </div>

                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={compareData}>
                      <XAxis dataKey="label" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                      <Tooltip
                        contentStyle={{ background: '#0A0A0A', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12, fontSize: 12 }}
                        formatter={(v: number) => [formatCurrency(v), 'Amount']}
                      />
                      <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                        <Cell fill="rgba(255,255,255,0.35)" />
                        <Cell fill="#007BA7" />
                        <Cell fill="#FF2D95" />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          <div className="glass-panel p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">Batch CSV Revenue Scoring</h3>
                <p className="text-xs text-slate-400">Download Predicted 90-Day Revenue estimates per customer.</p>
              </div>
              <label className="btn-ghost cursor-pointer">
                <Upload className="h-4 w-4" />
                Upload CSV
                <input type="file" accept=".csv" onChange={handleBatch} className="hidden" />
              </label>
            </div>
            {batchResults.length > 0 && (
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs text-slate-300">{batchResults.length} customers scored</span>
                <button
                  onClick={() =>
                    downloadCsv(
                      'vantara_predicted_90d_revenue.csv',
                      batchResults.map((r) => ({
                        Customer_ID: r.customer_id,
                        Purchase_Probability: r.purchase_probability,
                        Expected_Spending_Conditional: r.expected_spending_conditional,
                        Predicted_90D_Revenue: r.predicted_revenue_90d,
                      }))
                    )
                  }
                  className="btn-primary !py-1.5 !text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download CSV
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
