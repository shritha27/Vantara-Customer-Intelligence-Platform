import React from 'react';
import { AlertTriangle, FolderDown } from 'lucide-react';
import type { ApiErrorPayload } from '../types/api';

interface ArtifactBannerProps {
  title?: string;
  error?: ApiErrorPayload | null;
  missingFiles?: string[];
  note?: string;
}

export const ArtifactBanner: React.FC<ArtifactBannerProps> = ({
  title = 'Trained Artifact Required',
  error,
  missingFiles,
  note,
}) => {
  const files = error?.missing_files || missingFiles || [];
  return (
    <div className="rounded-2xl border border-[#FF2D95]/35 bg-[#FF2D95]/[0.07] p-4 backdrop-blur-xl">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FF2D95]/35 bg-[#FF2D95]/15 text-[#FF6CB5]">
          <AlertTriangle className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">{title}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            {error?.error || note || 'VANTARA never fabricates predictions or retrains models. Export the required Colab artifact(s) and restart the backend.'}
          </p>
          {files.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {files.map((f) => (
                <span
                  key={f}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0A0A]/70 px-2 py-1 font-mono text-[11px] text-sky-300"
                >
                  <FolderDown className="h-3 w-3 text-[#FF6CB5]" />
                  {f}
                </span>
              ))}
            </div>
          )}
          {error?.hint && (
            <p className="mt-2 text-[11px] text-slate-400">{error.hint}</p>
          )}
        </div>
      </div>
    </div>
  );
};
