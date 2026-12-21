import {
  ActiveEvent,
  AttendanceRatioInfo,
  BacktestEventTypeMetrics,
  BacktestResult,
  BacktestScatterPoint,
  BacktestStrategyMetrics,
  ConfidenceLevel,
  DraftEventInput,
  EventMenuPlan,
  HistoricalRow,
  HistoricalSummary,
  LearningCurvePoint,
  MenuTrainingSummary,
  PortionOptionType,
  RefillBatch,
  ResidualQuantiles,
  TrainedModel,
} from '../types/catering';
import {BusinessMode} from '../types/ui';
import {
  addHoursToClock,
  formatDecimal,
  formatRupiah,
  formatTimeHours,
  getDayGroup,
  getIndonesianWeekday,
  INDONESIAN_WEEKDAYS,
  isIndonesianWeekday,
} from './formatters';

export function getConsumed(row: HistoricalRow): number {
  return Math.max(0, row.disiapkan + row.refill - row.leftovers);
}

export function computeHistoricalSummary(
  rows: HistoricalRow[]
): HistoricalSummary {
  if (rows.length === 0) {
    return {
      totalEvents: 0,
      totalRows: 0,
      totalMenus: 0,
      avgLeftoverPercent: 0,
      totalWasteCost: 0,
    };
  }

  const eventKeys = new Set<string>();
  const menuKeys = new Set<string>();
  let totalPrepared = 0;
  let totalLeftovers = 0;
  let totalWasteCost = 0;

  rows.forEach((row) => {
    eventKeys.add(`${row.tanggal}__${row.jenis_event}__${row.jumlah_tamu}`);
    menuKeys.add(row.menu);
    totalPrepared += row.disiapkan + row.refill;
    totalLeftovers += row.leftovers;
    totalWasteCost += row.leftovers * row.biaya_per_porsi;
  });

  const avgLeftoverPercent =
    totalPrepared > 0 ? (totalLeftovers / totalPrepared) * 100 : 0;

  return {
    totalEvents: eventKeys.size,
    totalRows: rows.length,
    totalMenus: menuKeys.size,
    avgLeftoverPercent,
    totalWasteCost,
  };
}

export function trainForecastingModel(rows: HistoricalRow[]): TrainedModel {
  const menuGroups = new Map<string, HistoricalRow[]>();
  const eventTypesSet = new Set<string>();

  rows.forEach((row) => {
    eventTypesSet.add(row.jenis_event);
    const list = menuGroups.get(row.menu) ?? [];
    list.push(row);
    menuGroups.set(row.menu, list);
  });

  const menuSummaries: Record<string, MenuTrainingSummary> = {};
  const menus = Array.from(menuGroups.keys()).sort((a, b) =>
    a.localeCompare(b, 'id')
  );

  menus.forEach((menu) => {
    const group = menuGroups.get(menu) ?? [];
    const sorted = sortRowsDeterministically(group);
    const latest = sorted[sorted.length - 1];
    const eventTypes = Array.from(new Set(group.map((g) => g.jenis_event)));
    const avgBiaya = Math.round(
      group.reduce((sum, r) => sum + r.biaya_per_porsi, 0) / group.length
    );
    const avgPerGuest =
      group.reduce((sum, r) => sum + getConsumed(r) / r.jumlah_tamu, 0) /
      group.length;

    menuSummaries[menu] = {
      menu,
      stall: latest.stall,
      dataPoints: group.length,
      eventTypes,
      avgBiayaPerPorsi: avgBiaya,
      avgConsumptionPerGuest: avgPerGuest,
    };
  });

  const summary = computeHistoricalSummary(rows);

  // Learn attendance ratios (jumlah_tamu / jumlah_undangan) per event type when jumlah_undangan exists
  const seenEvents = new Set<string>();
  const ratioTotals = new Map<string, {sum: number; count: number}>();
  let allRatioSum = 0;
  let allRatioCount = 0;

  rows.forEach((row) => {
    if (
      typeof row.jumlah_undangan !== 'number' ||
      !Number.isFinite(row.jumlah_undangan) ||
      row.jumlah_undangan <= 0
    ) {
      return;
    }
    const eventKey = `${row.tanggal}__${row.jenis_event}__${row.jumlah_tamu}__${row.jumlah_undangan}`;
    if (seenEvents.has(eventKey)) return;
    seenEvents.add(eventKey);

    const ratio = row.jumlah_tamu / row.jumlah_undangan;
    const prev = ratioTotals.get(row.jenis_event) ?? {sum: 0, count: 0};
    ratioTotals.set(row.jenis_event, {
      sum: prev.sum + ratio,
      count: prev.count + 1,
    });
    allRatioSum += ratio;
    allRatioCount += 1;
  });

  const attendanceRatios: Record<string, AttendanceRatioInfo> = {};
  if (allRatioCount > 0) {
    ratioTotals.forEach((v, jenis) => {
      attendanceRatios[jenis] = {
        ratio: Number((v.sum / v.count).toFixed(4)),
        sampleEvents: v.count,
      };
    });
    attendanceRatios.__all__ = {
      ratio: Number((allRatioSum / allRatioCount).toFixed(4)),
      sampleEvents: allRatioCount,
    };
  }

  return {
    trainedAt: new Date().toISOString(),
    totalRows: rows.length,
    totalEvents: summary.totalEvents,
    menus,
    eventTypes: Array.from(eventTypesSet).sort((a, b) =>
      a.localeCompare(b, 'id')
    ),
    menuSummaries,
    ...(allRatioCount > 0 ? {attendanceRatios} : {}),
  };
}

export function calculateStallSchedule(
  totalPortions: number,
  durasiJam: number
): {initialAllocation: number; refillBatches: RefillBatch[]} {
  const safePortions = Math.max(0, Math.round(totalPortions));
  const initialAllocation = Math.round(safePortions * 0.6);
  const remaining = Math.max(0, safePortions - initialAllocation);
  const batch1 = Math.ceil(remaining / 2);
  const batch2 = Math.max(0, remaining - batch1);

  const time1 = Number((durasiJam * 0.4).toFixed(2));
  const time2 = Number((durasiJam * 0.7).toFixed(2));

  return {
    initialAllocation,
    refillBatches: [
      {
        label: 'Refill 1 (~40% durasi)',
        timeHours: time1,
        timeFormatted: formatTimeHours(time1),
        portions: batch1,
      },
      {
        label: 'Refill 2 (~70% durasi)',
        timeHours: time2,
        timeFormatted: formatTimeHours(time2),
        portions: batch2,
      },
    ],
  };
}

function sortRowsDeterministically(rows: HistoricalRow[]): HistoricalRow[] {
  return [...rows].sort((a, b) => {
    const d = a.tanggal.localeCompare(b.tanggal);
    if (d !== 0) return d;
    const t = a.jenis_event.localeCompare(b.jenis_event);
    if (t !== 0) return t;
    if (a.jumlah_tamu !== b.jumlah_tamu) return a.jumlah_tamu - b.jumlah_tamu;
    return a.id.localeCompare(b.id);
  });
}

