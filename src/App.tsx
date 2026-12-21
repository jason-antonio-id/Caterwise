import {lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion, MotionConfig} from 'motion/react';
import {DemoTourBanner} from './components/DemoTourBanner';
import {Footer} from './components/Footer';
import {Navbar, StepProgressMap} from './components/Navbar';
import {ProcessStepperModal} from './components/ProcessStepperModal';
import {PageSkeleton} from './components/Skeletons';
import {ToastContainer} from './components/ToastContainer';
import {useTheme} from './hooks/useTheme';
import {
  ActiveEvent,
  ActualResultInput,
  DraftEventInput,
  EventMenuPlan,
  HistoricalRow,
  PortionOptionType,
  TrainedModel,
} from './types/catering';
import {
  AppPageId,
  BusinessMode,
  ProgressProcessConfig,
  ToastItem,
  ToastVariant,
} from './types/ui';
import {
  formatDateId,
  getIndonesianWeekday,
  getTodayIsoDate,
} from './utils/formatters';
import {
  calculateStallSchedule,
  computeHistoricalSummary,
  generateRecommendations,
  trainForecastingModel,
} from './utils/model';
import {
  generateDailySampleData,
  generateSampleHistoricalData,
} from './utils/sampleData';
import {
  loadFromStorage,
  removeFromStorage,
  saveToStorage,
} from './utils/storage';

const RingkasanPage = lazy(() =>
  import('./components/RingkasanPage').then((m) => ({default: m.RingkasanPage}))
);
const DataHistorisPage = lazy(() =>
  import('./components/DataHistorisPage').then((m) => ({
    default: m.DataHistorisPage,
  }))
);
const EventBaruPage = lazy(() =>
  import('./components/EventBaruPage').then((m) => ({
    default: m.EventBaruPage,
  }))
);
const RekomendasiPage = lazy(() =>
  import('./components/RekomendasiPage').then((m) => ({
    default: m.RekomendasiPage,
  }))
);
const CatatAktualPage = lazy(() =>
  import('./components/CatatAktualPage').then((m) => ({
    default: m.CatatAktualPage,
  }))
);
const LaporanPage = lazy(() =>
  import('./components/LaporanPage').then((m) => ({default: m.LaporanPage}))
);
const EvaluasiModelPage = lazy(() =>
  import('./components/EvaluasiModelPage').then((m) => ({
    default: m.EvaluasiModelPage,
  }))
);

const BUSINESS_MODE_STORAGE_KEY = 'caterwise_business_mode_v1';

interface ModeStorageKeys {
  historical: string;
  model: string;
  needsRetrain: string;
  events: string;
  draft: string;
  plans: string;
  isSample: string;
}

const MODE_STORAGE_KEYS: Record<BusinessMode, ModeStorageKeys> = {
  event: {
    historical: 'caterwise_historical_v1',
    model: 'caterwise_model_v1',
    needsRetrain: 'caterwise_needs_retrain_v1',
    events: 'caterwise_events_v1',
    draft: 'caterwise_draft_v1',
    plans: 'caterwise_plans_v1',
    isSample: 'caterwise_is_sample_v1',
  },
  daily: {
    historical: 'caterwise_daily_historical_v1',
    model: 'caterwise_daily_model_v1',
    needsRetrain: 'caterwise_daily_needs_retrain_v1',
    events: 'caterwise_daily_events_v1',
    draft: 'caterwise_daily_draft_v1',
    plans: 'caterwise_daily_plans_v1',
    isSample: 'caterwise_daily_is_sample_v1',
  },
};

interface ModeWorkspaceState {
  historicalRows: HistoricalRow[];
  trainedModel: TrainedModel | null;
  needsRetrain: boolean;
  activeEvents: ActiveEvent[];
  draftEvent: DraftEventInput | null;
  draftPlans: EventMenuPlan[];
  isSampleData: boolean;
  isDemoMode: boolean;
  showDemoBanner: boolean;
  selectedActualEventId: string | null;
  selectedReportEventId: string | null;
}

