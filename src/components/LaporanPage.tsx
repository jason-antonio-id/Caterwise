import React, {lazy, Suspense} from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  Printer,
  RefreshCw,
} from 'lucide-react';
import {motion} from 'motion/react';
import {ActiveEvent, HistoricalRow} from '../types/catering';
import {BusinessMode} from '../types/ui';
import {
  formatDateId,
  formatNumber,
  formatPercent,
  formatRupiah,
} from '../utils/formatters';
import {
  buildLeftoverTimeline,
  buildWeekdayLeftoverStats,
  computeHistoricalSummary,
} from '../utils/model';
import {exportEventReportToExcel} from '../utils/reportExport';
import {CountUp} from './CountUp';
import {LogoMark} from './LogoMark';
import {ChartSkeleton} from './Skeletons';

const ReportCharts = lazy(() =>
  import('./charts/ReportCharts').then((m) => ({default: m.ReportCharts}))
);

type MenuReportStatus = 'Aman' | 'Sisa tinggi' | 'Perlu refill darurat';

interface LaporanPageProps {
  businessMode: BusinessMode;
  events: ActiveEvent[];
  historicalRows: HistoricalRow[];
  selectedEventId: string | null;
  isSampleData: boolean;
  isDark: boolean;
  onSelectEvent: (eventId: string) => void;
  onAppendAndRetrain: (eventId: string) => void;
  onGoToCatatAktual: () => void;
  onGoToEventBaru: () => void;
}

