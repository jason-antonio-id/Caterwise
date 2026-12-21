import * as XLSX from 'xlsx';
import {ActiveEvent} from '../types/catering';
import {BusinessMode} from '../types/ui';

export interface ReportExportMetrics {
  totalLeftovers: number;
  totalWasteCost: number;
  savingVsTraditional: number;
  accuracyPercent: number;
  nearlyOutCount: number;
  kehabisanCount?: number;
  menuRows: {
    menu: string;
    stall: string;
    prediksi: number;
    totalDisiapkan: number;
    aktualTerkonsumsi: number;
    leftovers: number;
    selisih: number;
    accuracyPct: number;
    status: string;
    wasteCost: number;
    kehabisan?: boolean;
  }[];
}

export function exportEventReportToExcel(
  event: ActiveEvent,
  metrics: ReportExportMetrics,
  businessMode: BusinessMode = 'event'
): void {
  const isDaily = businessMode === 'daily';
  const summarySheetRows = [
    {Metrik: isDaily ? 'Nama Rencana Harian' : 'Nama Event', Nilai: event.nama_event},
    {Metrik: isDaily ? 'Hari' : 'Jenis Event', Nilai: event.jenis_event},
    {Metrik: isDaily ? 'Jumlah Pembeli' : 'Jumlah Tamu', Nilai: event.jumlah_tamu},
    {Metrik: isDaily ? 'Jam Operasional (Jam)' : 'Durasi (Jam)', Nilai: event.durasi_jam},
    {Metrik: isDaily ? 'Tanggal' : 'Tanggal Event', Nilai: event.tanggalEvent},
    {Metrik: 'Total Leftovers (Porsi)', Nilai: metrics.totalLeftovers},
    {Metrik: 'Biaya Waste (Rp)', Nilai: metrics.totalWasteCost},
    {
      Metrik: 'Penghematan vs Formula Tradisional (Rp)',
      Nilai: metrics.savingVsTraditional,
    },
    {
      Metrik: 'Akurasi Berbasis MAPE (%)',
      Nilai: Number(metrics.accuracyPercent.toFixed(1)),
    },
    {
      Metrik: 'Menu Hampir Kehabisan / Melebihi Rencana',
      Nilai: metrics.nearlyOutCount,
    },
    {
      Metrik: 'Kejadian Makanan Sempat Habis',
      Nilai: metrics.kehabisanCount ?? 0,
    },
  ];

  const menuSheetRows = metrics.menuRows.map((r) => ({
    Menu: r.menu,
    ...(isDaily ? {} : {Stall: r.stall}),
    'Prediksi Rencana (Porsi)': r.prediksi,
    [isDaily ? 'Masak Awal + Tambahan (Porsi)' : 'Disiapkan + Refill (Porsi)']:
      r.totalDisiapkan,
    'Aktual Terkonsumsi (Porsi)': r.aktualTerkonsumsi,
    'Leftovers (Porsi)': r.leftovers,
    'Selisih Konsumsi (Porsi)': r.selisih,
    'Akurasi MAPE (%)': Number(r.accuracyPct.toFixed(1)),
    Status: r.status,
    'Sempat Habis': r.kehabisan ? 'Ya' : 'Tidak',
    'Biaya Waste (Rp)': r.wasteCost,
  }));

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet(summarySheetRows);
  wsSummary['!cols'] = [{wch: 44}, {wch: 30}];
  const wsMenus = XLSX.utils.json_to_sheet(menuSheetRows);
  wsMenus['!cols'] = [
    {wch: 20},
    {wch: 16},
    {wch: 22},
    {wch: 24},
    {wch: 24},
    {wch: 18},
    {wch: 22},
    {wch: 18},
    {wch: 22},
    {wch: 18},
  ];

  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Laporan');
  XLSX.utils.book_append_sheet(wb, wsMenus, 'Rincian Menu');

  const safeName = event.nama_event
    .replace(/[^a-zA-Z0-9-_ ]/g, '')
    .trim()
    .replace(/\s+/g, '_');
  XLSX.writeFile(wb, `CaterWise_Laporan_${safeName || 'Event'}.xlsx`);
}
