import React from 'react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {formatDateId} from '../../utils/formatters';
import {TimelineEventPoint} from '../../utils/model';

interface SparklineChartProps {
  data: TimelineEventPoint[];
  isDark: boolean;
}

export const SparklineChart: React.FC<SparklineChartProps> = ({
  data,
  isDark,
}) => {
  const strokeColor = isDark ? '#86D311' : '#002F63';
  const fillColor = isDark ? '#86D311' : '#86D311';
  const tooltipBg = isDark ? '#111B2E' : '#FFFFFF';
  const tooltipBorder = isDark ? '#23334F' : '#E2E8F0';
  const tooltipText = isDark ? '#F1F5F9' : '#0F172A';

  return (
    <div className="h-36 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{top: 8, right: 8, left: 8, bottom: 4}}>
          <defs>
            <linearGradient id="caterwiseSparkFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={fillColor} stopOpacity={0.35} />
              <stop offset="95%" stopColor={fillColor} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <XAxis dataKey="label" hide />
          <YAxis hide domain={[0, 'auto']} />
          <Tooltip
            contentStyle={{
              backgroundColor: tooltipBg,
              borderColor: tooltipBorder,
              borderRadius: '12px',
              color: tooltipText,
              fontSize: '12px',
            }}
            formatter={(val: unknown) => [`${val}%`, 'Leftover']}
            labelFormatter={(_label, payload) => {
              const pt = payload?.[0]?.payload as
                | TimelineEventPoint
                | undefined;
              if (!pt) return '';
              return `${formatDateId(pt.tanggal)} · ${pt.jenis_event}`;
            }}
          />
          <Area
            type="monotone"
            dataKey="leftoverPercent"
            stroke={strokeColor}
            strokeWidth={2.2}
            fill="url(#caterwiseSparkFill)"
            dot={false}
            activeDot={{r: 4, fill: '#86D311', stroke: strokeColor}}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};
