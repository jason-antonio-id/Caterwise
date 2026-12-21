import React from 'react';
import {
  BarChart3,
  CalendarPlus,
  Check,
  ClipboardCheck,
  Database,
  FlaskConical,
  LayoutDashboard,
  Monitor,
  Moon,
  Sparkles,
  Store,
  Sun,
  UtensilsCrossed,
} from 'lucide-react';
import {motion} from 'motion/react';
import {AppPageId, BusinessMode, ThemeMode} from '../types/ui';
import {LogoMark} from './LogoMark';

export interface StepProgressMap {
  ringkasan: boolean;
  'data-historis': boolean;
  'event-baru': boolean;
  rekomendasi: boolean;
  'catat-aktual': boolean;
  laporan: boolean;
  'evaluasi-model': boolean;
}

interface NavbarProps {
  activePage: AppPageId;
  onNavigate: (page: AppPageId) => void;
  completedSteps: StepProgressMap;
  businessMode: BusinessMode;
  onChangeBusinessMode: (mode: BusinessMode) => void;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
}

function getNavItems(mode: BusinessMode): {
  id: AppPageId;
  step: number;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{className?: string}>;
}[] {
  const isDaily = mode === 'daily';
  return [
    {
      id: 'ringkasan',
      step: 0,
      label: 'Ringkasan',
      mobileLabel: 'Ringkas',
      icon: LayoutDashboard,
    },
    {
      id: 'data-historis',
      step: 1,
      label: 'Data Historis',
      mobileLabel: 'Data',
      icon: Database,
    },
    {
      id: 'event-baru',
      step: 2,
      label: isDaily ? 'Rencana Hari Ini' : 'Event Baru',
      mobileLabel: isDaily ? 'Rencana' : 'Event',
      icon: CalendarPlus,
    },
    {
      id: 'rekomendasi',
      step: 3,
      label: 'Rekomendasi',
      mobileLabel: 'Saran',
      icon: Sparkles,
    },
    {
      id: 'catat-aktual',
      step: 4,
      label: isDaily ? 'Catat Hasil Hari Ini' : 'Catat Hasil Aktual',
      mobileLabel: isDaily ? 'Hasil' : 'Aktual',
      icon: ClipboardCheck,
    },
    {
      id: 'laporan',
      step: 5,
      label: 'Laporan',
      mobileLabel: 'Laporan',
      icon: BarChart3,
    },
    {
      id: 'evaluasi-model',
      step: 6,
      label: 'Evaluasi Model',
      mobileLabel: 'Evaluasi',
      icon: FlaskConical,
    },
  ];
}

const THEME_OPTIONS: {
  mode: ThemeMode;
  label: string;
  icon: React.ComponentType<{className?: string}>;
}[] = [
  {mode: 'light', label: 'Mode Terang', icon: Sun},
  {mode: 'dark', label: 'Mode Gelap', icon: Moon},
  {mode: 'system', label: 'Ikuti Sistem', icon: Monitor},
];

const MODE_OPTIONS: {
  mode: BusinessMode;
  label: string;
  hint: string;
  icon: React.ComponentType<{className?: string}>;
}[] = [
  {
    mode: 'event',
    label: 'Katering Event',
    hint: 'Wedding, corporate, ulang tahun',
    icon: UtensilsCrossed,
  },
  {
    mode: 'daily',
    label: 'Usaha Makanan Harian',
    hint: 'Warteg, kantin, outlet harian',
    icon: Store,
  },
];

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  onNavigate,
  completedSteps,
  businessMode,
  onChangeBusinessMode,
  themeMode,
  onChangeTheme,
}) => {
  const navItems = getNavItems(businessMode);

  return (
    <>
      <header className="no-print sticky top-0 z-30 bg-[var(--surface-glass)] backdrop-blur-md border-b border-border transition-colors duration-200">
        {/* Top Row: Brand, Jenis Usaha Segmented Switcher, Theme Toggle */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand Zone */}
          <button
            type="button"
            onClick={() => onNavigate('ringkasan')}
            className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-primary-ink whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg p-1 -ml-1"
          >
            <LogoMark size={28} />
            <span>CaterWise</span>
          </button>

          {/* Jenis Usaha Switcher (Segmented Control) */}
          <div className="order-3 lg:order-2 w-full lg:w-auto flex items-center justify-center lg:justify-start gap-2">
            <span className="hidden sm:inline text-xs font-semibold text-ink-muted whitespace-nowrap">
              Jenis Usaha:
            </span>
            <div
              role="group"
              aria-label="Jenis Usaha"
              className="grid grid-cols-2 lg:inline-flex w-full sm:w-auto items-center gap-1 p-1 rounded-xl bg-surface-elevated border border-border"
            >
              {MODE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = businessMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => onChangeBusinessMode(opt.mode)}
                    aria-pressed={active}
                    title={opt.hint}
                    className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      active
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-accent' : ''
                      }`}
                    />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme Toggle */}
          <div
            role="group"
            aria-label="Pengaturan Tema"
            className="order-2 lg:order-3 flex items-center gap-0.5 p-1 rounded-xl bg-surface-elevated border border-border shrink-0"
          >
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = themeMode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => onChangeTheme(opt.mode)}
                  aria-label={opt.label}
                  aria-pressed={active}
                  title={opt.label}
                  className={`p-1.5 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    active
                      ? 'bg-surface text-primary-ink shadow-xs border border-border'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Stepper Navigation Row */}
        <div className="hidden lg:block border-t border-border/70">
          <nav
            aria-label="Navigasi Utama"
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-11 flex items-center gap-5 xl:gap-7 overflow-x-auto"
          >
            {navItems.map((item) => {
              const isActive = activePage === item.id;
              const isCompleted = completedSteps[item.id];
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative h-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded ${
                    isActive
                      ? 'text-primary-ink'
                      : isCompleted
                      ? 'text-ink hover:text-primary-ink'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.step === 0 ? (
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <span
                      className={`w-4.5 h-4.5 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums transition-colors ${
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : isCompleted
                          ? 'bg-accent text-accent-foreground'
                          : 'bg-surface-elevated text-ink-muted border border-border'
                      }`}
                    >
                      {isCompleted && !isActive ? (
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      ) : (
                        item.step
                      )}
                    </span>
                  )}
                  <span>{item.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-underline"
                      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Mobile"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--surface-glass)] backdrop-blur-md border-t border-border px-1 py-1.5"
      >
        <div className="grid grid-cols-7 gap-0.5 max-w-lg mx-auto">
          {navItems.map((item) => {
            const isActive = activePage === item.id;
            const isCompleted = completedSteps[item.id];
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-0.5 rounded-xl text-[9.5px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isActive
                    ? 'text-primary-ink bg-surface-elevated'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <div className="relative">
                  <Icon className="w-4 h-4" />
                  {isCompleted && item.step > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1.5 w-3 h-3 rounded-full bg-accent text-accent-foreground flex items-center justify-center"
                    >
                      <Check className="w-2 h-2 stroke-[3]" />
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
