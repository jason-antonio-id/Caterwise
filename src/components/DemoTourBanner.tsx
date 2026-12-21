import React from 'react';
import {Compass, RotateCcw, X} from 'lucide-react';
import {motion} from 'motion/react';
import {AppPageId, BusinessMode} from '../types/ui';

interface DemoTourBannerProps {
  businessMode: BusinessMode;
  activePage: AppPageId;
  hasRecordedEvent: boolean;
  hasAddedToDataset: boolean;
  onNavigate: (page: AppPageId) => void;
  onResetDemo: () => void;
  onCloseBanner: () => void;
}

interface TourStepInfo {
  stepNumber: number;
  title: string;
  instruction: string;
  targetPage?: AppPageId;
  targetLabel?: string;
}

function getTourStep(
  businessMode: BusinessMode,
  activePage: AppPageId,
  hasRecordedEvent: boolean,
  hasAddedToDataset: boolean
): TourStepInfo {
  const isDaily = businessMode === 'daily';

  if (activePage === 'event-baru') {
    return {
      stepNumber: 1,
      title: isDaily
        ? 'Mode Demo · Langkah 1/4: Cek Rencana Hari Ini'
        : 'Mode Demo · Langkah 1/4: Cek Detail Event',
      instruction: isDaily
        ? 'Rencana operasional harian & 5 menu sudah diisi otomatis. Klik tombol "Dapatkan Rekomendasi" di bawah.'
        : 'Event Wedding 500 tamu & 5 menu sudah diisi otomatis. Klik tombol "Dapatkan Rekomendasi" di bawah.',
    };
  }
  if (activePage === 'rekomendasi') {
    return {
      stepNumber: 2,
      title: isDaily
        ? 'Mode Demo · Langkah 2/4: Tinjau Opsi & Produksi Bertahap'
        : 'Mode Demo · Langkah 2/4: Tinjau Opsi & Jadwal Refill',
      instruction:
        'Bandingkan opsi Aggressive / Recommended / Safe, lalu klik "Konfirmasi Rencana Produksi" di panel ringkasan bawah.',
    };
  }
  if (activePage === 'catat-aktual') {
    return {
      stepNumber: 3,
      title: isDaily
        ? 'Mode Demo · Langkah 3/4: Catat Hasil Hari Ini'
        : 'Mode Demo · Langkah 3/4: Catat Hasil Aktual',
      instruction: isDaily
        ? 'Sesuaikan jumlah masak awal, tambahan masak, leftovers, atau pembeli aktual, lalu klik "Simpan dan Analisis".'
        : 'Sesuaikan angka disiapkan, refill, atau leftovers jika perlu, lalu klik "Simpan dan Analisis".',
    };
  }
  if (activePage === 'laporan') {
    if (!hasAddedToDataset) {
      return {
        stepNumber: 4,
        title: 'Mode Demo · Langkah 4/4: Tutup Lingkaran Umpan Balik',
        instruction:
          'Lihat akurasi & penghematan, cetak PDF/Excel bila perlu, lalu klik "Tambahkan ke Dataset dan Latih Ulang Model".',
      };
    }
    return {
      stepNumber: 4,
      title: 'Mode Demo Selesai',
      instruction: isDaily
        ? 'Seluruh alur harian berhasil dijalankan dan model telah diperbarui dengan data hari baru.'
        : 'Seluruh alur end-to-end berhasil dijalankan dan model telah diperbarui dengan data event baru.',
      targetPage: 'ringkasan',
      targetLabel: 'Kembali ke Ringkasan',
    };
  }
  if (hasRecordedEvent && hasAddedToDataset) {
    return {
      stepNumber: 4,
      title: 'Mode Demo Selesai',
      instruction:
        'Data simulasi sudah aktif dan siklus prediksi hingga latih ulang selesai dijalankan.',
      targetPage: 'laporan',
      targetLabel: 'Buka Laporan',
    };
  }
  return {
    stepNumber: 1,
    title: 'Mode Demo Aktif',
    instruction: isDaily
      ? 'Data contoh 90 hari sudah dimuat & dilatih. Lanjutkan ke Rencana Hari Ini untuk melihat prediksi.'
      : 'Data contoh 30 event sudah dimuat & dilatih. Lanjutkan ke Event Baru untuk melihat prediksi Wedding 500 tamu.',
    targetPage: 'event-baru',
    targetLabel: isDaily ? 'Buka Rencana Hari Ini' : 'Buka Event Baru',
  };
}

export const DemoTourBanner: React.FC<DemoTourBannerProps> = ({
  businessMode,
  activePage,
  hasRecordedEvent,
  hasAddedToDataset,
  onNavigate,
  onResetDemo,
  onCloseBanner,
}) => {
  const step = getTourStep(
    businessMode,
    activePage,
    hasRecordedEvent,
    hasAddedToDataset
  );

  return (
    <motion.div
      initial={{opacity: 0, y: -8}}
      animate={{opacity: 1, y: 0}}
      exit={{opacity: 0, y: -8}}
      transition={{duration: 0.2}}
      className="no-print border-b border-accent/40 bg-surface-elevated"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <span className="w-7 h-7 rounded-lg bg-accent text-accent-foreground flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
            <Compass className="w-4 h-4" />
          </span>
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-primary-ink">{step.title}</p>
            <p className="text-xs text-ink-muted">{step.instruction}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {step.targetPage && step.targetLabel && (
            <button
              type="button"
              onClick={() => onNavigate(step.targetPage!)}
              className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary-hover transition-colors whitespace-nowrap"
            >
              {step.targetLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-semibold text-ink hover:bg-surface-elevated transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo</span>
          </button>
          <button
            type="button"
            onClick={onCloseBanner}
            aria-label="Sembunyikan panduan demo"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};
