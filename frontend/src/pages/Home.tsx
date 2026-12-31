import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertOctagon,
  ArrowRight,
  BarChart3,
  Cpu,
  Database,
  Layers,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { VantaraLogo } from '../components/VantaraLogo';
import { staggerContainer, staggerItem, VANTARA_EASE } from '../lib/motion';

const BENCHMARKS = [
  { label: 'XGBoost Churn ROC-AUC', value: '0.804', sub: 'Recall 0.809 · n=1,057 test', accent: 'text-sky-300' },
  { label: 'Two-Stage 90D Revenue R²', value: '0.611', sub: 'MAE 437.43 · Corrected split', accent: 'text-[#FF6CB5]' },
  { label: 'K-Means Silhouette (K=2)', value: '0.352', sub: 'DB 1.079 · 5,878 customers', accent: 'text-white' },
  { label: 'Cleaned Transactions', value: '779,425', sub: 'Online Retail II (2009–2011)', accent: 'text-sky-300' },
];

const CAPABILITIES = [
  {
    icon: ShieldAlert,
    title: 'Churn Prediction',
    desc: 'XGBoost classifier scoring the 90-day no-purchase churn proxy with configurable risk tiers and SHAP local explanations.',
    accent: 'rose',
  },
  {
    icon: TrendingUp,
    title: '90-Day Revenue Proxy',
    desc: 'Two-stage pipeline combining Logistic Regression purchase probability with log-transformed Huber Gradient Boosting spend.',
    accent: 'cerulean',
  },
  {
    icon: Layers,
    title: 'K-Means Segmentation',
    desc: 'Separates High-Value Active Customers from Low-Value At-Risk Customers using exact log1p scaling from the notebook.',
    accent: 'cerulean',
  },
  {
    icon: AlertOctagon,
    title: 'Autoencoder Anomalies',
    desc: 'Deep reconstruction-error model (7→5→3→5→7) flagging the top 5% unusual purchasing & return profiles.',
    accent: 'rose',
  },
  {
    icon: BarChart3,
    title: 'Model Performance Suite',
    desc: 'Side-by-side comparison across 8 churn models (incl. ANN & LSTM), 6 CLV experiments, and K-Means vs GMM/DBSCAN.',
    accent: 'cerulean',
  },
  {
    icon: Database,
    title: 'Data Explorer',
    desc: 'Upload CSVs for instant schema inspection, missing-value audits, descriptive stats, and strict ML compatibility checks.',
    accent: 'white',
  },
];

const WORKFLOW = [
  {
    step: '01',
    title: 'Ingest',
    desc: 'Import exported Online Retail II features, scalers, and trained .pkl/.keras artifacts — zero retraining or fabrication.',
  },
  {
    step: '02',
    title: 'Score',
    desc: 'FastAPI serves deterministic churn probabilities, two-stage 90-day revenue proxies, segments, and anomaly MSE scores.',
  },
  {
    step: '03',
    title: 'Act',
    desc: 'Explore customers via spring slide-over drawers, SHAP driver charts, CSV batch scoring, and retention risk tiers.',
  },
];

