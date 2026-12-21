import {HistoricalRow} from '../types/catering';

interface MenuSeedConfig {
  menu: string;
  stall: string;
  biaya: number;
  basePerGuestByType: Record<string, number>;
}

const MENU_CONFIGS: MenuSeedConfig[] = [
  {
    menu: 'Nasi Putih',
    stall: 'Stall Utama',
    biaya: 3500,
    basePerGuestByType: {Wedding: 0.92, Corporate: 0.88, 'Ulang Tahun': 0.84},
  },
  {
    menu: 'Ayam Goreng',
    stall: 'Stall Lauk',
    biaya: 12000,
    basePerGuestByType: {Wedding: 0.86, Corporate: 0.9, 'Ulang Tahun': 0.95},
  },
  {
    menu: 'Rendang',
    stall: 'Stall Lauk',
    biaya: 15000,
    basePerGuestByType: {Wedding: 0.82, Corporate: 0.78, 'Ulang Tahun': 0.72},
  },
  {
    menu: 'Capcay',
    stall: 'Stall Sayur',
    biaya: 7000,
    basePerGuestByType: {Wedding: 0.68, Corporate: 0.74, 'Ulang Tahun': 0.58},
  },
  {
    menu: 'Mie Goreng',
    stall: 'Stall Utama',
    biaya: 6000,
    basePerGuestByType: {Wedding: 0.76, Corporate: 0.72, 'Ulang Tahun': 0.88},
  },
  {
    menu: 'Es Buah',
    stall: 'Stall Dessert',
    biaya: 5500,
    basePerGuestByType: {Wedding: 0.88, Corporate: 0.8, 'Ulang Tahun': 0.94},
  },
];

// Deterministic pseudo-random generator for reproducible sample data
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface EventSpec {
  jenis_event: string;
  jumlah_tamu: number;
  durasi_jam: number;
  tanggal: string;
}

const SAMPLE_EVENT_SPECS: EventSpec[] = [
  // 30 realistic events chronologically ordered across ~10 months
  {tanggal: '2026-02-08', jenis_event: 'Wedding', jumlah_tamu: 500, durasi_jam: 4},
  {tanggal: '2026-02-19', jenis_event: 'Corporate', jumlah_tamu: 180, durasi_jam: 3},
  {tanggal: '2026-03-01', jenis_event: 'Ulang Tahun', jumlah_tamu: 120, durasi_jam: 3},
  {tanggal: '2026-03-14', jenis_event: 'Wedding', jumlah_tamu: 650, durasi_jam: 4},
  {tanggal: '2026-03-22', jenis_event: 'Corporate', jumlah_tamu: 250, durasi_jam: 3.5},
  {tanggal: '2026-04-04', jenis_event: 'Wedding', jumlah_tamu: 420, durasi_jam: 4},
  {tanggal: '2026-04-12', jenis_event: 'Ulang Tahun', jumlah_tamu: 150, durasi_jam: 3},
  {tanggal: '2026-04-24', jenis_event: 'Corporate', jumlah_tamu: 320, durasi_jam: 4},
  {tanggal: '2026-05-03', jenis_event: 'Wedding', jumlah_tamu: 750, durasi_jam: 4.5},
  {tanggal: '2026-05-15', jenis_event: 'Corporate', jumlah_tamu: 140, durasi_jam: 2.5},
  {tanggal: '2026-05-24', jenis_event: 'Ulang Tahun', jumlah_tamu: 200, durasi_jam: 3},
  {tanggal: '2026-06-06', jenis_event: 'Wedding', jumlah_tamu: 580, durasi_jam: 4},
  {tanggal: '2026-06-14', jenis_event: 'Corporate', jumlah_tamu: 400, durasi_jam: 4},
  {tanggal: '2026-06-21', jenis_event: 'Ulang Tahun', jumlah_tamu: 100, durasi_jam: 2.5},
  {tanggal: '2026-07-04', jenis_event: 'Wedding', jumlah_tamu: 800, durasi_jam: 5},
  {tanggal: '2026-07-16', jenis_event: 'Corporate', jumlah_tamu: 220, durasi_jam: 3},
  {tanggal: '2026-07-25', jenis_event: 'Wedding', jumlah_tamu: 350, durasi_jam: 3.5},
  {tanggal: '2026-08-02', jenis_event: 'Ulang Tahun', jumlah_tamu: 175, durasi_jam: 3},
  {tanggal: '2026-08-15', jenis_event: 'Wedding', jumlah_tamu: 620, durasi_jam: 4},
  {tanggal: '2026-08-26', jenis_event: 'Corporate', jumlah_tamu: 290, durasi_jam: 3.5},
  {tanggal: '2026-09-05', jenis_event: 'Wedding', jumlah_tamu: 460, durasi_jam: 4},
  {tanggal: '2026-09-12', jenis_event: 'Ulang Tahun', jumlah_tamu: 240, durasi_jam: 3.5},
  {tanggal: '2026-09-23', jenis_event: 'Corporate', jumlah_tamu: 360, durasi_jam: 4},
  {tanggal: '2026-10-03', jenis_event: 'Wedding', jumlah_tamu: 700, durasi_jam: 4.5},
  {tanggal: '2026-10-14', jenis_event: 'Corporate', jumlah_tamu: 160, durasi_jam: 3},
  {tanggal: '2026-10-24', jenis_event: 'Ulang Tahun', jumlah_tamu: 130, durasi_jam: 3},
  {tanggal: '2026-11-01', jenis_event: 'Wedding', jumlah_tamu: 540, durasi_jam: 4},
  {tanggal: '2026-11-11', jenis_event: 'Corporate', jumlah_tamu: 450, durasi_jam: 4},
  {tanggal: '2026-11-21', jenis_event: 'Ulang Tahun', jumlah_tamu: 280, durasi_jam: 3.5},
  {tanggal: '2026-11-29', jenis_event: 'Wedding', jumlah_tamu: 390, durasi_jam: 4},
];

