const idNumberFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

const idDecimalFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const absFormatted = idNumberFormatter.format(Math.abs(safe));
  return safe < 0 ? `-Rp${absFormatted}` : `Rp${absFormatted}`;
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return idNumberFormatter.format(safe);
}

export function formatDecimal(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return idDecimalFormatter.format(safe);
}

export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${idDecimalFormatter.format(safe)}%`;
}

export function formatDateId(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatTimeHours(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `+${m} menit`;
  if (m === 0) return `+${h} jam`;
  return `+${h} jam ${m} mnt`;
}

export const INDONESIAN_WEEKDAYS = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
] as const;

const JS_DAY_TO_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export function parseLocalYmd(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const dt = new Date(year, month - 1, day);
    if (
      dt.getFullYear() === year &&
      dt.getMonth() === month - 1 &&
      dt.getDate() === day
    ) {
      return dt;
    }
    return null;
  }
  const fallback = new Date(dateStr);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function getIndonesianWeekday(dateStr: string): string {
  const dt = parseLocalYmd(dateStr);
  if (!dt) return 'Senin';
  return JS_DAY_TO_ID[dt.getDay()];
}

export function isIndonesianWeekday(value: string): boolean {
  return (INDONESIAN_WEEKDAYS as readonly string[]).includes(value);
}

export function getDayGroup(hari: string): 'Hari Kerja' | 'Akhir Pekan' {
  return hari === 'Sabtu' || hari === 'Minggu' ? 'Akhir Pekan' : 'Hari Kerja';
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addHoursToClock(startClock: string, hoursToAdd: number): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(startClock.trim());
  const baseMinutes = match
    ? Number(match[1]) * 60 + Number(match[2])
    : 8 * 60;
  const totalMinutes = (baseMinutes + Math.round(hoursToAdd * 60)) % (24 * 60);
  const safeMinutes = totalMinutes < 0 ? totalMinutes + 24 * 60 : totalMinutes;
  const hh = String(Math.floor(safeMinutes / 60)).padStart(2, '0');
  const mm = String(safeMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

