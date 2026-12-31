import React, { useState } from 'react';
import { CheckCircle2, Download, Upload, XCircle } from 'lucide-react';
import { ArtifactBanner } from '../components/ArtifactBanner';
import { downloadCsv } from '../lib/format';
import { api, VantaraApiError } from '../services/api';
import type { ApiErrorPayload } from '../types/api';

export const DataExplorer: React.FC = () => {
  const [profile, setProfile] = useState<any>(null);
  const [filterText, setFilterText] = useState('');
  const [err, setErr] = useState<ApiErrorPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setErr(null);
    setProfile(null);
    try {
      const res = await api.profileCsv(file);
      setProfile(res);
    } catch (error) {
      if (error instanceof VantaraApiError) setErr(error.payload);
      else setErr({ error: 'Unable to profile CSV file.' });
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const filteredPreview = (profile?.preview || []).filter((row: Record<string, unknown>) =>
    !filterText
      ? true
      : Object.values(row).some((v) =>
          String(v).toLowerCase().includes(filterText.toLowerCase())
        )
  );

  return (
    <div className="space-y-6">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Interactive Dataset Explorer</h2>
          <p className="mt-1 text-xs text-slate-400">
            Upload any CSV (max 10 MB) to inspect columns, types, missing values, descriptive statistics, and ML model compatibility.
          </p>
        </div>
        <label className="btn-primary cursor-pointer">
          <Upload className="h-4 w-4" />
          {loading ? 'Profiling...' : 'Upload CSV File'}
          <input type="file" accept=".csv" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {err && <ArtifactBanner title="CSV Validation Issue" error={err} />}

      {!profile && !err && (
        <div className="glass-panel flex h-64 flex-col items-center justify-center p-6 text-center">
          <Upload className="h-8 w-8 text-sky-400/70" />
          <p className="mt-3 text-sm font-medium text-white">No dataset uploaded yet</p>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            Arbitrary CSVs are validated explicitly against VANTARA’s trained model feature schemas
            and are never silently coerced or assumed compatible.
          </p>
        </div>
      )}

      {profile && (
        <>
          {/* Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="glass-card p-4">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">File</p>
              <p className="mt-1 truncate font-mono text-sm font-semibold text-white">{profile.filename}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Rows</p>
              <p className="mt-1 font-display text-2xl font-bold text-sky-300">{profile.rows.toLocaleString()}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Columns</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">{profile.columns.length}</p>
            </div>
          </div>

          {/* Model Compatibility Matrix */}
          <div className="glass-panel p-5">
            <h3 className="mb-3 font-display text-base font-semibold text-white">
              ML Model Feature Compatibility
            </h3>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              {Object.entries(profile.model_compatibility).map(([name, info]: [string, any]) => (
                <div
                  key={name}
                  className={`rounded-xl border p-3.5 text-xs ${
                    info.compatible
                      ? 'border-emerald-500/35 bg-emerald-500/10'
                      : 'border-[#FF2D95]/30 bg-[#FF2D95]/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-white">
                    {info.compatible ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 text-[#FF6CB5]" />
                    )}
                    {name.replace(/_/g, ' ')}
                  </div>
                  {info.missing.length > 0 ? (
                    <p className="mt-1.5 font-mono text-[10px] text-[#FF99CC]">
                      Missing: {info.missing.join(', ')}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[10px] text-emerald-300">All required features present</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Schema & Missing Values */}
          <div className="glass-panel p-5">
            <h3 className="mb-3 font-display text-base font-semibold text-white">Columns, Types &amp; Missing Values</h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              {profile.columns.map((c: string) => (
                <div key={c} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-slate-200">{c}</p>
                    <p className="text-[10px] text-slate-500">{profile.dtypes[c]}</p>
                  </div>
                  <span className={`font-mono text-[11px] ${profile.missing_values[c] > 0 ? 'text-[#FF6CB5]' : 'text-emerald-400'}`}>
                    {profile.missing_values[c]} null
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Preview Table */}
          <div className="glass-panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] p-4">
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter preview rows..."
                className="glass-input !w-64"
              />
              <button
                onClick={() => downloadCsv(`filtered_${profile.filename}`, filteredPreview)}
                className="btn-ghost"
              >
                <Download className="h-4 w-4" />
                Download Filtered Preview
              </button>
            </div>
            <div className="max-h-96 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#0A0A0A]/90 uppercase text-slate-400">
                  <tr>
                    {profile.columns.map((c: string) => (
                      <th key={c} className="whitespace-nowrap px-3 py-2.5">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filteredPreview.map((row: Record<string, unknown>, i: number) => (
                    <tr key={i} className="hover:bg-white/[0.04]">
                      {profile.columns.map((c: string) => (
                        <td key={c} className="whitespace-nowrap px-3 py-2 font-mono text-slate-300">
                          {String(row[c] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
