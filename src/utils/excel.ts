import * as XLSX from 'xlsx';
import {ActualResultInput, HistoricalRow} from '../types/catering';
import {BusinessMode} from '../types/ui';
import {getDayGroup, getIndonesianWeekday} from './formatters';

export const REQUIRED_COLUMNS = [
  'tanggal',
  'jenis_event',
  'jumlah_tamu',
  'durasi_jam',
  'menu',
  'stall',
  'disiapkan',
  'refill',
  'leftovers',
  'biaya_per_porsi',
] as const;

export const EVENT_TEMPLATE_COLUMNS = [
  ...REQUIRED_COLUMNS,
  'waktu_acara',
  'hari_acara',
  'jumlah_undangan',
  'kehabisan',
] as const;

export const DAILY_REQUIRED_COLUMNS = [
  'tanggal',
  'jumlah_pembeli',
  'menu',
  'disiapkan',
  'refill',
  'leftovers',
  'biaya_per_porsi',
] as const;

export const DAILY_TEMPLATE_COLUMNS = [
  'tanggal',
  'jumlah_pembeli',
  'jam_operasional',
  'menu',
  'disiapkan',
  'refill',
  'leftovers',
  'biaya_per_porsi',
  'libur',
  'hujan',
  'kehabisan',
] as const;

export type RequiredColumn = (typeof REQUIRED_COLUMNS)[number];

export interface RawSpreadsheetData {
  fileName: string;
  headers: string[];
  rawObjects: Record<string, unknown>[];
}

export interface ExcelParseSuccess {
  ok: true;
  rows: HistoricalRow[];
  warnings: string[];
}

export interface ExcelParseFailure {
  ok: false;
  needsMapping?: false;
  errorTitle: string;
  missingColumns: string[];
  details: string;
}

export interface ExcelParseNeedsMapping {
  ok: false;
  needsMapping: true;
  errorTitle: string;
  missingColumns: string[];
  details: string;
  spreadsheet: RawSpreadsheetData;
}

export type ExcelParseResult =
  | ExcelParseSuccess
  | ExcelParseFailure
  | ExcelParseNeedsMapping;

