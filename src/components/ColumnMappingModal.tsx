import React, {useEffect, useMemo, useState} from 'react';
import {AlertCircle, CheckCircle2, FileSpreadsheet, X} from 'lucide-react';
import {HistoricalRow} from '../types/catering';
import {BusinessMode} from '../types/ui';
import {
  getMappingFieldsForMode,
  parseRowsWithColumnMapping,
  previewMappedRows,
  RawSpreadsheetData,
  suggestColumnMappings,
} from '../utils/excel';
import {formatNumber, formatRupiah} from '../utils/formatters';

interface ColumnMappingModalProps {
  spreadsheet: RawSpreadsheetData | null;
  businessMode: BusinessMode;
  onClose: () => void;
  onConfirmImport: (rows: HistoricalRow[], warnings: string[]) => void;
}

export const ColumnMappingModal: React.FC<ColumnMappingModalProps> = ({
  spreadsheet,
  businessMode,
  onClose,
  onConfirmImport,
}) => {
  const isDaily = businessMode === 'daily';
  const fields = useMemo(
    () => getMappingFieldsForMode(businessMode),
    [businessMode]
  );

  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!spreadsheet) return;
    setMapping(suggestColumnMappings(spreadsheet.headers, businessMode));
    setErrorMsg(null);
  }, [spreadsheet, businessMode]);

  const previewRows = useMemo(() => {
    if (!spreadsheet) return [];
    return previewMappedRows(spreadsheet, mapping, businessMode, 5);
  }, [spreadsheet, mapping, businessMode]);

  if (!spreadsheet) return null;

  const missingRequired = fields.filter((f) => f.required && !mapping[f.key]);
  const validPreviewCount = previewRows.filter((r) => r.isValid).length;

  const handleConfirm = () => {
    setErrorMsg(null);
    const result = parseRowsWithColumnMapping(
      spreadsheet,
      mapping,
      businessMode
    );
    if (!result.ok) {
      setErrorMsg(`${result.errorTitle}: ${result.details}`);
      return;
    }
    onConfirmImport(result.rows, result.warnings);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="column-mapping-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-2xl card-surface shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-start justify-between gap-4 bg-surface-elevated">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-accent-ink">
              <FileSpreadsheet className="w-4 h-4" />
              <span>Pemetaan Kolom Otomatis · {spreadsheet.fileName}</span>
            </div>
            <h2
              id="column-mapping-title"
              className="type-h2 text-primary-ink"
            >
              Sesuaikan Kolom File Anda dengan CaterWise
            </h2>
            <p className="text-xs text-ink-muted">
              File Anda menggunakan nama kolom yang berbeda dari template standar. Sistem sudah menyarankan pasangan kolom terbaik—silakan periksa sebelum mengimpor{' '}
              <span className="font-semibold text-ink">
                {formatNumber(spreadsheet.rawObjects.length)} baris
              </span>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog pemetaan kolom"
            className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 space-y-6 overflow-y-auto">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-xs sm:text-sm text-danger flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Field Mapping Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {fields.map((field) => {
              const selected = mapping[field.key] ?? '';
              return (
                <div
                  key={field.key}
                  className="rounded-xl border border-border bg-surface-elevated/60 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`map-${field.key}`}
                      className="text-xs font-bold text-primary-ink"
                    >
                      {field.label}
                    </label>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        field.required
                          ? selected
                            ? 'bg-success-bg text-accent-ink border border-success-border'
                            : 'bg-danger-bg text-danger border border-danger-border'
                          : 'bg-surface text-ink-muted border border-border'
                      }`}
                    >
                      {field.required ? 'Wajib' : 'Opsional'}
                    </span>
                  </div>

                  <select
                    id={`map-${field.key}`}
                    value={selected}
                    onChange={(e) => {
                      setErrorMsg(null);
                      setMapping((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">
                      {field.required
                        ? '— Pilih kolom file —'
                        : '— Tidak digunakan —'}
                    </option>
                    {spreadsheet.headers.map((header) => (
                      <option key={header} value={header}>
                        {header}
                      </option>
                    ))}
                  </select>

                  <p className="text-[11px] text-ink-muted">{field.hint}</p>
                </div>
              );
            })}
          </div>

          {/* Live Preview of First 5 Mapped Rows */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="type-h3 text-primary-ink">
                Pratinjau 5 Baris Pertama Hasil Pemetaan
              </h3>
              <span
                className={`text-xs font-semibold ${
                  validPreviewCount > 0 ? 'text-accent-ink' : 'text-warning'
                }`}
              >
                {validPreviewCount}/{previewRows.length} baris pratinjau valid
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border bg-surface">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated text-ink-muted font-semibold">
                    <th className="py-2 px-3">Baris</th>
                    <th className="py-2 px-3">Tanggal</th>
                    <th className="py-2 px-3">{isDaily ? 'Hari' : 'Event'}</th>
                    <th className="py-2 px-3 text-right">
                      {isDaily ? 'Pembeli' : 'Tamu'}
                    </th>
                    <th className="py-2 px-3">Menu</th>
                    <th className="py-2 px-3 text-right">Disiapkan</th>
                    <th className="py-2 px-3 text-right">Refill</th>
                    <th className="py-2 px-3 text-right">Leftovers</th>
                    <th className="py-2 px-3 text-right">Biaya</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {previewRows.map((row) => (
                    <tr
                      key={row.rowNum}
                      className={row.isValid ? '' : 'bg-danger-bg/40'}
                    >
                      <td className="py-2 px-3 font-mono text-ink-muted">
                        #{row.rowNum}
                      </td>
                      <td className="py-2 px-3 tabular-nums">
                        {row.tanggal || '—'}
                      </td>
                      <td className="py-2 px-3">{row.jenis_event || '—'}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        {row.jumlah_tamu !== null
                          ? formatNumber(row.jumlah_tamu)
                          : '—'}
                      </td>
                      <td className="py-2 px-3 font-semibold text-primary-ink">
                        {row.menu || '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        {row.disiapkan !== null
                          ? formatNumber(row.disiapkan)
                          : '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        {row.refill !== null ? formatNumber(row.refill) : '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        {row.leftovers !== null
                          ? formatNumber(row.leftovers)
                          : '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        {row.biaya_per_porsi !== null
                          ? formatRupiah(row.biaya_per_porsi)
                          : '—'}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {row.isValid ? (
                          <span className="inline-flex items-center gap-1 text-accent-ink font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Valid</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-danger font-semibold">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>Cek kolom</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-border bg-surface-elevated flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-ink-muted">
            {missingRequired.length > 0
              ? `Masih ada ${missingRequired.length} kolom wajib yang belum dipetakan.`
              : 'Semua kolom wajib sudah terpetakan.'}
          </p>
          <div className="flex items-center gap-2.5 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-border-strong bg-surface text-ink text-sm font-semibold hover:bg-surface-elevated transition-colors"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-accent text-accent-foreground text-sm font-extrabold hover:bg-accent-hover transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Terapkan & Impor Data</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
