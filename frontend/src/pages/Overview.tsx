import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  AlertOctagon,
  DollarSign,
  Layers,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KpiCard } from '../components/KpiCard';
import { ArtifactBanner } from '../components/ArtifactBanner';
import { staggerContainer } from '../lib/motion';
import { formatCurrency, formatNumber } from '../lib/format';
import { api } from '../services/api';
import type { DashboardSummary } from '../types/api';

export const Overview: React.FC = () => {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .dashboardSummary()
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="glass-card h-32 animate-pulse" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <ArtifactBanner
        title="Backend Unreachable"
        note={error || 'Start the FastAPI backend on http://localhost:8000 to load executive analytics.'}
      />
    );
  }

  const segmentPie = data.segments.map((s) => ({
    name: s.name,
    value: s.customer_count,
    revenue: s.estimated_total_revenue || s.customer_count * s.avg_monetary,
  }));

  const PIE_COLORS = ['#007BA7', '#FF2D95'];

  return (
    <div className="space-y-6">
      {/* Source Attribution Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-slate-300">
          <span className="pill-historical">
            Source: {data.data_source === 'database_seeded_csv' ? 'Live Database (Exported CSV)' : 'Notebook Verified Outputs'}
          </span>
          <span>
            Historical dataset span: <strong className="text-white">Dec 2009 – Dec 2011</strong> · 90D churn cutoff:{' '}
            <strong className="text-white">2011-09-10</strong>
          </span>
        </div>
        {!data.has_live_customer_db && (
          <span className="text-[11px] text-[#FF6CB5]">
            Drop exported CSVs into data/ &amp; results/ to unlock live transaction charts
          </span>
        )}
      </div>

      {/* 6 Animated KPI Cards */}
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="show"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        <KpiCard
          label={data.kpis.total_customers.label}
          value={data.kpis.total_customers.value}
          subtitle={data.kpis.total_customers.subtitle}
          icon={Users}
          accent="cerulean"
          badgeType="historical"
        />
        <KpiCard
          label={data.kpis.total_revenue.label}
          value={data.kpis.total_revenue.value}
          subtitle={data.kpis.total_revenue.subtitle}
          icon={DollarSign}
          accent="cerulean"
          badgeType="historical"
          format={(v) => formatCurrency(v, true)}
        />
        <KpiCard
          label={data.kpis.average_order_value.label}
          value={data.kpis.average_order_value.value}
          subtitle={data.kpis.average_order_value.subtitle}
          icon={TrendingUp}
          accent="white"
          badgeType="historical"
          format={(v) => formatCurrency(v)}
        />
        <KpiCard
          label={data.kpis.high_risk_customers.label}
          value={data.kpis.high_risk_customers.value}
          subtitle={data.kpis.high_risk_customers.subtitle}
          icon={ShieldAlert}
          accent="rose"
          badgeType="historical_target"
        />
        <KpiCard
          label={data.kpis.active_customers.label}
          value={data.kpis.active_customers.value}
          subtitle={data.kpis.active_customers.subtitle}
          icon={Activity}
          accent="cerulean"
          badgeType="model_segment"
        />
        <KpiCard
          label={data.kpis.customer_segments.label}
          value={data.kpis.customer_segments.value}
          subtitle={data.kpis.customer_segments.subtitle}
          icon={Layers}
          accent="rose"
          badgeType="model_segment"
        />
      </motion.div>

      {/* Main Charts Row */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Monthly Revenue Trend */}
        <div className="glass-panel p-5 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Monthly Revenue Trend
              </h2>
              <p className="text-xs text-slate-400">
                Aggregated from cleaned positive transactions (`eda_monthly_revenue.csv`)
              </p>
            </div>
            <span className="pill-historical">Historical</span>
          </div>
          {data.monthly_revenue.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.monthly_revenue}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#007BA7" stopOpacity={0.55} />
                      <stop offset="100%" stopColor="#007BA7" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <YAxis
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#0A0A0A',
                      border: '1px solid rgba(255,255,255,0.14)',
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                    formatter={(v: number) => [formatCurrency(v), 'Revenue']}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#38BDF8"
                    strokeWidth={2.2}
                    fill="url(#revGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-72 flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-6 text-center">
              <p className="text-sm font-medium text-slate-200">
                Monthly trend awaiting `eda_monthly_revenue.csv`
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                Export `eda_monthly_revenue.csv` from Colab into `data/` and restart the backend to
                render the real 25-month revenue curve. No synthetic points are plotted.
              </p>
            </div>
          )}
        </div>

        {/* Segment Distribution Donut */}
        <div className="glass-panel p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Segment Distribution
              </h2>
              <p className="text-xs text-slate-400">K-Means (K=2) clusters</p>
            </div>
            <span className="pill-model">Model Output</span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={segmentPie}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={82}
                  paddingAngle={4}
                  stroke="rgba(10,10,10,0.8)"
                >
                  {segmentPie.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: '#0A0A0A',
                    border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            {data.segments.map((s, idx) => (
              <div
                key={s.cluster_id}
                className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  <span className="text-slate-200">{s.name}</span>
                </div>
                <span className="font-mono text-white">
                  {formatNumber(s.customer_count)} ({s.customer_percentage}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Second Row: Churn Distribution, Revenue by Segment, Anomaly & Highlights */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="glass-panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">
              90-Day Churn Proxy Split
            </h3>
            <span className="pill-historical">Target Label</span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.churn_distribution}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    background: '#0A0A0A',
                    border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                  <Cell fill="#FF2D95" />
                  <Cell fill="#007BA7" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">
              Est. Revenue by Segment
            </h3>
            <span className="pill-model">K-Means</span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={segmentPie} layout="vertical" margin={{ left: 10, right: 16 }}>
                <XAxis
                  type="number"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}M`}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  tick={{ fill: '#cbd5e1', fontSize: 10 }}
                />
                <Tooltip
                  contentStyle={{
                    background: '#0A0A0A',
                    border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [formatCurrency(v), 'Est. Revenue']}
                />
                <Bar dataKey="revenue" radius={[0, 8, 8, 0]}>
                  {segmentPie.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                Anomaly &amp; Model Highlights
              </h3>
              <AlertOctagon className="h-4.5 w-4.5 text-[#FF6CB5]" />
            </div>
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Flagged Behavioural Anomalies (Autoencoder)
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-[#FF6CB5]">
                  {formatNumber(data.anomaly_summary.anomaly_count)}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    of {formatNumber(data.anomaly_summary.total_evaluated)} (top 5%)
                  </span>
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                  <p className="text-slate-400">Best Churn ROC-AUC</p>
                  <p className="mt-1 font-mono text-base font-semibold text-sky-300">
                    {data.highlights.best_churn_roc_auc.toFixed(3)}
                  </p>
                  <p className="text-[10px] text-slate-500">{data.highlights.best_churn_model}</p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                  <p className="text-slate-400">90D Revenue R²</p>
                  <p className="mt-1 font-mono text-base font-semibold text-[#FF6CB5]">
                    {data.highlights.best_clv_r2.toFixed(3)}
                  </p>
                  <p className="text-[10px] text-slate-500">Two-Stage Proxy</p>
                </div>
              </div>
            </div>
          </div>
          <p className="mt-4 text-[11px] text-slate-400">
            Predicted 90-Day Revenue is a future revenue proxy, not true long-term CLV.
          </p>
        </div>
      </div>

      {/* Top Countries if loaded */}
      {data.top_countries.length > 0 && (
        <div className="glass-panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">
              Top 10 Countries by Historical Revenue
            </h3>
            <span className="pill-historical">Historical</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.top_countries}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="country" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  tickFormatter={(v) => `${(v / 1_000_000).toFixed(1)}M`}
                />
                <Tooltip
                  contentStyle={{
                    background: '#0A0A0A',
                    border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [formatCurrency(v), 'Revenue']}
                />
                <Bar dataKey="revenue" fill="#007BA7" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