export function downloadTemplateExcel(): void {
  const templateRows = [
    {
      tanggal: '2026-10-10',
      jenis_event: 'Wedding',
      jumlah_tamu: 400,
      durasi_jam: 4,
      menu: 'Rendang',
      stall: 'Stall Lauk',
      disiapkan: 220,
      refill: 150,
      leftovers: 38,
      biaya_per_porsi: 15000,
      waktu_acara: 'Malam',
      hari_acara: 'Akhir Pekan',
      jumlah_undangan: 460,
      kehabisan: 0,
    },
    {
      tanggal: '2026-10-10',
      jenis_event: 'Wedding',
      jumlah_tamu: 400,
      durasi_jam: 4,
      menu: 'Nasi Putih',
      stall: 'Stall Utama',
      disiapkan: 250,
      refill: 160,
      leftovers: 0,
      biaya_per_porsi: 3500,
      waktu_acara: 'Malam',
      hari_acara: '',
      jumlah_undangan: 460,
      kehabisan: 1,
    },
    {
      tanggal: '2026-10-14',
      jenis_event: 'Corporate',
      jumlah_tamu: 200,
      durasi_jam: 3,
      menu: 'Ayam Goreng',
      stall: 'Stall Lauk',
      disiapkan: 130,
      refill: 75,
      leftovers: 20,
      biaya_per_porsi: 12000,
      waktu_acara: 'Siang',
      hari_acara: 'Hari Kerja',
      jumlah_undangan: 220,
      kehabisan: 0,
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(templateRows, {
    header: [...EVENT_TEMPLATE_COLUMNS],
  });
  worksheet['!cols'] = [
    {wch: 14},
    {wch: 15},
    {wch: 13},
    {wch: 12},
    {wch: 18},
    {wch: 15},
    {wch: 12},
    {wch: 10},
    {wch: 12},
    {wch: 16},
    {wch: 13},
    {wch: 14},
    {wch: 16},
    {wch: 11},
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Historis');
  XLSX.writeFile(workbook, 'CaterWise_Template_Data_Historis.xlsx');
}

export function downloadDailyTemplateExcel(): void {
  const templateRows = [
    {
      tanggal: '2026-10-12',
      jumlah_pembeli: 75,
      jam_operasional: 10,
      menu: 'Ayam Goreng',
      disiapkan: 40,
      refill: 25,
      leftovers: 8,
      biaya_per_porsi: 9500,
      libur: 0,
      hujan: 0,
      kehabisan: 0,
    },
    {
      tanggal: '2026-10-12',
      jumlah_pembeli: 75,
      jam_operasional: 10,
      menu: 'Nasi Putih',
      disiapkan: 50,
      refill: 30,
      leftovers: 0,
      biaya_per_porsi: 3000,
      libur: 0,
      hujan: 0,
      kehabisan: 1,
    },
    {
      tanggal: '2026-10-13',
      jumlah_pembeli: 112,
      jam_operasional: 10,
      menu: 'Sayur Asem',
      disiapkan: 48,
      refill: 36,
      leftovers: 11,
      biaya_per_porsi: 4000,
      libur: 0,
      hujan: 1,
      kehabisan: 0,
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(templateRows, {
    header: [...DAILY_TEMPLATE_COLUMNS],
  });
  worksheet['!cols'] = [
    {wch: 14},
    {wch: 16},
    {wch: 16},
    {wch: 16},
    {wch: 12},
    {wch: 10},
    {wch: 12},
    {wch: 16},
    {wch: 8},
    {wch: 8},
    {wch: 11},
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Harian');
  XLSX.writeFile(workbook, 'CaterWise_Template_Data_Harian.xlsx');
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, '_');
}

function fuzzyNormalize(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function parseExcelDate(val: unknown): string {
  if (typeof val === 'number' && Number.isFinite(val)) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${parsed.y}-${m}-${d}`;
    }
  }
  const str = String(val ?? '').trim();
  if (!str) return '';
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (ymdMatch) {
    return `${ymdMatch[1]}-${ymdMatch[2]}-${ymdMatch[3]}`;
  }
  const dmyMatch = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(str);
  if (dmyMatch) {
    const d = dmyMatch[1].padStart(2, '0');
    const m = dmyMatch[2].padStart(2, '0');
    return `${dmyMatch[3]}-${m}-${d}`;
  }
  const dt = new Date(str);
  if (!Number.isNaN(dt.getTime())) {
    return dt.toISOString().slice(0, 10);
  }
  return str;
}

function parsePositiveOrZeroNumber(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  const cleaned = String(val ?? '')
    .trim()
    .replace(/rp/gi, '')
    .replace(/\s+/g, '');
  if (!cleaned) return null;
  const normalized =
    cleaned.includes(',') && !cleaned.includes('.')
      ? cleaned.replace(',', '.')
      : cleaned.replace(/\.(?=\d{3}(\D|$))/g, '');
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function parseOptionalFlag(val: unknown): 0 | 1 | undefined {
  if (val === '' || val === null || val === undefined) return undefined;
  if (typeof val === 'boolean') return val ? 1 : 0;
  const str = String(val).trim().toLowerCase();
  if (!str) return undefined;
  if (str === '1' || str === 'ya' || str === 'iya' || str === 'true') return 1;
  if (str === '0' || str === 'tidak' || str === 'false') return 0;
  const num = Number(str);
  if (Number.isFinite(num)) return num > 0 ? 1 : 0;
  return undefined;
}

function parseWaktuAcara(val: unknown): 'Siang' | 'Malam' | undefined {
  const str = String(val ?? '').trim().toLowerCase();
  if (!str) return undefined;
  if (
    str.includes('siang') ||
    str === 'pagi' ||
    str === 'day' ||
    str === 'lunch'
  ) {
    return 'Siang';
  }
  if (
    str.includes('malam') ||
    str === 'sore' ||
    str === 'night' ||
    str === 'dinner'
  ) {
    return 'Malam';
  }
  return undefined;
}

function parseHariAcara(
  val: unknown,
  tanggal: string,
  deriveIfEmpty: boolean
): 'Hari Kerja' | 'Akhir Pekan' | undefined {
  const str = String(val ?? '').trim().toLowerCase();
  if (str) {
    if (
      str.includes('akhir') ||
      str.includes('weekend') ||
      str.includes('sabtu') ||
      str.includes('minggu') ||
      str.includes('libur')
    ) {
      return 'Akhir Pekan';
    }
    if (
      str.includes('kerja') ||
      str.includes('weekday') ||
      str.includes('senin') ||
      str.includes('selasa') ||
      str.includes('rabu') ||
      str.includes('kamis') ||
      str.includes('jumat')
    ) {
      return 'Hari Kerja';
    }
    return undefined;
  }
  if (deriveIfEmpty && tanggal) {
    return getDayGroup(getIndonesianWeekday(tanggal));
  }
  return undefined;
}

function parseOptionalPositiveInt(val: unknown): number | undefined {
  const num = parsePositiveOrZeroNumber(val);
  if (num === null || num <= 0) return undefined;
  return Math.round(num);
}

function extractRawSpreadsheet(
  sheet: XLSX.WorkSheet,
  fileName: string
): RawSpreadsheetData | null {
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
  });
  if (matrix.length < 2) return null;

  const headerRow = (matrix[0] as unknown[]).map((h) => String(h ?? '').trim());
  const headers = headerRow.filter((h) => h.length > 0);
  if (headers.length === 0) return null;

  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  // Ensure trimmed keys match `headers`
  const cleanedObjects = rawObjects.map((row) => {
    const out: Record<string, unknown> = {};
    Object.entries(row).forEach(([k, v]) => {
      out[k.trim()] = v;
    });
    return out;
  });

  return {
    fileName,
    headers,
    rawObjects: cleanedObjects,
  };
}

export async function parseHistoricalFile(
  file: File
): Promise<ExcelParseResult> {
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, {type: 'array'});
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return {
        ok: false,
        errorTitle: 'File tidak memiliki lembar kerja (sheet)',
        missingColumns: [],
        details: 'Pastikan file Excel atau CSV berisi minimal satu sheet data.',
      };
    }

    const sheet = workbook.Sheets[firstSheetName];
    const spreadsheet = extractRawSpreadsheet(sheet, file.name);
    if (!spreadsheet) {
      return {
        ok: false,
        errorTitle: 'File kosong atau tidak memiliki baris data',
        missingColumns: [],
        details:
          'File harus memiliki baris header kolom dan minimal 1 baris data historis.',
      };
    }

    const rawHeaders = spreadsheet.headers.map(normalizeHeader);
    const missingColumns = REQUIRED_COLUMNS.filter(
      (col) => !rawHeaders.includes(col)
    );

    if (missingColumns.length > 0) {
      return {
        ok: false,
        needsMapping: true,
        errorTitle: 'Format kolom berbeda dengan template standar',
        missingColumns: [...missingColumns],
        details: `Kolom berikut belum terdeteksi otomatis: ${missingColumns.join(', ')}. Silakan petakan kolom file Anda.`,
        spreadsheet,
      };
    }

    const hasKehabisanCol = rawHeaders.includes('kehabisan');
    const hasWaktuAcaraCol = rawHeaders.includes('waktu_acara');
    const hasHariAcaraCol = rawHeaders.includes('hari_acara');
    const hasJumlahUndanganCol = rawHeaders.includes('jumlah_undangan');
    const rows: HistoricalRow[] = [];
    const warnings: string[] = [];

    spreadsheet.rawObjects.forEach((raw, idx) => {
      const norm: Record<string, unknown> = {};
      Object.entries(raw).forEach(([k, v]) => {
        norm[normalizeHeader(k)] = v;
      });

      const tanggal = parseExcelDate(norm.tanggal);
      const jenis_event = String(norm.jenis_event ?? '').trim();
      const menu = String(norm.menu ?? '').trim();
      const stall = String(norm.stall ?? '').trim() || 'Stall Utama';

      const jumlah_tamu = parsePositiveOrZeroNumber(norm.jumlah_tamu);
      const durasi_jam = parsePositiveOrZeroNumber(norm.durasi_jam);
      const disiapkan = parsePositiveOrZeroNumber(norm.disiapkan);
      const refill = parsePositiveOrZeroNumber(norm.refill);
      const leftovers = parsePositiveOrZeroNumber(norm.leftovers);
      const biaya_per_porsi = parsePositiveOrZeroNumber(norm.biaya_per_porsi);

      const rowNum = idx + 2;
      if (
        !tanggal ||
        !jenis_event ||
        !menu ||
        jumlah_tamu === null ||
        jumlah_tamu <= 0 ||
        durasi_jam === null ||
        durasi_jam <= 0 ||
        disiapkan === null ||
        disiapkan < 0 ||
        refill === null ||
        refill < 0 ||
        leftovers === null ||
        leftovers < 0 ||
        biaya_per_porsi === null ||
        biaya_per_porsi < 0
      ) {
        warnings.push(`Baris ${rowNum} dilewati karena nilai tidak valid.`);
        return;
      }

      if (leftovers > disiapkan + refill) {
        warnings.push(
          `Baris ${rowNum} (${menu}) dilewati karena leftovers melebihi total disiapkan + refill.`
        );
        return;
      }

      const kehabisan = hasKehabisanCol
        ? parseOptionalFlag(norm.kehabisan) ?? 0
        : undefined;
      const waktu_acara = hasWaktuAcaraCol
        ? parseWaktuAcara(norm.waktu_acara)
        : undefined;
      const hari_acara = hasHariAcaraCol
        ? parseHariAcara(norm.hari_acara, tanggal, true)
        : undefined;
      const jumlah_undangan = hasJumlahUndanganCol
        ? parseOptionalPositiveInt(norm.jumlah_undangan)
        : undefined;

      rows.push({
        id: `upload-${Date.now()}-${idx}`,
        tanggal,
        jenis_event,
        jumlah_tamu: Math.round(jumlah_tamu),
        durasi_jam,
        menu,
        stall,
        disiapkan: Math.round(disiapkan),
        refill: Math.round(refill),
        leftovers: Math.round(leftovers),
        biaya_per_porsi: Math.round(biaya_per_porsi),
        ...(kehabisan !== undefined ? {kehabisan} : {}),
        ...(waktu_acara !== undefined ? {waktu_acara} : {}),
        ...(hari_acara !== undefined ? {hari_acara} : {}),
        ...(jumlah_undangan !== undefined ? {jumlah_undangan} : {}),
      });
    });

    if (rows.length === 0) {
      return {
        ok: false,
        errorTitle: 'Tidak ada baris data yang valid',
        missingColumns: [],
        details:
          warnings[0] ||
          'Semua baris memiliki angka tidak valid atau format tanggal/teks kosong.',
      };
    }

    return {
      ok: true,
      rows,
      warnings,
    };
  } catch {
    return {
      ok: false,
      errorTitle: 'Gagal membaca file',
      missingColumns: [],
      details:
        'Pastikan format file adalah .xlsx, .xls, atau .csv yang tidak rusak.',
    };
  }
}

export async function parseDailyHistoricalFile(
  file: File
): Promise<ExcelParseResult> {
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, {type: 'array'});
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return {
        ok: false,
        errorTitle: 'File tidak memiliki lembar kerja (sheet)',
        missingColumns: [],
        details: 'Pastikan file Excel atau CSV berisi minimal satu sheet data.',
      };
    }

    const sheet = workbook.Sheets[firstSheetName];
    const spreadsheet = extractRawSpreadsheet(sheet, file.name);
    if (!spreadsheet) {
      return {
        ok: false,
        errorTitle: 'File kosong atau tidak memiliki baris data',
        missingColumns: [],
        details:
          'File harus memiliki baris header kolom dan minimal 1 baris data harian.',
      };
    }

    const rawHeaders = spreadsheet.headers.map(normalizeHeader);
    const missingColumns = DAILY_REQUIRED_COLUMNS.filter(
      (col) => !rawHeaders.includes(col)
    );

    if (missingColumns.length > 0) {
      return {
        ok: false,
        needsMapping: true,
        errorTitle: 'Format kolom berbeda dengan template standar',
        missingColumns: [...missingColumns],
        details: `Kolom wajib berikut belum terdeteksi otomatis: ${missingColumns.join(', ')}. Silakan petakan kolom file Anda.`,
        spreadsheet,
      };
    }

    const hasLiburCol = rawHeaders.includes('libur');
    const hasHujanCol = rawHeaders.includes('hujan');
    const hasKehabisanCol = rawHeaders.includes('kehabisan');

    const rows: HistoricalRow[] = [];
    const warnings: string[] = [];

    spreadsheet.rawObjects.forEach((raw, idx) => {
      const norm: Record<string, unknown> = {};
      Object.entries(raw).forEach(([k, v]) => {
        norm[normalizeHeader(k)] = v;
      });

      const tanggal = parseExcelDate(norm.tanggal);
      const menu = String(norm.menu ?? '').trim();
      const stall = String(norm.stall ?? '').trim() || 'Dapur Harian';
      const jumlah_pembeli = parsePositiveOrZeroNumber(norm.jumlah_pembeli);
      const rawJamOp = parsePositiveOrZeroNumber(norm.jam_operasional);
      const jam_operasional =
        rawJamOp !== null && rawJamOp > 0 ? rawJamOp : 10;

      const disiapkan = parsePositiveOrZeroNumber(norm.disiapkan);
      const refill = parsePositiveOrZeroNumber(norm.refill);
      const leftovers = parsePositiveOrZeroNumber(norm.leftovers);
      const biaya_per_porsi = parsePositiveOrZeroNumber(norm.biaya_per_porsi);

      const rowNum = idx + 2;
      if (
        !tanggal ||
        !menu ||
        jumlah_pembeli === null ||
        jumlah_pembeli <= 0 ||
        disiapkan === null ||
        disiapkan < 0 ||
        refill === null ||
        refill < 0 ||
        leftovers === null ||
        leftovers < 0 ||
        biaya_per_porsi === null ||
        biaya_per_porsi < 0
      ) {
        warnings.push(`Baris ${rowNum} dilewati karena nilai tidak valid.`);
        return;
      }

      if (leftovers > disiapkan + refill) {
        warnings.push(
          `Baris ${rowNum} (${menu}) dilewati karena leftovers melebihi total disiapkan + refill.`
        );
        return;
      }

      const hari = getIndonesianWeekday(tanggal);
      const libur = hasLiburCol
        ? parseOptionalFlag(norm.libur) ?? 0
        : undefined;
      const hujan = hasHujanCol
        ? parseOptionalFlag(norm.hujan) ?? 0
        : undefined;
      const kehabisan = hasKehabisanCol
        ? parseOptionalFlag(norm.kehabisan) ?? 0
        : undefined;

      rows.push({
        id: `daily-upload-${Date.now()}-${idx}`,
        tanggal,
        jenis_event: hari,
        jumlah_tamu: Math.round(jumlah_pembeli),
        durasi_jam: jam_operasional,
        menu,
        stall,
        disiapkan: Math.round(disiapkan),
        refill: Math.round(refill),
        leftovers: Math.round(leftovers),
        biaya_per_porsi: Math.round(biaya_per_porsi),
        ...(libur !== undefined ? {libur} : {}),
        ...(hujan !== undefined ? {hujan} : {}),
        ...(kehabisan !== undefined ? {kehabisan} : {}),
      });
    });

    if (rows.length === 0) {
      return {
        ok: false,
        errorTitle: 'Tidak ada baris data yang valid',
        missingColumns: [],
        details:
          warnings[0] ||
          'Semua baris memiliki angka tidak valid atau format tanggal/teks kosong.',
      };
    }

    return {
      ok: true,
      rows,
      warnings,
    };
  } catch {
    return {
      ok: false,
      errorTitle: 'Gagal membaca file',
      missingColumns: [],
      details:
        'Pastikan format file adalah .xlsx, .xls, atau .csv yang tidak rusak.',
    };
  }
}

export interface MappingFieldDef {
  key: string;
  label: string;
  required: boolean;
  hint: string;
}

export function getMappingFieldsForMode(mode: BusinessMode): MappingFieldDef[] {
  if (mode === 'daily') {
    return [
      {key: 'tanggal', label: 'Tanggal', required: true, hint: 'YYYY-MM-DD / tanggal Excel'},
      {key: 'jumlah_pembeli', label: 'Jumlah Pembeli', required: true, hint: 'Angka (> 0)'},
      {key: 'menu', label: 'Menu', required: true, hint: 'Nama menu makanan/minuman'},
      {key: 'disiapkan', label: 'Masak Awal / Disiapkan', required: true, hint: 'Jumlah porsi'},
      {key: 'refill', label: 'Tambahan / Refill', required: true, hint: 'Jumlah porsi (boleh 0)'},
      {key: 'leftovers', label: 'Sisa (Leftovers)', required: true, hint: 'Jumlah porsi tersisa'},
      {key: 'biaya_per_porsi', label: 'Biaya per Porsi', required: true, hint: 'Rupiah (Rp)'},
      {key: 'jam_operasional', label: 'Jam Operasional', required: false, hint: 'Opsional (default 10 jam)'},
      {key: 'libur', label: 'Libur (0/1)', required: false, hint: 'Opsional (0 atau 1)'},
      {key: 'hujan', label: 'Hujan (0/1)', required: false, hint: 'Opsional (0 atau 1)'},
      {key: 'kehabisan', label: 'Kehabisan (0/1)', required: false, hint: 'Opsional (1 jika sempat habis)'},
    ];
  }

  return [
    {key: 'tanggal', label: 'Tanggal Event', required: true, hint: 'YYYY-MM-DD / tanggal Excel'},
    {key: 'jenis_event', label: 'Jenis Event', required: true, hint: 'Misal: Wedding, Corporate'},
    {key: 'jumlah_tamu', label: 'Jumlah Tamu', required: true, hint: 'Angka (> 0)'},
    {key: 'durasi_jam', label: 'Durasi (Jam)', required: true, hint: 'Angka (> 0)'},
    {key: 'menu', label: 'Menu', required: true, hint: 'Nama menu hidangan'},
    {key: 'stall', label: 'Stall / Area', required: true, hint: 'Misal: Stall Utama, Stall Lauk'},
    {key: 'disiapkan', label: 'Disiapkan Awal', required: true, hint: 'Jumlah porsi'},
    {key: 'refill', label: 'Refill', required: true, hint: 'Jumlah porsi (boleh 0)'},
    {key: 'leftovers', label: 'Sisa (Leftovers)', required: true, hint: 'Jumlah porsi tersisa'},
    {key: 'biaya_per_porsi', label: 'Biaya per Porsi', required: true, hint: 'Rupiah (Rp)'},
    {key: 'waktu_acara', label: 'Waktu Acara (Siang/Malam)', required: false, hint: 'Opsional: Siang atau Malam'},
    {key: 'hari_acara', label: 'Hari Acara', required: false, hint: 'Opsional: Hari Kerja / Akhir Pekan (otomatis jika kosong)'},
    {key: 'jumlah_undangan', label: 'Jumlah Undangan', required: false, hint: 'Opsional: jumlah undangan (> 0)'},
    {key: 'kehabisan', label: 'Kehabisan (0/1)', required: false, hint: 'Opsional (1 jika sempat habis)'},
  ];
}

const FIELD_SYNONYMS: Record<string, string[]> = {
  tanggal: ['tanggal', 'tgl', 'date', 'eventdate', 'haritanggal', 'tglevent'],
  jenis_event: [
    'jenisevent',
    'eventtype',
    'jenisacara',
    'acara',
    'kategori',
    'kategorievent',
    'type',
    'event',
  ],
  jumlah_tamu: [
    'jumlahtamu',
    'tamu',
    'guests',
    'guestcount',
    'guest',
    'pax',
    'jmltamu',
    'peserta',
  ],
  jumlah_undangan: [
    'jumlahundangan',
    'undangan',
    'invitations',
    'invitationcount',
    'invited',
    'jmlundangan',
    'kartuundangan',
  ],
  waktu_acara: ['waktuacara', 'waktu', 'sesi', 'session', 'timeofday', 'siangmalam'],
  hari_acara: ['hariacara', 'tipehari', 'daytype', 'harikerja', 'akhirpekan', 'weekend'],
  jumlah_pembeli: [
    'jumlahpembeli',
    'pembeli',
    'customers',
    'customer',
    'buyers',
    'buyer',
    'transaksi',
    'pengunjung',
    'jmlpembeli',
    'tamu',
  ],
  durasi_jam: ['durasijam', 'durasi', 'duration', 'hours', 'lamaacara', 'lamajam', 'jam'],
  jam_operasional: [
    'jamoperasional',
    'jamops',
    'operasional',
    'openinghours',
    'durasijam',
    'durasi',
    'jam',
  ],
  menu: ['menu', 'namamenu', 'menuitem', 'hidangan', 'makanan', 'dish', 'produk', 'item'],
  stall: ['stall', 'pos', 'gubukan', 'station', 'area', 'bagian'],
  disiapkan: [
    'disiapkan',
    'prepared',
    'initial',
    'masakawal',
    'porsiawal',
    'stokawal',
    'awal',
    'prep',
    'produksi',
  ],
  refill: ['refill', 'tambahan', 'tambah', 'restock', 'masaktambahan', 'susulan', 'add'],
  leftovers: ['leftovers', 'leftover', 'sisa', 'sisamakanan', 'waste', 'terbuang', 'buang'],
  biaya_per_porsi: [
    'biayaperporsi',
    'biaya',
    'hargaporsi',
    'harga',
    'costperportion',
    'unitcost',
    'cost',
    'hpp',
    'modal',
  ],
  libur: ['libur', 'harilibur', 'holiday', 'weekend'],
  hujan: ['hujan', 'cuaca', 'rain', 'rainy', 'weather'],
  kehabisan: ['kehabisan', 'habis', 'stockout', 'soldout', 'outofstock', 'kurang'],
};

export function suggestColumnMappings(
  headers: string[],
  mode: BusinessMode
): Record<string, string> {
  const fields = getMappingFieldsForMode(mode);
  const mapping: Record<string, string> = {};
  const usedHeaders = new Set<string>();
  const normHeaders = headers.map((h) => ({raw: h, norm: fuzzyNormalize(h)}));

  // Pass 1: exact normalized synonym match
  for (const field of fields) {
    const syns = FIELD_SYNONYMS[field.key] ?? [fuzzyNormalize(field.key)];
    const hit = normHeaders.find(
      (h) => !usedHeaders.has(h.raw) && syns.includes(h.norm)
    );
    if (hit) {
      mapping[field.key] = hit.raw;
      usedHeaders.add(hit.raw);
    }
  }

  // Pass 2: partial substring match for remaining fields
  for (const field of fields) {
    if (mapping[field.key]) continue;
    const syns = FIELD_SYNONYMS[field.key] ?? [fuzzyNormalize(field.key)];
    const hit = normHeaders.find(
      (h) =>
        !usedHeaders.has(h.raw) &&
        syns.some(
          (s) =>
            s.length >= 3 &&
            (h.norm.includes(s) || (h.norm.length >= 3 && s.includes(h.norm)))
        )
    );
    if (hit) {
      mapping[field.key] = hit.raw;
      usedHeaders.add(hit.raw);
    } else {
      mapping[field.key] = '';
    }
  }

  return mapping;
}

export interface MappedPreviewRow {
  rowNum: number;
  tanggal: string;
  jenis_event: string;
  jumlah_tamu: number | null;
  durasi_jam: number | null;
  menu: string;
  stall: string;
  disiapkan: number | null;
  refill: number | null;
  leftovers: number | null;
  biaya_per_porsi: number | null;
  kehabisan?: 0 | 1;
  waktu_acara?: 'Siang' | 'Malam';
  hari_acara?: 'Hari Kerja' | 'Akhir Pekan';
  jumlah_undangan?: number;
  isValid: boolean;
}

function mapSingleObject(
  raw: Record<string, unknown>,
  idx: number,
  mapping: Record<string, string>,
  mode: BusinessMode
): MappedPreviewRow {
  const get = (key: string) => {
    const col = mapping[key];
    return col ? raw[col] : undefined;
  };

  const tanggal = parseExcelDate(get('tanggal'));
  const menu = String(get('menu') ?? '').trim();
  const disiapkan = parsePositiveOrZeroNumber(get('disiapkan'));
  const refill = parsePositiveOrZeroNumber(get('refill'));
  const leftovers = parsePositiveOrZeroNumber(get('leftovers'));
  const biaya_per_porsi = parsePositiveOrZeroNumber(get('biaya_per_porsi'));
  const kehabisan = mapping.kehabisan
    ? parseOptionalFlag(get('kehabisan')) ?? 0
    : undefined;

  if (mode === 'daily') {
    const jumlah_pembeli = parsePositiveOrZeroNumber(get('jumlah_pembeli'));
    const rawJam = mapping.jam_operasional
      ? parsePositiveOrZeroNumber(get('jam_operasional'))
      : null;
    const jam_operasional = rawJam !== null && rawJam > 0 ? rawJam : 10;
    const hari = tanggal ? getIndonesianWeekday(tanggal) : '';

    const isValid = Boolean(
      tanggal &&
        menu &&
        jumlah_pembeli !== null &&
        jumlah_pembeli > 0 &&
        disiapkan !== null &&
        disiapkan >= 0 &&
        refill !== null &&
        refill >= 0 &&
        leftovers !== null &&
        leftovers >= 0 &&
        biaya_per_porsi !== null &&
        biaya_per_porsi >= 0 &&
        leftovers <= disiapkan + refill
    );

    return {
      rowNum: idx + 2,
      tanggal,
      jenis_event: hari,
      jumlah_tamu: jumlah_pembeli !== null ? Math.round(jumlah_pembeli) : null,
      durasi_jam: jam_operasional,
      menu,
      stall: 'Dapur Harian',
      disiapkan: disiapkan !== null ? Math.round(disiapkan) : null,
      refill: refill !== null ? Math.round(refill) : null,
      leftovers: leftovers !== null ? Math.round(leftovers) : null,
      biaya_per_porsi:
        biaya_per_porsi !== null ? Math.round(biaya_per_porsi) : null,
      kehabisan,
      isValid,
    };
  }

  const jenis_event = String(get('jenis_event') ?? '').trim();
  const jumlah_tamu = parsePositiveOrZeroNumber(get('jumlah_tamu'));
  const durasi_jam = parsePositiveOrZeroNumber(get('durasi_jam'));
  const stall = String(get('stall') ?? '').trim() || 'Stall Utama';
  const waktu_acara = mapping.waktu_acara
    ? parseWaktuAcara(get('waktu_acara'))
    : undefined;
  const hari_acara = mapping.hari_acara
    ? parseHariAcara(get('hari_acara'), tanggal, true)
    : undefined;
  const jumlah_undangan = mapping.jumlah_undangan
    ? parseOptionalPositiveInt(get('jumlah_undangan'))
    : undefined;

  const isValid = Boolean(
    tanggal &&
      jenis_event &&
      menu &&
      jumlah_tamu !== null &&
      jumlah_tamu > 0 &&
      durasi_jam !== null &&
      durasi_jam > 0 &&
      disiapkan !== null &&
      disiapkan >= 0 &&
      refill !== null &&
      refill >= 0 &&
      leftovers !== null &&
      leftovers >= 0 &&
      biaya_per_porsi !== null &&
      biaya_per_porsi >= 0 &&
      leftovers <= disiapkan + refill
  );

  return {
    rowNum: idx + 2,
    tanggal,
    jenis_event,
    jumlah_tamu: jumlah_tamu !== null ? Math.round(jumlah_tamu) : null,
    durasi_jam,
    menu,
    stall,
    disiapkan: disiapkan !== null ? Math.round(disiapkan) : null,
    refill: refill !== null ? Math.round(refill) : null,
    leftovers: leftovers !== null ? Math.round(leftovers) : null,
    biaya_per_porsi:
      biaya_per_porsi !== null ? Math.round(biaya_per_porsi) : null,
    kehabisan,
    waktu_acara,
    hari_acara,
    jumlah_undangan,
    isValid,
  };
}

export function previewMappedRows(
  spreadsheet: RawSpreadsheetData,
  mapping: Record<string, string>,
  mode: BusinessMode,
  limit = 5
): MappedPreviewRow[] {
  return spreadsheet.rawObjects
    .slice(0, limit)
    .map((raw, idx) => mapSingleObject(raw, idx, mapping, mode));
}

export function parseRowsWithColumnMapping(
  spreadsheet: RawSpreadsheetData,
  mapping: Record<string, string>,
  mode: BusinessMode
): ExcelParseSuccess | ExcelParseFailure {
  const fields = getMappingFieldsForMode(mode);
  const unmapped = fields.filter((f) => f.required && !mapping[f.key]);
  if (unmapped.length > 0) {
    return {
      ok: false,
      errorTitle: 'Pemetaan kolom wajib belum lengkap',
      missingColumns: unmapped.map((f) => f.label),
      details: `Pilih kolom sumber untuk: ${unmapped.map((f) => f.label).join(', ')}.`,
    };
  }

  const rows: HistoricalRow[] = [];
  const warnings: string[] = [];

  spreadsheet.rawObjects.forEach((raw, idx) => {
    const mapped = mapSingleObject(raw, idx, mapping, mode);
    if (
      !mapped.isValid ||
      mapped.jumlah_tamu === null ||
      mapped.durasi_jam === null ||
      mapped.disiapkan === null ||
      mapped.refill === null ||
      mapped.leftovers === null ||
      mapped.biaya_per_porsi === null
    ) {
      warnings.push(`Baris ${mapped.rowNum} dilewati karena nilai tidak valid.`);
      return;
    }

    const libur =
      mode === 'daily' && mapping.libur
        ? parseOptionalFlag(raw[mapping.libur]) ?? 0
        : undefined;
    const hujan =
      mode === 'daily' && mapping.hujan
        ? parseOptionalFlag(raw[mapping.hujan]) ?? 0
        : undefined;

    rows.push({
      id: `${mode}-mapped-${Date.now()}-${idx}`,
      tanggal: mapped.tanggal,
      jenis_event: mapped.jenis_event,
      jumlah_tamu: mapped.jumlah_tamu,
      durasi_jam: mapped.durasi_jam,
      menu: mapped.menu,
      stall: mapped.stall,
      disiapkan: mapped.disiapkan,
      refill: mapped.refill,
      leftovers: mapped.leftovers,
      biaya_per_porsi: mapped.biaya_per_porsi,
      ...(libur !== undefined ? {libur} : {}),
      ...(hujan !== undefined ? {hujan} : {}),
      ...(mapped.kehabisan !== undefined ? {kehabisan: mapped.kehabisan} : {}),
      ...(mapped.waktu_acara !== undefined
        ? {waktu_acara: mapped.waktu_acara}
        : {}),
      ...(mapped.hari_acara !== undefined
        ? {hari_acara: mapped.hari_acara}
        : {}),
      ...(mapped.jumlah_undangan !== undefined
        ? {jumlah_undangan: mapped.jumlah_undangan}
        : {}),
    });
  });

  if (rows.length === 0) {
    return {
      ok: false,
      errorTitle: 'Tidak ada baris valid dari pemetaan kolom',
      missingColumns: [],
      details:
        warnings[0] ||
        'Periksa kembali pilihan kolom pada dialog pemetaan agar sesuai dengan isi data Anda.',
    };
  }

  return {
    ok: true,
    rows,
    warnings,
  };
}

export interface ActualsUploadResult {
  ok: boolean;
  updates: Record<string, ActualResultInput>;
  matchedCount: number;
  error?: string;
}

export async function parseActualsFile(
  file: File,
  expectedMenus: string[]
): Promise<ActualsUploadResult> {
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, {type: 'array'});
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return {
        ok: false,
        updates: {},
        matchedCount: 0,
        error: 'File tidak memiliki sheet data.',
      };
    }

    const sheet = workbook.Sheets[firstSheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
    });
    if (matrix.length < 2) {
      return {
        ok: false,
        updates: {},
        matchedCount: 0,
        error: 'File kosong atau hanya berisi header.',
      };
    }

    const headers = (matrix[0] as unknown[]).map((h) =>
      normalizeHeader(String(h ?? ''))
    );
    const needed = ['menu', 'disiapkan', 'refill', 'leftovers'];
    const missing = needed.filter((c) => !headers.includes(c));
    if (missing.length > 0) {
      return {
        ok: false,
        updates: {},
        matchedCount: 0,
        error: `Kolom wajib tidak ditemukan: ${missing.join(', ')}.`,
      };
    }

    const hasKehabisanCol = headers.includes('kehabisan');
    const objects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
    });
    const updates: Record<string, ActualResultInput> = {};
    const menuLookup = new Map<string, string>();
    expectedMenus.forEach((m) => menuLookup.set(m.trim().toLowerCase(), m));

    objects.forEach((raw) => {
      const norm: Record<string, unknown> = {};
      Object.entries(raw).forEach(([k, v]) => {
        norm[normalizeHeader(k)] = v;
      });
      const menuKey = String(norm.menu ?? '').trim().toLowerCase();
      const matchedMenu = menuLookup.get(menuKey);
      if (!matchedMenu) return;

      const disiapkan = parsePositiveOrZeroNumber(norm.disiapkan);
      const refill = parsePositiveOrZeroNumber(norm.refill);
      const leftovers = parsePositiveOrZeroNumber(norm.leftovers);
      if (
        disiapkan === null ||
        disiapkan < 0 ||
        refill === null ||
        refill < 0 ||
        leftovers === null ||
        leftovers < 0
      ) {
        return;
      }

      const kehabisanFlag = hasKehabisanCol
        ? parseOptionalFlag(norm.kehabisan) === 1
        : false;

      updates[matchedMenu] = {
        disiapkan: Math.round(disiapkan),
        refill: Math.round(refill),
        leftovers: Math.round(leftovers),
        ...(hasKehabisanCol ? {kehabisan: kehabisanFlag} : {}),
      };
    });

    const matchedCount = Object.keys(updates).length;
    if (matchedCount === 0) {
      return {
        ok: false,
        updates: {},
        matchedCount: 0,
        error:
          'Tidak ada menu dalam file yang cocok dengan daftar menu event ini.',
      };
    }

    return {
      ok: true,
      updates,
      matchedCount,
    };
  } catch {
    return {
      ok: false,
      updates: {},
      matchedCount: 0,
      error: 'Gagal membaca file hasil aktual. Pastikan format .xlsx atau .csv.',
    };
  }
}
