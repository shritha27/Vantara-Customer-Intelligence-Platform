import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Search,
} from 'lucide-react';
import { CustomerDrawer } from '../components/CustomerDrawer';
import { ArtifactBanner } from '../components/ArtifactBanner';
import { downloadCsv, formatCurrency, formatNumber, formatPercent } from '../lib/format';
import { api } from '../services/api';
import type { CustomerDetail, CustomerRow } from '../types/api';

export const CustomerIntelligence: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [segment, setSegment] = useState('');
  const [churnFilter, setChurnFilter] = useState('');
  const [anomalyOnly, setAnomalyOnly] = useState(false);
  const [sortBy, setSortBy] = useState('monetary');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [hasDb, setHasDb] = useState(true);
  const [notice, setNotice] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [selected, setSelected] = useState<CustomerDetail | null>(null);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listCustomers({
        search: search.trim() || undefined,
        segment: segment || undefined,
        churn_target: churnFilter === '' ? undefined : Number(churnFilter),
        anomaly_only: anomalyOnly || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: 20,
      });
      setRows(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
      setHasDb(res.has_live_customer_db);
      setNotice(res.notice);
    } catch (e: any) {
      setNotice(e.message);
      setHasDb(false);
    } finally {
      setLoading(false);
    }
  }, [search, segment, churnFilter, anomalyOnly, sortBy, sortDir, page]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleSort = (col: string) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('desc');
    }
    setPage(1);
  };

  const openCustomer = async (id: number) => {
    setDrawerOpen(true);
    setDrawerLoading(true);
    setSelected(null);
    try {
      const detail = await api.getCustomer(id);
      setSelected(detail);
    } catch {
      setSelected(null);
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleExport = () => {
    downloadCsv(
      'vantara_customers_page.csv',
      rows.map((r) => ({ ...r }))
    );
  };

  return (
    <div className="space-y-5">
      {!hasDb && notice && (
        <ArtifactBanner
          title="Customer Database Awaiting Exported CSVs"
          note={notice}
          missingFiles={[
            'data/customer_features_exploratory.csv',
            'data/churn_model_dataset.csv',
            'data/clv_model_dataset.csv',
            'results/final_customer_segments.csv',
            'results/autoencoder_anomaly_results.csv',
          ]}
        />
      )}

      {/* Search & Filter Bar */}
      <div className="glass-panel p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search exact Customer ID (e.g. 12347)"
              className="glass-input !pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-slate-400" />
            <select
              value={segment}
              onChange={(e) => {
                setSegment(e.target.value);
                setPage(1);
              }}
              className="glass-input !w-auto min-w-[180px]"
            >
              <option value="" className="bg-[#0A0A0A]">All Segments</option>
              <option value="0" className="bg-[#0A0A0A]">High-Value Active Customers</option>
              <option value="1" className="bg-[#0A0A0A]">Low-Value At-Risk Customers</option>
            </select>

            <select
              value={churnFilter}
              onChange={(e) => {
                setChurnFilter(e.target.value);
                setPage(1);
              }}
              className="glass-input !w-auto min-w-[155px]"
            >
              <option value="" className="bg-[#0A0A0A]">All 90D Outcomes</option>
              <option value="1" className="bg-[#0A0A0A]">90D Churned (=1)</option>
              <option value="0" className="bg-[#0A0A0A]">90D Active (=0)</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-2 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={anomalyOnly}
                onChange={(e) => {
                  setAnomalyOnly(e.target.checked);
                  setPage(1);
                }}
                className="accent-[#FF2D95]"
              />
              Anomalies Only
            </label>

            <button
              onClick={handleExport}
              disabled={!rows.length}
              className="btn-ghost"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="glass-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] uppercase tracking-wider text-slate-400">
              <tr>
                {[
                  { key: 'customer_id', label: 'Customer ID' },
                  { key: 'recency', label: 'Recency' },
                  { key: 'frequency', label: 'Frequency' },
                  { key: 'monetary', label: 'Monetary' },
                  { key: 'avg_order_value', label: 'Avg Order Value' },
                  { key: 'unique_products', label: 'Unique Prod.' },
                ].map((col) => (
                  <th key={col.key} className="px-4 py-3.5">
                    <button
                      onClick={() => handleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      {col.label}
                      <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                ))}
                <th className="px-4 py-3.5">Customer Segment</th>
                <th className="px-4 py-3.5">Churn Prob.</th>
                <th className="px-4 py-3.5">Predicted 90D Rev.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading && (
                [...Array(6)].map((_, i) => (
                  <tr key={i}>
                    <td colSpan={9} className="px-4 py-4">
                      <div className="h-4 animate-pulse rounded bg-white/[0.05]" />
                    </td>
                  </tr>
                ))
              )}

              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-14 text-center text-sm text-slate-400">
                    {hasDb
                      ? 'No customers match the active filters.'
                      : 'No customer records are loaded in PostgreSQL/SQLite yet. Export CSVs from Colab to populate this explorer.'}
                  </td>
                </tr>
              )}

              {!loading &&
                rows.map((r) => (
                  <tr
                    key={r.customer_id}
                    onClick={() => openCustomer(r.customer_id)}
                    className="cursor-pointer transition-colors hover:bg-white/[0.05]"
                  >
                    <td className="px-4 py-3 font-mono font-medium text-sky-300">
                      #{r.customer_id}
                    </td>
                    <td className="px-4 py-3 text-slate-200">{r.recency} d</td>
                    <td className="px-4 py-3 text-slate-200">{r.frequency}</td>
                    <td className="px-4 py-3 font-medium text-white">{formatCurrency(r.monetary)}</td>
                    <td className="px-4 py-3 text-slate-200">{formatCurrency(r.avg_order_value)}</td>
                    <td className="px-4 py-3 text-slate-300">{formatNumber(r.unique_products)}</td>
                    <td className="px-4 py-3">
                      {r.customer_segment ? (
                        <span className={r.kmeans_cluster === 0 ? 'pill-historical' : 'pill-model'}>
                          {r.customer_segment}
                        </span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-200">
                      {r.churn_probability !== null ? (
                        <span
                          className={
                            r.churn_probability >= 0.65
                              ? 'text-[#FF6CB5]'
                              : r.churn_probability >= 0.35
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                          }
                        >
                          {formatPercent(r.churn_probability)}
                        </span>
                      ) : (
                        <span className="text-slate-500">N/A</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-sky-300">
                      {r.predicted_revenue_90d !== null ? formatCurrency(r.predicted_revenue_90d) : <span className="text-slate-500">N/A</span>}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-white/[0.08] px-4 py-3 text-xs text-slate-400">
          <span>
            Showing {rows.length} of {formatNumber(total)} customers
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-ghost !px-2.5 !py-1.5"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-mono text-slate-200">
              {page} / {Math.max(1, totalPages)}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="btn-ghost !px-2.5 !py-1.5"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <CustomerDrawer
        open={drawerOpen}
        loading={drawerLoading}
        customer={selected}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
};
