import React, {lazy, Suspense} from 'react';
import {
  ArrowRight,
  Calendar,
  Compass,
  Database,
  Info,
  Play,
  RotateCcw,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import {motion} from 'motion/react';
import {
  ActiveEvent,
  DraftEventInput,
  HistoricalRow,
  HistoricalSummary,
  TrainedModel,
} from '../types/catering';
import {AppPageId, BusinessMode} from '../types/ui';
import {
  formatDateId,
  formatNumber,
  formatPercent,
  formatRupiah,
} from '../utils/formatters';
import {buildLeftoverTimeline} from '../utils/model';
import {CountUp} from './CountUp';
import {ChartSkeleton} from './Skeletons';

const SparklineChart = lazy(() =>
  import('./charts/SparklineChart').then((m) => ({default: m.SparklineChart}))
);

interface RingkasanPageProps {
  businessMode: BusinessMode;
  rows: HistoricalRow[];
  summary: HistoricalSummary;
  model: TrainedModel | null;
  needsRetrain: boolean;
  activeEvents: ActiveEvent[];
  draftEvent: DraftEventInput | null;
  isSampleData: boolean;
  isDemoMode: boolean;
  isDark: boolean;
  onNavigate: (page: AppPageId) => void;
  onLoadSampleData: () => void;
  onStartDemoMode: () => void;
  onResetDemo: () => void;
}

interface NextStepInfo {
  title: string;
  description: string;
  actionLabel: string;
  targetPage: AppPageId;
}

function resolveNextStep(
  businessMode: BusinessMode,
  rows: HistoricalRow[],
  model: TrainedModel | null,
  needsRetrain: boolean,
  draftEvent: DraftEventInput | null,
  activeEvents: ActiveEvent[]
): NextStepInfo {
  const isDaily = businessMode === 'daily';
  if (rows.length === 0) {
    return {
      title: isDaily
        ? '1. Muat Data Historis Harian'
        : '1. Muat Data Historis Event',
      description: isDaily
        ? 'Unggah catatan Excel/CSV penjualan harian atau muat 90 hari data contoh untuk melatih model.'
        : 'Unggah catatan Excel/CSV event sebelumnya atau muat 30 data contoh untuk mulai melatih model.',
      actionLabel: 'Buka Data Historis',
      targetPage: 'data-historis',
    };
  }
  if (!model || needsRetrain) {
    return {
      title: '2. Latih Model Prediksi',
      description:
        'Data sudah tersedia. Jalankan pelatihan model agar sistem mempelajari pola konsumsi per menu.',
      actionLabel: 'Latih Model Sekarang',
      targetPage: 'data-historis',
    };
  }
  const pendingActual = activeEvents.find((e) => e.status === 'planned');
  if (pendingActual) {
    return {
      title: isDaily
        ? `4. Catat Hasil Hari Ini "${pendingActual.nama_event}"`
        : `4. Catat Hasil Aktual "${pendingActual.nama_event}"`,
      description: isDaily
        ? 'Setelah jam tutup, masukkan porsi masak awal, tambahan masak, sisa, dan pembeli aktual.'
        : 'Setelah acara selesai, masukkan porsi disiapkan, refill, dan leftovers untuk analisis akurasi.',
      actionLabel: isDaily ? 'Catat Hasil Hari Ini' : 'Catat Hasil Aktual',
      targetPage: 'catat-aktual',
    };
  }
  const unaddedReport = activeEvents.find(
    (e) => e.status === 'recorded' && !e.addedToDataset
  );
  if (unaddedReport) {
    return {
      title: `5. Perbarui Model dari "${unaddedReport.nama_event}"`,
      description:
        'Tambahkan hasil aktual ke dataset historis dan latih ulang model agar prediksi berikutnya makin akurat.',
      actionLabel: 'Buka Laporan',
      targetPage: 'laporan',
    };
  }
  if (draftEvent) {
    return {
      title: `3. Tinjau Rekomendasi "${draftEvent.nama_event}"`,
      description:
        'Pilih opsi Aggressive, Recommended, atau Safe lalu konfirmasi rencana produksi.',
      actionLabel: 'Lihat Rekomendasi',
      targetPage: 'rekomendasi',
    };
  }
  return {
    title: isDaily ? 'Buat Rencana Hari Ini' : 'Buat Prediksi Event Baru',
    description: isDaily
      ? 'Model siap digunakan. Pilih tanggal, perkiraan pembeli, cuaca/libur, dan menu untuk rencana masak hari ini.'
      : 'Model siap digunakan. Masukkan jumlah tamu, durasi, dan menu untuk mendapatkan estimasi porsi optimal.',
    actionLabel: isDaily ? 'Buka Rencana Hari Ini' : 'Buat Event Baru',
    targetPage: 'event-baru',
  };
}

export const RingkasanPage: React.FC<RingkasanPageProps> = ({
  businessMode,
  rows,
  summary,
  model,
  needsRetrain,
  activeEvents,
  draftEvent,
  isSampleData,
  isDemoMode,
  isDark,
  onNavigate,
  onLoadSampleData,
  onStartDemoMode,
  onResetDemo,
}) => {
  const isDaily = businessMode === 'daily';
  const recordedEvents = activeEvents.filter((e) => e.status === 'recorded');

  const recordedSavings = recordedEvents.reduce((acc, ev) => {
    const trad = ev.items.reduce(
      (s, i) => s + i.traditionalPortions * i.biaya_per_porsi,
      0
    );
    const actualCost = ev.items.reduce((s, i) => {
      const prep = i.actual
        ? i.actual.disiapkan + i.actual.refill
        : i.finalPortions;
      return s + prep * i.biaya_per_porsi;
    }, 0);
    return acc + (trad - actualCost);
  }, 0);

  const estimatedSavingValue =
    recordedEvents.length > 0
      ? recordedSavings
      : Math.round(summary.totalWasteCost * 0.45);

  const timelineData = buildLeftoverTimeline(rows, recordedEvents);
  const nextStep = resolveNextStep(
    businessMode,
    rows,
    model,
    needsRetrain,
    draftEvent,
    activeEvents
  );

  const historicalEventsList = React.useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        title: string;
        jenis: string;
        tamu: number;
        tanggal: string;
        leftoverPct: number;
      }
    >();
    rows.forEach((r) => {
      const key = `${r.tanggal}__${r.jenis_event}__${r.jumlah_tamu}`;
      if (!map.has(key)) {
        const same = rows.filter(
          (x) =>
            x.tanggal === r.tanggal &&
            x.jenis_event === r.jenis_event &&
            x.jumlah_tamu === r.jumlah_tamu
        );
        const prep = same.reduce((s, x) => s + x.disiapkan + x.refill, 0);
        const left = same.reduce((s, x) => s + x.leftovers, 0);
        map.set(key, {
          key,
          title: isDaily
            ? `${r.jenis_event} (${formatNumber(r.jumlah_tamu)} pembeli)`
            : `${r.jenis_event} (${formatNumber(r.jumlah_tamu)} tamu)`,
          jenis: r.jenis_event,
          tamu: r.jumlah_tamu,
          tanggal: r.tanggal,
          leftoverPct: prep > 0 ? (left / prep) * 100 : 0,
        });
      }
    });
    return Array.from(map.values())
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
      .slice(0, 5);
  }, [rows, isDaily]);

  return (
    <div className="space-y-8">
      {/* Consistent Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="type-h1 text-primary-ink">
              {isDaily
                ? 'Ringkasan Operasional Harian'
                : 'Ringkasan Operasional'}
            </h1>
            {isSampleData && rows.length > 0 && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-surface-elevated border border-border text-ink-muted">
                Data simulasi
              </span>
            )}
          </div>
          <p className="text-sm text-ink-muted">
            {isDaily
              ? 'Pantau efisiensi produksi harian warteg/kantin/outlet, tren sisa makanan, dan langkah selanjutnya.'
              : 'Pantau efisiensi porsi prasmanan, tren sisa makanan, dan langkah selanjutnya dalam satu tampilan.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isDemoMode ? (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-surface text-ink text-sm font-semibold hover:bg-surface-elevated transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Demo</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartDemoMode}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-bold hover:bg-accent-hover transition-colors whitespace-nowrap"
            >
              <Compass className="w-4 h-4" />
              <span>Mode Demo</span>
            </button>
          )}
        </div>
      </div>

      {/* Honest disclaimer in Daily Mode */}
      {isDaily && (
        <div className="rounded-2xl border border-border bg-surface-elevated px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-ink-muted">
          <Info className="w-4 h-4 text-primary-ink shrink-0 mt-0.5" />
          <span>
            Mode harian adalah perluasan dari fokus utama katering event dan belum divalidasi dengan data usaha nyata.
          </span>
        </div>
      )}

      {/* Hero Banner Card */}
      <motion.section
        initial={{opacity: 0, y: 10}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: 0.25}}
        className="rounded-2xl bg-[#002F63] text-white p-6 sm:p-8 border border-[#0A4285] shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-6"
      >
        <div className="space-y-2.5 max-w-2xl">
          <p className="text-xs sm:text-sm font-bold tracking-wide text-[#86D311]">
            Zero Waste, More Money
          </p>
          <h2 className="type-display text-white text-balance">
            {isDaily
              ? 'Prediksi Masak Harian Presisi Berbasis Pola Hari & Cuaca'
              : 'Prediksi Porsi Katering Presisi Berbasis Data Event Anda'}
          </h2>
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            {isDaily
              ? 'Masak awal lebih terkendali dan tambah bertahap saat jam ramai tanpa takut banyak sisa. CaterWise mempelajari pola hari Senin–Minggu, hari libur, dan cuaca hujan.'
              : 'Kurangi sisa makanan di stall prasmanan tanpa khawatir kehabisan. CaterWise memadukan data historis, analisis variansi risiko, dan jadwal refill bertahap 60/40.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {rows.length === 0 ? (
            <button
              type="button"
              onClick={onLoadSampleData}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#86D311] text-[#002F63] text-sm font-extrabold hover:bg-[#96e422] transition-colors whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              <span>
                {isDaily
                  ? 'Gunakan Data Contoh Harian'
                  : 'Gunakan Data Contoh'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  model && !needsRetrain ? 'event-baru' : 'data-historis'
                )
              }
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#86D311] text-[#002F63] text-sm font-extrabold hover:bg-[#96e422] transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {model && !needsRetrain
                  ? isDaily
                    ? 'Buat Rencana Hari Ini'
                    : 'Buat Prediksi Event'
                  : 'Latih Model Sekarang'}
              </span>
            </button>
          )}
        </div>
      </motion.section>

      {/* Empty State vs Populated Dashboard */}
      {rows.length === 0 ? (
        <div className="rounded-2xl card-surface p-8 sm:p-12 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-surface-elevated border border-border text-primary-ink flex items-center justify-center mx-auto">
            <Database className="w-6 h-6" />
          </div>
          <div className="space-y-2 max-w-lg mx-auto">
            <h3 className="type-h2 text-primary-ink">
              {isDaily
                ? 'Belum ada data historis usaha harian'
                : 'Belum ada data historis katering'}
            </h3>
            <p className="text-sm text-ink-muted">
              {isDaily
                ? 'Mulai dengan memuat 90 hari data contoh (5 menu warteg/outlet), menjalankan Mode Demo, atau mengunggah file Excel harian Anda.'
                : 'Mulai dengan memuat 30 event contoh untuk melihat analitik, menjalankan tur Mode Demo, atau mengunggah file Excel Anda sendiri.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onLoadSampleData}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors"
            >
              <Play className="w-4 h-4" />
              <span>
                {isDaily
                  ? 'Gunakan Data Contoh Harian'
                  : 'Gunakan Data Contoh'}
              </span>
            </button>
            <button
              type="button"
              onClick={onStartDemoMode}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-bold hover:bg-accent-hover transition-colors"
            >
              <Compass className="w-4 h-4" />
              <span>Jalankan Mode Demo</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 4 KPI Cards with staggered motion + CountUp */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: isDaily ? 'Total Hari Terdata' : 'Total Event Terdata',
                value: summary.totalEvents,
                formatter: formatNumber,
                sub: `${formatNumber(summary.totalMenus)} menu unik`,
                tone: 'text-primary-ink',
              },
              {
                label: 'Rata-rata Leftover',
                value: summary.avgLeftoverPercent,
                formatter: formatPercent,
                sub: 'Dari total porsi disiapkan',
                tone: 'text-primary-ink',
              },
              {
                label: 'Estimasi Biaya Waste',
                value: summary.totalWasteCost,
                formatter: formatRupiah,
                sub: 'Nilai porsi sisa historis',
                tone: 'text-danger',
              },
              {
                label:
                  recordedEvents.length > 0
                    ? 'Penghematan Tercatat'
                    : 'Potensi Penghematan',
                value: estimatedSavingValue,
                formatter: formatRupiah,
                sub:
                  recordedEvents.length > 0
                    ? `Dari ${recordedEvents.length} ${isDaily ? 'hari aktual' : 'event aktual'}`
                    : 'Proyeksi vs formula 1,15x',
                tone: 'text-accent-ink',
              },
            ].map((kpi, idx) => (
              <motion.div
                key={kpi.label}
                initial={{opacity: 0, y: 12}}
                animate={{opacity: 1, y: 0}}
                whileHover={{y: -2}}
                transition={{duration: 0.2, delay: idx * 0.05}}
                className="rounded-2xl card-surface p-5 space-y-1.5"
              >
                <p className="text-xs font-medium text-ink-muted">
                  {kpi.label}
                </p>
                <p
                  className={`text-2xl sm:text-3xl font-extrabold font-mono ${kpi.tone}`}
                >
                  <CountUp value={kpi.value} formatter={kpi.formatter} />
                </p>
                <p className="text-xs text-ink-muted tabular-nums">{kpi.sub}</p>
              </motion.div>
            ))}
          </div>

          {/* Middle Row: Next Step Card + Mini Leftover Sparkline */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <motion.div
              initial={{opacity: 0, y: 10}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.22, delay: 0.12}}
              className="lg:col-span-5 rounded-2xl card-surface-elevated p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2">
                <p className="text-xs font-bold text-accent-ink">
                  Langkah Selanjutnya
                </p>
                <h3 className="type-h2 text-primary-ink">{nextStep.title}</h3>
                <p className="text-sm text-ink-muted leading-relaxed">
                  {nextStep.description}
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onNavigate(nextStep.targetPage)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors"
                >
                  <span>{nextStep.actionLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={{opacity: 0, y: 10}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.22, delay: 0.16}}
              className="lg:col-span-7 rounded-2xl card-surface p-6 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <h3 className="type-h3 text-primary-ink flex items-center gap-2">
                    <TrendingDown className="w-4 h-4 text-accent-ink" />
                    <span>
                      {isDaily
                        ? 'Tren Leftover (%) Harian'
                        : 'Tren Leftover (%) Antar Event'}
                    </span>
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Persentase sisa makanan lintas {timelineData.length}{' '}
                    {isDaily ? 'hari kronologis' : 'event kronologis'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('laporan')}
                  className="text-xs font-semibold text-primary-ink hover:underline whitespace-nowrap"
                >
                  Detail Laporan
                </button>
              </div>
              <Suspense fallback={<ChartSkeleton heightClass="h-36" />}>
                <SparklineChart data={timelineData} isDark={isDark} />
              </Suspense>
            </motion.div>
          </div>

          {/* Recent Events / Days List */}
          <div className="rounded-2xl card-surface p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="type-h2 text-primary-ink">
                {isDaily
                  ? 'Daftar Operasional Terbaru'
                  : 'Daftar Event Terbaru'}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('data-historis')}
                className="text-xs font-semibold text-primary-ink hover:underline whitespace-nowrap"
              >
                Lihat Semua Data
              </button>
            </div>

            <div className="divide-y divide-border">
              {activeEvents.slice(0, 3).map((ev) => {
                const totalPlanned = ev.items.reduce(
                  (s, i) => s + i.finalPortions,
                  0
                );
                return (
                  <div
                    key={ev.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-primary-ink">
                        {ev.nama_event}
                      </p>
                      <p className="text-xs text-ink-muted flex items-center gap-2 tabular-nums">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{formatDateId(ev.tanggalEvent)}</span>
                        <span>·</span>
                        <span>{ev.jenis_event}</span>
                        <span>·</span>
                        <span>
                          {formatNumber(ev.actualBuyers ?? ev.jumlah_tamu)}{' '}
                          {isDaily ? 'pembeli' : 'tamu'}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono font-semibold text-ink tabular-nums">
                        {formatNumber(totalPlanned)} porsi
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            ev.status === 'recorded'
                              ? 'laporan'
                              : 'catat-aktual'
                          )
                        }
                        className="text-xs font-semibold px-3 py-1 rounded-lg bg-surface-elevated border border-border text-primary-ink hover:border-border-strong transition-colors"
                      >
                        {ev.status === 'recorded'
                          ? 'Lihat Laporan'
                          : isDaily
                          ? 'Catat Hasil'
                          : 'Catat Aktual'}
                      </button>
                    </div>
                  </div>
                );
              })}

              {historicalEventsList.map((ev) => (
                <div
                  key={ev.key}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-ink">{ev.title}</p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {formatDateId(ev.tanggal)} · Data historis
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-ink-muted tabular-nums">
                    Leftover {formatPercent(ev.leftoverPct)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