function loadModeWorkspace(mode: BusinessMode): ModeWorkspaceState {
  const keys = MODE_STORAGE_KEYS[mode];
  return {
    historicalRows: loadFromStorage<HistoricalRow[]>(keys.historical, []),
    trainedModel: loadFromStorage<TrainedModel | null>(keys.model, null),
    needsRetrain: loadFromStorage<boolean>(keys.needsRetrain, false),
    activeEvents: loadFromStorage<ActiveEvent[]>(keys.events, []),
    draftEvent: loadFromStorage<DraftEventInput | null>(keys.draft, null),
    draftPlans: loadFromStorage<EventMenuPlan[]>(keys.plans, []),
    isSampleData: loadFromStorage<boolean>(keys.isSample, false),
    isDemoMode: false,
    showDemoBanner: false,
    selectedActualEventId: null,
    selectedReportEventId: null,
  };
}

function persistModeWorkspace(
  mode: BusinessMode,
  state: ModeWorkspaceState
): void {
  const keys = MODE_STORAGE_KEYS[mode];
  saveToStorage(keys.historical, state.historicalRows);
  saveToStorage(keys.model, state.trainedModel);
  saveToStorage(keys.needsRetrain, state.needsRetrain);
  saveToStorage(keys.events, state.activeEvents);
  saveToStorage(keys.draft, state.draftEvent);
  saveToStorage(keys.plans, state.draftPlans);
  saveToStorage(keys.isSample, state.isSampleData);
}

