export type PageId =
  | 'data-historis'
  | 'event-baru'
  | 'rekomendasi'
  | 'catat-aktual'
  | 'laporan';

export interface HistoricalRow {
  id: string;
  tanggal: string;
  jenis_event: string;
  jumlah_tamu: number;
  durasi_jam: number;
  menu: string;
  stall: string;
  disiapkan: number;
  refill: number;
  leftovers: number;
  biaya_per_porsi: number;
  nama_event?: string;
  libur?: 0 | 1;
  hujan?: 0 | 1;
  kehabisan?: 0 | 1;
  waktu_acara?: 'Siang' | 'Malam';
  hari_acara?: 'Hari Kerja' | 'Akhir Pekan';
  jumlah_undangan?: number;
}

export interface MenuTrainingSummary {
  menu: string;
  stall: string;
  dataPoints: number;
  eventTypes: string[];
  avgBiayaPerPorsi: number;
  avgConsumptionPerGuest: number;
}

export interface AttendanceRatioInfo {
  ratio: number;
  sampleEvents: number;
}

export interface TrainedModel {
  trainedAt: string;
  totalRows: number;
  totalEvents: number;
  menus: string[];
  eventTypes: string[];
  menuSummaries: Record<string, MenuTrainingSummary>;
  attendanceRatios?: Record<string, AttendanceRatioInfo>;
}

export type ConfidenceLevel = 'Tinggi' | 'Sedang' | 'Rendah';

export type PortionOptionType = 'aggressive' | 'recommended' | 'safe' | 'custom';

export interface RefillBatch {
  label: string;
  timeHours: number;
  timeFormatted: string;
  portions: number;
}

export interface ActualResultInput {
  disiapkan: number;
  refill: number;
  leftovers: number;
  kehabisan?: boolean;
}

export interface ResidualQuantiles {
  p50: number;
  p80: number;
  p95: number;
}

export interface EventMenuPlan {
  menu: string;
  stall: string;
  biaya_per_porsi: number;
  aggressive: number;
  recommended: number;
  safe: number;
  selectedOption: PortionOptionType;
  finalPortions: number;
  confidence: ConfidenceLevel;
  confidenceReason: string;
  sampleCount: number;
  kehabisanCount?: number;
  usedLinearRegression: boolean;
  usedFallbackAllTypes: boolean;
  cv: number;
  cvMape?: number;
  residualSpread?: number;
  residualQuantiles?: ResidualQuantiles;
  marginSource?: 'per_type' | 'pooled';
  marginSampleCount?: number;
  marginNote?: string;
  traditionalPortions: number;
  traditionalAvgPerGuest: number;
  initialAllocation: number;
  refillBatches: RefillBatch[];
  actual?: ActualResultInput;
}

export interface DraftEventInput {
  nama_event: string;
  jenis_event: string;
  jumlah_tamu: number;
  durasi_jam: number;
  selectedMenus: string[];
  customCosts?: Record<string, number>;
  tanggal?: string;
  jam_buka?: string;
  libur?: boolean;
  hujan?: boolean;
  waktu_acara?: 'Siang' | 'Malam';
  hari_acara?: 'Hari Kerja' | 'Akhir Pekan';
  jumlah_undangan?: number;
}

export interface ActiveEvent {
  id: string;
  nama_event: string;
  jenis_event: string;
  jumlah_tamu: number;
  durasi_jam: number;
  createdAt: string;
  tanggalEvent: string;
  status: 'planned' | 'recorded';
  items: EventMenuPlan[];
  recordedAt?: string;
  addedToDataset?: boolean;
  jam_buka?: string;
  libur?: boolean;
  hujan?: boolean;
  actualBuyers?: number;
  waktu_acara?: 'Siang' | 'Malam';
  hari_acara?: 'Hari Kerja' | 'Akhir Pekan';
  jumlah_undangan?: number;
}

export interface HistoricalSummary {
  totalEvents: number;
  totalRows: number;
  totalMenus: number;
  avgLeftoverPercent: number;
  totalWasteCost: number;
}

export interface BacktestStrategyMetrics {
  name: string;
  shortName: string;
  avgLeftoverPercent: number;
  totalWasteCost: number;
  stockoutCount: number;
  stockoutRatePercent: number;
  isCensoredStockout?: boolean;
  isBestBalance?: boolean;
}

export interface BacktestScatterPoint {
  menu: string;
  eventLabel: string;
  tanggal: string;
  guests: number;
  predicted: number;
  actual: number;
}

export interface LearningCurvePoint {
  trainEventsCount: number;
  label: string;
  mapePercent: number;
  mae: number;
}

export interface BacktestEventTypeMetrics {
  jenisEvent: string;
  testEventsCount: number;
  testItemsCount: number;
  mapePercent: number;
  avgLeftoverPercent: number;
  aggressiveStockoutRatePercent: number;
  recommendedStockoutRatePercent: number;
  safeStockoutRatePercent: number;
}

export interface BacktestResult {
  ok: boolean;
  errorReason?: string;
  totalEvents: number;
  trainEventsCount: number;
  testEventsCount: number;
  testItemsCount: number;
  mae: number;
  mapePercent: number;
  bias: number;
  stockoutRatePercent: number;
  stockoutCount: number;
  strategies: BacktestStrategyMetrics[];
  eventTypeBreakdown: BacktestEventTypeMetrics[];
  worstEventTypeInsight: string;
  scatterPoints: BacktestScatterPoint[];
  learningCurve: LearningCurvePoint[];
  tradeOffInsight: string;
  learningCurveInsight: string;
  menusInTrain: string[];
  menusInTest: string[];
}