export const Home: React.FC = () => {
  return (
    <div className="relative z-10 min-h-screen">
      {/* Sticky Glass Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0A0A0A]/55 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <VantaraLogo />
          <nav className="hidden items-center gap-8 text-sm text-slate-300 md:flex">
            <a href="#benchmarks" className="transition hover:text-white">
              Benchmarks
            </a>
            <a href="#capabilities" className="transition hover:text-white">
              Capabilities
            </a>
            <a href="#architecture" className="transition hover:text-white">
              Architecture
            </a>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/dashboard/models" className="btn-ghost hidden sm:inline-flex">
              Model Lab
            </Link>
            <Link to="/dashboard" className="btn-primary">
              Launch Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: VANTARA_EASE }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#007BA7]/40 bg-[#007BA7]/15 px-3.5 py-1 text-xs font-medium text-sky-300 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-[#FF6CB5]" />
              Powered by Vantara_Final.ipynb · Online Retail II
            </div>

            <h1 className="mt-6 font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Customer intelligence,{' '}
              <span className="bg-gradient-to-r from-[#38BDF8] via-[#007BA7] to-[#FF2D95] bg-clip-text text-transparent">
                engineered for precision.
              </span>
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Predict 90-day churn risk, estimate expected future revenue with a corrected
              two-stage pipeline, isolate high-value customer segments, and surface behavioural
              anomalies — all connected to your real FastAPI ML backend.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link to="/dashboard" className="btn-primary !px-6 !py-3 !text-sm">
                Launch Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/dashboard/models" className="btn-ghost !px-6 !py-3 !text-sm">
                Inspect Verified Metrics
              </Link>
            </div>
          </motion.div>

          {/* Floating Live Preview Glass Card */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.12, ease: VANTARA_EASE }}
            className="lg:col-span-5"
          >
            <div className="glass-panel relative overflow-hidden p-6">
              <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#FF2D95]/20 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-[#007BA7]/25 blur-3xl" />
              <div className="relative flex items-center justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400">
                    Notebook Snapshot
                  </p>
                  <p className="mt-0.5 font-display text-lg font-bold text-white">
                    Production Pipeline Status
                  </p>
                </div>
                <Cpu className="h-5 w-5 text-[#38BDF8]" />
              </div>

              <div className="relative mt-5 space-y-3">
                {[
                  { name: 'Churn Classifier', detail: 'XGBoost · 6 point-in-time features', metric: '0.804 AUC', color: 'text-sky-300' },
                  { name: '90D Revenue Proxy', detail: 'LR Stage 1 × GBR Huber Stage 2', metric: '0.611 R²', color: 'text-[#FF6CB5]' },
                  { name: 'Segmentation', detail: 'K-Means (K=2) · log1p RFM', metric: '0.352 Sil', color: 'text-white' },
                  { name: 'Anomaly Detector', detail: 'Autoencoder · 95th pct threshold', metric: '294 flagged', color: 'text-[#FF6CB5]' },
                ].map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">{row.name}</p>
                      <p className="text-[11px] text-slate-400">{row.detail}</p>
                    </div>
                    <span className={`font-mono text-xs font-semibold ${row.color}`}>
                      {row.metric}
                    </span>
                  </div>
                ))}
              </div>
              <p className="relative mt-4 text-[11px] text-slate-400">
                Metrics sourced verbatim from <span className="font-mono text-slate-200">Vantara_Final.ipynb</span>.
                Live scoring activates as exported artifacts are loaded.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Benchmark Strip */}
      <section id="benchmarks" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.25 }}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {BENCHMARKS.map((b) => (
            <motion.div key={b.label} variants={staggerItem} className="glass-card p-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-400">
                {b.label}
              </p>
              <p className={`mt-2 font-display text-3xl font-bold ${b.accent}`}>{b.value}</p>
              <p className="mt-1 text-xs text-slate-400">{b.sub}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* 6-Card Capabilities Bento Grid */}
      <section id="capabilities" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#FF6CB5]">
            Core Capabilities
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
            Every ML module from notebook to enterprise interface.
          </h2>
        </div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.15 }}
          className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3"
        >
          {CAPABILITIES.map((c) => {
            const Icon = c.icon;
            return (
              <motion.div
                key={c.title}
                variants={staggerItem}
                whileHover={{ y: -4 }}
                className="glass-card p-6"
              >
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
                    c.accent === 'rose'
                      ? 'border-[#FF2D95]/35 bg-[#FF2D95]/15 text-[#FF6CB5]'
                      : c.accent === 'cerulean'
                      ? 'border-[#007BA7]/35 bg-[#007BA7]/20 text-[#38BDF8]'
                      : 'border-white/15 bg-white/10 text-slate-100'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-lg font-semibold text-white">
                  {c.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{c.desc}</p>
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      {/* 3-Step Architecture Workflow */}
      <section id="architecture" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="glass-panel p-8 lg:p-10">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-300">
              Platform Workflow
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-white">
              Ingest → Score → Act
            </h2>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {WORKFLOW.map((w) => (
              <div
                key={w.step}
                className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6"
              >
                <span className="font-mono text-xs font-semibold text-[#FF6CB5]">
                  STEP {w.step}
                </span>
                <h3 className="mt-2 font-display text-xl font-bold text-white">
                  {w.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-12 border-t border-white/[0.08] bg-[#0A0A0A]/60 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-slate-400 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="font-semibold text-slate-200">
              VANTARA — AI-Powered Customer Intelligence Platform
            </p>
            <p className="mt-1">
              Built on <span className="font-mono text-slate-300">Vantara_Final.ipynb</span>.
              Predicted 90-Day Revenue represents a 90-day future revenue proxy, not lifetime CLV.
            </p>
          </div>
          <p className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] text-slate-300">
            Roadmap: Personalized Product Recommendations (Planned · Not Implemented)
          </p>
        </div>
      </footer>
    </div>
  );
};
