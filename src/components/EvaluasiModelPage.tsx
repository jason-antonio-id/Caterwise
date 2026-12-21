import React, {lazy, Suspense, useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Database,
  FlaskConical,
  Info,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import {motion} from 'motion/react';
import {HistoricalRow} from '../types/catering';
import {BusinessMode} from '../types/ui';
import {
  formatDateId,
  formatDecimal,
  formatNumber,
  formatPercent,
  formatRupiah,
} from '../utils/formatters';
import {runTimeBasedBacktest} from '../utils/model';
import {CountUp} from './CountUp';
import {LogoMark} from './LogoMark';
import {ChartSkeleton} from './Skeletons';

const EvaluationCharts = lazy(() =>
  import('./charts/EvaluationCharts').then((m) => ({
    default: m.EvaluationCharts,
  }))
);

interface EvaluasiModelPageProps {
  businessMode?: BusinessMode;
  rows: HistoricalRow[];
  isSampleData: boolean;
  isDark: boolean;
  onLoadSampleData: () => void;
  onGoToDataHistoris: () => void;
}

export const EvaluasiModelPage: React.FC<EvaluasiModelPageProps> = ({
  businessMode = 'event',
  rows,
  isSampleData,
  isDark,
  onLoadSampleData,
  onGoToDataHistoris,
}) => {
  const isDaily = businessMode === 'daily';
  const [trainPercent, setTrainPercent] = useState<number>(75);

  const backtest = useMemo(
    () => runTimeBasedBacktest(rows, trainPercent, businessMode),
    [rows, trainPercent, businessMode]
  );

  const availableMenus = useMemo(() => {
    const set = new Set([
      ...backtest.menusInTest,
      ...backtest.menusInTrain,
    ]);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [backtest.menusInTest, backtest.menusInTrain]);

  const [selectedMenu, setSelectedMenu] = useState<string>('');

  useEffect(() => {
    if (availableMenus.length > 0 && !availableMenus.includes(selectedMenu)) {
      setSelectedMenu(availableMenus[0]);
    }
  }, [availableMenus, selectedMenu]);

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl card-surface p-10 text-center space-y-4 max-w-2xl mx-auto my-8">
        <div className="w-12 h-12 rounded-2xl bg-surface-elevated border border-border text-primary-ink flex items-center justify-center mx-auto">
          <FlaskConical className="w-6 h-6" />
        </div>
        <h1 className="type-h1 text-primary-ink">
          Belum ada data untuk evaluasi model
        </h1>
        <p className="text-sm text-ink-muted">
          {isDaily
            ? 'Muat 90 hari data contoh harian atau unggah dataset Excel harian Anda untuk menjalankan time-based backtest pada hari yang belum pernah dilihat model.'
            : 'Muat 30 event data contoh atau unggah dataset Excel Anda untuk menjalankan time-based backtest pada event yang belum pernah dilihat model.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onLoadSampleData}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-bold hover:bg-accent-hover transition-colors"
          >
            <Database className="w-4 h-4" />
            <span>
              {isDaily ? 'Gunakan Data Contoh Harian' : 'Gunakan Data Contoh'}
            </span>
          </button>
          <button
            type="button"
            onClick={onGoToDataHistoris}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors"
          >
            <span>Ke Data Historis</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (!backtest.ok) {
    return (
      <div className="rounded-2xl card-surface p-10 text-center space-y-4 max-w-2xl mx-auto my-8">
        <h1 className="type-h1 text-primary-ink">
          {isDaily
            ? 'Jumlah hari belum mencukupi untuk backtest'
            : 'Jumlah event belum mencukupi untuk backtest'}
        </h1>
        <p className="text-sm text-ink-muted">{backtest.errorReason}</p>
        <button
          type="button"
          onClick={onGoToDataHistoris}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors"
        >
          <span>Tambah Data Historis</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const manualStrategy = backtest.strategies.find(
    (s) => s.shortName === 'Manual'
  );
  const defaultModeStrategy =
    backtest.strategies.find((s) =>
      isDaily ? s.shortName === 'Recommended P80' : s.shortName === 'Safe P95'
    ) ?? backtest.strategies[backtest.strategies.length - 1];

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-8">
      {/* Print-Only Header for Clean Evaluasi PDF */}
      <div className="print-only hidden items-center justify-between border-b border-slate-300 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <LogoMark size={34} />
          <div>
            <div className="flex items-center gap-2">
              <p className="text-lg font-extrabold text-[#002F63]">
                {isDaily
                  ? 'CaterWise — Evaluasi Model (Usaha Harian)'
                  : 'CaterWise — Evaluasi Model (Katering Event)'}
              </p>
              {isSampleData && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded border border-slate-400 text-slate-700">
                  Data simulasi
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600">
              Zero Waste, More Money · Time-Based Backtest ({trainPercent}% Latih /{' '}
              {100 - trainPercent}% Uji · {formatNumber(backtest.testItemsCount)}{' '}
              item uji)
            </p>
          </div>
        </div>
        <span className="text-xs text-slate-600">
          Dicetak: {formatDateId(new Date().toISOString())}
        </span>
      </div>

      {/* Consistent Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="type-h1 text-primary-ink">
              Evaluasi Model (Time-Based Backtest)
            </h1>
            {isSampleData && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-surface-elevated border border-border text-ink-muted">
                Data simulasi
              </span>
            )}
          </div>
          <p className="text-sm text-ink-muted flex items-center gap-2">
            <Info className="w-4 h-4 text-primary-ink shrink-0" />
            <span>
              {isDaily
                ? 'Evaluasi memakai hari yang tidak digunakan untuk melatih model.'
                : 'Evaluasi memakai event yang tidak digunakan untuk melatih model.'}
            </span>
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-3 shrink-0">
          {/* Train/Test Split Slider */}
          <div className="rounded-2xl card-surface-elevated px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="space-y-0.5">
              <label
                htmlFor="backtest-split-slider"
                className="block text-xs font-bold text-primary-ink tabular-nums"
              >
                Porsi Data Latih Awal: {trainPercent}%
              </label>
              <p className="text-[11px] text-ink-muted tabular-nums">
                {backtest.trainEventsCount} {isDaily ? 'hari latih' : 'hari/event latih'} ·{' '}
                {backtest.testEventsCount} {isDaily ? 'hari uji' : 'event uji'} (
                {formatNumber(backtest.testItemsCount)}{' '}
                {isDaily ? 'menu-hari' : 'menu-event'})
              </p>
            </div>
            <input
              id="backtest-split-slider"
              type="range"
              min={50}
              max={90}
              step={5}
              value={trainPercent}
              onChange={(e) => setTrainPercent(Number(e.target.value))}
              className="w-36 accent-[#86D311] cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm font-semibold hover:bg-surface-elevated transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-primary-ink" />
            <span>Unduh Evaluasi (PDF)</span>
          </button>
        </div>
      </div>

      {/* Plain-Language Trade-Off Insight Card */}
      <motion.div
        initial={{opacity: 0, y: 8}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: 0.2}}
        className="rounded-2xl bg-[#002F63] text-white p-6 border border-[#0A4285] flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#86D311]">
            <ShieldCheck className="w-4 h-4" />
            <span>Ringkasan Trade-Off Layanan vs Sisa (Out-of-Sample)</span>
          </div>
          <p className="text-base sm:text-lg font-bold leading-snug text-balance">
            {backtest.tradeOffInsight ||
              `Pada ${formatNumber(backtest.testEventsCount)} ${isDaily ? 'hari uji' : 'event uji'}, ${defaultModeStrategy?.name} mencatat sisa ${formatDecimal(defaultModeStrategy?.avgLeftoverPercent ?? 0)}% dibanding ${formatDecimal(manualStrategy?.avgLeftoverPercent ?? 0)}% pada manual.`}
          </p>
        </div>
        <div className="text-xs text-slate-300 shrink-0 tabular-nums">
          Total diuji: {formatNumber(backtest.testItemsCount)} item menu
        </div>
      </motion.div>

      {/* 4 Core Evaluation Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl card-surface-elevated p-5 space-y-1">
          <p className="text-xs font-medium text-ink-muted">
            MAE (Rata-rata Kesalahan)
          </p>
          <p className="text-3xl font-extrabold font-mono text-primary-ink">
            <CountUp value={backtest.mae} formatter={formatDecimal} />{' '}
            <span className="text-base font-semibold font-sans">porsi</span>
          </p>
          <p className="text-xs text-ink-muted">
            Selisih absolut rata-rata per menu
          </p>
        </div>

        <div className="rounded-2xl card-surface-elevated p-5 space-y-1">
          <p className="text-xs font-medium text-ink-muted">
            MAPE (Persentase Error)
          </p>
          <p className="text-3xl font-extrabold font-mono text-accent-ink">
            <CountUp value={backtest.mapePercent} formatter={formatPercent} />
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            Setara akurasi{' '}
            {formatPercent(Math.max(0, 100 - backtest.mapePercent))}
          </p>
        </div>

        <div className="rounded-2xl card-surface-elevated p-5 space-y-1">
          <p className="text-xs font-medium text-ink-muted">
            Bias (Mean Signed Error)
          </p>
          <p className="text-3xl font-extrabold font-mono text-primary-ink tabular-nums">
            {backtest.bias >= 0 ? '+' : ''}
            <CountUp value={backtest.bias} formatter={formatDecimal} />{' '}
            <span className="text-base font-semibold font-sans">porsi</span>
          </p>
          <p className="text-xs text-ink-muted">
            {backtest.bias >= 0
              ? 'Buffer positif (aman terhadap kehabisan)'
              : 'Cenderung lebih rendah dari konsumsi'}
          </p>
        </div>

        <div className="rounded-2xl card-surface-elevated p-5 space-y-1">
          <p className="text-xs font-medium text-ink-muted">
            Kehabisan Default ({isDaily ? 'P80' : 'Safe P95'})
          </p>
          <p
            className={`text-3xl font-extrabold font-mono ${
              (defaultModeStrategy?.stockoutRatePercent ?? 0) <= 5
                ? 'text-accent-ink'
                : (defaultModeStrategy?.stockoutRatePercent ?? 0) <= 22
                ? 'text-primary-ink'
                : 'text-danger'
            }`}
          >
            <CountUp
              value={defaultModeStrategy?.stockoutRatePercent ?? 0}
              formatter={formatPercent}
            />
          </p>
          <p className="text-xs text-ink-muted tabular-nums flex items-center gap-1">
            {(defaultModeStrategy?.stockoutCount ?? 0) > 0 && (
              <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0" />
            )}
            <span>
              {formatNumber(defaultModeStrategy?.stockoutCount ?? 0)} dari{' '}
              {formatNumber(backtest.testItemsCount)}{' '}
              {isDaily ? 'menu-hari' : 'menu-event'}
            </span>
          </p>
        </div>
      </div>

      {/* 5-Option Service-Level Trade-Off Comparison Table */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="type-h2 text-primary-ink">
              {isDaily
                ? 'Perbandingan Trade-Off 5 Opsi pada Hari Uji yang Sama'
                : 'Perbandingan Trade-Off 5 Opsi pada Event Uji yang Sama'}
            </h2>
            <p className="text-xs text-ink-muted">
              Menampilkan keseimbangan antara sisa makanan (waste) dan risiko kehabisan di tiap tingkat layanan.
            </p>
          </div>
          <span className="text-xs font-semibold text-accent-ink inline-flex items-center gap-1.5">
            <Award className="w-4 h-4" />
            <span>Disorot: sisa terendah dengan kehabisan ≤ 5%</span>
          </span>
        </div>

        <div className="overflow-x-auto rounded-2xl card-surface">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-elevated text-xs font-semibold text-ink-muted">
                <th className="py-3.5 px-4">Opsi Produksi</th>
                <th className="py-3.5 px-4 text-right">Rata-rata Sisa (%)</th>
                <th className="py-3.5 px-4 text-right">Biaya Waste (Rp)</th>
                <th className="py-3.5 px-4 text-right">Jumlah Menu Kehabisan</th>
                <th className="py-3.5 px-4 text-right">Persentase Kehabisan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {backtest.strategies.map((s) => {
                const isBest = Boolean(s.isBestBalance);
                return (
                  <tr
                    key={s.name}
                    className={
                      isBest
                        ? 'bg-success-bg/70 ring-1 ring-inset ring-success-border font-semibold'
                        : 'hover:bg-surface-elevated/40'
                    }
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-primary-ink font-bold">
                          {s.name}
                        </span>
                        {isBest && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-accent text-accent-foreground">
                            <Award className="w-3 h-3" />
                            <span>
                              {s.stockoutRatePercent <= 5
                                ? 'Keseimbangan Terbaik'
                                : 'Kehabisan Terendah'}
                            </span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-mono tabular-nums ${
                        isBest ? 'text-accent-ink font-extrabold' : 'text-ink'
                      }`}
                    >
                      {formatPercent(s.avgLeftoverPercent)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-danger font-semibold">
                      {formatRupiah(s.totalWasteCost)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-ink">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <span>{formatNumber(s.stockoutCount)} menu</span>
                        {s.isCensoredStockout && (
                          <div className="relative group inline-block no-print">
                            <button
                              type="button"
                              aria-label={`Catatan pengukuran kehabisan untuk ${s.name}`}
                              className="text-ink-muted hover:text-primary-ink align-middle"
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                            <div
                              role="tooltip"
                              className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute right-0 bottom-full mb-2 w-72 rounded-xl bg-surface border border-border-strong shadow-lg p-3 text-left font-sans text-xs text-ink-muted z-20"
                            >
                              Tidak terukur penuh, karena konsumsi tercatat tidak bisa melebihi makanan yang tersedia.
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-ink">
                      {formatPercent(s.stockoutRatePercent)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-ink-muted">
          Catatan Manual &amp; Tradisional: Tidak terukur penuh, karena konsumsi tercatat tidak bisa melebihi makanan yang tersedia.
        </p>
      </div>

      {/* Breakdown Evaluation by Event Type (or Day in Daily Mode) */}
      {backtest.eventTypeBreakdown.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="type-h2 text-primary-ink">
                {isDaily
                  ? 'Evaluasi per Hari pada Data Uji'
                  : 'Evaluasi per Jenis Event pada Data Uji'}
              </h2>
              <p className="text-xs text-ink-muted">
                {isDaily
                  ? 'Rincian kesalahan prediksi, rata-rata sisa (Recommended P80), dan tingkat kehabisan untuk tiap hari.'
                  : 'Rincian kesalahan prediksi, rata-rata sisa (Recommended P80), dan tingkat kehabisan untuk tiap jenis acara.'}
              </p>
            </div>
          </div>

          {backtest.worstEventTypeInsight && (
            <div className="rounded-2xl border border-warning-border bg-warning-bg px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-warning font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{backtest.worstEventTypeInsight}</span>
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl card-surface">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-elevated text-xs font-semibold text-ink-muted">
                  <th className="py-3.5 px-4">
                    {isDaily ? 'Hari' : 'Jenis Event'}
                  </th>
                  <th className="py-3.5 px-4 text-right">
                    {isDaily ? 'Jumlah Hari Uji' : 'Jumlah Event Uji'}
                  </th>
                  <th className="py-3.5 px-4 text-right">MAPE</th>
                  <th className="py-3.5 px-4 text-right">Rata-rata Sisa (%)</th>
                  <th className="py-3.5 px-4 text-right">Kehabisan Aggressive</th>
                  <th className="py-3.5 px-4 text-right">Kehabisan Recommended</th>
                  <th className="py-3.5 px-4 text-right">Kehabisan Safe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {backtest.eventTypeBreakdown.map((row, idx) => {
                  const isWorst =
                    idx === 0 && backtest.eventTypeBreakdown.length > 1;
                  return (
                    <tr
                      key={row.jenisEvent}
                      className={
                        isWorst
                          ? 'bg-warning-bg/35 hover:bg-warning-bg/50'
                          : 'hover:bg-surface-elevated/40'
                      }
                    >
                      <td className="py-3.5 px-4 font-bold text-primary-ink">
                        {row.jenisEvent}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-ink">
                        {formatNumber(row.testEventsCount)}{' '}
                        {isDaily ? 'hari' : 'event'}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono tabular-nums font-semibold ${
                          isWorst ? 'text-warning' : 'text-ink'
                        }`}
                      >
                        {formatPercent(row.mapePercent)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-ink">
                        {formatPercent(row.avgLeftoverPercent)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-ink">
                        {formatPercent(row.aggressiveStockoutRatePercent)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-ink">
                        {formatPercent(row.recommendedStockoutRatePercent)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-accent-ink font-semibold">
                        {formatPercent(row.safeStockoutRatePercent)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Charts: Honest Learning Curve + Scatter + 5-Option Leftover Bar */}
      <Suspense fallback={<ChartSkeleton />}>
        <EvaluationCharts
          learningCurve={backtest.learningCurve}
          learningCurveInsight={backtest.learningCurveInsight}
          strategies={backtest.strategies}
          scatterPoints={backtest.scatterPoints}
          selectedMenu={selectedMenu}
          availableMenus={availableMenus}
          onSelectMenu={setSelectedMenu}
          testEventsCount={backtest.testEventsCount}
          isDark={isDark}
        />
      </Suspense>

      {/* Keterbatasan Card */}
      <div className="rounded-2xl card-surface-elevated p-6 space-y-3">
        <div className="flex items-center gap-2 text-primary-ink">
          <AlertTriangle className="w-5 h-5 text-warning shrink-0" />
          <h2 className="type-h2">Keterbatasan</h2>
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-ink-muted">
          <li className="rounded-xl border border-border bg-surface p-3.5 space-y-0.5">
            <p className="font-bold text-primary-ink">1. Data simulasi</p>
            <p>
              Dataset contoh bawaan dibuat secara deterministik untuk simulasi; performa di lapangan mengikuti pola data historis usaha Anda.
            </p>
          </li>
          <li className="rounded-xl border border-border bg-surface p-3.5 space-y-0.5">
            <p className="font-bold text-primary-ink">
              2. Evaluasi hanya pada data yang dimuat
            </p>
            <p>
              Metrik MAE, MAPE, dan sisa hanya mencerminkan rentang data yang tersedia pada saat backtest, bukan di luar variasi menu atau musim baru.
            </p>
          </li>
          <li className="rounded-xl border border-border bg-surface p-3.5 space-y-0.5">
            <p className="font-bold text-primary-ink">
              3. Konsumsi bisa lebih rendah dari permintaan jika makanan pernah habis
            </p>
            <p>
              Saat makanan sempat kehabisan, jumlah terjual/terkonsumsi dibatasi stok yang disiapkan sehingga permintaan asli bisa lebih tinggi.
            </p>
          </li>
          <li className="rounded-xl border border-border bg-surface p-3.5 space-y-0.5">
            <p className="font-bold text-primary-ink">
              4. Validasi nyata dilakukan lewat pilot katering
            </p>
            <p>
              Uji coba operasional langsung (pilot) bersama tim dapur katering/outlet tetap diperlukan untuk memvalidasi penghematan dan kesiapan stok nyata.
            </p>
          </li>
          <li className="rounded-xl border border-border bg-surface p-3.5 space-y-0.5 md:col-span-2">
            <p className="font-bold text-primary-ink">
              5. Faktor eksternal di luar fitur model
            </p>
            <p>
              Faktor di luar jumlah tamu, durasi, dan jenis event (komposisi menu, cuaca, profil tamu) belum dimodelkan penuh dan terserap dalam margin pengaman.
            </p>
          </li>
        </ul>
      </div>
    </div>
  );
};