export function generateSampleHistoricalData(): HistoricalRow[] {
  const rand = seededRandom(20261207);
  const rows: HistoricalRow[] = [];

  SAMPLE_EVENT_SPECS.forEach((ev, evIdx) => {
    // Progress factor 0 -> 1 so leftover % starts around 20-34% in earlier events
    // and steadily improves toward 6-14% in newer events
    const progress = evIdx / (SAMPLE_EVENT_SPECS.length - 1);

    MENU_CONFIGS.forEach((cfg, menuIdx) => {
      const baseRate = cfg.basePerGuestByType[ev.jenis_event] ?? 0.8;
      // Realistic consumption fluctuation: +/- 8%
      const demandNoise = 0.92 + rand() * 0.16;
      const consumed = Math.max(
        20,
        Math.round(ev.jumlah_tamu * baseRate * demandNoise)
      );

      const isKehabisan = rand() < 0.055;
      let totalPrepared: number;
      let leftovers: number;

      if (isKehabisan) {
        totalPrepared = consumed;
        leftovers = 0;
      } else {
        // Leftover ratio ranges strictly within 0.05 to 0.35 of total prepared
        const maxRate = 0.33 - progress * 0.17; // 0.33 down to 0.16
        const minRate = 0.16 - progress * 0.1; // 0.16 down to 0.06
        const leftoverRate = Math.min(
          0.35,
          Math.max(0.05, minRate + rand() * (maxRate - minRate))
        );

        totalPrepared = Math.max(
          consumed + 1,
          Math.round(consumed / (1 - leftoverRate))
        );
        leftovers = totalPrepared - consumed;
      }

      // Split prepared into initial (disiapkan ~60-68%) and refill
      const initialRatio = 0.6 + rand() * 0.08;
      const disiapkan = Math.round(totalPrepared * initialRatio);
      const refill = Math.max(0, totalPrepared - disiapkan);

      rows.push({
        id: `sample-${evIdx + 1}-${menuIdx + 1}`,
        tanggal: ev.tanggal,
        jenis_event: ev.jenis_event,
        jumlah_tamu: ev.jumlah_tamu,
        durasi_jam: ev.durasi_jam,
        menu: cfg.menu,
        stall: cfg.stall,
        disiapkan,
        refill,
        leftovers,
        biaya_per_porsi: cfg.biaya,
        kehabisan: isKehabisan ? 1 : 0,
      });
    });
  });

  return rows;
}

interface DailyMenuConfig {
  menu: string;
  stall: string;
  biaya: number;
  basePerBuyer: number;
  rainFactor: number;
}

