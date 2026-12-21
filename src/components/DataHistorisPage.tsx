import React, {useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Info,
  Play,
  Trash2,
  Upload,
} from 'lucide-react';
import {motion} from 'motion/react';
import {
  HistoricalRow,
  HistoricalSummary,
  TrainedModel,
} from '../types/catering';
import {BusinessMode} from '../types/ui';
import {
  DAILY_REQUIRED_COLUMNS,
  downloadDailyTemplateExcel,
  downloadTemplateExcel,
  ExcelParseFailure,
  parseDailyHistoricalFile,
  parseHistoricalFile,
  RawSpreadsheetData,
  REQUIRED_COLUMNS,
} from '../utils/excel';
import {
  formatDateId,
  formatNumber,
  formatPercent,
  formatRupiah,
} from '../utils/formatters';
import {getConsumed} from '../utils/model';
import {ColumnMappingModal} from './ColumnMappingModal';
import {CountUp} from './CountUp';

interface DataHistorisPageProps {
  businessMode: BusinessMode;
  rows: HistoricalRow[];
  summary: HistoricalSummary;
  model: TrainedModel | null;
  needsRetrain: boolean;
  isSampleData: boolean;
  onLoadSampleData: () => void;
  onReplaceRows: (rows: HistoricalRow[], warnings: string[]) => void;
  onTrainModel: () => void;
  onClearAll: () => void;
  onGoToEventBaru: () => void;
}

