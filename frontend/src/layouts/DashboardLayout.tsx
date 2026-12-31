import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertOctagon,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Database,
  LayoutDashboard,
  Menu,
  Search,
  Settings,
  ShieldAlert,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { VantaraLogo } from '../components/VantaraLogo';
import { navPillSpring, pageVariants } from '../lib/motion';
import { api } from '../services/api';
import type { HealthResponse } from '../types/api';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/customers', label: 'Customer Intelligence', icon: Users },
  { to: '/dashboard/churn', label: 'Churn Prediction', icon: ShieldAlert },
  { to: '/dashboard/revenue', label: 'Revenue Intelligence', icon: TrendingUp },
  { to: '/dashboard/segments', label: 'Customer Segmentation', icon: BarChart3 },
  { to: '/dashboard/anomalies', label: 'Anomaly Detection', icon: AlertOctagon },
  { to: '/dashboard/models', label: 'Model Performance', icon: BarChart3 },
  { to: '/dashboard/data', label: 'Data Explorer', icon: Database },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings },
];

export const DashboardLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
  }, []);

  const currentTitle =
    NAV_ITEMS.find((n) =>
      n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)
    )?.label || 'Overview';

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    navigate(`/dashboard/customers?search=${encodeURIComponent(q)}`);
    setGlobalSearch('');
  };

  const SidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-4">
        <Link to="/" className="overflow-hidden">
          <VantaraLogo compact={!isMobile && collapsed} />
        </Link>
        {isMobile ? (
          <button
            onClick={() => setMobileOpen(false)}
            className="btn-ghost !p-1.5"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.1] lg:flex"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.end
            ? location.pathname === item.to
            : location.pathname.startsWith(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => isMobile && setMobileOpen(false)}
              className="group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
            >
              {active && (
                <motion.div
                  layoutId={isMobile ? 'mobile-nav-pill' : 'sidebar-nav-pill'}
                  transition={navPillSpring}
                  className="absolute inset-0 rounded-xl border border-[#007BA7]/45 bg-gradient-to-r from-[#007BA7]/25 via-[#007BA7]/15 to-[#FF2D95]/15 shadow-cerulean"
                />
              )}
              <Icon
                className={`relative z-10 h-4 w-4 shrink-0 transition-colors ${
                  active ? 'text-[#38BDF8]' : 'text-slate-400 group-hover:text-white'
                }`}
              />
              {(!collapsed || isMobile) && (
                <span
                  className={`relative z-10 truncate transition-colors ${
                    active ? 'text-white' : 'text-slate-300 group-hover:text-white'
                  }`}
                >
                  {item.label}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom status indicator */}
      <div className="border-t border-white/[0.08] p-3">
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                health?.status === 'ok' ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-[#FF2D95] shadow-[0_0_8px_#FF2D95]'
              }`}
            />
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium text-white">
                  {health ? (health.status === 'ok' ? 'API Connected' : 'API Degraded') : 'API Offline'}
                </p>
                <p className="truncate text-[10px] text-slate-400">
                  {health
                    ? `${health.missing_artifact_count} artifact(s) awaiting export`
                    : 'Start FastAPI on :8000'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative z-10 flex min-h-screen w-full">
      {/* Desktop Sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-r border-white/[0.08] bg-[#0A0A0A]/55 backdrop-blur-xl transition-all duration-300 lg:block ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {SidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 36 }}
              className="fixed inset-y-0 left-0 z-50 w-64 border-r border-white/[0.1] bg-[#0A0A0A]/90 backdrop-blur-2xl lg:hidden"
            >
              {SidebarContent(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#0A0A0A]/55 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="btn-ghost !p-2 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold tracking-tight text-white">
                {currentTitle}
              </h1>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                VANTARA Enterprise Analytics · Online Retail II
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <form onSubmit={handleGlobalSearch} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Jump to Customer ID..."
                className="w-56 rounded-xl border border-white/[0.10] bg-white/[0.04] py-1.5 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 outline-none transition focus:border-[#007BA7] focus:ring-2 focus:ring-[#007BA7]/25"
              />
            </form>

            <div className="relative">
              <button
                onClick={() => setShowNotifs((s) => !s)}
                className="btn-ghost relative !p-2"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {health && health.missing_artifact_count > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#FF2D95]" />
                )}
              </button>
              <AnimatePresence>
                {showNotifs && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    className="glass-panel absolute right-0 mt-2 w-80 p-4"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      System Status
                    </p>
                    <div className="mt-3 space-y-2 text-xs text-slate-300">
                      <p>
                        Database:{' '}
                        <span className="font-mono text-sky-300">
                          {health?.database.dialect || 'unknown'}
                        </span>
                      </p>
                      <p>
                        Missing ML Artifacts:{' '}
                        <span className="font-mono text-[#FF6CB5]">
                          {health?.missing_artifact_count ?? '—'}
                        </span>
                      </p>
                      <Link
                        to="/dashboard/settings"
                        onClick={() => setShowNotifs(false)}
                        className="mt-2 inline-block text-sky-300 underline-offset-2 hover:underline"
                      >
                        Inspect artifact registry →
                      </Link>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5">
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-[#007BA7] to-[#FF2D95] text-[10px] font-bold text-white">
                VA
              </div>
              <span className="hidden text-xs font-medium text-slate-200 sm:inline">
                Analyst
              </span>
            </div>
          </div>
        </header>

        {/* Page Outlet with smooth transition */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="mx-auto max-w-[1440px]"
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};
