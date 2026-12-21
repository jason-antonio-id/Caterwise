import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import {
  BacktestScatterPoint,
  BacktestStrategyMetrics,
  LearningCurvePoint,
} from '../../types/catering';
import {formatDateId, formatNumber, formatPercent} from '../../utils/formatters';

interface EvaluationChartsProps {
  learningCurve: LearningCurvePoint[];
  learningCurveInsight: string;
  strategies: BacktestStrategyMetrics[];
  scatterPoints: BacktestScatterPoint[];
  selectedMenu: string;
  availableMenus: string[];
  onSelectMenu: (menu: string) => void;
  testEventsCount: number;
  isDark: boolean;
}

export const EvaluationCharts: React.FC<EvaluationChartsProps> = ({
  learningCurve,
  learningCurveInsight,
  strategies,
  scatterPoints,
  selectedMenu,
  availableMenus,
  onSelectMenu,
  testEventsCount,
  isDark,
}) => {
  const gridColor = isDark ? '#23334F' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#475569';
  const primaryColor = isDark ? '#60A5FA' : '#002F63';
  const accentColor = '#86D311';
  const mutedBarColor = isDark ? '#64748B' : '#94A3B8';
  const tradBarColor = isDark ? '#F59E0B' : '#D97706';
  const tooltipBg = isDark ? '#111B2E' : '#FFFFFF';
  const tooltipBorder = isDark ? '#32476B' : '#E2E8F0';
  const tooltipText = isDark ? '#F1F5F9' : '#0F172A';
  const labelColor = isDark ? '#CBD5E1' : '#334155';

  const menuScatter = scatterPoints.filter((p) => p.menu === selectedMenu);
  const maxVal = menuScatter.reduce(
    (max, pt) => Math.max(max, pt.actual, pt.predicted),
    100
  );
  const axisMax = Math.ceil((maxVal * 1.1) / 10) * 10;

  const strategyChartData = strategies.map((s) => ({
    name: s.shortName,
    leftoverPct: Number(s.avgLeftoverPercent.toFixed(1)),
  }));

  return (
    <div className="space-y-6">
      {/* Prominent Learning Curve Card */}
      <div className="rounded-2xl card-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1.5">
            <h2 className="type-h2 text-primary-ink">
              Kurva Pembelajaran Model (MAPE Uji vs Jumlah Data Latih)
            </h2>
            <p className="text-xs sm:text-sm font-medium text-ink">
              {learningCurveInsight}
            </p>
            <p className="text-xs text-ink-muted">
              Diukur pada {formatNumber(testEventsCount)} data uji yang sama saat jumlah data latih bertambah secara kronologis.
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-surface-elevated border border-border text-primary-ink shrink-0">
            Out-of-sample CV
          </span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={learningCurve}
              margin={{top: 14, right: 20, left: 4, bottom: 8}}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis
                dataKey="label"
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
                formatter={(val: unknown, name) => [
                  name === 'mapePercent'
                    ? `${val}%`
                    : `${val} porsi`,
                  name === 'mapePercent' ? 'MAPE Uji' : 'MAE Uji',
                ]}
              />
              <Line
                type="monotone"
                dataKey="mapePercent"
                name="mapePercent"
                stroke={primaryColor}
                strokeWidth={3}
                dot={{
                  r: 5,
                  fill: accentColor,
                  stroke: primaryColor,
                  strokeWidth: 2,
                }}
                activeDot={{r: 7, fill: accentColor, stroke: primaryColor}}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom 2 Charts: Scatter (Predicted vs Actual) & 3-Strategy Leftover Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Scatter Plot with y=x Reference Line */}
        <div className="rounded-2xl card-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="type-h3 text-primary-ink">
                Prediksi vs Konsumsi Aktual (y = x)
              </h2>
              <p className="text-xs text-ink-muted">
                Titik dekat garis diagonal menunjukkan prediksi yang presisi
              </p>
            </div>
            <select
              aria-label="Pilih Menu Scatter Plot"
              value={selectedMenu}
              onChange={(e) => onSelectMenu(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-primary-ink focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {availableMenus.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {menuScatter.length === 0 ? (
            <div className="h-72 flex items-center justify-center rounded-xl bg-surface-elevated border border-border text-xs text-ink-muted text-center p-6">
              Menu &ldquo;{selectedMenu}&rdquo; tidak ditemukan pada event uji di rentang split ini.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart
                  margin={{top: 12, right: 16, left: 4, bottom: 16}}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis
                    type="number"
                    dataKey="actual"
                    name="Aktual"
                    domain={[0, axisMax]}
                    tick={{fontSize: 11, fill: tickColor}}
                    label={{
                      value: 'Konsumsi Aktual (porsi)',
                      position: 'insideBottom',
                      offset: -8,
                      fontSize: 11,
                      fill: tickColor,
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="predicted"
                    name="Prediksi"
                    domain={[0, axisMax]}
                    tick={{fontSize: 11, fill: tickColor}}
                    label={{
                      value: 'Prediksi CaterWise',
                      angle: -90,
                      position: 'insideLeft',
                      fontSize: 11,
                      fill: tickColor,
                    }}
                  />
                  <ZAxis range={[65, 65]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '12px',
                      color: tooltipText,
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown, name) => [
                      `${formatNumber(Number(val))} porsi`,
                      String(name),
                    ]}
                    labelFormatter={(_label, payload) => {
                      const pt = payload?.[0]?.payload as
                        | BacktestScatterPoint
                        | undefined;
                      if (!pt) return '';
                      return `${formatDateId(pt.tanggal)} · ${pt.eventLabel}`;
                    }}
                  />
                  <ReferenceLine
                    segment={[
                      {x: 0, y: 0},
                      {x: axisMax, y: axisMax},
                    ]}
                    stroke={accentColor}
                    strokeWidth={2}
                    strokeDasharray="5 5"
                  />
                  <Scatter
                    name={selectedMenu}
                    data={menuScatter}
                    fill={primaryColor}
                  />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Grouped Bar Chart: 5 Options Leftover % */}
        <div className="rounded-2xl card-surface p-5 sm:p-6 space-y-4">
          <div className="space-y-0.5">
            <h2 className="type-h3 text-primary-ink">
              Perbandingan Sisa Makanan (%) 5 Opsi
            </h2>
            <p className="text-xs text-ink-muted">
              Rata-rata persentase sisa pada data uji yang sama
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={strategyChartData}
                margin={{top: 22, right: 16, left: 0, bottom: 18}}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="name"
                  tick={{fontSize: 11, fill: tickColor}}
                  interval={0}
                  angle={-10}
                  textAnchor="end"
                  height={46}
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
                  formatter={(val: unknown) => [
                    formatPercent(Number(val)),
                    'Rata-rata Leftover',
                  ]}
                />
                <Bar dataKey="leftoverPct" radius={[8, 8, 0, 0]} maxBarSize={54}>
                  <LabelList
                    dataKey="leftoverPct"
                    position="top"
                    formatter={(v: unknown) => `${v}%`}
                    style={{fontSize: 11, fill: labelColor, fontWeight: 700}}
                  />
                  {strategies.map((s, idx) => (
                    <Cell
                      key={s.name}
                      fill={
                        s.isBestBalance
                          ? accentColor
                          : idx === 0
                          ? mutedBarColor
                          : idx === 1
                          ? tradBarColor
                          : primaryColor
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