export const DataHistorisPage: React.FC<DataHistorisPageProps> = ({
  businessMode,
  rows,
  summary,
  model,
  needsRetrain,
  isSampleData,
  onLoadSampleData,
  onReplaceRows,
  onTrainModel,
  onClearAll,
  onGoToEventBaru,
}) => {
  const isDaily = businessMode === 'daily';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [uploadError, setUploadError] = useState<ExcelParseFailure | null>(
    null
  );
  const [uploadWarnings, setUploadWarnings] = useState<string[]>([]);
  const [pendingMappingSheet, setPendingMappingSheet] =
    useState<RawSpreadsheetData | null>(null);

  const handleFile = async (file: File) => {
    setIsParsing(true);
    setUploadError(null);
    setUploadWarnings([]);
    setPendingMappingSheet(null);
    const result = isDaily
      ? await parseDailyHistoricalFile(file)
      : await parseHistoricalFile(file);
    setIsParsing(false);

    if (!result.ok) {
      if ('needsMapping' in result && result.needsMapping) {
        setPendingMappingSheet(result.spreadsheet);
        return;
      }
      setUploadError(result);
      return;
    }

    setUploadWarnings(result.warnings);
    onReplaceRows(result.rows, result.warnings);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    e.target.value = '';
  };

  const previewRows = rows.slice(0, 10);
  const hasWeatherOrHoliday =
    isDaily &&
    previewRows.some((r) => r.libur !== undefined || r.hujan !== undefined);

  return (
    <div className="space-y-8">
      {/* Consistent Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="type-h1 text-primary-ink">
              {isDaily
                ? 'Data Historis Penjualan Harian'
                : 'Data Historis Produksi'}
            </h1>
            {isSampleData && rows.length > 0 && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-surface-elevated border border-border text-ink-muted">
                Data simulasi
              </span>
            )}
          </div>
          <p className="text-sm text-ink-muted">
            {isDaily
              ? 'Unggah catatan harian warteg/kantin/outlet atau muat 90 hari data contoh (5 menu) untuk melatih model.'
              : 'Unggah catatan event sebelumnya atau muat 30 data contoh untuk melatih model prediksi porsi tiap menu.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={
              isDaily ? downloadDailyTemplateExcel : downloadTemplateExcel
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-surface text-ink text-sm font-semibold hover:bg-surface-elevated transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-primary-ink" />
            <span>
              {isDaily
                ? 'Download Template Excel Harian'
                : 'Download Template Excel'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setUploadError(null);
              setUploadWarnings([]);
              onLoadSampleData();
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-bold hover:bg-accent-hover transition-colors whitespace-nowrap"
          >
            <Database className="w-4 h-4" />
            <span>
              {isDaily
                ? 'Gunakan Data Contoh Harian'
                : 'Gunakan Data Contoh'}
            </span>
          </button>

          {rows.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setUploadError(null);
                setUploadWarnings([]);
                onClearAll();
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-border bg-surface text-ink-muted text-sm font-medium hover:text-danger hover:border-danger-border hover:bg-danger-bg transition-colors whitespace-nowrap"
              title="Hapus semua data"
            >
              <Trash2 className="w-4 h-4" />
              <span>Reset</span>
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

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed transition-colors p-6 sm:p-8 text-center ${
          isDragging
            ? 'border-primary bg-surface-elevated'
            : 'border-border-strong bg-surface-elevated/60 hover:border-primary'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleFileChange}
          className="hidden"
        />
        <div className="max-w-xl mx-auto space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-surface border border-border text-primary-ink flex items-center justify-center mx-auto shadow-xs">
            <Upload className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-bold text-primary-ink">
              {isParsing
                ? 'Memproses file Excel / CSV...'
                : 'Seret & lepas file Excel (.xlsx) atau CSV di sini'}
            </p>
            <p className="text-xs sm:text-sm text-ink-muted">
              Kolom wajib:{' '}
              {isDaily
                ? DAILY_REQUIRED_COLUMNS.join(', ')
                : REQUIRED_COLUMNS.join(', ')}
            </p>
            <p className="text-xs text-ink-muted">
              {isDaily
                ? 'Kolom opsional: jam_operasional (default 10 jam), libur (0/1), hujan (0/1), kehabisan (0/1). Nama kolom berbeda dapat dipetakan otomatis saat unggah.'
                : 'Kolom opsional: waktu_acara (Siang/Malam), hari_acara (Hari Kerja/Akhir Pekan, otomatis dari tanggal jika kosong), jumlah_undangan, kehabisan (0/1). Nama kolom berbeda dapat dipetakan otomatis saat unggah.'}
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              disabled={isParsing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Pilih File dari Komputer</span>
            </button>
          </div>
        </div>
      </div>

      {/* Upload Validation Error */}
      {uploadError && (
        <div
          role="alert"
          className="rounded-2xl border border-danger-border bg-danger-bg p-5 text-danger space-y-2"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold">{uploadError.errorTitle}</h3>
              <p className="text-sm">{uploadError.details}</p>
              {uploadError.missingColumns.length > 0 && (
                <div className="pt-1 text-xs font-mono">
                  Kolom hilang: {uploadError.missingColumns.join(' · ')}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Warnings */}
      {uploadWarnings.length > 0 && (
        <div className="rounded-2xl border border-warning-border bg-warning-bg p-4 text-warning text-sm space-y-1">
          <p className="font-semibold">
            {uploadWarnings.length} baris dilewati saat membaca file:
          </p>
          <ul className="list-disc pl-5 text-xs space-y-0.5">
            {uploadWarnings.slice(0, 5).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Empty State vs Populated Data */}
      {rows.length === 0 ? (
        <div className="rounded-2xl card-surface p-10 text-center space-y-4">
          <h2 className="type-h2 text-primary-ink">
            Belum ada data historis yang dimuat
          </h2>
          <p className="text-sm text-ink-muted max-w-md mx-auto">
            {isDaily ? (
              <>
                Unduh template Excel harian untuk mengisi catatan penjualan Anda, atau klik{' '}
                <span className="font-semibold text-primary-ink">
                  Gunakan Data Contoh Harian
                </span>{' '}
                untuk mencoba simulasi 90 hari lengkap secara langsung.
              </>
            ) : (
              <>
                Unduh template Excel untuk mengisi data katering Anda sendiri, atau klik tombol{' '}
                <span className="font-semibold text-primary-ink">
                  Gunakan Data Contoh
                </span>{' '}
                untuk mencoba simulasi 30 event lengkap secara langsung.
              </>
            )}
          </p>
          <button
            type="button"
            onClick={onLoadSampleData}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-bold hover:bg-accent-hover transition-colors"
          >
            <Database className="w-4 h-4" />
            <span>
              {isDaily
                ? 'Muat 90 Hari Data Contoh Harian'
                : 'Muat 30 Event Data Contoh'}
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: isDaily ? 'Jumlah Hari' : 'Jumlah Event',
                value: summary.totalEvents,
                formatter: formatNumber,
                sub: `${formatNumber(summary.totalRows)} baris catatan menu`,
                tone: 'text-primary-ink',
              },
              {
                label: 'Jumlah Menu',
                value: summary.totalMenus,
                formatter: formatNumber,
                sub: 'Menu unik terdata',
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
                label: 'Estimasi Total Biaya Waste',
                value: summary.totalWasteCost,
                formatter: formatRupiah,
                sub: 'Akumulasi sisa makanan historis',
                tone: 'text-danger',
              },
            ].map((kpi, idx) => (
              <motion.div
                key={kpi.label}
                initial={{opacity: 0, y: 10}}
                animate={{opacity: 1, y: 0}}
                whileHover={{y: -2}}
                transition={{duration: 0.2, delay: idx * 0.04}}
                className="rounded-2xl card-surface-elevated p-5 space-y-1"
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

          {/* Model Training Banner */}
          <div className="rounded-2xl card-surface p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-primary-ink">
                {model && !needsRetrain ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-accent-ink" />
                    <span>Model sudah dilatih dan siap membuat rekomendasi</span>
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5 text-primary-ink" />
                    <span>Model siap dilatih</span>
                  </>
                )}
              </div>
              <p className="text-sm text-ink-muted">
                {model && !needsRetrain
                  ? `Dilatih pada ${formatNumber(model.totalRows)} baris data (${formatNumber(model.totalEvents)} ${isDaily ? 'hari' : 'event'} · ${model.menus.length} menu).`
                  : isDaily
                  ? 'Klik tombol Latih Model untuk menghitung pola konsumsi per pembeli, hari dalam seminggu, libur, dan cuaca.'
                  : 'Klik tombol Latih Model untuk menghitung pola konsumsi per tamu dan variansi tiap menu.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onTrainModel}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                <span>
                  {model && !needsRetrain ? 'Latih Ulang Model' : 'Latih Model'}
                </span>
              </button>

              {model && !needsRetrain && (
                <button
                  type="button"
                  onClick={onGoToEventBaru}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-bold hover:bg-accent-hover transition-colors whitespace-nowrap"
                >
                  <span>
                    {isDaily
                      ? 'Lanjut ke Rencana Hari Ini'
                      : 'Lanjut ke Event Baru'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Trained Menu Breakdown */}
          {model && !needsRetrain && (
            <div className="space-y-3">
              <h2 className="type-h2 text-primary-ink">
                Ringkasan Data Pelatihan per Menu
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {model.menus.map((menuName, idx) => {
                  const info = model.menuSummaries[menuName];
                  return (
                    <motion.div
                      key={menuName}
                      initial={{opacity: 0, y: 8}}
                      animate={{opacity: 1, y: 0}}
                      transition={{duration: 0.18, delay: idx * 0.04}}
                      className="rounded-2xl card-surface-elevated p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-primary-ink">
                            {info.menu}
                          </h3>
                          <p className="text-xs text-ink-muted">
                            {isDaily ? '' : `${info.stall} · `}
                            <span className="tabular-nums">
                              {formatRupiah(info.avgBiayaPerPorsi)}
                            </span>
                            /porsi
                          </p>
                        </div>
                        <span className="text-xs font-mono font-bold text-accent-ink tabular-nums">
                          {formatNumber(info.dataPoints)} data
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted tabular-nums">
                        Rata-rata konsumsi:{' '}
                        <span className="font-semibold text-ink">
                          {info.avgConsumptionPerGuest.toFixed(2)}{' '}
                          {isDaily ? 'porsi/pembeli' : 'porsi/tamu'}
                        </span>
                      </p>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Preview Table (First 10 Rows) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="type-h2 text-primary-ink">
                Pratinjau Data Historis (10 Baris Pertama)
              </h2>
              <span className="text-xs text-ink-muted tabular-nums">
                Menampilkan {previewRows.length} dari {formatNumber(rows.length)}{' '}
                baris
              </span>
            </div>

            <div className="overflow-x-auto rounded-2xl card-surface">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated text-xs font-semibold text-ink-muted">
                    <th className="py-3 px-4 whitespace-nowrap">Tanggal</th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      {isDaily ? 'Hari' : 'Jenis Event'}
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      {isDaily ? 'Pembeli' : 'Tamu'}
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      {isDaily ? 'Jam Ops' : 'Durasi'}
                    </th>
                    {hasWeatherOrHoliday && (
                      <th className="py-3 px-4 whitespace-nowrap">Kondisi</th>
                    )}
                    <th className="py-3 px-4 whitespace-nowrap">Menu</th>
                    {!isDaily && (
                      <th className="py-3 px-4 whitespace-nowrap">Stall</th>
                    )}
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      {isDaily ? 'Masak Awal' : 'Disiapkan'}
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      {isDaily ? 'Tambahan' : 'Refill'}
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      Leftovers
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      Terkonsumsi
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      Biaya/Porsi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {previewRows.map((row) => {
                    const consumed = getConsumed(row);
                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-surface-elevated/60 transition-colors"
                      >
                        <td className="py-2.5 px-4 whitespace-nowrap text-ink-muted tabular-nums">
                          {formatDateId(row.tanggal)}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap font-medium text-ink">
                          {row.jenis_event}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap font-mono tabular-nums">
                          {formatNumber(row.jumlah_tamu)}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap tabular-nums">
                          {row.durasi_jam} jam
                        </td>
                        {hasWeatherOrHoliday && (
                          <td className="py-2.5 px-4 whitespace-nowrap text-xs text-ink-muted">
                            {row.libur === 1 && row.hujan === 1
                              ? 'Libur · Hujan'
                              : row.libur === 1
                              ? 'Libur'
                              : row.hujan === 1
                              ? 'Hujan'
                              : 'Normal'}
                          </td>
                        )}
                        <td className="py-2.5 px-4 whitespace-nowrap font-semibold text-primary-ink">
                          <span>{row.menu}</span>
                          {row.kehabisan === 1 && (
                            <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-warning-bg border border-warning-border text-warning">
                              Habis
                            </span>
                          )}
                        </td>
                        {!isDaily && (
                          <td className="py-2.5 px-4 whitespace-nowrap text-ink-muted">
                            {row.stall}
                          </td>
                        )}
                        <td className="py-2.5 px-4 text-right whitespace-nowrap font-mono tabular-nums">
                          {formatNumber(row.disiapkan)}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap font-mono tabular-nums">
                          {formatNumber(row.refill)}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap font-mono tabular-nums text-danger font-medium">
                          {formatNumber(row.leftovers)}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap font-mono tabular-nums font-semibold text-accent-ink">
                          {formatNumber(consumed)}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap font-mono tabular-nums text-ink-muted">
                          {formatRupiah(row.biaya_per_porsi)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ColumnMappingModal
        spreadsheet={pendingMappingSheet}
        businessMode={businessMode}
        onClose={() => setPendingMappingSheet(null)}
        onConfirmImport={(mappedRows, mappedWarnings) => {
          setPendingMappingSheet(null);
          setUploadWarnings(mappedWarnings);
          onReplaceRows(mappedRows, mappedWarnings);
        }}
      />
    </div>
  );
};
