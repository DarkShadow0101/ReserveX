import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function RevenueChart({ data = [], isDemo = false }) {
  const { isDark } = useTheme();
  const hasData = Array.isArray(data) && data.length > 0;
  const chartData =
    hasData && data.length === 1
      ? [{ period: 'Start', thisPeriod: 0 }, data[0]]
      : data;
  const hasComparison = hasData && chartData.some((d) => d.lastPeriod !== undefined);

  const primaryStroke = isDark ? '#D2F45A' : '#4D7C0F';
  const secondaryStroke = isDark ? '#A78BFA' : '#6347E5';
  const gridStroke = isDark ? 'rgba(255, 255, 255, 0.08)' : '#E5E7EB';
  const axisTickColor = isDark ? '#94A3B8' : '#475569';

  const formatYAxis = (val) => {
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
    return `₹${val}`;
  };

  return (
    <div className="rx-panel-elevated rounded-2xl p-5 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-[var(--rx-text)]">
            Ticket Sales &amp; Revenue (INR)
          </h3>
          <div className="mt-1 flex items-center gap-2 text-xs text-[var(--rx-muted)]">
            {isDemo ? (
              <span
                className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                  isDark ? 'bg-[#D2F45A]/15 text-[#D2F45A]' : 'bg-[#ECFACD] text-[#3F6212]'
                }`}
              >
                Sample trend (Apr vs Mar)
              </span>
            ) : (
              <span>Confirmed payments grouped by booking date</span>
            )}
          </div>
        </div>

        {hasData && (
          <div className="flex items-center gap-4 text-xs font-semibold">
            <div className="flex items-center gap-1.5 text-[var(--rx-text)]">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: primaryStroke }}
              />
              <span>This Period</span>
            </div>
            {hasComparison && (
              <div className="flex items-center gap-1.5 text-[var(--rx-muted)]">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: secondaryStroke }}
                />
                <span>Last Period</span>
              </div>
            )}
          </div>
        )}
      </div>

      {hasData ? (
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="colorRevenueStudio" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="#D2F45A"
                    stopOpacity={isDark ? 0.34 : 0.5}
                  />
                  <stop
                    offset="95%"
                    stopColor="#D2F45A"
                    stopOpacity={isDark ? 0.0 : 0.03}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" vertical={false} stroke={gridStroke} />
              <XAxis
                dataKey="period"
                stroke={axisTickColor}
                tick={{ fill: axisTickColor, fontSize: 12 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke={axisTickColor}
                tick={{ fill: axisTickColor, fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatYAxis}
              />
              <Tooltip
                formatter={(value, name) => [
                  `₹${Number(value).toLocaleString('en-IN')}`,
                  name === 'lastPeriod' ? 'Last Period' : 'This Period'
                ]}
                contentStyle={{
                  backgroundColor: isDark ? '#0B0D13' : '#181B22',
                  color: '#FFFFFF',
                  borderRadius: '12px',
                  border: isDark
                    ? '1px solid rgba(210, 244, 90, 0.4)'
                    : '1px solid rgba(255, 255, 255, 0.14)',
                  fontSize: '12px'
                }}
                labelStyle={{ color: '#D2F45A', fontWeight: 700, marginBottom: '2px' }}
                itemStyle={{ color: '#F4F5F8' }}
              />
              {hasComparison && (
                <Area
                  type="monotone"
                  dataKey="lastPeriod"
                  stroke={secondaryStroke}
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  fillOpacity={0}
                  fill="transparent"
                />
              )}
              <Area
                type="monotone"
                dataKey="thisPeriod"
                stroke={primaryStroke}
                strokeWidth={2.75}
                fillOpacity={1}
                fill="url(#colorRevenueStudio)"
                activeDot={{
                  r: 6,
                  fill: '#D2F45A',
                  stroke: primaryStroke,
                  strokeWidth: 2.5
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-60 flex flex-col items-center justify-center text-center bg-[var(--rx-card-subtle)] rounded-xl border border-dashed border-[var(--rx-card-border)] px-6">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center mb-2 ${
              isDark ? 'bg-[#A78BFA]/15 text-[#C4B5FD]' : 'bg-[#EFEAFF] text-[#5B45D6]'
            }`}
          >
            <TrendingUp className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[var(--rx-text)]">No confirmed revenue yet</p>
          <p className="text-xs text-[var(--rx-muted)] mt-1 max-w-xs">
            Confirmed ticket payments for your published events plot here automatically.
          </p>
        </div>
      )}
    </div>
  );
}
