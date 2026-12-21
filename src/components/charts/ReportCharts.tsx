import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {BusinessMode} from '../../types/ui';
import {formatDateId, formatNumber} from '../../utils/formatters';
import {TimelineEventPoint, WeekdayLeftoverStat} from '../../utils/model';

export interface MenuComparisonChartPoint {
  menu: string;
  prediksi: number;
  aktualTerkonsumsi: number;
}

interface ReportChartsProps {
  businessMode?: BusinessMode;
  menuComparison: MenuComparisonChartPoint[];
  timelineData: TimelineEventPoint[];
  weekdayStats?: WeekdayLeftoverStat[];
  isDark: boolean;
}

export const ReportCharts: React.FC<ReportChartsProps> = ({
  businessMode = 'event',
  menuComparison,
  timelineData,
  weekdayStats,
  isDark,
}) => {
  const isDaily = businessMode === 'daily';
  const gridColor = isDark ? '#23334F' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#475569';
  const primaryBar = isDark ? '#3B82F6' : '#002F63';
  const accentBar = '#86D311';
  const lineStroke = isDark ? '#60A5FA' : '#002F63';
  const tooltipBg = isDark ? '#111B2E' : '#FFFFFF';
  const tooltipBorder = isDark ? '#32476B' : '#E2E8F0';
  const tooltipText = isDark ? '#F1F5F9' : '#0F172A';
  const labelColor = isDark ? '#CBD5E1' : '#334155';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart: Prediksi vs Aktual per Menu with labeled bars */}
        <div className="rounded-2xl card-surface p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="type-h3 text-primary-ink">
              Prediksi vs Konsumsi Aktual per Menu
            </h2>
            <p className="text-xs text-ink-muted">
              {isDaily
                ? 'Perbandingan porsi rencana masak terhadap konsumsi aktual pembeli (porsi)'
                : 'Perbandingan porsi rencana produksi terhadap konsumsi aktual tamu (porsi)'}
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={menuComparison}
                margin={{top: 22, right: 12, left: 0, bottom: 8}}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="menu"
                  tick={{fontSize: 12, fill: tickColor}}
                  interval={0}
                  angle={-12}
                  textAnchor="end"
                  height={48}
                />
                <YAxis tick={{fontSize: 12, fill: tickColor}} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    color: tooltipText,
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [
                    `${formatNumber(Number(value))} porsi`,
                  ]}
                />
                <Legend wrapperStyle={{fontSize: 12, color: tickColor}} />
                <Bar
                  dataKey="prediksi"
                  name="Prediksi Rencana"
                  fill={primaryBar}
                  radius={[6, 6, 0, 0]}
                >
                  <LabelList
                    dataKey="prediksi"
                    position="top"
                    style={{fontSize: 11, fill: labelColor, fontWeight: 600}}
                  />
                </Bar>
                <Bar
                  dataKey="aktualTerkonsumsi"
                  name="Aktual Terkonsumsi"
                  fill={accentBar}
                  radius={[6, 6, 0, 0]}
                >
                  <LabelList
                    dataKey="aktualTerkonsumsi"
                    position="top"
                    style={{fontSize: 11, fill: labelColor, fontWeight: 600}}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Line Chart: Leftover % Over Time with distinct marker for in-app recorded events */}
        <div className="rounded-2xl card-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <div className="space-y-1">
              <h2 className="type-h3 text-primary-ink">
                {isDaily
                  ? 'Tren Persentase Leftover (%) Harian'
                  : 'Tren Persentase Leftover (%) Antar Event'}
              </h2>
              <p className="text-xs text-ink-muted">
                {isDaily
                  ? 'Titik hijau besar menandai hasil harian yang dicatat di aplikasi'
                  : 'Titik hijau besar menandai event yang dicatat langsung di aplikasi'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-ink-muted shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" />
                <span>Historis</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-accent border border-primary inline-block" />
                <span>{isDaily ? 'Hari Baru' : 'Event Baru'}</span>
              </span>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={timelineData}
                margin={{top: 12, right: 16, left: 0, bottom: 8}}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="label"
                  tick={{fontSize: 11, fill: tickColor}}
                  minTickGap={16}
                />
                <YAxis
                  unit="%"
                  tick={{fontSize: 12, fill: tickColor}}
                  domain={[0, 'auto']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    color: tooltipText,
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown, _name, item) => {
                    const src = (
                      item?.payload as TimelineEventPoint | undefined
                    )?.source;
                    return [
                      `${value}%`,
                      src === 'aktual'
                        ? isDaily
                          ? 'Dicatat di Aplikasi'
                          : 'Event Dicatat di Aplikasi'
                        : 'Data Historis',
                    ];
                  }}
                  labelFormatter={(label, payload) => {
                    const pt = payload?.[0]?.payload as
                      | TimelineEventPoint
                      | undefined;
                    if (!pt) return String(label);
                    return `${formatDateId(pt.tanggal)} · ${pt.jenis_event}`;
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="leftoverPercent"
                  name="Leftover %"
                  stroke={lineStroke}
                  strokeWidth={2.5}
                  dot={(props) => {
                    const {cx, cy, payload, index} = props;
                    if (cx == null || cy == null) return <g key={index} />;
                    const isAppRecorded =
                      (payload as TimelineEventPoint | undefined)?.source ===
                      'aktual';
                    if (isAppRecorded) {
                      return (
                        <circle
                          key={`dot-${index}`}
                          cx={cx}
                          cy={cy}
                          r={6}
                          fill="#86D311"
                          stroke={lineStroke}
                          strokeWidth={2}
                        />
                      );
                    }
                    return (
                      <circle
                        key={`dot-${index}`}
                        cx={cx}
                        cy={cy}
                        r={3}
                        fill={isDark ? '#1E293B' : '#FFFFFF'}
                        stroke={lineStroke}
                        strokeWidth={1.5}
                      />
                    );
                  }}
                  activeDot={{r: 6, fill: '#86D311', stroke: lineStroke}}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* DAILY MODE EXTRA: Weekday Leftover % Bar Chart (Senin - Minggu) */}
      {isDaily && weekdayStats && weekdayStats.length > 0 && (
        <div className="rounded-2xl card-surface p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="type-h3 text-primary-ink">
              Rata-rata Persentase Leftover (%) per Hari dalam Seminggu
            </h2>
            <p className="text-xs text-ink-muted">
              Pola sisa makanan dari Senin hingga Minggu untuk mengidentifikasi hari dengan waste tertinggi
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={weekdayStats}
                margin={{top: 20, right: 16, left: 0, bottom: 8}}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="hari"
                  tick={{fontSize: 12, fill: tickColor}}
                />
                <YAxis
                  unit="%"
                  tick={{fontSize: 12, fill: tickColor}}
                  domain={[0, 'auto']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    color: tooltipText,
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown, _name, item) => {
                    const daysCount =
                      (item?.payload as WeekdayLeftoverStat | undefined)
                        ?.daysCount ?? 0;
                    return [`${value}% (${daysCount} hari)`, 'Rata-rata Leftover'];
                  }}
                />
                <Bar
                  dataKey="avgLeftoverPercent"
                  name="Rata-rata Leftover %"
                  fill={accentBar}
                  radius={[6, 6, 0, 0]}
                >
                  <LabelList
                    dataKey="avgLeftoverPercent"
                    position="top"
                    formatter={(v: unknown) => `${v}%`}
                    style={{fontSize: 11, fill: labelColor, fontWeight: 600}}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
