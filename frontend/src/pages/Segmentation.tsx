import React, { useEffect, useState } from 'react';
import { Layers, Play } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { ArtifactBanner } from '../components/ArtifactBanner';
import { formatCurrency, formatNumber } from '../lib/format';
import { api, VantaraApiError } from '../services/api';
import type { ApiErrorPayload, SegmentProfile } from '../types/api';

export const Segmentation: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [activeClusterCustomers, setActiveClusterCustomers] = useState<any[]>([]);
  const [form, setForm] = useState({ Recency: '30', Frequency: '8', Monetary: '4200', Avg_Order_Value: '525' });
  const [assigned, setAssigned] = useState<any>(null);
  const [err, setErr] = useState<ApiErrorPayload | null>(null);

  useEffect(() => {
    api.listSegments().then((res) => {
      setData(res);
      api.getSegmentDetail(0).then((d) => setActiveClusterCustomers(d.sample_customers || [])).catch(() => {});
    }).catch(() => {});
  }, []);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setAssigned(null);
    try {
      const res = await api.predictSegment({
        Recency: Number(form.Recency),
        Frequency: Number(form.Frequency),
        Monetary: Number(form.Monetary),
        Avg_Order_Value: Number(form.Avg_Order_Value),
      });
      setAssigned(res);
    } catch (error) {
      if (error instanceof VantaraApiError) setErr(error.payload);
      else setErr({ error: 'Segmentation endpoint failed.' });
    }
  };

  if (!data) {
    return <div className="glass-panel h-64 animate-pulse" />;
  }

  const segments: SegmentProfile[] = data.segments || [];

  return (
    <div className="space-y-6">
      {!data.live_assignment_ready && (
        <ArtifactBanner
          title="Live K-Means Assignment Awaiting kmeans_model.pkl"
          note="Historical segment profiles from Vantara_Final.ipynb are shown below. Export kmeans_model.pkl and segmentation_scaler.pkl from Colab to assign new customers live."
          missingFiles={['models/kmeans_model.pkl', 'models/segmentation_scaler.pkl']}
        />
      )}

      {/* Segment Cards */}
      <div className="grid gap-5 lg:grid-cols-2">
        {segments.map((s) => (
          <div key={s.cluster_id} className="glass-panel relative overflow-hidden p-6">
            <div
              className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-20 blur-3xl"
              style={{ background: s.cluster_id === 0 ? '#007BA7' : '#FF2D95' }}
            />
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className={s.cluster_id === 0 ? 'pill-historical' : 'pill-model'}>
                  Cluster {s.cluster_id}
                </span>
                <h2 className="mt-2 font-display text-xl font-bold text-white">{s.name}</h2>
              </div>
              <div className="text-right">
                <p className="font-display text-2xl font-bold text-white">{formatNumber(s.customer_count)}</p>
                <p className="text-xs text-slate-400">{s.customer_percentage}% of base</p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-300">{s.description}</p>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Avg Recency" value={`${s.avg_recency} d`} />
              <Stat label="Avg Frequency" value={String(s.avg_frequency)} />
              <Stat label="Avg Monetary" value={formatCurrency(s.avg_monetary)} />
              <Stat label="Avg Order Val" value={formatCurrency(s.avg_order_value)} />
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="glass-panel p-5">
          <h3 className="mb-3 font-display text-base font-semibold text-white">
            K-Means Silhouette &amp; Davies-Bouldin Sweep (K=2..7)
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.kmeans_k_sweep}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="k" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#0A0A0A', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12, fontSize: 12 }} />
                <Line type="monotone" dataKey="silhouette" stroke="#38BDF8" strokeWidth={2.5} name="Silhouette (higher better)" />
                <Line type="monotone" dataKey="davies_bouldin" stroke="#FF2D95" strokeWidth={2.5} name="Davies-Bouldin (lower better)" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel p-5">
          <h3 className="mb-3 font-display text-base font-semibold text-white">
            Segment Metric Comparison
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={segments}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#cbd5e1', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip contentStyle={{ background: '#0A0A0A', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="avg_monetary" name="Avg Monetary" fill="#007BA7" radius={[8, 8, 0, 0]} />
                <Bar dataKey="avg_order_value" name="Avg Order Value" fill="#FF2D95" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live Assignment Form + Cluster Scatter */}
      <div className="grid gap-5 lg:grid-cols-12">
        <form onSubmit={handleAssign} className="glass-panel space-y-4 p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <Layers className="h-4 w-4 text-[#38BDF8]" />
              Assign Customer Segment
            </h3>
            <span className="pill-model">log1p Freq/Mon/AOV</span>
          </div>
          {err && <ArtifactBanner error={err} />}
          <div className="grid grid-cols-2 gap-3">
            {(['Recency', 'Frequency', 'Monetary', 'Avg_Order_Value'] as const).map((k) => (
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
          <button type="submit" className="btn-primary w-full">
            <Play className="h-4 w-4" />
            Classify Segment
          </button>
          {assigned && (
            <div className="rounded-xl border border-[#007BA7]/40 bg-[#007BA7]/15 p-3 text-xs text-white">
              Cluster <strong>{assigned.kmeans_cluster}</strong> — {assigned.customer_segment}
            </div>
          )}
        </form>

        <div className="glass-panel p-5 lg:col-span-7">
          <h3 className="mb-3 font-display text-base font-semibold text-white">
            Cluster 0 Sample: Recency vs Monetary
          </h3>
          {activeClusterCustomers.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                  <XAxis type="number" dataKey="recency" name="Recency (d)" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                  <YAxis type="number" dataKey="monetary" name="Monetary" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                  <ZAxis type="number" dataKey="frequency" range={[30, 220]} />
                  <Tooltip contentStyle={{ background: '#0A0A0A', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12, fontSize: 12 }} />
                  <Scatter data={activeClusterCustomers} fill="#38BDF8" fillOpacity={0.7} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-white/15 px-4 text-center text-xs text-slate-400">
              Export <span className="mx-1 font-mono text-slate-200">final_customer_segments.csv</span> and{' '}
              <span className="mx-1 font-mono text-slate-200">customer_features_exploratory.csv</span> to render interactive cluster scatter plots.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-2.5">
    <p className="text-[10px] uppercase tracking-wider text-slate-400">{label}</p>
    <p className="mt-1 font-mono text-sm font-semibold text-white">{value}</p>
  </div>
);