export default function App() {
  const {themeMode, setThemeMode, isDark} = useTheme();
  const [activePage, setActivePage] = useState<AppPageId>('ringkasan');

  const [businessMode, setBusinessMode] = useState<BusinessMode>(() => {
    const saved = loadFromStorage<string>(BUSINESS_MODE_STORAGE_KEY, 'event');
    return saved === 'daily' ? 'daily' : 'event';
  });

  const [workspaces, setWorkspaces] = useState<
    Record<BusinessMode, ModeWorkspaceState>
  >(() => ({
    event: loadModeWorkspace('event'),
    daily: loadModeWorkspace('daily'),
  }));

  const current = workspaces[businessMode];

  const updateCurrentWorkspace = useCallback(
    (
      updater: (prev: ModeWorkspaceState) => ModeWorkspaceState,
      targetMode: BusinessMode = businessMode
    ) => {
      setWorkspaces((prev) => ({
        ...prev,
        [targetMode]: updater(prev[targetMode]),
      }));
    },
    [businessMode]
  );

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback(
    (message: string, variant: ToastVariant = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), {id, message, variant}]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const [activeProcess, setActiveProcess] =
    useState<ProgressProcessConfig | null>(null);
  const pendingProcessActionRef = useRef<(() => void) | null>(null);

  const runWithProgress = useCallback(
    (config: ProgressProcessConfig, action: () => void) => {
      pendingProcessActionRef.current = action;
      setActiveProcess(config);
    },
    []
  );

  const handleProcessComplete = useCallback(() => {
    const fn = pendingProcessActionRef.current;
    pendingProcessActionRef.current = null;
    setActiveProcess(null);
    if (fn) fn();
  }, []);

  useEffect(() => {
    saveToStorage(BUSINESS_MODE_STORAGE_KEY, businessMode);
  }, [businessMode]);

  useEffect(() => {
    persistModeWorkspace('event', workspaces.event);
  }, [workspaces.event]);

  useEffect(() => {
    persistModeWorkspace('daily', workspaces.daily);
  }, [workspaces.daily]);

  const handleChangeBusinessMode = (nextMode: BusinessMode) => {
    if (nextMode === businessMode) return;
    setBusinessMode(nextMode);
    addToast(
      nextMode === 'daily'
        ? 'Beralih ke mode Usaha Makanan Harian (data terpisah).'
        : 'Beralih ke mode Katering Event (data terpisah).',
      'info'
    );
  };

  const historicalSummary = useMemo(
    () => computeHistoricalSummary(current.historicalRows),
    [current.historicalRows]
  );

  const completedSteps: StepProgressMap = useMemo(
    () => ({
      ringkasan: current.historicalRows.length > 0,
      'data-historis': Boolean(current.trainedModel && !current.needsRetrain),
      'event-baru': Boolean(
        current.draftEvent && current.draftPlans.length > 0
      ),
      rekomendasi: current.activeEvents.length > 0,
      'catat-aktual': current.activeEvents.some((e) => e.status === 'recorded'),
      laporan: current.activeEvents.some(
        (e) => e.status === 'recorded' && e.addedToDataset
      ),
      'evaluasi-model': historicalSummary.totalEvents >= 4,
    }),
    [
      current.historicalRows.length,
      current.trainedModel,
      current.needsRetrain,
      current.draftEvent,
      current.draftPlans.length,
      current.activeEvents,
      historicalSummary.totalEvents,
    ]
  );

  const handleLoadSampleData = () => {
    const modeAtStart = businessMode;
    const sample =
      modeAtStart === 'daily'
        ? generateDailySampleData()
        : generateSampleHistoricalData();

    updateCurrentWorkspace(
      (prev) => ({
        ...prev,
        historicalRows: sample,
        isSampleData: true,
        needsRetrain: true,
        trainedModel: null,
      }),
      modeAtStart
    );

    addToast(
      modeAtStart === 'daily'
        ? `Berhasil memuat ${sample.length} baris data contoh harian (90 hari, 5 menu). Klik Latih Model untuk melanjutkan.`
        : `Berhasil memuat ${sample.length} baris data contoh (30 event). Klik Latih Model untuk melanjutkan.`,
      'info'
    );
  };

  const handleReplaceRows = (rows: HistoricalRow[], warnings: string[]) => {
    const modeAtStart = businessMode;
    updateCurrentWorkspace(
      (prev) => ({
        ...prev,
        historicalRows: rows,
        isSampleData: false,
        needsRetrain: true,
        trainedModel: null,
      }),
      modeAtStart
    );
    const suffix =
      warnings.length > 0 ? ` (${warnings.length} baris dilewati)` : '';
    addToast(
      `Berhasil mengimpor ${rows.length} baris data historis${suffix}.`,
      'success'
    );
  };

  const handleTrainModel = () => {
    const modeAtStart = businessMode;
    const rowsToTrain = workspaces[modeAtStart].historicalRows;
    if (rowsToTrain.length === 0) return;

    runWithProgress(
      {
        title: 'Melatih Model Prediksi',
        steps: [
          'Membaca data historis',
          'Membersihkan data & menghitung konsumsi',
          'Melatih regresi ridge & cross-validation per menu',
          'Selesai',
        ],
      },
      () => {
        const model = trainForecastingModel(rowsToTrain);
        updateCurrentWorkspace(
          (prev) => ({
            ...prev,
            trainedModel: model,
            needsRetrain: false,
          }),
          modeAtStart
        );
        addToast(
          `Model berhasil dilatih menggunakan ${model.totalRows} baris data (${model.menus.length} menu).`,
          'success'
        );
      }
    );
  };

  const handleClearAll = () => {
    const modeAtStart = businessMode;
    Object.values(MODE_STORAGE_KEYS[modeAtStart]).forEach(removeFromStorage);
    updateCurrentWorkspace(
      () => ({
        historicalRows: [],
        trainedModel: null,
        needsRetrain: false,
        activeEvents: [],
        draftEvent: null,
        draftPlans: [],
        isSampleData: false,
        isDemoMode: false,
        showDemoBanner: false,
        selectedActualEventId: null,
        selectedReportEventId: null,
      }),
      modeAtStart
    );
    addToast(
      modeAtStart === 'daily'
        ? 'Semua data mode harian telah direset.'
        : 'Semua data mode katering event telah direset.',
      'info'
    );
  };

  const handleStartDemoMode = () => {
    const modeAtStart = businessMode;
    if (modeAtStart === 'daily') {
      const sample = generateDailySampleData();
      const model = trainForecastingModel(sample);
      const demoMenus = [...model.menus];
      const demoCosts: Record<string, number> = {};
      demoMenus.forEach((m) => {
        demoCosts[m] = model.menuSummaries[m]?.avgBiayaPerPorsi ?? 5000;
      });
      const todayIso = getTodayIsoDate();
      const todayHari = getIndonesianWeekday(todayIso);
      const demoDraft: DraftEventInput = {
        nama_event: `Outlet Utama · ${todayHari}, ${formatDateId(todayIso)}`,
        jenis_event: todayHari,
        jumlah_tamu: 105,
        durasi_jam: 10,
        selectedMenus: demoMenus,
        customCosts: demoCosts,
        tanggal: todayIso,
        jam_buka: '08:00',
        libur: false,
        hujan: false,
      };

      updateCurrentWorkspace(
        () => ({
          historicalRows: sample,
          isSampleData: true,
          trainedModel: model,
          needsRetrain: false,
          activeEvents: [],
          draftEvent: demoDraft,
          draftPlans: [],
          isDemoMode: true,
          showDemoBanner: true,
          selectedActualEventId: null,
          selectedReportEventId: null,
        }),
        'daily'
      );
      setActivePage('event-baru');
      addToast(
        'Mode Demo Harian aktif: 90 hari data dimuat, model dilatih, dan rencana hari ini siap diprediksi.',
        'info'
      );
      return;
    }

    const sample = generateSampleHistoricalData();
    const model = trainForecastingModel(sample);
    const demoMenus = model.menus.slice(0, 5);
    const demoCosts: Record<string, number> = {};
    demoMenus.forEach((m) => {
      demoCosts[m] = model.menuSummaries[m]?.avgBiayaPerPorsi ?? 10000;
    });
    const demoDraft: DraftEventInput = {
      nama_event: 'Resepsi Pernikahan Adit & Clara',
      jenis_event: 'Wedding',
      jumlah_tamu: 500,
      durasi_jam: 4,
      selectedMenus: demoMenus,
      customCosts: demoCosts,
    };

    updateCurrentWorkspace(
      () => ({
        historicalRows: sample,
        isSampleData: true,
        trainedModel: model,
        needsRetrain: false,
        activeEvents: [],
        draftEvent: demoDraft,
        draftPlans: [],
        isDemoMode: true,
        showDemoBanner: true,
        selectedActualEventId: null,
        selectedReportEventId: null,
      }),
      'event'
    );
    setActivePage('event-baru');
    addToast(
      'Mode Demo aktif: 30 event dimuat, model dilatih, dan Wedding 500 tamu siap diprediksi.',
      'info'
    );
  };

  const handleResetDemo = () => {
    handleClearAll();
    setActivePage('ringkasan');
  };

  const handleGenerateRecommendation = (input: DraftEventInput) => {
    if (!current.trainedModel) return;
    const plans = generateRecommendations(
      input,
      current.historicalRows,
      current.trainedModel,
      businessMode
    );
    updateCurrentWorkspace((prev) => ({
      ...prev,
      draftEvent: input,
      draftPlans: plans,
    }));
    setActivePage('rekomendasi');
  };

  const handleSelectOption = (menu: string, option: PortionOptionType) => {
    if (!current.draftEvent) return;
    const durasiJam = current.draftEvent.durasi_jam;
    updateCurrentWorkspace((prev) => ({
      ...prev,
      draftPlans: prev.draftPlans.map((item) => {
        if (item.menu !== menu) return item;
        const nextPortions =
          option === 'aggressive'
            ? item.aggressive
            : option === 'recommended'
            ? item.recommended
            : option === 'safe'
            ? item.safe
            : item.finalPortions;
        const schedule = calculateStallSchedule(nextPortions, durasiJam);
        return {
          ...item,
          selectedOption: option,
          finalPortions: nextPortions,
          initialAllocation: schedule.initialAllocation,
          refillBatches: schedule.refillBatches,
        };
      }),
    }));
  };

  const handleManualPortionsChange = (menu: string, portions: number) => {
    if (!current.draftEvent) return;
    const durasiJam = current.draftEvent.durasi_jam;
    updateCurrentWorkspace((prev) => ({
      ...prev,
      draftPlans: prev.draftPlans.map((item) => {
        if (item.menu !== menu) return item;
        const safeVal = Math.max(1, Math.round(portions));
        const schedule = calculateStallSchedule(safeVal, durasiJam);
        return {
          ...item,
          selectedOption: 'custom',
          finalPortions: safeVal,
          initialAllocation: schedule.initialAllocation,
          refillBatches: schedule.refillBatches,
        };
      }),
    }));
  };

  const handleConfirmPlan = () => {
    if (!current.draftEvent || current.draftPlans.length === 0) return;
    const draft = current.draftEvent;
    const nowIso = new Date().toISOString();
    const tanggalEvent = draft.tanggal ?? nowIso.slice(0, 10);
    const newEvent: ActiveEvent = {
      id: `${businessMode}-${Date.now()}`,
      nama_event: draft.nama_event,
      jenis_event: draft.jenis_event,
      jumlah_tamu: draft.jumlah_tamu,
      durasi_jam: draft.durasi_jam,
      createdAt: nowIso,
      tanggalEvent,
      status: 'planned',
      items: current.draftPlans,
      addedToDataset: false,
      ...(draft.jam_buka ? {jam_buka: draft.jam_buka} : {}),
      ...(draft.libur !== undefined ? {libur: draft.libur} : {}),
      ...(draft.hujan !== undefined ? {hujan: draft.hujan} : {}),
      ...(draft.waktu_acara ? {waktu_acara: draft.waktu_acara} : {}),
      ...(draft.hari_acara ? {hari_acara: draft.hari_acara} : {}),
      ...(draft.jumlah_undangan !== undefined
        ? {jumlah_undangan: draft.jumlah_undangan}
        : {}),
    };

    updateCurrentWorkspace((prev) => ({
      ...prev,
      activeEvents: [newEvent, ...prev.activeEvents],
      selectedActualEventId: newEvent.id,
    }));
    setActivePage('catat-aktual');
    addToast(
      `Rencana produksi "${newEvent.nama_event}" dikonfirmasi. Silakan catat hasil aktual setelah selesai.`,
      'success'
    );
  };

  const handleSaveActuals = (
    eventId: string,
    actualsByMenu: Record<string, ActualResultInput>,
    actualBuyers?: number
  ) => {
    const modeAtStart = businessMode;
    runWithProgress(
      {
        title: 'Menganalisis Hasil Aktual',
        steps: [
          'Memvalidasi catatan aktual tiap menu',
          'Menghitung konsumsi, status stok, & MAPE',
          'Menghitung biaya waste & penghematan',
          'Selesai',
        ],
      },
      () => {
        const nowIso = new Date().toISOString();
        updateCurrentWorkspace(
          (prev) => ({
            ...prev,
            activeEvents: prev.activeEvents.map((ev) => {
              if (ev.id !== eventId) return ev;
              return {
                ...ev,
                status: 'recorded',
                recordedAt: nowIso,
                ...(typeof actualBuyers === 'number' ? {actualBuyers} : {}),
                items: ev.items.map((item) => ({
                  ...item,
                  actual: actualsByMenu[item.menu] ?? item.actual,
                })),
              };
            }),
            selectedReportEventId: eventId,
          }),
          modeAtStart
        );
        setActivePage('laporan');
        addToast('Hasil aktual berhasil disimpan dan dianalisis.', 'success');
      }
    );
  };

  const handleAppendAndRetrain = (eventId: string) => {
    const modeAtStart = businessMode;
    const ws = workspaces[modeAtStart];
    const target = ws.activeEvents.find((e) => e.id === eventId);
    if (!target || target.status !== 'recorded' || target.addedToDataset) {
      return;
    }

    runWithProgress(
      {
        title: 'Memperbarui & Melatih Ulang Model',
        steps: [
          'Menambahkan hasil aktual ke dataset',
          'Membersihkan data terbaru',
          'Melatih ulang regresi ridge & CV per menu',
          'Selesai',
        ],
      },
      () => {
        const isDaily = modeAtStart === 'daily';
        const derivedType = isDaily
          ? getIndonesianWeekday(target.tanggalEvent)
          : target.jenis_event;
        const guestOrBuyerCount = target.actualBuyers ?? target.jumlah_tamu;
        const hasOptionalWeather =
          isDaily &&
          ws.historicalRows.some(
            (r) => r.libur !== undefined || r.hujan !== undefined
          );

        const newRows: HistoricalRow[] = target.items.map((item, idx) => {
          const actual = item.actual ?? {
            disiapkan: item.initialAllocation,
            refill: Math.max(0, item.finalPortions - item.initialAllocation),
            leftovers: 0,
          };
          return {
            id: `actual-${target.id}-${idx}`,
            tanggal: target.tanggalEvent,
            jenis_event: derivedType,
            jumlah_tamu: guestOrBuyerCount,
            durasi_jam: target.durasi_jam,
            menu: item.menu,
            stall: item.stall,
            disiapkan: actual.disiapkan,
            refill: actual.refill,
            leftovers: actual.leftovers,
            biaya_per_porsi: item.biaya_per_porsi,
            nama_event: target.nama_event,
            kehabisan: (actual.kehabisan ? 1 : 0) as 0 | 1,
            ...(isDaily && (hasOptionalWeather || target.libur !== undefined)
              ? {libur: (target.libur ? 1 : 0) as 0 | 1}
              : {}),
            ...(isDaily && (hasOptionalWeather || target.hujan !== undefined)
              ? {hujan: (target.hujan ? 1 : 0) as 0 | 1}
              : {}),
            ...(!isDaily && target.waktu_acara
              ? {waktu_acara: target.waktu_acara}
              : {}),
            ...(!isDaily && target.hari_acara
              ? {hari_acara: target.hari_acara}
              : {}),
            ...(!isDaily && target.jumlah_undangan !== undefined
              ? {jumlah_undangan: target.jumlah_undangan}
              : {}),
          };
        });

        const updatedRows = [...ws.historicalRows, ...newRows];
        const retrained = trainForecastingModel(updatedRows);

        updateCurrentWorkspace(
          (prev) => ({
            ...prev,
            historicalRows: updatedRows,
            trainedModel: retrained,
            needsRetrain: false,
            activeEvents: prev.activeEvents.map((ev) =>
              ev.id === eventId ? {...ev, addedToDataset: true} : ev
            ),
          }),
          modeAtStart
        );

        addToast(`Model diperbarui dengan ${newRows.length} data baru`, 'success');
      }
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-canvas text-ink transition-colors duration-200">
        <Navbar
          activePage={activePage}
          onNavigate={setActivePage}
          completedSteps={completedSteps}
          businessMode={businessMode}
          onChangeBusinessMode={handleChangeBusinessMode}
          themeMode={themeMode}
          onChangeTheme={setThemeMode}
        />

        <AnimatePresence>
          {current.isDemoMode && current.showDemoBanner && (
            <DemoTourBanner
              businessMode={businessMode}
              activePage={activePage}
              hasRecordedEvent={current.activeEvents.some(
                (e) => e.status === 'recorded'
              )}
              hasAddedToDataset={current.activeEvents.some(
                (e) => e.addedToDataset
              )}
              onNavigate={setActivePage}
              onResetDemo={handleResetDemo}
              onCloseBanner={() =>
                updateCurrentWorkspace((prev) => ({
                  ...prev,
                  showDemoBanner: false,
                }))
              }
            />
          )}
        </AnimatePresence>

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />

        <ProcessStepperModal
          process={activeProcess}
          onComplete={handleProcessComplete}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-24 lg:pb-10">
          <Suspense fallback={<PageSkeleton />}>
            <AnimatePresence mode="wait">
              <motion.div
                key={`${businessMode}-${activePage}`}
                initial={{opacity: 0, y: 8}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -6}}
                transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
              >
                {activePage === 'ringkasan' && (
                  <RingkasanPage
                    businessMode={businessMode}
                    rows={current.historicalRows}
                    summary={historicalSummary}
                    model={current.trainedModel}
                    needsRetrain={current.needsRetrain}
                    activeEvents={current.activeEvents}
                    draftEvent={current.draftEvent}
                    isSampleData={current.isSampleData}
                    isDemoMode={current.isDemoMode}
                    isDark={isDark}
                    onNavigate={setActivePage}
                    onLoadSampleData={handleLoadSampleData}
                    onStartDemoMode={handleStartDemoMode}
                    onResetDemo={handleResetDemo}
                  />
                )}

                {activePage === 'data-historis' && (
                  <DataHistorisPage
                    businessMode={businessMode}
                    rows={current.historicalRows}
                    summary={historicalSummary}
                    model={current.trainedModel}
                    needsRetrain={current.needsRetrain}
                    isSampleData={current.isSampleData}
                    onLoadSampleData={handleLoadSampleData}
                    onReplaceRows={handleReplaceRows}
                    onTrainModel={handleTrainModel}
                    onClearAll={handleClearAll}
                    onGoToEventBaru={() => setActivePage('event-baru')}
                  />
                )}

                {activePage === 'event-baru' && (
                  <EventBaruPage
                    businessMode={businessMode}
                    historicalRows={current.historicalRows}
                    model={current.trainedModel}
                    needsRetrain={current.needsRetrain}
                    initialDraft={current.draftEvent}
                    onGenerateRecommendation={handleGenerateRecommendation}
                    onGoToDataHistoris={() => setActivePage('data-historis')}
                  />
                )}

                {activePage === 'rekomendasi' && (
                  <RekomendasiPage
                    businessMode={businessMode}
                    draftEvent={current.draftEvent}
                    plans={current.draftPlans}
                    onSelectOption={handleSelectOption}
                    onManualPortionsChange={handleManualPortionsChange}
                    onConfirmPlan={handleConfirmPlan}
                    onGoToEventBaru={() => setActivePage('event-baru')}
                  />
                )}

                {activePage === 'catat-aktual' && (
                  <CatatAktualPage
                    businessMode={businessMode}
                    events={current.activeEvents}
                    selectedEventId={current.selectedActualEventId}
                    onSelectEvent={(id) =>
                      updateCurrentWorkspace((prev) => ({
                        ...prev,
                        selectedActualEventId: id,
                      }))
                    }
                    onSaveActuals={handleSaveActuals}
                    onGoToEventBaru={() => setActivePage('event-baru')}
                  />
                )}

                {activePage === 'laporan' && (
                  <LaporanPage
                    businessMode={businessMode}
                    events={current.activeEvents}
                    historicalRows={current.historicalRows}
                    selectedEventId={current.selectedReportEventId}
                    isSampleData={current.isSampleData}
                    isDark={isDark}
                    onSelectEvent={(id) =>
                      updateCurrentWorkspace((prev) => ({
                        ...prev,
                        selectedReportEventId: id,
                      }))
                    }
                    onAppendAndRetrain={handleAppendAndRetrain}
                    onGoToCatatAktual={() => setActivePage('catat-aktual')}
                    onGoToEventBaru={() => setActivePage('event-baru')}
                  />
                )}

                {activePage === 'evaluasi-model' && (
                  <EvaluasiModelPage
                    businessMode={businessMode}
                    rows={current.historicalRows}
                    isSampleData={current.isSampleData}
                    isDark={isDark}
                    onLoadSampleData={handleLoadSampleData}
                    onGoToDataHistoris={() => setActivePage('data-historis')}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>

        <Footer />
      </div>
    </MotionConfig>
  );
}