// Gaussian elimination with partial pivoting for Ax = b
function solveLinearSystem(
  matrix: number[][],
  rhs: number[]
): number[] | null {
  const n = rhs.length;
  const A = matrix.map((row, i) => [...row, rhs[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(A[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(A[row][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = row;
      }
    }

    if (maxAbs < 1e-10) {
      return null;
    }

    if (pivotRow !== col) {
      const tmp = A[col];
      A[col] = A[pivotRow];
      A[pivotRow] = tmp;
    }

    const pivot = A[col][col];
    for (let row = col + 1; row < n; row++) {
      const factor = A[row][col] / pivot;
      if (factor === 0) continue;
      for (let j = col; j <= n; j++) {
        A[row][j] -= factor * A[col][j];
      }
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = A[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= A[i][j] * x[j];
    }
    if (Math.abs(A[i][i]) < 1e-12) return null;
    x[i] = sum / A[i][i];
  }
  return x;
}

interface RidgeModelFit {
  beta: number[];
  eventTypes: string[];
  includeWeekendGroup: boolean;
  includeLibur: boolean;
  includeHujan: boolean;
  includeWaktuAcara: boolean;
  meanWaktuMalam: number;
  includeHariAcara: boolean;
  meanHariWeekend: number;
}

function resolveRelevantTypeRows(
  trainRows: HistoricalRow[],
  jenisEvent: string
): {
  sample: HistoricalRow[];
  usedGroupFallback: boolean;
  usedAllFallback: boolean;
} {
  const exact = trainRows.filter((r) => r.jenis_event === jenisEvent);
  if (isIndonesianWeekday(jenisEvent) && exact.length < 5) {
    const targetGroup = getDayGroup(jenisEvent);
    const groupRows = trainRows.filter(
      (r) =>
        isIndonesianWeekday(r.jenis_event) &&
        getDayGroup(r.jenis_event) === targetGroup
    );
    if (groupRows.length > 0) {
      return {
        sample: groupRows,
        usedGroupFallback: true,
        usedAllFallback: false,
      };
    }
  }
  if (exact.length > 0) {
    return {
      sample: exact,
      usedGroupFallback: false,
      usedAllFallback: false,
    };
  }
  return {
    sample: trainRows,
    usedGroupFallback: false,
    usedAllFallback: true,
  };
}

function buildFeatureVector(
  jumlahTamu: number,
  durasiJam: number,
  jenisEvent: string,
  eventTypes: string[],
  options: {
    includeWeekendGroup: boolean;
    includeLibur: boolean;
    includeHujan: boolean;
    includeWaktuAcara: boolean;
    meanWaktuMalam: number;
    includeHariAcara: boolean;
    meanHariWeekend: number;
    libur?: number;
    hujan?: number;
    waktuAcara?: 'Siang' | 'Malam';
    hariAcara?: 'Hari Kerja' | 'Akhir Pekan';
  }
): number[] {
  const guestScaled = jumlahTamu / 100;
  const vec = [
    1,
    guestScaled,
    durasiJam,
    ...eventTypes.map((t) => (t === jenisEvent ? 1 : 0)),
    // Interaction terms so each event type / day learns its own per-guest slope
    ...eventTypes.map((t) => (t === jenisEvent ? guestScaled : 0)),
  ];
  if (options.includeWeekendGroup) {
    const isWeekend = getDayGroup(jenisEvent) === 'Akhir Pekan';
    vec.push(isWeekend ? 1 : 0);
    vec.push(isWeekend ? guestScaled : 0);
  }
  if (options.includeLibur) {
    vec.push(options.libur ? 1 : 0);
  }
  if (options.includeHujan) {
    vec.push(options.hujan ? 1 : 0);
  }
  if (options.includeWaktuAcara) {
    const val =
      options.waktuAcara === 'Malam'
        ? 1
        : options.waktuAcara === 'Siang'
        ? 0
        : options.meanWaktuMalam;
    vec.push(val);
  }
  if (options.includeHariAcara) {
    const val =
      options.hariAcara === 'Akhir Pekan'
        ? 1
        : options.hariAcara === 'Hari Kerja'
        ? 0
        : options.meanHariWeekend;
    vec.push(val);
  }
  return vec;
}

function fitRidgeRegression(
  trainRows: HistoricalRow[],
  lambda = 0.05
): RidgeModelFit | null {
  if (trainRows.length === 0) return null;
  const eventTypes = Array.from(
    new Set(trainRows.map((r) => r.jenis_event))
  ).sort((a, b) => a.localeCompare(b));

  const includeWeekendGroup = trainRows.some((r) =>
    isIndonesianWeekday(r.jenis_event)
  );
  const includeLibur = trainRows.some((r) => r.libur !== undefined);
  const includeHujan = trainRows.some((r) => r.hujan !== undefined);

  // Include waktu_acara / hari_acara only if at least two distinct values have enough rows (>= 3 each)
  const siangCount = trainRows.filter((r) => r.waktu_acara === 'Siang').length;
  const malamCount = trainRows.filter((r) => r.waktu_acara === 'Malam').length;
  const includeWaktuAcara = siangCount >= 3 && malamCount >= 3;
  const waktuTotal = siangCount + malamCount;
  const meanWaktuMalam = waktuTotal > 0 ? malamCount / waktuTotal : 0.5;

  const hariKerjaCount = !includeWeekendGroup
    ? trainRows.filter((r) => r.hari_acara === 'Hari Kerja').length
    : 0;
  const akhirPekanCount = !includeWeekendGroup
    ? trainRows.filter((r) => r.hari_acara === 'Akhir Pekan').length
    : 0;
  const includeHariAcara =
    !includeWeekendGroup && hariKerjaCount >= 3 && akhirPekanCount >= 3;
  const hariTotal = hariKerjaCount + akhirPekanCount;
  const meanHariWeekend = hariTotal > 0 ? akhirPekanCount / hariTotal : 0.5;

  const X = trainRows.map((r) =>
    buildFeatureVector(r.jumlah_tamu, r.durasi_jam, r.jenis_event, eventTypes, {
      includeWeekendGroup,
      includeLibur,
      includeHujan,
      includeWaktuAcara,
      meanWaktuMalam,
      includeHariAcara,
      meanHariWeekend,
      libur: r.libur ?? 0,
      hujan: r.hujan ?? 0,
      waktuAcara: r.waktu_acara,
      hariAcara: r.hari_acara,
    })
  );
  const y = trainRows.map((r) => getConsumed(r));
  const p = X[0].length;

  const buildNormalEq = (regLambda: number, jitter: number) => {
    const XtX: number[][] = Array.from({length: p}, () =>
      new Array<number>(p).fill(0)
    );
    const Xty = new Array<number>(p).fill(0);

    for (let i = 0; i < X.length; i++) {
      const xi = X[i];
      const yi = y[i];
      for (let j = 0; j < p; j++) {
        Xty[j] += xi[j] * yi;
        for (let k = j; k < p; k++) {
          XtX[j][k] += xi[j] * xi[k];
        }
      }
    }

    for (let j = 0; j < p; j++) {
      for (let k = 0; k < j; k++) {
        XtX[j][k] = XtX[k][j];
      }
      // Do not penalize intercept (j = 0); apply ridge + jitter on feature weights
      if (j === 0) {
        XtX[j][j] += jitter;
      } else {
        XtX[j][j] += regLambda + jitter;
      }
    }

    return {XtX, Xty};
  };

  const eq1 = buildNormalEq(lambda, 0);
  let beta = solveLinearSystem(eq1.XtX, eq1.Xty);
  if (!beta) {
    const eq2 = buildNormalEq(lambda, 1e-4);
    beta = solveLinearSystem(eq2.XtX, eq2.Xty);
  }
  if (!beta) return null;

  return {
    beta,
    eventTypes,
    includeWeekendGroup,
    includeLibur,
    includeHujan,
    includeWaktuAcara,
    meanWaktuMalam,
    includeHariAcara,
    meanHariWeekend,
  };
}

function predictWithRidge(
  fit: RidgeModelFit,
  jumlahTamu: number,
  durasiJam: number,
  jenisEvent: string,
  libur?: number,
  hujan?: number,
  waktuAcara?: 'Siang' | 'Malam',
  hariAcara?: 'Hari Kerja' | 'Akhir Pekan'
): number {
  const x = buildFeatureVector(
    jumlahTamu,
    durasiJam,
    jenisEvent,
    fit.eventTypes,
    {
      includeWeekendGroup: fit.includeWeekendGroup,
      includeLibur: fit.includeLibur,
      includeHujan: fit.includeHujan,
      includeWaktuAcara: fit.includeWaktuAcara,
      meanWaktuMalam: fit.meanWaktuMalam,
      includeHariAcara: fit.includeHariAcara,
      meanHariWeekend: fit.meanHariWeekend,
      libur: libur ?? 0,
      hujan: hujan ?? 0,
      waktuAcara,
      hariAcara,
    }
  );
  let sum = 0;
  for (let i = 0; i < x.length; i++) {
    sum += fit.beta[i] * x[i];
  }
  return sum;
}

function predictWeightedPerGuest(
  trainRows: HistoricalRow[],
  jenisEvent: string,
  jumlahTamu: number
): number {
  const {sample} = resolveRelevantTypeRows(trainRows, jenisEvent);
  if (sample.length === 0) return jumlahTamu * 0.85;

  let weightSum = 0;
  let weightedPerGuestSum = 0;
  sample.forEach((r, idx) => {
    const w = idx + 1;
    weightSum += w;
    weightedPerGuestSum += w * (getConsumed(r) / Math.max(1, r.jumlah_tamu));
  });
  const avgPerGuest = weightedPerGuestSum / weightSum;
  return Math.max(1, avgPerGuest * jumlahTamu);
}

function predictSingleMenu(
  trainRows: HistoricalRow[],
  jumlahTamu: number,
  durasiJam: number,
  jenisEvent: string,
  minRowsForRidge = 12,
  libur?: number,
  hujan?: number,
  waktuAcara?: 'Siang' | 'Malam',
  hariAcara?: 'Hari Kerja' | 'Akhir Pekan'
): {prediction: number; usedRidge: boolean} {
  const weightedFallback = predictWeightedPerGuest(
    trainRows,
    jenisEvent,
    jumlahTamu
  );

  if (trainRows.length >= minRowsForRidge) {
    const fit = fitRidgeRegression(trainRows);
    if (fit) {
      const raw = predictWithRidge(
        fit,
        jumlahTamu,
        durasiJam,
        jenisEvent,
        libur,
        hujan,
        waktuAcara,
        hariAcara
      );
      if (
        Number.isFinite(raw) &&
        raw > weightedFallback * 0.25 &&
        raw < weightedFallback * 3.5
      ) {
        return {prediction: raw, usedRidge: true};
      }
    }
  }

  return {prediction: weightedFallback, usedRidge: false};
}

function computeEmpiricalQuantile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) return 0;
  if (sortedValues.length === 1) return sortedValues[0];
  const pos = p * (sortedValues.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sortedValues[lo];
  const frac = pos - lo;
  return sortedValues[lo] + frac * (sortedValues[hi] - sortedValues[lo]);
}

interface CVResidualEntry {
  jenis_event: string;
  rel: number;
  ape: number;
}

function computeOutOfSampleCV(
  allMenuRows: HistoricalRow[],
  useRidgeThreshold = 12
): {
  entries: CVResidualEntry[];
  relResiduals: number[];
  rawResiduals: number[];
  cvMape: number;
} {
  const n = allMenuRows.length;
  if (n < 3) {
    return {entries: [], relResiduals: [], rawResiduals: [], cvMape: 0.25};
  }

  // Deterministic folds: LOOCV for n <= 25, 5-fold CV for n > 25
  const kFolds = n <= 25 ? n : 5;
  const entries: CVResidualEntry[] = [];
  const relResiduals: number[] = [];
  const rawResiduals: number[] = [];
  let sumApe = 0;

  // Inside LOOCV when n === 12, trainFold has 11 rows; allow ridge if full dataset qualified
  const cvRidgeThreshold =
    n >= useRidgeThreshold ? Math.min(useRidgeThreshold, n - 1) : useRidgeThreshold;

  for (let fold = 0; fold < kFolds; fold++) {
    const trainFold: HistoricalRow[] = [];
    const testFold: HistoricalRow[] = [];
    for (let i = 0; i < n; i++) {
      if (i % kFolds === fold) {
        testFold.push(allMenuRows[i]);
      } else {
        trainFold.push(allMenuRows[i]);
      }
    }

    for (const testRow of testFold) {
      const {prediction} = predictSingleMenu(
        trainFold,
        testRow.jumlah_tamu,
        testRow.durasi_jam,
        testRow.jenis_event,
        cvRidgeThreshold,
        testRow.libur,
        testRow.hujan,
        testRow.waktu_acara,
        testRow.hari_acara
      );
      const actual = getConsumed(testRow);
      const resid = actual - prediction;
      const rel = resid / Math.max(1, prediction);
      const ape = Math.abs(actual - prediction) / Math.max(1, actual);
      rawResiduals.push(resid);
      relResiduals.push(rel);
      entries.push({jenis_event: testRow.jenis_event, rel, ape});
      sumApe += ape;
    }
  }

  const cvMape = sumApe / n;
  return {entries, relResiduals, rawResiduals, cvMape};
}

function downgradeConfidenceOneStep(level: ConfidenceLevel): ConfidenceLevel {
  if (level === 'Tinggi') return 'Sedang';
  if (level === 'Sedang') return 'Rendah';
  return 'Rendah';
}

export function generateRecommendations(
  input: DraftEventInput,
  rows: HistoricalRow[],
  model: TrainedModel,
  businessMode: BusinessMode = 'event'
): EventMenuPlan[] {
  const {
    jenis_event,
    jumlah_tamu,
    durasi_jam,
    selectedMenus,
    customCosts,
    libur,
    hujan,
    waktu_acara,
    hari_acara,
  } = input;

  const targetLibur = libur === undefined ? undefined : libur ? 1 : 0;
  const targetHujan = hujan === undefined ? undefined : hujan ? 1 : 0;
  const isDaily = businessMode === 'daily';

  return selectedMenus.map((menu) => {
    const summary = model.menuSummaries[menu];
    const allMenuRows = sortRowsDeterministically(
      rows.filter((r) => r.menu === menu)
    );
    const {sample: typeOrGroupRows, usedAllFallback} = resolveRelevantTypeRows(
      allMenuRows,
      jenis_event
    );
    const usedFallbackAllTypes = usedAllFallback;
    const sampleCount =
      allMenuRows.length >= 12
        ? allMenuRows.length
        : usedFallbackAllTypes
        ? allMenuRows.length
        : typeOrGroupRows.length;

    const defaultBiaya =
      allMenuRows.length > 0
        ? Math.round(
            allMenuRows.reduce((s, r) => s + r.biaya_per_porsi, 0) /
              allMenuRows.length
          )
        : summary?.avgBiayaPerPorsi ?? 10000;
    const customCost = customCosts?.[menu];
    const biayaPerPorsi =
      typeof customCost === 'number' &&
      Number.isFinite(customCost) &&
      customCost >= 0
        ? Math.round(customCost)
        : defaultBiaya;

    const stall =
      allMenuRows.length > 0
        ? allMenuRows[allMenuRows.length - 1].stall
        : summary?.stall ?? 'Stall Utama';

    // Traditional baseline: guests * 1.15 * historical avg per guest
    const baselineSource =
      typeOrGroupRows.length > 0 ? typeOrGroupRows : allMenuRows;
    const perGuestValues = baselineSource.map(
      (r) => getConsumed(r) / Math.max(1, r.jumlah_tamu)
    );
    const historicalAvgPerGuest =
      perGuestValues.length > 0
        ? perGuestValues.reduce((a, b) => a + b, 0) / perGuestValues.length
        : 0.85;
    const traditionalPortions = Math.ceil(
      jumlah_tamu * 1.15 * historicalAvgPerGuest
    );

    // Point prediction: Ridge MLR if >= 12 rows for menu, else weighted per-guest
    const {prediction, usedRidge} = predictSingleMenu(
      allMenuRows,
      jumlah_tamu,
      durasi_jam,
      jenis_event,
      12,
      targetLibur,
      targetHujan,
      waktu_acara,
      hari_acara
    );

    // Out-of-sample CV residuals across all menu rows, then use per-type quantiles when >= 8 rows of that type
    const {entries, relResiduals, cvMape} = computeOutOfSampleCV(
      allMenuRows,
      12
    );
    const typeEntries = entries.filter((e) => e.jenis_event === jenis_event);
    const exactTypeCount = allMenuRows.filter(
      (r) => r.jenis_event === jenis_event
    ).length;

    let q50 = 0;
    let q80 = 0.08;
    let q95 = 0.18;
    let marginSource: 'per_type' | 'pooled' = 'pooled';
    let marginSampleCount = exactTypeCount;

    if (typeEntries.length >= 8) {
      const sortedTypeRel = typeEntries.map((e) => e.rel).sort((a, b) => a - b);
      q50 = computeEmpiricalQuantile(sortedTypeRel, 0.5);
      q80 = computeEmpiricalQuantile(sortedTypeRel, 0.8);
      q95 = computeEmpiricalQuantile(sortedTypeRel, 0.95);
      marginSource = 'per_type';
      marginSampleCount = typeEntries.length;
    } else if (relResiduals.length >= 3) {
      const sortedPooled = [...relResiduals].sort((a, b) => a - b);
      q50 = computeEmpiricalQuantile(sortedPooled, 0.5);
      q80 = computeEmpiricalQuantile(sortedPooled, 0.8);
      q95 = computeEmpiricalQuantile(sortedPooled, 0.95);
      marginSource = 'pooled';
      marginSampleCount = exactTypeCount;
    }

    const marginNote =
      marginSource === 'per_type'
        ? isDaily
          ? `Margin untuk ${jenis_event} dihitung dari ${marginSampleCount} hari sejenis`
          : `Margin untuk ${jenis_event} dihitung dari ${marginSampleCount} event sejenis`
        : isDaily
        ? 'Margin dihitung dari semua hari karena data hari ini masih sedikit'
        : 'Margin dihitung dari semua jenis event karena data jenis ini masih sedikit';

    const aggressive = Math.max(1, Math.ceil(prediction * (1 + q50)));
    const recommended = Math.max(
      aggressive,
      Math.ceil(prediction * (1 + q80))
    );
    const safe = Math.max(recommended, Math.ceil(prediction * (1 + q95)));

    const residualQuantiles: ResidualQuantiles = {
      p50: Number((q50 * prediction).toFixed(1)),
      p80: Number((q80 * prediction).toFixed(1)),
      p95: Number((q95 * prediction).toFixed(1)),
    };
    const residualSpread = Math.max(0, safe - aggressive);

    // Censored demand check: historical rows where food ran out (kehabisan = 1)
    const kehabisanCount = allMenuRows.filter((r) => r.kehabisan === 1).length;

    // Confidence based on sampleCount and out-of-sample CV MAPE
    const mapePctText = (cvMape * 100).toFixed(1).replace('.', ',');
    let confidence: ConfidenceLevel = 'Rendah';
    let confidenceReason = '';

    if (sampleCount >= 12 && cvMape <= 0.15) {
      confidence = 'Tinggi';
      confidenceReason = `berdasarkan ${sampleCount} ${isDaily ? 'catatan' : 'event'} (MAPE CV ${mapePctText}%)`;
    } else if (
      (sampleCount >= 5 && cvMape <= 0.25) ||
      (sampleCount >= 12 && cvMape > 0.15)
    ) {
      confidence = 'Sedang';
      confidenceReason =
        sampleCount >= 12
          ? `berdasarkan ${sampleCount} ${isDaily ? 'catatan' : 'event'} (MAPE CV ${mapePctText}%, variasi cukup lebar)`
          : `berdasarkan ${sampleCount} ${isDaily ? 'catatan serupa' : 'event serupa'} (MAPE CV ${mapePctText}%)`;
    } else {
      confidence = 'Rendah';
      confidenceReason =
        sampleCount < 5
          ? `berdasarkan ${sampleCount} ${isDaily ? 'catatan' : 'event'} (data terbatas, MAPE CV ${mapePctText}%)`
          : `berdasarkan ${sampleCount} ${isDaily ? 'catatan' : 'event'} (MAPE CV tinggi ${mapePctText}%)`;
    }

    if (kehabisanCount > 0) {
      confidence = downgradeConfidenceOneStep(confidence);
      confidenceReason += `; diturunkan 1 tingkat karena ${kehabisanCount} riwayat sempat habis (permintaan tersensor)`;
    }

    const defaultOption: PortionOptionType =
      businessMode === 'event' ? 'safe' : 'recommended';
    const defaultPortions = defaultOption === 'safe' ? safe : recommended;
    const schedule = calculateStallSchedule(defaultPortions, durasi_jam);

    return {
      menu,
      stall,
      biaya_per_porsi: biayaPerPorsi,
      aggressive,
      recommended,
      safe,
      selectedOption: defaultOption,
      finalPortions: defaultPortions,
      confidence,
      confidenceReason,
      sampleCount,
      kehabisanCount,
      usedLinearRegression: usedRidge,
      usedFallbackAllTypes: !usedRidge && usedFallbackAllTypes,
      cv: cvMape,
      cvMape,
      residualSpread,
      residualQuantiles,
      marginSource,
      marginSampleCount,
      marginNote,
      traditionalPortions,
      traditionalAvgPerGuest: historicalAvgPerGuest,
      initialAllocation: schedule.initialAllocation,
      refillBatches: schedule.refillBatches,
    };
  });
}

interface GroupedEventBucket {
  key: string;
  tanggal: string;
  jenis_event: string;
  jumlah_tamu: number;
  durasi_jam: number;
  libur?: boolean;
  hujan?: boolean;
  waktu_acara?: 'Siang' | 'Malam';
  hari_acara?: 'Hari Kerja' | 'Akhir Pekan';
  rows: HistoricalRow[];
}

function groupRowsIntoChronologicalEvents(
  rows: HistoricalRow[]
): GroupedEventBucket[] {
  const map = new Map<string, GroupedEventBucket>();
  rows.forEach((row) => {
    const key = `${row.tanggal}__${row.jenis_event}__${row.jumlah_tamu}`;
    const bucket = map.get(key) ?? {
      key,
      tanggal: row.tanggal,
      jenis_event: row.jenis_event,
      jumlah_tamu: row.jumlah_tamu,
      durasi_jam: row.durasi_jam,
      libur: row.libur !== undefined ? row.libur === 1 : undefined,
      hujan: row.hujan !== undefined ? row.hujan === 1 : undefined,
      waktu_acara: row.waktu_acara,
      hari_acara: row.hari_acara,
      rows: [],
    };
    bucket.rows.push(row);
    map.set(key, bucket);
  });

  return Array.from(map.values()).sort((a, b) => {
    const d = a.tanggal.localeCompare(b.tanggal);
    if (d !== 0) return d;
    const t = a.jenis_event.localeCompare(b.jenis_event);
    if (t !== 0) return t;
    return a.jumlah_tamu - b.jumlah_tamu;
  });
}

interface TypeAggBucket {
  jenisEvent: string;
  eventsSet: Set<string>;
  itemsCount: number;
  sumApe: number;
  recPreparedSum: number;
  recWasteSum: number;
  aggStockoutCount: number;
  recStockoutCount: number;
  safeStockoutCount: number;
}

function evaluateSubsetOnTestEvents(
  trainEvents: GroupedEventBucket[],
  testEvents: GroupedEventBucket[],
  businessMode: BusinessMode = 'event'
): {
  mae: number;
  mapePercent: number;
  bias: number;
  stockoutCount: number;
  stockoutRatePercent: number;
  testItemsCount: number;
  manualPreparedSum: number;
  manualLeftoverSum: number;
  manualWasteCost: number;
  manualStockoutCount: number;
  tradPreparedSum: number;
  tradWasteSum: number;
  tradWasteCost: number;
  tradStockoutCount: number;
  aggPreparedSum: number;
  aggWasteSum: number;
  aggWasteCost: number;
  aggStockoutCount: number;
  recPreparedSum: number;
  recWasteSum: number;
  recWasteCost: number;
  recStockoutCount: number;
  safePreparedSum: number;
  safeWasteSum: number;
  safeWasteCost: number;
  safeStockoutCount: number;
  scatterPoints: BacktestScatterPoint[];
  eventTypeBreakdown: BacktestEventTypeMetrics[];
} {
  const trainRows = trainEvents.flatMap((e) => e.rows);
  const trainModel = trainForecastingModel(trainRows);

  let testItemsCount = 0;
  let sumAbsErr = 0;
  let sumApe = 0;
  let sumSignedErr = 0;

  let manualPreparedSum = 0;
  let manualLeftoverSum = 0;
  let manualWasteCost = 0;
  let manualStockoutCount = 0;

  let tradPreparedSum = 0;
  let tradWasteSum = 0;
  let tradWasteCost = 0;
  let tradStockoutCount = 0;

  let aggPreparedSum = 0;
  let aggWasteSum = 0;
  let aggWasteCost = 0;
  let aggStockoutCount = 0;

  let recPreparedSum = 0;
  let recWasteSum = 0;
  let recWasteCost = 0;
  let recStockoutCount = 0;

  let safePreparedSum = 0;
  let safeWasteSum = 0;
  let safeWasteCost = 0;
  let safeStockoutCount = 0;

  const scatterPoints: BacktestScatterPoint[] = [];
  const typeAggMap = new Map<string, TypeAggBucket>();

  testEvents.forEach((ev, evIdx) => {
    const eventMenus = ev.rows.map((r) => r.menu);
    const plans = generateRecommendations(
      {
        nama_event: `Test #${evIdx + 1}`,
        jenis_event: ev.jenis_event,
        jumlah_tamu: ev.jumlah_tamu,
        durasi_jam: ev.durasi_jam,
        selectedMenus: eventMenus,
        ...(ev.libur !== undefined ? {libur: ev.libur} : {}),
        ...(ev.hujan !== undefined ? {hujan: ev.hujan} : {}),
        ...(ev.waktu_acara !== undefined ? {waktu_acara: ev.waktu_acara} : {}),
        ...(ev.hari_acara !== undefined ? {hari_acara: ev.hari_acara} : {}),
      },
      trainRows,
      trainModel,
      businessMode
    );

    const planMap = new Map<string, EventMenuPlan>();
    plans.forEach((p) => planMap.set(p.menu, p));

    const typeBucket = typeAggMap.get(ev.jenis_event) ?? {
      jenisEvent: ev.jenis_event,
      eventsSet: new Set<string>(),
      itemsCount: 0,
      sumApe: 0,
      recPreparedSum: 0,
      recWasteSum: 0,
      aggStockoutCount: 0,
      recStockoutCount: 0,
      safeStockoutCount: 0,
    };

    ev.rows.forEach((row) => {
      const plan = planMap.get(row.menu);
      if (!plan) return;

      const consumed = getConsumed(row);
      const manualPrepared = row.disiapkan + row.refill;
      const cost = row.biaya_per_porsi;

      testItemsCount += 1;

      const signedErr = plan.recommended - consumed;
      const ape = Math.abs(signedErr) / Math.max(1, consumed);
      sumSignedErr += signedErr;
      sumAbsErr += Math.abs(signedErr);
      sumApe += ape;

      // 1. Manual production (censored: recorded consumption cannot exceed prepared, include explicit kehabisan=1)
      manualPreparedSum += manualPrepared;
      manualLeftoverSum += row.leftovers;
      manualWasteCost += row.leftovers * cost;
      if (consumed > manualPrepared || row.kehabisan === 1) {
        manualStockoutCount += 1;
      }

      // 2. Traditional 1.15x formula (also evaluated against recorded consumption)
      const tradWaste = Math.max(0, plan.traditionalPortions - consumed);
      tradPreparedSum += plan.traditionalPortions;
      tradWasteSum += tradWaste;
      tradWasteCost += tradWaste * cost;
      if (consumed > plan.traditionalPortions) {
        tradStockoutCount += 1;
      }

      // 3. CaterWise Aggressive (P50)
      const aggWaste = Math.max(0, plan.aggressive - consumed);
      aggPreparedSum += plan.aggressive;
      aggWasteSum += aggWaste;
      aggWasteCost += aggWaste * cost;
      const isAggStockout = consumed > plan.aggressive;
      if (isAggStockout) {
        aggStockoutCount += 1;
      }

      // 4. CaterWise Recommended (P80)
      const recWaste = Math.max(0, plan.recommended - consumed);
      recPreparedSum += plan.recommended;
      recWasteSum += recWaste;
      recWasteCost += recWaste * cost;
      const isRecStockout = consumed > plan.recommended;
      if (isRecStockout) {
        recStockoutCount += 1;
      }

      // 5. CaterWise Safe (P95)
      const safeWaste = Math.max(0, plan.safe - consumed);
      safePreparedSum += plan.safe;
      safeWasteSum += safeWaste;
      safeWasteCost += safeWaste * cost;
      const isSafeStockout = consumed > plan.safe;
      if (isSafeStockout) {
        safeStockoutCount += 1;
      }

      typeBucket.eventsSet.add(ev.key);
      typeBucket.itemsCount += 1;
      typeBucket.sumApe += ape;
      typeBucket.recPreparedSum += plan.recommended;
      typeBucket.recWasteSum += recWaste;
      if (isAggStockout) typeBucket.aggStockoutCount += 1;
      if (isRecStockout) typeBucket.recStockoutCount += 1;
      if (isSafeStockout) typeBucket.safeStockoutCount += 1;

      scatterPoints.push({
        menu: row.menu,
        eventLabel: `${ev.jenis_event} (${ev.jumlah_tamu} tamu)`,
        tanggal: ev.tanggal,
        guests: ev.jumlah_tamu,
        predicted: plan.recommended,
        actual: consumed,
      });
    });

    if (typeBucket.itemsCount > 0) {
      typeAggMap.set(ev.jenis_event, typeBucket);
    }
  });

  const eventTypeBreakdown: BacktestEventTypeMetrics[] = Array.from(
    typeAggMap.values()
  )
    .map((b) => {
      const nItems = Math.max(1, b.itemsCount);
      return {
        jenisEvent: b.jenisEvent,
        testEventsCount: b.eventsSet.size,
        testItemsCount: b.itemsCount,
        mapePercent: (b.sumApe / nItems) * 100,
        avgLeftoverPercent:
          b.recPreparedSum > 0 ? (b.recWasteSum / b.recPreparedSum) * 100 : 0,
        aggressiveStockoutRatePercent: (b.aggStockoutCount / nItems) * 100,
        recommendedStockoutRatePercent: (b.recStockoutCount / nItems) * 100,
        safeStockoutRatePercent: (b.safeStockoutCount / nItems) * 100,
      };
    })
    .sort((a, b) => {
      if (b.mapePercent !== a.mapePercent) return b.mapePercent - a.mapePercent;
      return a.jenisEvent.localeCompare(b.jenisEvent, 'id');
    });

  const safeCount = Math.max(1, testItemsCount);
  return {
    mae: sumAbsErr / safeCount,
    mapePercent: (sumApe / safeCount) * 100,
    bias: sumSignedErr / safeCount,
    stockoutCount: recStockoutCount,
    stockoutRatePercent: (recStockoutCount / safeCount) * 100,
    testItemsCount,
    manualPreparedSum,
    manualLeftoverSum,
    manualWasteCost,
    manualStockoutCount,
    tradPreparedSum,
    tradWasteSum,
    tradWasteCost,
    tradStockoutCount,
    aggPreparedSum,
    aggWasteSum,
    aggWasteCost,
    aggStockoutCount,
    recPreparedSum,
    recWasteSum,
    recWasteCost,
    recStockoutCount,
    safePreparedSum,
    safeWasteSum,
    safeWasteCost,
    safeStockoutCount,
    scatterPoints,
    eventTypeBreakdown,
  };
}

function buildLearningCurveInsight(curve: LearningCurvePoint[]): string {
  if (curve.length === 0) {
    return 'Belum cukup checkpoint untuk membaca kurva pembelajaran.';
  }
  const first = curve[0];
  const last = curve[curve.length - 1];
  const firstText = `${formatDecimal(first.mapePercent)}%`;
  const lastText = `${formatDecimal(last.mapePercent)}%`;

  if (curve.length === 1) {
    return `MAPE uji pada ${last.label} tercatat ${lastText}.`;
  }

  const totalImprovement = first.mapePercent - last.mapePercent;
  const midIdx = Math.floor((curve.length - 1) / 2);
  const mid = curve[midIdx];
  const postMidChange = Math.abs(mid.mapePercent - last.mapePercent);

  if (totalImprovement < -0.5) {
    return `Pada dataset ini MAPE uji bergerak dari ${firstText} (${first.label}) menjadi ${lastText} (${last.label}), karena variasi permintaan periode terbaru lebih tinggi daripada data awal.`;
  }

  if (curve.length >= 3 && postMidChange <= 1) {
    return `Akurasi cepat membaik di awal lalu stabil, dan data baru tetap menjaga model mengikuti pola terbaru (MAPE uji dari ${firstText} menjadi ${lastText}).`;
  }

  if (totalImprovement > 1) {
    return `Akurasi membaik seiring bertambahnya data (MAPE uji turun dari ${firstText} menjadi ${lastText}).`;
  }

  return `MAPE uji relatif stabil dari ${firstText} (${first.label}) ke ${lastText} (${last.label}), dan data baru tetap menjaga model mengikuti pola terbaru.`;
}

function buildTradeOffInsight(strategies: BacktestStrategyMetrics[]): string {
  const manual = strategies.find((s) => s.shortName === 'Manual');
  const safe = strategies.find((s) => s.shortName === 'Safe P95');
  const best = strategies.find((s) => s.isBestBalance) ?? safe ?? strategies[0];

  if (!manual || !safe) {
    return '';
  }

  const manualPct = formatDecimal(manual.avgLeftoverPercent);
  const safePct = formatDecimal(safe.avgLeftoverPercent);
  const safeStockoutPct = formatDecimal(safe.stockoutRatePercent);
  const wasteDiff = manual.totalWasteCost - safe.totalWasteCost;

  if (safe.avgLeftoverPercent <= manual.avgLeftoverPercent) {
    const savingText =
      wasteDiff > 0 ? ` (menghemat ${formatRupiah(wasteDiff)} biaya waste)` : '';
    return `Opsi Safe menurunkan sisa dari ${manualPct}% menjadi ${safePct}% dengan kehabisan ${safeStockoutPct}%${savingText}.`;
  }

  return `Strategi ${best.name} mencatat keseimbangan terbaik dengan sisa ${formatDecimal(best.avgLeftoverPercent)}% dan tingkat kehabisan ${formatDecimal(best.stockoutRatePercent)}%.`;
}

function buildWorstEventTypeInsight(
  breakdown: BacktestEventTypeMetrics[],
  businessMode: BusinessMode
): string {
  if (breakdown.length === 0) return '';
  const worst = breakdown.reduce((prev, cur) =>
    cur.mapePercent > prev.mapePercent ? cur : prev
  );
  const isDaily = businessMode === 'daily';
  const prefix = isDaily
    ? 'Hari dengan kesalahan terbesar'
    : 'Jenis event dengan kesalahan terbesar';
  return `${prefix}: ${worst.jenisEvent} (MAPE ${formatDecimal(worst.mapePercent)}% pada ${worst.testEventsCount} ${isDaily ? 'hari' : 'event'} uji).`;
}

export function runTimeBasedBacktest(
  rows: HistoricalRow[],
  trainPercent: number,
  businessMode: BusinessMode = 'event'
): BacktestResult {
  const events = groupRowsIntoChronologicalEvents(rows);
  if (events.length < 4) {
    return {
      ok: false,
      errorReason:
        'Minimal 4 event historis diperlukan untuk melakukan evaluasi time-based backtest.',
      totalEvents: events.length,
      trainEventsCount: 0,
      testEventsCount: 0,
      testItemsCount: 0,
      mae: 0,
      mapePercent: 0,
      bias: 0,
      stockoutRatePercent: 0,
      stockoutCount: 0,
      strategies: [],
      eventTypeBreakdown: [],
      worstEventTypeInsight: '',
      scatterPoints: [],
      learningCurve: [],
      tradeOffInsight: '',
      learningCurveInsight: '',
      menusInTrain: [],
      menusInTest: [],
    };
  }

  const clampedPct = Math.max(50, Math.min(90, trainPercent));
  const splitIndex = Math.max(
    1,
    Math.min(events.length - 1, Math.round((events.length * clampedPct) / 100))
  );

  const trainEvents = events.slice(0, splitIndex);
  const testEvents = events.slice(splitIndex);

  const mainEval = evaluateSubsetOnTestEvents(
    trainEvents,
    testEvents,
    businessMode
  );

  // Build learning curve: always tested on same held-out testEvents
  const learningCurve: LearningCurvePoint[] = [];
  const stepSize = trainEvents.length >= 15 ? 5 : 2;
  const startN = Math.min(trainEvents.length, trainEvents.length >= 15 ? 5 : 2);
  const checkpoints = new Set<number>();

  for (let k = startN; k < trainEvents.length; k += stepSize) {
    checkpoints.add(k);
  }
  checkpoints.add(trainEvents.length);

  Array.from(checkpoints)
    .sort((a, b) => a - b)
    .forEach((k) => {
      const subTrain = trainEvents.slice(0, k);
      const subEval = evaluateSubsetOnTestEvents(
        subTrain,
        testEvents,
        businessMode
      );
      learningCurve.push({
        trainEventsCount: k,
        label: `${k} data`,
        mapePercent: Number(subEval.mapePercent.toFixed(1)),
        mae: Number(subEval.mae.toFixed(1)),
      });
    });

  const menusInTrain = Array.from(
    new Set(trainEvents.flatMap((e) => e.rows.map((r) => r.menu)))
  ).sort((a, b) => a.localeCompare(b, 'id'));
  const menusInTest = Array.from(
    new Set(testEvents.flatMap((e) => e.rows.map((r) => r.menu)))
  ).sort((a, b) => a.localeCompare(b, 'id'));

  const safeTestItems = Math.max(1, mainEval.testItemsCount);
  const pct = (waste: number, prep: number) =>
    prep > 0 ? (waste / prep) * 100 : 0;

  const rawStrategies: BacktestStrategyMetrics[] = [
    {
      name: 'Produksi Manual (Historis)',
      shortName: 'Manual',
      avgLeftoverPercent: pct(
        mainEval.manualLeftoverSum,
        mainEval.manualPreparedSum
      ),
      totalWasteCost: mainEval.manualWasteCost,
      stockoutCount: mainEval.manualStockoutCount,
      stockoutRatePercent: (mainEval.manualStockoutCount / safeTestItems) * 100,
      isCensoredStockout: true,
    },
    {
      name: 'Formula Tradisional (1,15x)',
      shortName: 'Tradisional 1,15x',
      avgLeftoverPercent: pct(mainEval.tradWasteSum, mainEval.tradPreparedSum),
      totalWasteCost: mainEval.tradWasteCost,
      stockoutCount: mainEval.tradStockoutCount,
      stockoutRatePercent: (mainEval.tradStockoutCount / safeTestItems) * 100,
      isCensoredStockout: true,
    },
    {
      name: 'CaterWise Aggressive (P50)',
      shortName: 'Aggressive P50',
      avgLeftoverPercent: pct(mainEval.aggWasteSum, mainEval.aggPreparedSum),
      totalWasteCost: mainEval.aggWasteCost,
      stockoutCount: mainEval.aggStockoutCount,
      stockoutRatePercent: (mainEval.aggStockoutCount / safeTestItems) * 100,
    },
    {
      name: 'CaterWise Recommended (P80)',
      shortName: 'Recommended P80',
      avgLeftoverPercent: pct(mainEval.recWasteSum, mainEval.recPreparedSum),
      totalWasteCost: mainEval.recWasteCost,
      stockoutCount: mainEval.recStockoutCount,
      stockoutRatePercent: (mainEval.recStockoutCount / safeTestItems) * 100,
    },
    {
      name: 'CaterWise Safe (P95)',
      shortName: 'Safe P95',
      avgLeftoverPercent: pct(mainEval.safeWasteSum, mainEval.safePreparedSum),
      totalWasteCost: mainEval.safeWasteCost,
      stockoutCount: mainEval.safeStockoutCount,
      stockoutRatePercent: (mainEval.safeStockoutCount / safeTestItems) * 100,
    },
  ];

  // Best balance: lowest waste among measurable options with stockout rate <= 5%
  // (Manual & Tradisional have censored stockout and cannot be verified <= 5%)
  const measurable = rawStrategies.filter((s) => !s.isCensoredStockout);
  const eligible = measurable.filter((s) => s.stockoutRatePercent <= 5);
  const bestCandidate =
    eligible.length > 0
      ? eligible.reduce((best, cur) =>
          cur.totalWasteCost < best.totalWasteCost ? cur : best
        )
      : measurable.reduce((best, cur) =>
          cur.stockoutRatePercent !== best.stockoutRatePercent
            ? cur.stockoutRatePercent < best.stockoutRatePercent
              ? cur
              : best
            : cur.totalWasteCost < best.totalWasteCost
            ? cur
            : best
        );

  const strategies = rawStrategies.map((s) => ({
    ...s,
    isBestBalance: s.name === bestCandidate.name,
  }));

  return {
    ok: true,
    totalEvents: events.length,
    trainEventsCount: trainEvents.length,
    testEventsCount: testEvents.length,
    testItemsCount: mainEval.testItemsCount,
    mae: mainEval.mae,
    mapePercent: mainEval.mapePercent,
    bias: mainEval.bias,
    stockoutRatePercent: mainEval.stockoutRatePercent,
    stockoutCount: mainEval.stockoutCount,
    strategies,
    eventTypeBreakdown: mainEval.eventTypeBreakdown,
    worstEventTypeInsight: buildWorstEventTypeInsight(
      mainEval.eventTypeBreakdown,
      businessMode
    ),
    scatterPoints: mainEval.scatterPoints,
    learningCurve,
    tradeOffInsight: buildTradeOffInsight(strategies),
    learningCurveInsight: buildLearningCurveInsight(learningCurve),
    menusInTrain,
    menusInTest,
  };
}

export interface TimelineEventPoint {
  label: string;
  tanggal: string;
  jenis_event: string;
  leftoverPercent: number;
  source: 'historis' | 'aktual';
}

export function buildLeftoverTimeline(
  rows: HistoricalRow[],
  recordedEvents: ActiveEvent[]
): TimelineEventPoint[] {
  const map = new Map<
    string,
    {
      tanggal: string;
      jenis_event: string;
      jumlah_tamu: number;
      prepared: number;
      leftovers: number;
    }
  >();

  rows.forEach((row) => {
    const key = `${row.tanggal}__${row.jenis_event}__${row.jumlah_tamu}`;
    const existing = map.get(key) ?? {
      tanggal: row.tanggal,
      jenis_event: row.jenis_event,
      jumlah_tamu: row.jumlah_tamu,
      prepared: 0,
      leftovers: 0,
    };
    existing.prepared += row.disiapkan + row.refill;
    existing.leftovers += row.leftovers;
    map.set(key, existing);
  });

  const points: TimelineEventPoint[] = Array.from(map.values())
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
    .map((ev, idx) => ({
      label: `#${idx + 1} ${ev.jenis_event.slice(0, 4)}`,
      tanggal: ev.tanggal,
      jenis_event: ev.jenis_event,
      leftoverPercent:
        ev.prepared > 0
          ? Number(((ev.leftovers / ev.prepared) * 100).toFixed(1))
          : 0,
      source: 'historis' as const,
    }));

  recordedEvents
    .filter((ev) => ev.status === 'recorded' && !ev.addedToDataset)
    .forEach((ev) => {
      let prepared = 0;
      let leftovers = 0;
      ev.items.forEach((item) => {
        if (item.actual) {
          prepared += item.actual.disiapkan + item.actual.refill;
          leftovers += item.actual.leftovers;
        }
      });
      if (prepared > 0) {
        points.push({
          label: ev.nama_event.slice(0, 12),
          tanggal: ev.tanggalEvent,
          jenis_event: ev.jenis_event,
          leftoverPercent: Number(((leftovers / prepared) * 100).toFixed(1)),
          source: 'aktual',
        });
      }
    });

  return points;
}

export interface WeekdayLeftoverStat {
  hari: string;
  shortHari: string;
  avgLeftoverPercent: number;
  daysCount: number;
}

export function buildWeekdayLeftoverStats(
  rows: HistoricalRow[],
  recordedEvents: ActiveEvent[]
): WeekdayLeftoverStat[] {
  const byDay = new Map<string, {prepared: number; leftovers: number; dates: Set<string>}>();
  INDONESIAN_WEEKDAYS.forEach((hari) => {
    byDay.set(hari, {prepared: 0, leftovers: 0, dates: new Set()});
  });

  rows.forEach((r) => {
    const hari = isIndonesianWeekday(r.jenis_event)
      ? r.jenis_event
      : getIndonesianWeekday(r.tanggal);
    const bucket = byDay.get(hari);
    if (!bucket) return;
    bucket.prepared += r.disiapkan + r.refill;
    bucket.leftovers += r.leftovers;
    bucket.dates.add(r.tanggal);
  });

  recordedEvents
    .filter((ev) => ev.status === 'recorded' && !ev.addedToDataset)
    .forEach((ev) => {
      const hari = isIndonesianWeekday(ev.jenis_event)
        ? ev.jenis_event
        : getIndonesianWeekday(ev.tanggalEvent);
      const bucket = byDay.get(hari);
      if (!bucket) return;
      ev.items.forEach((item) => {
        if (item.actual) {
          bucket.prepared += item.actual.disiapkan + item.actual.refill;
          bucket.leftovers += item.actual.leftovers;
        }
      });
      bucket.dates.add(ev.tanggalEvent);
    });

  return INDONESIAN_WEEKDAYS.map((hari) => {
    const b = byDay.get(hari)!;
    return {
      hari,
      shortHari: hari.slice(0, 3),
      avgLeftoverPercent:
        b.prepared > 0 ? Number(((b.leftovers / b.prepared) * 100).toFixed(1)) : 0,
      daysCount: b.dates.size,
    };
  });
}

export function getAverageBuyersByWeekday(
  rows: HistoricalRow[]
): Record<string, number> {
  const dailyMap = new Map<string, {hari: string; buyers: number}>();
  rows.forEach((r) => {
    const hari = isIndonesianWeekday(r.jenis_event)
      ? r.jenis_event
      : getIndonesianWeekday(r.tanggal);
    const key = `${r.tanggal}__${hari}`;
    if (!dailyMap.has(key)) {
      dailyMap.set(key, {hari, buyers: r.jumlah_tamu});
    }
  });

  const totals = new Map<string, {sum: number; count: number}>();
  dailyMap.forEach(({hari, buyers}) => {
    const prev = totals.get(hari) ?? {sum: 0, count: 0};
    totals.set(hari, {sum: prev.sum + buyers, count: prev.count + 1});
  });

  const result: Record<string, number> = {};
  let globalSum = 0;
  let globalCount = 0;
  totals.forEach(({sum, count}, hari) => {
    result[hari] = Math.round(sum / count);
    globalSum += sum;
    globalCount += count;
  });

  const globalAvg = globalCount > 0 ? Math.round(globalSum / globalCount) : 90;
  INDONESIAN_WEEKDAYS.forEach((hari) => {
    if (result[hari] === undefined) {
      const group = getDayGroup(hari);
      const groupEntries = Array.from(totals.entries()).filter(
        ([h]) => getDayGroup(h) === group
      );
      if (groupEntries.length > 0) {
        const gSum = groupEntries.reduce((s, [, v]) => s + v.sum, 0);
        const gCount = groupEntries.reduce((s, [, v]) => s + v.count, 0);
        result[hari] = Math.round(gSum / Math.max(1, gCount));
      } else {
        result[hari] = globalAvg;
      }
    }
  });

  return result;
}

export function getBatchClockLabel(
  startClock: string | undefined,
  offsetHours: number
): string {
  return addHoursToClock(startClock || '08:00', offsetHours);
}

