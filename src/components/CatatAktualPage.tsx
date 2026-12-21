import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import {ActiveEvent, ActualResultInput} from '../types/catering';
import {BusinessMode} from '../types/ui';
import {parseActualsFile} from '../utils/excel';
import {
  formatDateId,
  formatNumber,
  formatPercent,
} from '../utils/formatters';

interface CatatAktualPageProps {
  businessMode: BusinessMode;
  events: ActiveEvent[];
  selectedEventId: string | null;
  onSelectEvent: (eventId: string) => void;
  onSaveActuals: (
    eventId: string,
    actualsByMenu: Record<string, ActualResultInput>,
    actualBuyers?: number
  ) => void;
  onGoToEventBaru: () => void;
}

export const CatatAktualPage: React.FC<CatatAktualPageProps> = ({
  businessMode,
  events,
  selectedEventId,
  onSelectEvent,
  onSaveActuals,
  onGoToEventBaru,
}) => {
  const isDaily = businessMode === 'daily';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const currentEvent =
    events.find((e) => e.id === selectedEventId) ?? events[0] ?? null;

  const [inputs, setInputs] = useState<Record<string, ActualResultInput>>({});
  const [actualBuyers, setActualBuyers] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!currentEvent) return;
    const initial: Record<string, ActualResultInput> = {};
    currentEvent.items.forEach((item) => {
      if (item.actual) {
        initial[item.menu] = {...item.actual};
      } else {
        const plannedRefill = Math.max(
          0,
          item.finalPortions - item.initialAllocation
        );
        initial[item.menu] = {
          disiapkan: item.initialAllocation,
          refill: plannedRefill,
          leftovers: 0,
        };
      }
    });
    setInputs(initial);
    setActualBuyers(
      String(currentEvent.actualBuyers ?? currentEvent.jumlah_tamu)
    );
    setErrorMsg(null);
    setUploadSuccessMsg(null);
  }, [currentEvent]);

  if (events.length === 0 || !currentEvent) {
    return (
      <div className="rounded-2xl card-surface p-10 text-center space-y-4 max-w-2xl mx-auto my-8">
        <h1 className="type-h1 text-primary-ink">
          {isDaily
            ? 'Belum ada rencana harian yang dikonfirmasi'
            : 'Belum ada event yang dikonfirmasi'}
        </h1>
        <p className="text-sm text-ink-muted">
          {isDaily
            ? 'Buat Rencana Hari Ini dan konfirmasi rencana produksi pada halaman Rekomendasi sebelum mencatat hasil harian setelah jam tutup.'
            : 'Buat event baru dan konfirmasi rencana produksi pada halaman Rekomendasi sebelum mencatat hasil aktual setelah acara selesai.'}
        </p>
        <button
          type="button"
          onClick={onGoToEventBaru}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors"
        >
          <span>{isDaily ? 'Buat Rencana Hari Ini' : 'Buat Event Baru'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const updateField = (
    menu: string,
    field: 'disiapkan' | 'refill' | 'leftovers',
    rawVal: string
  ) => {
    setErrorMsg(null);
    const parsed = Math.max(0, Math.round(Number(rawVal) || 0));
    setInputs((prev) => ({
      ...prev,
      [menu]: {
        ...(prev[menu] ?? {disiapkan: 0, refill: 0, leftovers: 0, kehabisan: false}),
        [field]: parsed,
      },
    }));
  };

  const toggleKehabisan = (menu: string, checked: boolean) => {
    setErrorMsg(null);
    setInputs((prev) => ({
      ...prev,
      [menu]: {
        ...(prev[menu] ?? {disiapkan: 0, refill: 0, leftovers: 0}),
        kehabisan: checked,
      },
    }));
  };

  const handleUploadActuals = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setUploadSuccessMsg(null);

    const expectedMenus = currentEvent.items.map((i) => i.menu);
    const result = await parseActualsFile(file, expectedMenus);
    if (!result.ok) {
      setErrorMsg(result.error ?? 'Gagal membaca file Excel.');
      return;
    }

    setInputs((prev) => ({
      ...prev,
      ...result.updates,
    }));
    setUploadSuccessMsg(
      `Berhasil mengisi data aktual untuk ${result.matchedCount} menu dari file.`
    );
  };

  const triggerSave = () => {
    setErrorMsg(null);

    let parsedBuyers: number | undefined;
    if (isDaily) {
      const b = Number(actualBuyers);
      if (!Number.isFinite(b) || b < 1 || b > 50000) {
        setErrorMsg(
          'Jumlah pembeli aktual harus berupa angka antara 1 hingga 50.000.'
        );
        return;
      }
      parsedBuyers = Math.round(b);
    }

    for (const item of currentEvent.items) {
      const val = inputs[item.menu];
      if (!val) {
        setErrorMsg(`Data aktual untuk menu ${item.menu} belum lengkap.`);
        return;
      }
      if (val.disiapkan < 0 || val.refill < 0 || val.leftovers < 0) {
        setErrorMsg(
          `Angka pada menu ${item.menu} tidak boleh bernilai negatif.`
        );
        return;
      }
      if (val.leftovers > val.disiapkan + val.refill) {
        setErrorMsg(
          `Leftovers pada menu ${item.menu} (${val.leftovers}) melebihi total ${isDaily ? 'masak awal + tambahan' : 'disiapkan + refill'} (${val.disiapkan + val.refill}).`
        );
        return;
      }
    }

    onSaveActuals(currentEvent.id, inputs, parsedBuyers);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerSave();
  };

  return (
    <div className="space-y-8">
      {/* Consistent Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-1">
          <h1 className="type-h1 text-primary-ink">
            {isDaily ? 'Catat Hasil Hari Ini' : 'Catat Hasil Aktual Event'}
          </h1>
          <p className="text-sm text-ink-muted">
            {isDaily
              ? 'Masukkan jumlah porsi masak awal, tambahan masak, sisa makanan, serta jumlah pembeli aktual hari ini.'
              : 'Masukkan jumlah porsi disiapkan, refill keluar, dan sisa makanan setelah acara selesai untuk menganalisis akurasi.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <select
            id="select-active-event"
            aria-label={
              isDaily ? 'Pilih Rencana Harian' : 'Pilih Event Terkonfirmasi'
            }
            value={currentEvent.id}
            onChange={(e) => onSelectEvent(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-border-strong bg-surface text-sm font-semibold text-primary-ink focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.nama_event} ({ev.jenis_event} ·{' '}
                {ev.status === 'recorded' ? 'Sudah Dicatat' : 'Menunggu Aktual'})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={triggerSave}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-extrabold hover:bg-accent-hover transition-colors whitespace-nowrap"
          >
            <BarChart3 className="w-4 h-4" />
            <span>Simpan dan Analisis</span>
          </button>
        </div>
      </div>

      {/* Event / Day Info + Actual Buyers (Daily) + Excel Import Bar */}
      <div className="rounded-2xl card-surface-elevated p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-base font-extrabold text-primary-ink">
            {currentEvent.nama_event}
          </p>
          <p className="text-xs sm:text-sm text-ink-muted tabular-nums">
            {currentEvent.jenis_event} ·{' '}
            {formatNumber(currentEvent.jumlah_tamu)}{' '}
            {isDaily ? 'perkiraan pembeli' : 'tamu'} · {currentEvent.durasi_jam}{' '}
            jam · Rencana dibuat {formatDateId(currentEvent.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isDaily && (
            <div className="flex items-center gap-2 rounded-xl border border-border-strong bg-surface px-3 py-1.5">
              <label
                htmlFor="actual-buyers-input"
                className="text-xs font-semibold text-primary-ink whitespace-nowrap"
              >
                Pembeli Aktual:
              </label>
              <input
                id="actual-buyers-input"
                type="number"
                min={1}
                max={50000}
                value={actualBuyers}
                onChange={(e) => {
                  setErrorMsg(null);
                  setActualBuyers(e.target.value);
                }}
                className="w-20 px-2 py-1 rounded-lg border border-border bg-surface-elevated text-right font-mono font-bold text-sm text-primary-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleUploadActuals}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border-strong bg-surface text-ink text-xs sm:text-sm font-semibold hover:bg-surface-elevated transition-colors"
          >
            <Upload className="w-4 h-4 text-primary-ink" />
            <FileSpreadsheet className="w-4 h-4 text-accent-ink" />
            <span>Upload Excel Hasil Aktual</span>
          </button>
        </div>
      </div>

      {uploadSuccessMsg && (
        <div className="rounded-xl border border-success-border bg-success-bg px-4 py-3 text-sm text-accent-ink font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{uploadSuccessMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-sm text-danger flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Actual Input Form Table */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="overflow-x-auto rounded-2xl card-surface">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-elevated text-xs font-semibold text-ink-muted">
                <th className="py-3.5 px-4">
                  {isDaily ? 'Menu' : 'Menu & Stall'}
                </th>
                <th className="py-3.5 px-4 text-right">Rencana (Porsi)</th>
                <th className="py-3.5 px-4 text-right">
                  {isDaily ? 'Masak Awal Aktual' : 'Disiapkan Aktual'}
                </th>
                <th className="py-3.5 px-4 text-right">
                  {isDaily ? 'Tambahan Masak' : 'Refill Aktual'}
                </th>
                <th className="py-3.5 px-4 text-right">Leftovers</th>
                <th className="py-3.5 px-4 text-center">Makanan sempat habis</th>
                <th className="py-3.5 px-4 text-right">Terkonsumsi</th>
                <th className="py-3.5 px-4 text-right">Leftover %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {currentEvent.items.map((item) => {
                const val = inputs[item.menu] ?? {
                  disiapkan: item.initialAllocation,
                  refill: Math.max(
                    0,
                    item.finalPortions - item.initialAllocation
                  ),
                  leftovers: 0,
                };
                const totalPrepared = val.disiapkan + val.refill;
                const consumed = Math.max(0, totalPrepared - val.leftovers);
                const leftoverPct =
                  totalPrepared > 0 ? (val.leftovers / totalPrepared) * 100 : 0;

                return (
                  <tr
                    key={item.menu}
                    className="hover:bg-surface-elevated/60 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <p className="font-bold text-primary-ink">{item.menu}</p>
                      {!isDaily && (
                        <p className="text-xs text-ink-muted">{item.stall}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-ink-muted tabular-nums">
                      {formatNumber(item.finalPortions)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <input
                        type="number"
                        min={0}
                        aria-label={`Disiapkan aktual ${item.menu}`}
                        value={val.disiapkan}
                        onChange={(e) =>
                          updateField(item.menu, 'disiapkan', e.target.value)
                        }
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-border-strong bg-surface text-right font-mono font-semibold text-primary-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <input
                        type="number"
                        min={0}
                        aria-label={`Tambahan masak aktual ${item.menu}`}
                        value={val.refill}
                        onChange={(e) =>
                          updateField(item.menu, 'refill', e.target.value)
                        }
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-border-strong bg-surface text-right font-mono font-semibold text-primary-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <input
                        type="number"
                        min={0}
                        aria-label={`Leftovers ${item.menu}`}
                        value={val.leftovers}
                        onChange={(e) =>
                          updateField(item.menu, 'leftovers', e.target.value)
                        }
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-border-strong bg-surface text-right font-mono font-semibold text-danger tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </td>
                    <td className="py-3 px-4 text-center">
                      <label className="inline-flex items-center justify-center gap-1.5 cursor-pointer text-xs text-ink-muted hover:text-ink">
                        <input
                          type="checkbox"
                          aria-label={`Makanan sempat habis ${item.menu}`}
                          checked={Boolean(val.kehabisan)}
                          onChange={(e) =>
                            toggleKehabisan(item.menu, e.target.checked)
                          }
                          className="w-4 h-4 rounded accent-[#86D311] cursor-pointer"
                        />
                        <span>Habis</span>
                      </label>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-accent-ink tabular-nums">
                      {formatNumber(consumed)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-ink-muted tabular-nums">
                      {formatPercent(leftoverPct)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors"
          >
            <BarChart3 className="w-4 h-4 text-accent" />
            <span>Simpan dan Analisis</span>
          </button>
        </div>
      </form>
    </div>
  );
};
