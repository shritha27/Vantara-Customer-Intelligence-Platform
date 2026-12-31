import React, { useEffect, useState } from 'react';
import { AlertOctagon, CheckCircle2, Play } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArtifactBanner } from '../components/ArtifactBanner';
import { formatNumber } from '../lib/format';
import { api, VantaraApiError } from '../services/api';
import type { ApiErrorPayload } from '../types/api';

const AE_FEATURES = [
  'Recency',
  'Frequency',
  'Monetary',
  'Avg_Order_Value',
  'Avg_Basket_Size',
  'Unique_Products',
  'Return_Rate',
] as const;

export const AnomalyDetection: React.FC = () => {
  const [perf, setPerf] = useState<any>(null);
  const [form, setForm] = useState({
    Recency: '326',
    Frequency: '12',
    Monetary: '77556.46',
    Avg_Order_Value: '6463.04',
    Avg_Basket_Size: '6190.42',
    Unique_Products: '27',
    Return_Rate: '0.9993',
  });
  const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState<ApiErrorPayload | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.modelPerformance().then(setPerf).catch(() => {});
  }, []);

  const handleScore = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr(null);
    setResult(null);
    try {
      const res = await api.predictAnomaly({
        Recency: Number(form.Recency),
        Frequency: Number(form.Frequency),
        Monetary: Number(form.Monetary),
        Avg_Order_Value: Number(form.Avg_Order_Value),
        Avg_Basket_Size: Number(form.Avg_Basket_Size),
        Unique_Products: Number(form.Unique_Products),
        Return_Rate: Number(form.Return_Rate),
      });
      setResult(res);
    } catch (error) {
      if (error instanceof VantaraApiError) setErr(error.payload);
      else setErr({ error: 'Unable to reach anomaly detection endpoint.' });
    } finally {
      setLoading(false);
    }
  };

  const anom = perf?.anomaly_detection;
  const ready = perf?.registry_capabilities?.anomaly_detection;

  const distChart = anom
    ? [
        { name: 'Normal (≤ 95th pct)', count: anom.normal_count },
        { name: 'Anomalous (> 95th pct)', count: anom.anomaly_count },
      ]
    : [];

  return (
    <div className="space-y-6">
      {!ready && (
        <ArtifactBanner
          title="Autoencoder Module Awaiting Configuration"
          note="Live anomaly scoring requires autoencoder_model.keras, autoencoder_scaler.pkl, and the exact 95th-percentile threshold in models/model_metadata.json. VANTARA never invents a substitute threshold."
          missingFiles={[
            'models/autoencoder_model.keras',
            'models/autoencoder_scaler.pkl',
            'models/model_metadata.json',
          ]}
        />
      )}

      {anom && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-card p-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">95th Pct Threshold</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#FF6CB5]">
              {anom.threshold_value.toFixed(6)}
            </p>
            <p className="text-[11px] text-slate-400">MSE reconstruction cutoff</p>
          </div>
          <div className="glass-card p-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Flagged Anomalies</p>
            <p className="mt-1 font-display text-2xl font-bold text-white">
              {formatNumber(anom.anomaly_count)}
            </p>
            <p className="text-[11px] text-[#FF6CB5]">{anom.anomaly_percentage.toFixed(2)}% of base</p>
          </div>
          <div className="glass-card p-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Normal Customers</p>
            <p className="mt-1 font-display text-2xl font-bold text-sky-300">
              {formatNumber(anom.normal_count)}
            </p>
            <p className="text-[11px] text-slate-400">{anom.normal_percentage.toFixed(2)}% of base</p>
          </div>
          <div className="glass-card p-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Max / Median Error</p>
            <p className="mt-1 font-mono text-lg font-bold text-white">
              {anom.reconstruction_error_stats.max.toFixed(2)} / {anom.reconstruction_error_stats.median.toFixed(3)}
            </p>
            <p className="text-[11px] text-slate-400">Mean {anom.reconstruction_error_stats.mean.toFixed(4)}</p>
          </div>
        </div>
      )}

      {err && <ArtifactBanner error={err} />}

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleScore} className="glass-panel space-y-4 p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">
              Score Customer Behaviour (Autoencoder)
            </h2>
            <span className="pill-model">7→5→3→5→7</span>
          </div>
          <p className="text-[11px] text-slate-400">
            Preprocessing: <span className="font-mono text-slate-300">log1p(clip(lower=0))</span> on all 7 features → StandardScaler.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {AE_FEATURES.map((k) => (
              <div key={k}>
                <label className="mb-1 block text-xs text-slate-300">{k}</label>
                <input
                  type="number"
                  step="any"
                  required
                  className="glass-input"
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <button type="submit" disabled={loading} className="btn-rose w-full">
            <Play className="h-4 w-4" />
            {loading ? 'Scoring...' : 'Compute Reconstruction Error'}
          </button>
        </form>

        <div className="space-y-5 lg:col-span-6">
          <div className="glass-panel p-6">
            <h3 className="font-display text-base font-semibold text-white">Anomaly Classification</h3>
            {!result ? (
              <div className="mt-4 flex h-40 items-center justify-center rounded-xl border border-dashed border-white/15 px-4 text-center text-xs text-slate-400">
                Submit 7 behavioural features to compute MSE reconstruction error.
                Example prefilled values match high-return Customer #12346 from the notebook.
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-white/[0.09] bg-white/[0.04] p-5">
                <div className="flex items-center gap-3">
                  {result.anomaly_flag ? (
                    <AlertOctagon className="h-7 w-7 text-[#FF2D95]" />
                  ) : (
                    <CheckCircle2 className="h-7 w-7 text-emerald-400" />
                  )}
                  <div>
                    <p className="font-display text-xl font-bold text-white">
                      {result.classification}
                    </p>
                    <p className="text-xs text-slate-300">
                      MSE: <span className="font-mono text-white">{result.reconstruction_error.toFixed(6)}</span>{' '}
                      · Threshold: <span className="font-mono text-sky-300">{result.threshold_used.toFixed(6)}</span>
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="glass-panel p-6">
            <h3 className="mb-3 font-display text-base font-semibold text-white">
              Notebook Anomaly Split (n=5,878)
            </h3>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distChart}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: '#0A0A0A', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12, fontSize: 12 }} />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                    <Cell fill="#007BA7" />
                    <Cell fill="#FF2D95" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
