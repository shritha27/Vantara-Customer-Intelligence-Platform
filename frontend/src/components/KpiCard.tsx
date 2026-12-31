import React, { useEffect, useState } from 'react';
import { motion, useSpring } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { staggerItem } from '../lib/motion';

interface KpiCardProps {
  label: string;
  value: number;
  subtitle?: string;
  icon: LucideIcon;
  accent?: 'cerulean' | 'rose' | 'white';
  badgeType?: 'historical' | 'model_segment' | 'historical_target';
  format?: (val: number) => string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  subtitle,
  icon: Icon,
  accent = 'cerulean',
  badgeType = 'historical',
  format = (v) => Math.round(v).toLocaleString('en-US'),
}) => {
  const spring = useSpring(0, { stiffness: 75, damping: 20, mass: 0.8 });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    spring.set(value);
    const unsub = spring.on('change', (latest) => setDisplay(latest));
    return () => unsub();
  }, [value, spring]);

  const accentBorder =
    accent === 'rose'
      ? 'hover:border-[#FF2D95]/45'
      : accent === 'cerulean'
      ? 'hover:border-[#007BA7]/55'
      : 'hover:border-white/25';

  const iconBg =
    accent === 'rose'
      ? 'bg-[#FF2D95]/15 text-[#FF6CB5] border-[#FF2D95]/30'
      : accent === 'cerulean'
      ? 'bg-[#007BA7]/20 text-[#38BDF8] border-[#007BA7]/35'
      : 'bg-white/10 text-slate-200 border-white/15';

  return (
    <motion.div
      variants={staggerItem}
      whileHover={{ y: -3 }}
      className={`glass-card group relative overflow-hidden p-5 ${accentBorder}`}
    >
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-20 blur-2xl transition-opacity duration-300 group-hover:opacity-40"
        style={{
          background: accent === 'rose' ? '#FF2D95' : '#007BA7',
        }}
      />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-400">
            {label}
          </p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-white lg:text-3xl">
            {format(display)}
          </p>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${iconBg}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {subtitle && <p className="text-xs text-slate-400/90 leading-snug">{subtitle}</p>}
        <span className={badgeType === 'model_segment' ? 'pill-model' : 'pill-historical'}>
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              badgeType === 'model_segment' ? 'bg-[#FF2D95]' : 'bg-[#38BDF8]'
            }`}
          />
          {badgeType === 'model_segment'
            ? 'Model Output'
            : badgeType === 'historical_target'
            ? '90D Proxy Label'
            : 'Historical Data'}
        </span>
      </div>
    </motion.div>
  );
};
