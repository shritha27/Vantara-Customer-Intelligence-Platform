import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertOctagon,
  Package,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell,
} from 'recharts';
import { drawerSpring } from '../lib/motion';
import { formatCurrency, formatNumber, formatPercent } from '../lib/format';
import type { CustomerDetail } from '../types/api';

interface CustomerDrawerProps {
  customer: CustomerDetail | null;
  loading: boolean;
  open: boolean;
  onClose: () => void;
}

export const CustomerDrawer: React.FC<CustomerDrawerProps> = ({
  customer,
  loading,
  open,
  onClose,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '100%', opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.6 }}
            transition={drawerSpring}
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-xl flex-col border-l border-white/[0.12] bg-[#0A0A0A]/85 shadow-2xl backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-sky-300/80">
                  Customer Intelligence Profile
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-white">
                  {customer ? `Customer #${customer.customer_id}` : 'Loading profile...'}
                </h2>
              </div>
              <button onClick={onClose} className="btn-ghost !p-2" aria-label="Close drawer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {loading && (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="h-16 animate-pulse rounded-xl bg-white/[0.05]" />
                  ))}
                </div>
              )}

              {!loading && customer && (
                <>
                  {/* Segment & Anomaly Badges */}
                  <div className="flex flex-wrap gap-2">
                    {customer.segment && (
                      <span
                        className={
                          customer.segment.kmeans_cluster === 0
                            ? 'pill-historical'
                            : 'pill-model'
                        }
                      >
                        {customer.segment.customer_segment}
                      </span>
                    )}
                    {customer.anomaly && (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          customer.anomaly.anomaly_flag
                            ? 'border-[#FF2D95]/50 bg-[#FF2D95]/20 text-[#FF99CC]'
                            : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        <AlertOctagon className="h-3 w-3" />
                        {customer.anomaly.anomaly_flag ? 'Anomalous Pattern' : 'Normal Behaviour'}
                        {' · MSE '}
                        {customer.anomaly.reconstruction_error.toFixed(4)}
                      </span>
                    )}
                  </div>

                  {/* RFM Metrics */}
                  <div className="grid grid-cols-2 gap-3">
                    <MetricTile label="Recency" value={`${formatNumber(customer.features.recency, 0)} days`} />
                    <MetricTile label="Frequency" value={`${formatNumber(customer.features.frequency, 0)} orders`} />
                    <MetricTile label="Monetary Value" value={formatCurrency(customer.features.monetary)} />
                    <MetricTile label="Avg Order Value" value={formatCurrency(customer.features.avg_order_value)} />
                    <MetricTile label="Unique Products" value={formatNumber(customer.features.unique_products, 0)} />
                    <MetricTile label="Engagement Score" value={`${formatNumber(customer.features.engagement_score, 1)} / 100`} />
                  </div>

                  {/* Model Predictions */}
                  <div className="glass-card p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                        <TrendingUp className="h-4 w-4 text-[#FF6CB5]" />
                        Model Predictions (90-Day Proxy)
                      </h3>
                      <span className="pill-model">Live Inference</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                        <p className="text-slate-400">Churn Probability</p>
                        <p className="mt-1 font-display text-lg font-bold text-white">
                          {customer.predictions.churn_probability !== null
                            ? formatPercent(customer.predictions.churn_probability)
                            : 'Model Missing'}
                        </p>
                        {customer.predictions.risk_category && (
                          <p className="mt-0.5 text-[11px] text-[#FF99CC]">
                            {customer.predictions.risk_category}
                          </p>
                        )}
                      </div>
                      <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                        <p className="text-slate-400">Predicted 90-Day Revenue</p>
                        <p className="mt-1 font-display text-lg font-bold text-sky-300">
                          {customer.predictions.predicted_revenue_90d !== null
                            ? formatCurrency(customer.predictions.predicted_revenue_90d)
                            : 'Model Missing'}
                        </p>
                        {customer.predictions.purchase_probability !== null && (
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            P(Buy): {formatPercent(customer.predictions.purchase_probability)}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 12-Month Order Sequence */}
                  {customer.monthly_sequence.length > 0 && (
                    <div className="glass-card p-4">
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                        <Activity className="h-4 w-4 text-[#38BDF8]" />
                        12-Month Purchase Sequence (Raw Invoice Count)
                      </h3>
                      <div className="h-40 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={customer.monthly_sequence}>
                            <XAxis
                              dataKey="month"
                              tick={{ fill: '#94a3b8', fontSize: 10 }}
                              tickFormatter={(v) => String(v).slice(2)}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis hide />
                            <Tooltip
                              contentStyle={{
                                background: '#0A0A0A',
                                border: '1px solid rgba(255,255,255,0.14)',
                                borderRadius: 12,
                                fontSize: 12,
                              }}
                            />
                            <Bar dataKey="invoice_count" fill="#007BA7" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {/* Local SHAP Explanation */}
                  {customer.predictions.shap_explanation &&
                    customer.predictions.shap_explanation.length > 0 && (
                      <div className="glass-card p-4">
                        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                          <Sparkles className="h-4 w-4 text-[#FF6CB5]" />
                          SHAP Churn Drivers (XGBoost)
                        </h3>
                        <div className="h-48 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={customer.predictions.shap_explanation}
                              layout="vertical"
                              margin={{ left: 10, right: 16 }}
                            >
                              <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                              <YAxis
                                type="category"
                                dataKey="feature"
                                width={115}
                                tick={{ fill: '#cbd5e1', fontSize: 11 }}
                              />
                              <Tooltip
                                contentStyle={{
                                  background: '#0A0A0A',
                                  border: '1px solid rgba(255,255,255,0.14)',
                                  borderRadius: 12,
                                  fontSize: 12,
                                }}
                              />
                              <Bar dataKey="shap_value" radius={[4, 4, 4, 4]}>
                                {customer.predictions.shap_explanation.map((entry, idx) => (
                                  <Cell
                                    key={idx}
                                    fill={entry.shap_value >= 0 ? '#FF2D95' : '#007BA7'}
                                  />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}

                  {/* Additional Behaviour Stats */}
                  <div className="glass-card p-4">
                    <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                      <Package className="h-4 w-4 text-sky-300" />
                      Behavioural Attributes
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
                      <div className="flex justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                        <span className="text-slate-400">Return Rate</span>
                        <span className="font-mono">{formatPercent(customer.features.return_rate)}</span>
                      </div>
                      <div className="flex justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                        <span className="text-slate-400">Seasonality</span>
                        <span className="font-mono">{formatNumber(customer.features.seasonal_concentration, 2)}</span>
                      </div>
                      <div className="flex justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                        <span className="text-slate-400">Avg Gap (d)</span>
                        <span className="font-mono">{formatNumber(customer.features.avg_days_between_purchases, 1)}</span>
                      </div>
                      <div className="flex justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                        <span className="text-slate-400">Basket Size</span>
                        <span className="font-mono">{formatNumber(customer.features.avg_basket_size, 1)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Planned Future Enhancement */}
                  <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-3.5 text-xs text-slate-400">
                    <span className="font-semibold text-slate-200">Personalized Product Recommendations:</span>{' '}
                    Planned future enhancement. No recommendation model is implemented in Vantara_Final.ipynb.
                  </div>
                </>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};

const MetricTile: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-xl border border-white/[0.08] bg-white/[0.035] p-3">
    <p className="text-[11px] uppercase tracking-wider text-slate-400">{label}</p>
    <p className="mt-1 font-display text-base font-semibold text-white">{value}</p>
  </div>
);