const DAILY_MENU_CONFIGS: DailyMenuConfig[] = [
  {
    menu: 'Ayam Goreng',
    stall: 'Lauk Utama',
    biaya: 9500,
    basePerBuyer: 0.78,
    rainFactor: 0.96,
  },
  {
    menu: 'Nasi Putih',
    stall: 'Karbohidrat',
    biaya: 3000,
    basePerBuyer: 0.95,
    rainFactor: 0.98,
  },
  {
    menu: 'Tempe Goreng',
    stall: 'Lauk Pendamping',
    biaya: 2500,
    basePerBuyer: 0.85,
    rainFactor: 1.02,
  },
  {
    menu: 'Sayur Asem',
    stall: 'Sayur & Kuah',
    biaya: 4000,
    basePerBuyer: 0.65,
    rainFactor: 1.05,
  },
  {
    menu: 'Es Teh',
    stall: 'Minuman',
    biaya: 2000,
    basePerBuyer: 0.82,
    rainFactor: 0.74,
  },
];

const DAILY_WEEKDAY_BUYERS: Record<number, number> = {
  0: 78, // Minggu (variable weekend)
  1: 60, // Senin (quiet)
  2: 108, // Selasa (busy)
  3: 112, // Rabu (busy)
  4: 110, // Kamis (busy)
  5: 86, // Jumat (medium)
  6: 118, // Sabtu (variable weekend)
};

const DAILY_WEEKDAY_NAMES = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export function generateDailySampleData(): HistoricalRow[] {
  const rand = seededRandom(20260915);
  const rows: HistoricalRow[] = [];
  // 90 consecutive days starting 2026-08-01
  const startDate = new Date(2026, 7, 1);

  for (let dayIdx = 0; dayIdx < 90; dayIdx++) {
    const dt = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + dayIdx
    );
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    const tanggal = `${yyyy}-${mm}-${dd}`;
    const dayOfWeek = dt.getDay();
    const hari = DAILY_WEEKDAY_NAMES[dayOfWeek];
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    // Occasional holidays (~8%) and rainy days (~20%)
    const libur: 0 | 1 = !isWeekend && rand() < 0.08 ? 1 : 0;
    const hujan: 0 | 1 = rand() < 0.2 ? 1 : 0;

    // Weekend has wider variation, weekdays have ~10% noise
    const baseBuyers = DAILY_WEEKDAY_BUYERS[dayOfWeek] ?? 90;
    const dayNoise = isWeekend ? 0.72 + rand() * 0.48 : 0.9 + rand() * 0.2;
    const rainMultiplier = hujan === 1 ? 0.78 : 1;
    const holidayMultiplier = libur === 1 ? 0.82 : 1;

    const jumlahPembeli = Math.max(
      30,
      Math.round(baseBuyers * dayNoise * rainMultiplier * holidayMultiplier)
    );
    const jamOperasional = isWeekend ? 9 : 10;

    DAILY_MENU_CONFIGS.forEach((cfg, menuIdx) => {
      // ~10% demand noise per menu
      const menuNoise = 0.9 + rand() * 0.2;
      const weatherAdj = hujan === 1 ? cfg.rainFactor : 1;
      const consumed = Math.max(
        15,
        Math.round(jumlahPembeli * cfg.basePerBuyer * weatherAdj * menuNoise)
      );

      const isKehabisan = rand() < 0.045;
      let totalPrepared: number;
      let leftovers: number;

      if (isKehabisan) {
        totalPrepared = consumed;
        leftovers = 0;
      } else {
        // Manual-style leftovers 8% to 25% with NO improving trend over time
        const leftoverRate = 0.08 + rand() * 0.17;
        totalPrepared = Math.max(
          consumed + 1,
          Math.round(consumed / (1 - leftoverRate))
        );
        leftovers = totalPrepared - consumed;
      }

      const initialRatio = 0.58 + rand() * 0.12;
      const disiapkan = Math.round(totalPrepared * initialRatio);
      const refill = Math.max(0, totalPrepared - disiapkan);

      rows.push({
        id: `daily-sample-${dayIdx + 1}-${menuIdx + 1}`,
        tanggal,
        jenis_event: hari,
        jumlah_tamu: jumlahPembeli,
        durasi_jam: jamOperasional,
        menu: cfg.menu,
        stall: cfg.stall,
        disiapkan,
        refill,
        leftovers,
        biaya_per_porsi: cfg.biaya,
        libur,
        hujan,
        kehabisan: isKehabisan ? 1 : 0,
      });
    });
  }

  return rows;
}