export const LaporanPage: React.FC<LaporanPageProps> = ({
  businessMode,
  events,
  historicalRows,
  selectedEventId,
  isSampleData,
  isDark,
  onSelectEvent,
  onAppendAndRetrain,
  onGoToCatatAktual,
  onGoToEventBaru,
}) => {
  const isDaily = businessMode === 'daily';
  const recordedEvents = events.filter((e) => e.status === 'recorded');
  const currentEvent =
    recordedEvents.find((e) => e.id === selectedEventId) ??
    recordedEvents[0] ??
    null;

  if (recordedEvents.length === 0 || !currentEvent) {
    return (
      <div className="rounded-2xl card-surface p-10 text-center space-y-4 max-w-2xl mx-auto my-8">
        <h1 className="type-h1 text-primary-ink">
          Belum ada laporan hasil aktual
        </h1>
        <p className="text-sm text-ink-muted">
          {events.length > 0
            ? isDaily
              ? 'Catat hasil hari ini pada rencana yang sudah dikonfirmasi untuk melihat laporan akurasi, pola hari dalam seminggu, biaya waste, dan penghematan.'
              : 'Catat hasil aktual pada event yang sudah dikonfirmasi untuk melihat laporan akurasi, status stok, biaya waste, dan penghematan.'
            : isDaily
            ? 'Buat rencana hari ini dan catat hasil aktualnya untuk menampilkan laporan analisis.'
            : 'Buat event baru dan catat hasil aktualnya untuk menampilkan laporan analisis.'}
        </p>
        <button
          type="button"
          onClick={events.length > 0 ? onGoToCatatAktual : onGoToEventBaru}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors"
        >
          <span>
            {events.length > 0
              ? isDaily
                ? 'Ke Halaman Catat Hasil Hari Ini'
                : 'Ke Halaman Catat Hasil Aktual'
              : isDaily
              ? 'Buat Rencana Hari Ini'
              : 'Buat Event Baru'}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  let totalLeftovers = 0;
  let totalWasteCost = 0;
  let totalActualPrepared = 0;
  let totalActualPreparedCost = 0;
  let totalTraditionalCost = 0;
  let sumMapePct = 0;
  let stockoutCount = 0;
  let nearlyOutCount = 0;
  let kehabisanCount = 0;

  const menuComparison = currentEvent.items.map((item) => {
    const actual = item.actual ?? {
      disiapkan: item.initialAllocation,
      refill: Math.max(0, item.finalPortions - item.initialAllocation),
      leftovers: 0,
    };
    const isKehabisan = Boolean(actual.kehabisan);
    if (isKehabisan) {
      kehabisanCount += 1;
    }

    const totalPrepared = actual.disiapkan + actual.refill;
    const actualConsumed = Math.max(0, totalPrepared - actual.leftovers);
    const wasteCost = actual.leftovers * item.biaya_per_porsi;
    const diff = actualConsumed - item.finalPortions;

    const apePct =
      (Math.abs(item.finalPortions - actualConsumed) /
        Math.max(1, actualConsumed)) *
      100;
    const accuracyPct = Math.max(0, Math.min(100, 100 - apePct));

    let status: MenuReportStatus = 'Aman';
    if (isKehabisan || actualConsumed > item.finalPortions) {
      status = 'Perlu refill darurat';
      stockoutCount += 1;
      nearlyOutCount += 1;
    } else if (totalPrepared > 0 && actual.leftovers > 0.1 * totalPrepared) {
      status = 'Sisa tinggi';
    } else if (
      totalPrepared > 0 &&
      actual.leftovers <= Math.max(2, Math.round(totalPrepared * 0.03))
    ) {
      nearlyOutCount += 1;
    }

    totalLeftovers += actual.leftovers;
    totalWasteCost += wasteCost;
    totalActualPrepared += totalPrepared;
    totalActualPreparedCost += totalPrepared * item.biaya_per_porsi;
    totalTraditionalCost += item.traditionalPortions * item.biaya_per_porsi;
    sumMapePct += apePct;

    return {
      menu: item.menu,
      stall: item.stall,
      prediksi: item.finalPortions,
      aktualTerkonsumsi: actualConsumed,
      totalDisiapkan: totalPrepared,
      leftovers: actual.leftovers,
      selisih: diff,
      accuracyPct,
      status,
      wasteCost,
      kehabisan: isKehabisan,
    };
  });

  const itemCount = Math.max(1, menuComparison.length);
  const overallMapePct = sumMapePct / itemCount;
  const overallAccuracyPct = Math.max(
    0,
    Math.min(100, 100 - overallMapePct)
  );
  const stockoutRatePct = (stockoutCount / itemCount) * 100;

  const savingVsTraditional = totalTraditionalCost - totalActualPreparedCost;
  const savingPct =
    totalTraditionalCost > 0
      ? (savingVsTraditional / totalTraditionalCost) * 100
      : 0;
  const eventLeftoverPct =
    totalActualPrepared > 0 ? (totalLeftovers / totalActualPrepared) * 100 : 0;
  const historicalAvgLeftoverPct =
    computeHistoricalSummary(historicalRows).avgLeftoverPercent;
  const leftoverDelta = eventLeftoverPct - historicalAvgLeftoverPct;

  const timelineData = buildLeftoverTimeline(historicalRows, recordedEvents);
  const weekdayStats = isDaily
    ? buildWeekdayLeftoverStats(historicalRows, recordedEvents)
    : undefined;

  const displayBuyerOrGuestCount =
    currentEvent.actualBuyers ?? currentEvent.jumlah_tamu;

  const handlePrintPdf = () => {
    window.print();
  };

  const handleExportExcel = () => {
    exportEventReportToExcel(
      currentEvent,
      {
        totalLeftovers,
        totalWasteCost,
        savingVsTraditional,
        accuracyPercent: overallAccuracyPct,
        nearlyOutCount,
        kehabisanCount,
        menuRows: menuComparison,
      },
      businessMode
    );
  };

  return (
    <div className="space-y-8">
      {/* Print-Only Brand Header for Clean 1-Page PDF */}
      <div className="print-only hidden items-center justify-between border-b border-slate-300 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <LogoMark size={34} />
          <div>
            <p className="text-lg font-extrabold text-[#002F63]">
              {isDaily
                ? 'CaterWise — Laporan Produksi Harian'
                : 'CaterWise — Laporan Produksi Event'}
            </p>
            <p className="text-xs text-slate-600">
              Zero Waste, More Money · {currentEvent.nama_event} (
              {currentEvent.jenis_event} ·{' '}
              {formatNumber(displayBuyerOrGuestCount)}{' '}
              {isDaily ? 'Pembeli' : 'Tamu'})
            </p>
          </div>
        </div>
        <span className="text-xs text-slate-600">
          Dicetak: {formatDateId(new Date().toISOString())}
        </span>
      </div>

      {/* Consistent Page Header */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold text-accent-ink tabular-nums">
              {currentEvent.jenis_event} ·{' '}
              {formatNumber(displayBuyerOrGuestCount)}{' '}
              {isDaily ? 'Pembeli' : 'Tamu'} · Dicatat{' '}
              {formatDateId(currentEvent.recordedAt ?? currentEvent.createdAt)}
            </p>
            {isSampleData && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-surface-elevated border border-border text-ink-muted">
                Data simulasi
              </span>
            )}
          </div>
          <h1 className="type-h1 text-primary-ink text-balance">
            Laporan Analisis: {currentEvent.nama_event}
          </h1>
          <p className="text-sm text-ink-muted">
            {isDaily
              ? 'Evaluasi akurasi berbasis MAPE, risiko kehabisan, pola sisa makanan Senin–Minggu, dan penghematan biaya harian.'
              : 'Evaluasi akurasi berbasis MAPE, risiko kehabisan, sisa makanan, dan penghematan biaya untuk perbaikan model berkelanjutan.'}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5 shrink-0">
          {recordedEvents.length > 1 && (
            <select
              aria-label={isDaily ? 'Pilih Laporan Harian' : 'Pilih Event Laporan'}
              value={currentEvent.id}
              onChange={(e) => onSelectEvent(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-border-strong bg-surface text-sm font-semibold text-primary-ink focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {recordedEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.nama_event} ({ev.jenis_event})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm font-semibold hover:bg-surface-elevated transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-primary-ink" />
            <span>Unduh Laporan PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm font-semibold hover:bg-surface-elevated transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-accent-ink" />
            <span>Ekspor Hasil ke Excel</span>
          </button>

          {currentEvent.addedToDataset ? (
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-success-border bg-success-bg text-accent-ink text-sm font-bold whitespace-nowrap">
              <CheckCircle2 className="w-4 h-4" />
              <span>Sudah Ditambahkan ke Dataset</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAppendAndRetrain(currentEvent.id)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-extrabold hover:bg-accent-hover transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Tambahkan ke Dataset dan Latih Ulang Model</span>
            </button>
          )}
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <motion.div
          initial={{opacity: 0, y: 10}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.2}}
          className="rounded-2xl card-surface-elevated p-5 space-y-1.5"
        >
          <p className="text-xs font-medium text-ink-muted">Total Leftovers</p>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-primary-ink">
            <CountUp value={totalLeftovers} formatter={formatNumber} />{' '}
            <span className="text-sm font-semibold font-sans">porsi</span>
          </p>
          <div className="flex items-center gap-1 text-xs tabular-nums">
            {leftoverDelta <= 0 ? (
              <span className="inline-flex items-center gap-1 font-semibold text-accent-ink">
                <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {formatPercent(Math.abs(leftoverDelta))} di bawah rata-rata
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-danger">
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                <span>+{formatPercent(leftoverDelta)} di atas rata-rata</span>
              </span>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{opacity: 0, y: 10}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.2, delay: 0.04}}
          className="rounded-2xl card-surface-elevated p-5 space-y-1.5"
        >
          <p className="text-xs font-medium text-ink-muted">Biaya Waste</p>
          <p className="text-2xl font-extrabold font-mono text-danger">
            <CountUp value={totalWasteCost} formatter={formatRupiah} />
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            {formatPercent(eventLeftoverPct)} dari total disiapkan
          </p>
        </motion.div>

        <motion.div
          initial={{opacity: 0, y: 10}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.2, delay: 0.08}}
          className="rounded-2xl bg-[#002F63] text-white p-5 space-y-1.5 border border-[#0A4285]"
        >
          <p className="text-xs font-medium text-slate-200">
            Penghematan vs Tradisional
          </p>
          <p className="text-2xl font-extrabold font-mono text-[#86D311]">
            {savingVsTraditional >= 0 ? '+' : ''}
            <CountUp value={savingVsTraditional} formatter={formatRupiah} />
          </p>
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-200">
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                {savingVsTraditional >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#86D311]" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5 text-amber-300" />
                )}
                <span>
                  {savingVsTraditional >= 0 ? 'Hemat' : 'Selisih'}{' '}
                  {formatPercent(Math.abs(savingPct))}
                </span>
              </span>

              <div className="relative group inline-block">
                <button
                  type="button"
                  aria-label="Penjelasan baseline penghematan"
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white underline decoration-dotted"
                >
                  <Info className="w-3.5 h-3.5" />
                  <span>Baseline</span>
                </button>
                <div
                  role="tooltip"
                  className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute right-0 bottom-full mb-2 w-72 rounded-xl bg-surface border border-border-strong shadow-lg p-3 text-xs text-ink z-20"
                >
                  <p className="font-bold text-primary-ink mb-0.5">
                    Catatan Perbandingan Penghematan
                  </p>
                  <p className="text-ink-muted leading-relaxed">
                    Dibandingkan dengan baseline formula tradisional (estimasi), bukan sisa yang benar-benar terjadi.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{opacity: 0, y: 10}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.2, delay: 0.12}}
          className="rounded-2xl card-surface-elevated p-5 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-medium text-ink-muted">
              Akurasi (MAPE)
            </p>
            <div className="relative group inline-block">
              <button
                type="button"
                aria-label="Penjelasan rumus akurasi MAPE"
                className="text-ink-muted hover:text-primary-ink"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
              <div
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute right-0 bottom-full mb-2 w-64 rounded-xl bg-surface border border-border-strong shadow-lg p-3 text-xs text-ink z-20"
              >
                <p className="font-bold text-primary-ink mb-0.5">
                  Rumus Akurasi Berbasis MAPE
                </p>
                <p className="text-ink-muted leading-relaxed">
                  100% - rata-rata (|Prediksi - Aktual| / Aktual × 100%) per menu. Stockout tetap ditampilkan terpisah agar kekurangan stok tidak tersembunyi.
                </p>
              </div>
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-accent-ink">
            <CountUp value={overallAccuracyPct} formatter={formatPercent} />
          </p>
          <p className="text-xs font-semibold tabular-nums text-ink-muted">
            Stockout:{' '}
            <span
              className={
                stockoutCount > 0 ? 'text-danger font-bold' : 'text-accent-ink'
              }
            >
              {formatNumber(stockoutCount)} menu ({formatPercent(stockoutRatePct)})
            </span>
          </p>
        </motion.div>

        <motion.div
          initial={{opacity: 0, y: 10}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.2, delay: 0.16}}
          className="rounded-2xl card-surface-elevated p-5 space-y-1.5"
        >
          <p className="text-xs font-medium text-ink-muted">
            Menu hampir kehabisan
          </p>
          <p
            className={`text-2xl sm:text-3xl font-extrabold font-mono ${
              nearlyOutCount > 0 ? 'text-warning' : 'text-accent-ink'
            }`}
          >
            <CountUp value={nearlyOutCount} formatter={formatNumber} />{' '}
            <span className="text-sm font-semibold font-sans text-ink-muted">
              / {menuComparison.length} menu
            </span>
          </p>
          <p className="text-xs text-ink-muted">
            {nearlyOutCount > 0
              ? 'Melebihi rencana atau sisa ≤3%'
              : 'Semua menu punya buffer aman'}
          </p>
        </motion.div>

        <motion.div
          initial={{opacity: 0, y: 10}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.2, delay: 0.2}}
          className="rounded-2xl card-surface-elevated p-5 space-y-1.5"
        >
          <p className="text-xs font-medium text-ink-muted">
            Kejadian Kehabisan
          </p>
          <p
            className={`text-2xl sm:text-3xl font-extrabold font-mono ${
              kehabisanCount > 0 ? 'text-danger' : 'text-accent-ink'
            }`}
          >
            <CountUp value={kehabisanCount} formatter={formatNumber} />{' '}
            <span className="text-sm font-semibold font-sans text-ink-muted">
              menu
            </span>
          </p>
          <p className="text-xs text-ink-muted">
            {kehabisanCount > 0
              ? 'Menu tercatat sempat habis'
              : 'Tidak ada menu sempat habis'}
          </p>
        </motion.div>
      </div>

      {/* Charts Grid (Lazy Loaded) */}
      <Suspense fallback={<ChartSkeleton />}>
        <ReportCharts
          businessMode={businessMode}
          menuComparison={menuComparison}
          timelineData={timelineData}
          weekdayStats={weekdayStats}
          isDark={isDark}
        />
      </Suspense>

      {/* Detailed Comparison Table with MAPE per Menu & Status */}
      <div className="space-y-3">
        <h2 className="type-h2 text-primary-ink">
          Rincian Perbandingan & Status per Menu
        </h2>
        <div className="overflow-x-auto rounded-2xl card-surface">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-elevated text-xs font-semibold text-ink-muted">
                <th className="py-3.5 px-4">Menu</th>
                <th className="py-3.5 px-4 text-right">Prediksi</th>
                <th className="py-3.5 px-4 text-right">
                  {isDaily ? 'Masak Awal + Tambahan' : 'Disiapkan + Refill'}
                </th>
                <th className="py-3.5 px-4 text-right">Terkonsumsi</th>
                <th className="py-3.5 px-4 text-right">Leftovers</th>
                <th className="py-3.5 px-4 text-right">Akurasi MAPE</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Biaya Waste</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {menuComparison.map((row) => {
                const statusBadge =
                  row.status === 'Perlu refill darurat'
                    ? 'bg-danger-bg border-danger-border text-danger'
                    : row.status === 'Sisa tinggi'
                    ? 'bg-warning-bg border-warning-border text-warning'
                    : 'bg-success-bg border-success-border text-accent-ink';

                return (
                  <tr
                    key={row.menu}
                    className="hover:bg-surface-elevated/60 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <p className="font-bold text-primary-ink">{row.menu}</p>
                      {!isDaily && (
                        <p className="text-xs text-ink-muted">{row.stall}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-ink-muted">
                      {formatNumber(row.prediksi)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-ink-muted">
                      {formatNumber(row.totalDisiapkan)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-accent-ink">
                      {formatNumber(row.aktualTerkonsumsi)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-danger">
                      {formatNumber(row.leftovers)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-primary-ink">
                      {formatPercent(row.accuracyPct)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${statusBadge}`}
                        >
                          {row.status === 'Aman' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{row.status}</span>
                        </span>
                        {row.kehabisan && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-warning-border bg-warning-bg text-warning text-[11px] font-bold">
                            Sempat habis
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-danger">
                      {formatRupiah(row.wasteCost)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
