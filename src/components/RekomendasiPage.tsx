import React, {useEffect, useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Info,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {motion} from 'motion/react';
import {
  ConfidenceLevel,
  DraftEventInput,
  EventMenuPlan,
  PortionOptionType,
} from '../types/catering';
import {BusinessMode} from '../types/ui';
import {
  addHoursToClock,
  formatNumber,
  formatPercent,
  formatRupiah,
} from '../utils/formatters';
import {CountUp} from './CountUp';

interface RekomendasiPageProps {
  businessMode: BusinessMode;
  draftEvent: DraftEventInput | null;
  plans: EventMenuPlan[];
  onSelectOption: (menu: string, option: PortionOptionType) => void;
  onManualPortionsChange: (menu: string, portions: number) => void;
  onConfirmPlan: () => void;
  onGoToEventBaru: () => void;
}

const CONFIDENCE_STYLES: Record<
  ConfidenceLevel,
  {text: string; bg: string; border: string}
> = {
  Tinggi: {
    text: 'text-accent-ink',
    bg: 'bg-success-bg',
    border: 'border-success-border',
  },
  Sedang: {
    text: 'text-warning',
    bg: 'bg-warning-bg',
    border: 'border-warning-border',
  },
  Rendah: {
    text: 'text-danger',
    bg: 'bg-danger-bg',
    border: 'border-danger-border',
  },
};

const OPTION_RISK_META: Record<
  'aggressive' | 'recommended' | 'safe',
  {
    title: string;
    serviceTag: string;
    runOutPct: number;
    runOutLabel: string;
    wastePct: number;
    wasteLabel: string;
  }
> = {
  aggressive: {
    title: 'Aggressive (P50)',
    serviceTag: '~50% risiko habis',
    runOutPct: 50,
    runOutLabel: '~50%',
    wastePct: 20,
    wasteLabel: 'Rendah',
  },
  recommended: {
    title: 'Recommended (P80)',
    serviceTag: '~20% risiko habis',
    runOutPct: 20,
    runOutLabel: '~20%',
    wastePct: 28,
    wasteLabel: 'Terkendali',
  },
  safe: {
    title: 'Safe (P95)',
    serviceTag: '~5% risiko habis',
    runOutPct: 5,
    runOutLabel: '~5%',
    wastePct: 68,
    wasteLabel: 'Lebih Tinggi',
  },
};

export const RekomendasiPage: React.FC<RekomendasiPageProps> = ({
  businessMode,
  draftEvent,
  plans,
  onSelectOption,
  onManualPortionsChange,
  onConfirmPlan,
  onGoToEventBaru,
}) => {
  const isDaily = businessMode === 'daily';
  const [showExplainer, setShowExplainer] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [isExplaining, setIsExplaining] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/ai/status')
      .then((res) => (res.ok ? res.json() : {available: false}))
      .then((data: {available?: boolean}) => {
        if (!cancelled) {
          setAiAvailable(Boolean(data?.available));
        }
      })
      .catch(() => {
        if (!cancelled) setAiAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setAiExplanation(null);
    setAiError(null);
  }, [draftEvent]);

  if (!draftEvent || plans.length === 0) {
    return (
      <div className="rounded-2xl card-surface p-10 text-center space-y-4 max-w-2xl mx-auto my-8">
        <h1 className="type-h1 text-primary-ink">
          Belum ada rencana rekomendasi aktif
        </h1>
        <p className="text-sm text-ink-muted">
          {isDaily
            ? 'Silakan isi rencana operasional pada halaman Rencana Hari Ini untuk melihat rekomendasi porsi, perkiraan biaya, dan jadwal produksi bertahap.'
            : 'Silakan isi detail acara pada halaman Event Baru untuk melihat rekomendasi porsi, perkiraan biaya, dan jadwal refill tiap stall.'}
        </p>
        <button
          type="button"
          onClick={onGoToEventBaru}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors"
        >
          <span>{isDaily ? 'Buka Rencana Hari Ini' : 'Buat Event Baru'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const handleExplainWithAI = async () => {
    if (!aiAvailable || isExplaining) return;
    setIsExplaining(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          nama_event: draftEvent.nama_event,
          jenis_event: draftEvent.jenis_event,
          jumlah_tamu: draftEvent.jumlah_tamu,
          durasi_jam: draftEvent.durasi_jam,
          items: plans.map((p) => ({
            menu: p.menu,
            aggressive: p.aggressive,
            recommended: p.recommended,
            safe: p.safe,
            confidence: p.confidence,
            sampleCount: p.sampleCount,
            cvMape: p.cvMape ?? p.cv ?? null,
            residualSpread: p.residualSpread ?? p.safe - p.aggressive,
          })),
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {error?: string};
        if (res.status === 503 || res.status === 404) {
          setAiAvailable(false);
        }
        setAiError(
          errBody.error ??
            'Penjelasan AI gagal dimuat. Periksa koneksi atau konfigurasi server.'
        );
        return;
      }
      const data = (await res.json()) as {explanation?: string};
      if (data.explanation) {
        setAiExplanation(data.explanation);
      } else {
        setAiError('Respons penjelasan AI kosong.');
      }
    } catch {
      setAiError('Tidak dapat menghubungi layanan AI.');
    } finally {
      setIsExplaining(false);
    }
  };

  const totalEstimatedCost = plans.reduce(
    (sum, item) => sum + item.finalPortions * item.biaya_per_porsi,
    0
  );
  const totalTraditionalCost = plans.reduce(
    (sum, item) => sum + item.traditionalPortions * item.biaya_per_porsi,
    0
  );
  const totalPlannedPortions = plans.reduce(
    (sum, item) => sum + item.finalPortions,
    0
  );
  const totalTraditionalPortions = plans.reduce(
    (sum, item) => sum + item.traditionalPortions,
    0
  );
  const costSaving = totalTraditionalCost - totalEstimatedCost;
  const savingPercent =
    totalTraditionalCost > 0 ? (costSaving / totalTraditionalCost) * 100 : 0;

  const stallMap = new Map<string, EventMenuPlan[]>();
  plans.forEach((plan) => {
    const list = stallMap.get(plan.stall) ?? [];
    list.push(plan);
    stallMap.set(plan.stall, list);
  });
  const stallGroups = Array.from(stallMap.entries());
  const time1Label = plans[0]?.refillBatches[0]?.timeFormatted ?? '+40%';
  const time2Label = plans[0]?.refillBatches[1]?.timeFormatted ?? '+70%';

  const jamBuka = draftEvent.jam_buka || '08:00';
  const batch1Clock = addHoursToClock(
    jamBuka,
    plans[0]?.refillBatches[0]?.timeHours ?? draftEvent.durasi_jam * 0.4
  );
  const batch2Clock = addHoursToClock(
    jamBuka,
    plans[0]?.refillBatches[1]?.timeHours ?? draftEvent.durasi_jam * 0.7
  );

  return (
    <div className="space-y-8 pb-24">
      {/* Consistent Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-accent-ink tabular-nums">
            <span>
              {draftEvent.jenis_event} · {formatNumber(draftEvent.jumlah_tamu)}{' '}
              {isDaily ? 'Pembeli' : 'Tamu'} ·{' '}
              {isDaily
                ? `Buka ${jamBuka} (${draftEvent.durasi_jam} Jam)`
                : `${draftEvent.durasi_jam} Jam`}
              {!isDaily && draftEvent.waktu_acara ? ` · ${draftEvent.waktu_acara}` : ''}
              {!isDaily && draftEvent.hari_acara ? ` · ${draftEvent.hari_acara}` : ''}
              {!isDaily && draftEvent.jumlah_undangan
                ? ` · dari ${formatNumber(draftEvent.jumlah_undangan)} undangan`
                : ''}
            </span>
            {isDaily && draftEvent.libur && (
              <span className="px-2 py-0.5 rounded-md bg-surface-elevated border border-border text-primary-ink">
                Hari Libur
              </span>
            )}
            {isDaily && draftEvent.hujan && (
              <span className="px-2 py-0.5 rounded-md bg-surface-elevated border border-border text-primary-ink">
                Hari Hujan
              </span>
            )}
          </div>
          <h1 className="type-h1 text-primary-ink text-balance">
            Rekomendasi Porsi: {draftEvent.nama_event}
          </h1>
          <p className="text-sm text-ink-muted">
            {isDaily
              ? 'CaterWise adalah alat bantu keputusan — keputusan masak akhir sepenuhnya berada di tangan Anda sebagai pemilik usaha.'
              : 'CaterWise adalah alat bantu keputusan — keputusan produksi akhir sepenuhnya berada di tangan Anda sebagai tim katering.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="relative group inline-block">
            <button
              type="button"
              disabled={!aiAvailable || isExplaining}
              aria-disabled={!aiAvailable}
              onClick={handleExplainWithAI}
              title={!aiAvailable ? 'Penjelasan AI tidak aktif di versi ini' : undefined}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-primary-ink text-sm font-semibold hover:bg-surface-elevated disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              {isExplaining ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-accent-ink" />
              )}
              <span>
                {isExplaining
                  ? 'Menyusun penjelasan...'
                  : 'Jelaskan rekomendasi ini'}
              </span>
            </button>
            {!aiAvailable && (
              <div
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute left-0 sm:left-auto sm:right-0 top-full mt-2 w-60 rounded-xl bg-surface border border-border-strong shadow-lg p-2.5 text-xs text-ink-muted z-20"
              >
                Penjelasan AI tidak aktif di versi ini
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onConfirmPlan}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-extrabold hover:bg-accent-hover transition-colors whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Konfirmasi Rencana Produksi</span>
          </button>
        </div>
      </div>

      {/* AI Error Alert */}
      {aiError && (
        <div
          role="alert"
          className="rounded-2xl border border-danger-border bg-danger-bg px-4 py-3 text-sm text-danger flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{aiError}</span>
        </div>
      )}

      {/* Optional Gemini AI Explanation Card (only shown when generated) */}
      {aiExplanation && (
        <motion.div
          initial={{opacity: 0, y: 6}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.2}}
          className="rounded-2xl card-surface-elevated p-5 space-y-2 border-accent/40"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-accent-ink">
            <Sparkles className="w-4 h-4" />
            <span>Ringkasan Penjelasan Rekomendasi</span>
          </div>
          <p className="text-sm text-ink leading-relaxed">{aiExplanation}</p>
        </motion.div>
      )}

      {/* Top KPI Comparison Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#002F63] text-white p-5 space-y-1 border border-[#0A4285]">
          <p className="text-xs font-medium text-slate-200">
            Total Estimasi Biaya Rencana
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono">
            <CountUp value={totalEstimatedCost} formatter={formatRupiah} />
          </p>
          <p className="text-xs text-slate-300 tabular-nums">
            {formatNumber(totalPlannedPortions)} total porsi
          </p>
        </div>

        <div className="rounded-2xl card-surface-elevated p-5 space-y-1">
          <p className="text-xs font-medium text-ink-muted">
            Formula Tradisional (1,15x Buffer)
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-ink">
            <CountUp value={totalTraditionalCost} formatter={formatRupiah} />
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            {formatNumber(totalTraditionalPortions)} total porsi
          </p>
        </div>

        <div className="rounded-2xl card-surface-elevated p-5 space-y-1">
          <p className="text-xs font-medium text-ink-muted">
            Estimasi Penghematan
          </p>
          <p
            className={`text-2xl sm:text-3xl font-extrabold font-mono ${
              costSaving >= 0 ? 'text-accent-ink' : 'text-warning'
            }`}
          >
            {costSaving >= 0 ? '+' : ''}
            <CountUp value={costSaving} formatter={formatRupiah} />
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            {costSaving >= 0
              ? `Hemat ${formatPercent(savingPercent)} dari formula lama`
              : `Buffer lebih aman ${formatPercent(Math.abs(savingPercent))}`}
          </p>
        </div>

        <div className="rounded-2xl card-surface-elevated p-5 space-y-1">
          <p className="text-xs font-medium text-ink-muted">
            {isDaily ? `Masak Awal ${jamBuka} (60%)` : 'Porsi Awal di Buffet (60%)'}
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-primary-ink tabular-nums">
            {formatNumber(
              plans.reduce((s, p) => s + p.initialAllocation, 0)
            )}{' '}
            <span className="text-base font-semibold">porsi</span>
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            Sisa{' '}
            {formatNumber(
              totalPlannedPortions -
                plans.reduce((s, p) => s + p.initialAllocation, 0)
            )}{' '}
            {isDaily ? 'porsi untuk masak bertahap' : 'porsi untuk refill'}
          </p>
        </div>
      </div>

      {/* Collapsible Explainer Panel */}
      <div className="rounded-2xl card-surface-elevated">
        <button
          type="button"
          onClick={() => setShowExplainer((prev) => !prev)}
          aria-expanded={showExplainer}
          className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left"
        >
          <div className="flex items-center gap-2.5">
            <Info className="w-4 h-4 text-primary-ink shrink-0" />
            <span className="text-sm font-bold text-primary-ink">
              Cara Model Bekerja & Catatan Pendukung Keputusan
            </span>
          </div>
          {showExplainer ? (
            <ChevronUp className="w-4 h-4 text-ink-muted" />
          ) : (
            <ChevronDown className="w-4 h-4 text-ink-muted" />
          )}
        </button>

        {showExplainer && (
          <div className="px-5 pb-5 pt-3 border-t border-border grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm text-ink-muted leading-relaxed">
            <div className="space-y-1">
              <p className="font-bold text-primary-ink">
                1. Regresi Ridge &amp; Laju per Jenis
              </p>
              <p>
                {isDaily
                  ? 'Jika menu memiliki minimal 12 catatan harian, model memprediksi konsumsi dari jumlah pembeli, jam operasional, hari (Senin–Minggu) beserta laju konsumsi masing-masing hari, serta flag libur/hujan menggunakan regresi ridge.'
                  : 'Jika menu memiliki minimal 12 data historis, model memprediksi konsumsi dengan regresi ridge menggunakan fitur jumlah tamu, durasi acara, jenis event, interaksi tamu × jenis event (laju porsi per tamu berbeda tiap jenis acara), serta waktu/hari acara bila tersedia.'}
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-bold text-primary-ink">
                2. Margin Pengaman per Jenis Event
              </p>
              <p>
                Ketidakpastian diukur dari error out-of-sample (LOOCV / 5-fold CV) khusus untuk jenis event/hari tersebut bila tersedia minimal 8 data sejenis; jika belum cukup, margin diambil dari seluruh jenis.{' '}
                <strong>Aggressive (P50)</strong> ≈ 50% risiko habis,{' '}
                <strong>Recommended (P80)</strong> ≈ 20% risiko habis, dan{' '}
                <strong>Safe (P95)</strong> ≈ 5% risiko habis.
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-bold text-primary-ink">
                3. Kendali Penuh di Tangan Anda
              </p>
              <p>
                {isDaily
                  ? 'CaterWise adalah alat bantu keputusan. Anda dapat memilih tingkat risiko atau mengubah porsi secara manual, dengan strategi masak awal 60% dan tambahan bertahap.'
                  : 'CaterWise adalah alat bantu keputusan. Anda dapat memilih tingkat risiko atau mengubah porsi secara manual, dengan pembagian 60% sajian awal dan 40% jadwal refill.'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Per-Menu Segmented Card Selectors */}
      <div className="space-y-4">
        <h2 className="type-h2 text-primary-ink">Pilihan Porsi per Menu</h2>

        <div className="space-y-5">
          {plans.map((plan, idx) => {
            const confStyle = CONFIDENCE_STYLES[plan.confidence];
            const optionKeys: ('aggressive' | 'recommended' | 'safe')[] = [
              'aggressive',
              'recommended',
              'safe',
            ];

            return (
              <motion.div
                key={plan.menu}
                initial={{opacity: 0, y: 10}}
                animate={{opacity: 1, y: 0}}
                transition={{duration: 0.2, delay: idx * 0.04}}
                className="rounded-2xl card-surface p-5 sm:p-6 space-y-5"
              >
                {/* Card Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="type-h2 text-primary-ink">{plan.menu}</h3>
                      <span className="text-xs text-ink-muted tabular-nums">
                        {isDaily ? '' : `· ${plan.stall} `}·{' '}
                        {formatRupiah(plan.biaya_per_porsi)}/porsi
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted">
                      Metode:{' '}
                      {plan.usedLinearRegression
                        ? isDaily
                          ? 'Regresi Ridge (Pembeli, Jam Ops, Hari & Laju per Hari, Cuaca)'
                          : 'Regresi Ridge (Tamu, Durasi, Jenis & Laju per Jenis)'
                        : 'Rata-rata Tertimbang Terbaru'}{' '}
                      · Formula tradisional:{' '}
                      <span className="tabular-nums font-medium text-ink">
                        {formatNumber(plan.traditionalPortions)} porsi
                      </span>
                    </p>
                    {plan.marginNote && (
                      <p className="text-xs text-ink-muted">
                        {plan.marginNote}
                      </p>
                    )}
                  </div>

                  {/* Confidence Badge with Hover/Focus Tooltip */}
                  <div className="relative group inline-block self-start sm:self-auto">
                    <button
                      type="button"
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold ${confStyle.bg} ${confStyle.border} ${confStyle.text}`}
                    >
                      {plan.confidence === 'Tinggi' ? (
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                      )}
                      <span>Keyakinan {plan.confidence}</span>
                      <Info className="w-3.5 h-3.5 opacity-75" />
                    </button>
                    <div
                      role="tooltip"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute right-0 top-full mt-2 w-72 rounded-xl bg-surface border border-border-strong shadow-lg p-3 text-xs text-ink z-20"
                    >
                      <p className="font-bold text-primary-ink mb-0.5">
                        Keyakinan Berbasis Cross-Validation
                      </p>
                      <p className="text-ink-muted leading-relaxed">
                        {plan.confidenceReason}. Tinggi: ≥12 data & MAPE CV ≤15%; Sedang: ≥5 data & MAPE CV ≤25%; Rendah: &lt;5 data atau MAPE CV &gt;25%.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Censored Demand Warning when historical stockouts occurred */}
                {(plan.kehabisanCount ?? 0) > 0 && (
                  <div className="rounded-xl border border-warning-border bg-warning-bg px-4 py-2.5 text-xs sm:text-sm text-warning flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Pada {formatNumber(plan.kehabisanCount ?? 0)}{' '}
                      {isDaily ? 'hari' : 'event'} sebelumnya makanan sempat habis, kebutuhan sebenarnya mungkin lebih tinggi
                    </span>
                  </div>
                )}

                {/* Segmented 3-Option Selector with Service-Level Risk % */}
                <div
                  role="radiogroup"
                  aria-label={`Opsi porsi untuk ${plan.menu}`}
                  className="grid grid-cols-1 md:grid-cols-3 gap-3 p-1.5 rounded-2xl bg-surface-elevated border border-border"
                >
                  {optionKeys.map((optKey) => {
                    const meta = OPTION_RISK_META[optKey];
                    const portions =
                      optKey === 'aggressive'
                        ? plan.aggressive
                        : optKey === 'recommended'
                        ? plan.recommended
                        : plan.safe;
                    const isSelected = plan.selectedOption === optKey;
                    const isPrimaryDefault = isDaily
                      ? optKey === 'recommended'
                      : optKey === 'safe';
                    const optCost = portions * plan.biaya_per_porsi;
                    const subtitleText =
                      optKey === 'safe'
                        ? isDaily
                          ? 'Tingkat layanan 95% · buffer ekstra aman'
                          : 'Kehabisan makanan di acara lebih merugikan daripada sisa kecil.'
                        : optKey === 'recommended'
                        ? isDaily
                          ? 'Tingkat layanan 80% · default disarankan'
                          : 'Tingkat layanan 80% · opsi seimbang'
                        : 'Kuantil median · hemat biaya maksimal';

                    const badgeText = isSelected
                      ? isPrimaryDefault
                        ? isDaily
                          ? 'Default · Dipilih'
                          : 'Disarankan untuk acara'
                        : 'Dipilih'
                      : isPrimaryDefault && !isDaily
                      ? 'Disarankan untuk acara'
                      : meta.serviceTag;

                    return (
                      <button
                        key={optKey}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => onSelectOption(plan.menu, optKey)}
                        className={`text-left rounded-xl p-4 border transition-all space-y-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                          isSelected
                            ? isPrimaryDefault
                              ? 'bg-[#002F63] text-white border-[#002F63] shadow-sm'
                              : 'bg-surface text-ink border-primary ring-1 ring-primary shadow-xs'
                            : isPrimaryDefault
                            ? 'bg-surface border-accent/60 hover:border-accent text-ink'
                            : 'bg-surface border-transparent hover:border-border-strong text-ink'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs font-bold ${
                              isSelected && isPrimaryDefault
                                ? 'text-[#86D311]'
                                : 'text-primary-ink'
                            }`}
                          >
                            {meta.title}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap ${
                              isSelected && isPrimaryDefault
                                ? 'bg-[#86D311] text-[#002F63]'
                                : isSelected
                                ? 'bg-primary text-primary-foreground'
                                : isPrimaryDefault
                                ? 'bg-accent/20 text-accent-ink'
                                : 'bg-surface-elevated text-ink-muted'
                            }`}
                          >
                            {badgeText}
                          </span>
                        </div>

                        <div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-2xl font-extrabold font-mono tabular-nums">
                              {formatNumber(portions)}
                            </span>
                            <span
                              className={`text-xs font-medium ${
                                isSelected && isPrimaryDefault
                                  ? 'text-slate-200'
                                  : 'text-ink-muted'
                              }`}
                            >
                              porsi
                            </span>
                          </div>
                          <p
                            className={`text-sm font-bold font-mono tabular-nums mt-0.5 ${
                              isSelected && isPrimaryDefault
                                ? 'text-white'
                                : 'text-primary-ink'
                            }`}
                          >
                            {formatRupiah(optCost)}
                          </p>
                          <p
                            className={`text-[11px] mt-1 leading-snug ${
                              isSelected && isPrimaryDefault
                                ? 'text-slate-200'
                                : 'text-ink-muted'
                            }`}
                          >
                            {subtitleText}
                          </p>
                        </div>

                        {/* Risk Meter: Risiko Habis vs Risiko Waste */}
                        <div
                          className={`pt-2 border-t space-y-1.5 text-[11px] ${
                            isSelected && isPrimaryDefault
                              ? 'border-white/15'
                              : 'border-border'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <div className="flex justify-between">
                              <span
                                className={
                                  isSelected && isPrimaryDefault
                                    ? 'text-slate-300'
                                    : 'text-ink-muted'
                                }
                              >
                                Peluang kehabisan
                              </span>
                              <span className="font-mono font-semibold tabular-nums">
                                {meta.runOutLabel}
                              </span>
                            </div>
                            <div
                              className={`h-1.5 rounded-full overflow-hidden ${
                                isSelected && isPrimaryDefault
                                  ? 'bg-white/15'
                                  : 'bg-surface-elevated'
                              }`}
                            >
                              <div
                                className="h-full rounded-full bg-amber-400"
                                style={{width: `${meta.runOutPct}%`}}
                              />
                            </div>
                          </div>

                          <div className="space-y-0.5">
                            <div className="flex justify-between">
                              <span
                                className={
                                  isSelected && isPrimaryDefault
                                    ? 'text-slate-300'
                                    : 'text-ink-muted'
                                }
                              >
                                Risiko sisa (waste)
                              </span>
                              <span className="font-semibold">
                                {meta.wasteLabel}
                              </span>
                            </div>
                            <div
                              className={`h-1.5 rounded-full overflow-hidden ${
                                isSelected && isPrimaryDefault
                                  ? 'bg-white/15'
                                  : 'bg-surface-elevated'
                              }`}
                            >
                              <div
                                className="h-full rounded-full bg-[#86D311]"
                                style={{width: `${meta.wastePct}%`}}
                              />
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Human-in-the-loop Manual Override */}
                <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label
                    htmlFor={`manual-${plan.menu}`}
                    className="text-xs sm:text-sm font-semibold text-ink"
                  >
                    Sesuaikan Jumlah Final (Human-in-the-Loop):
                  </label>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <input
                        id={`manual-${plan.menu}`}
                        type="number"
                        min={1}
                        value={plan.finalPortions}
                        onChange={(e) => {
                          const val = Math.max(1, Number(e.target.value) || 0);
                          onManualPortionsChange(plan.menu, val);
                        }}
                        className="w-28 px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-right font-mono font-bold text-sm text-primary-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                      <span className="text-xs text-ink-muted">porsi</span>
                    </div>
                    <span className="text-sm font-bold font-mono text-primary-ink tabular-nums min-w-[115px] text-right">
                      {formatRupiah(plan.finalPortions * plan.biaya_per_porsi)}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {isDaily ? (
        /* DAILY MODE: Produksi Bertahap (60% at opening + staged batches at ~40% and ~70% operating hours as clock times) */
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div className="space-y-1">
              <h2 className="type-h2 text-primary-ink">Produksi Bertahap</h2>
              <p className="text-sm text-ink-muted">
                Masak awal lebih sedikit, tambah bertahap saat ramai untuk menekan sisa.
              </p>
            </div>
            <span className="text-xs text-ink-muted flex items-center gap-1.5 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              <span>
                Jam buka {jamBuka} · {draftEvent.durasi_jam} jam operasional
              </span>
            </span>
          </div>

          {/* 3-Step Visual Kitchen Batch Cards */}
          <div className="rounded-2xl card-surface p-5">
            <div className="relative pt-1">
              <div
                aria-hidden="true"
                className="hidden md:block absolute top-5 left-[12%] right-[12%] h-0.5 bg-border-strong"
              />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative">
                <div className="rounded-xl card-surface-elevated p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-ink">
                      <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                      <span>Masak Awal ({jamBuka})</span>
                    </span>
                    <span className="text-[11px] font-semibold text-ink-muted">
                      ~60% saat buka
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {plans.map((item) => (
                      <div
                        key={item.menu}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-ink font-medium truncate pr-2">
                          {item.menu}
                        </span>
                        <span className="font-mono font-bold text-primary-ink tabular-nums shrink-0">
                          {formatNumber(item.initialAllocation)} porsi
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl card-surface-elevated p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-ink">
                      <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                      <span>Tambahan 1 ({batch1Clock})</span>
                    </span>
                    <span className="text-[11px] font-semibold text-ink-muted">
                      ~40% jam ops
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {plans.map((item) => (
                      <div
                        key={item.menu}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-ink font-medium truncate pr-2">
                          {item.menu}
                        </span>
                        <span className="font-mono font-bold text-accent-ink tabular-nums shrink-0">
                          +
                          {formatNumber(item.refillBatches[0]?.portions ?? 0)}{' '}
                          porsi
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl card-surface-elevated p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-ink">
                      <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                      <span>Tambahan 2 ({batch2Clock})</span>
                    </span>
                    <span className="text-[11px] font-semibold text-ink-muted">
                      ~70% jam ops
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {plans.map((item) => (
                      <div
                        key={item.menu}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-ink font-medium truncate pr-2">
                          {item.menu}
                        </span>
                        <span className="font-mono font-bold text-accent-ink tabular-nums shrink-0">
                          +
                          {formatNumber(item.refillBatches[1]?.portions ?? 0)}{' '}
                          porsi
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Staged Cooking Table */}
          <div className="overflow-x-auto rounded-2xl card-surface">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-elevated text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4">Menu</th>
                  <th className="py-3 px-4 text-right tabular-nums">
                    Masak Awal · {jamBuka} (60%)
                  </th>
                  <th className="py-3 px-4 text-right tabular-nums">
                    Tambahan 1 · {batch1Clock}
                  </th>
                  <th className="py-3 px-4 text-right tabular-nums">
                    Tambahan 2 · {batch2Clock}
                  </th>
                  <th className="py-3 px-4 text-right">Total Rencana</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {plans.map((plan) => (
                  <tr
                    key={plan.menu}
                    className="hover:bg-surface-elevated/60 transition-colors"
                  >
                    <td className="py-3 px-4 font-bold text-primary-ink">
                      {plan.menu}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-primary-ink tabular-nums">
                      {formatNumber(plan.initialAllocation)} porsi
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-accent-ink font-semibold tabular-nums">
                      +{formatNumber(plan.refillBatches[0]?.portions ?? 0)}{' '}
                      porsi
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-accent-ink font-semibold tabular-nums">
                      +{formatNumber(plan.refillBatches[1]?.portions ?? 0)}{' '}
                      porsi
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-ink tabular-nums">
                      {formatNumber(plan.finalPortions)} porsi
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* EVENT MODE: Stall Initial Allocation Table */}
          <div className="space-y-3">
            <h2 className="type-h2 text-primary-ink">
              Alokasi Awal per Stall (60% di Buffet Awal)
            </h2>
            <div className="overflow-x-auto rounded-2xl card-surface">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated text-xs font-semibold text-ink-muted">
                    <th className="py-3 px-4">Stall</th>
                    <th className="py-3 px-4">Menu</th>
                    <th className="py-3 px-4 text-right">Porsi Awal (60%)</th>
                    <th className="py-3 px-4 text-right">
                      Cadangan Refill (40%)
                    </th>
                    <th className="py-3 px-4 text-right">Total Rencana</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {plans.map((plan) => {
                    const refillTotal =
                      plan.finalPortions - plan.initialAllocation;
                    return (
                      <tr
                        key={plan.menu}
                        className="hover:bg-surface-elevated/60 transition-colors"
                      >
                        <td className="py-3 px-4 font-medium text-ink-muted">
                          {plan.stall}
                        </td>
                        <td className="py-3 px-4 font-bold text-primary-ink">
                          {plan.menu}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-primary-ink tabular-nums">
                          {formatNumber(plan.initialAllocation)} porsi
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-ink-muted tabular-nums">
                          {formatNumber(refillTotal)} porsi
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-ink tabular-nums">
                          {formatNumber(plan.finalPortions)} porsi
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* EVENT MODE: Visual Horizontal Timeline per Stall */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="type-h2 text-primary-ink">
                Lini Masa Jadwal Refill per Stall
              </h2>
              <span className="text-xs text-ink-muted flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Durasi total: {draftEvent.durasi_jam} jam</span>
              </span>
            </div>

            <div className="space-y-4">
              {stallGroups.map(([stallName, stallItems]) => (
                <div
                  key={stallName}
                  className="rounded-2xl card-surface p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
                    <h3 className="type-h3 text-primary-ink">{stallName}</h3>
                    <span className="text-xs text-ink-muted tabular-nums">
                      {stallItems.length} menu
                    </span>
                  </div>

                  <div className="relative pt-2">
                    <div
                      aria-hidden="true"
                      className="hidden md:block absolute top-5 left-[12%] right-[12%] h-0.5 bg-border-strong"
                    />

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative">
                      <div className="rounded-xl card-surface-elevated p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-ink">
                            <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                            <span>Mulai (0 jam)</span>
                          </span>
                          <span className="text-[11px] font-semibold text-ink-muted">
                            60% Awal
                          </span>
                        </div>
                        <div className="space-y-1">
                          {stallItems.map((item) => (
                            <div
                              key={item.menu}
                              className="flex items-center justify-between text-xs"
                            >
                              <span className="text-ink font-medium truncate pr-2">
                                {item.menu}
                              </span>
                              <span className="font-mono font-bold text-primary-ink tabular-nums shrink-0">
                                {formatNumber(item.initialAllocation)} porsi
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-xl card-surface-elevated p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-ink">
                            <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                            <span>Refill 1 ({time1Label})</span>
                          </span>
                          <span className="text-[11px] font-semibold text-ink-muted">
                            40% Durasi
                          </span>
                        </div>
                        <div className="space-y-1">
                          {stallItems.map((item) => (
                            <div
                              key={item.menu}
                              className="flex items-center justify-between text-xs"
                            >
                              <span className="text-ink font-medium truncate pr-2">
                                {item.menu}
                              </span>
                              <span className="font-mono font-bold text-accent-ink tabular-nums shrink-0">
                                +
                                {formatNumber(
                                  item.refillBatches[0]?.portions ?? 0
                                )}{' '}
                                porsi
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-xl card-surface-elevated p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-ink">
                            <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                            <span>Refill 2 ({time2Label})</span>
                          </span>
                          <span className="text-[11px] font-semibold text-ink-muted">
                            70% Durasi
                          </span>
                        </div>
                        <div className="space-y-1">
                          {stallItems.map((item) => (
                            <div
                              key={item.menu}
                              className="flex items-center justify-between text-xs"
                            >
                              <span className="text-ink font-medium truncate pr-2">
                                {item.menu}
                              </span>
                              <span className="font-mono font-bold text-accent-ink tabular-nums shrink-0">
                                +
                                {formatNumber(
                                  item.refillBatches[1]?.portions ?? 0
                                )}{' '}
                                porsi
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Sticky Bottom Summary Bar */}
      <div className="no-print sticky bottom-16 lg:bottom-4 z-20 rounded-2xl bg-[var(--surface-glass)] backdrop-blur-md border border-border-strong shadow-xl px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs sm:text-sm">
          <div>
            <span className="text-ink-muted">Total Porsi: </span>
            <span className="font-mono font-extrabold text-primary-ink tabular-nums">
              {formatNumber(totalPlannedPortions)} porsi
            </span>
          </div>
          <div>
            <span className="text-ink-muted">Estimasi Biaya: </span>
            <span className="font-mono font-extrabold text-primary-ink tabular-nums">
              {formatRupiah(totalEstimatedCost)}
            </span>
          </div>
          <div>
            <span className="text-ink-muted">Hemat vs Tradisional: </span>
            <span
              className={`font-mono font-extrabold tabular-nums ${
                costSaving >= 0 ? 'text-accent-ink' : 'text-warning'
              }`}
            >
              {costSaving >= 0 ? '+' : ''}
              {formatRupiah(costSaving)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onConfirmPlan}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-extrabold hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Konfirmasi Rencana Produksi</span>
        </button>
      </div>
    </div>
  );
};
