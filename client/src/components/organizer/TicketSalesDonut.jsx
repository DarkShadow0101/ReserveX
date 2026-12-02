import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { Ticket } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const LIGHT_SLICE_COLORS = ['#0284C7', '#EA580C', '#059669', '#D97706'];
const DARK_SLICE_COLORS = ['#38BDF8', '#FB923C', '#34D399', '#FBBF24'];

const CHIP_CLASSES = {
  light: [
    'bg-[#E0F2FE] text-[#0369A1]',
    'bg-[#FFEDD5] text-[#C2410C]',
    'bg-[#D1FAE5] text-[#047857]',
    'bg-[#FEF3C7] text-[#B45309]'
  ],
  dark: [
    'bg-[#38BDF8]/15 text-[#7DD3FC]',
    'bg-[#FB923C]/15 text-[#FDBA74]',
    'bg-[#34D399]/15 text-[#6EE7B7]',
    'bg-[#FBBF24]/15 text-[#FDE047]'
  ]
};

export default function TicketSalesDonut({ data = [], totalTickets = '0', isDemo = false }) {
  const { isDark } = useTheme();
  const hasData = Array.isArray(data) && data.length > 0;
  const sliceColors = isDark ? DARK_SLICE_COLORS : LIGHT_SLICE_COLORS;
  const chipClasses = isDark ? CHIP_CLASSES.dark : CHIP_CLASSES.light;

  return (
    <div className="rx-panel rounded-2xl p-5 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-sm sm:text-base font-bold text-[var(--rx-text)]">Sales by Event</h3>
        <span
          className={`text-xs font-bold px-2.5 py-0.5 rounded-full font-mono ${
            isDark ? 'bg-[#FB923C]/15 text-[#FDBA74]' : 'bg-[#FFEDD5] text-[#C2410C]'
          }`}
        >
          {totalTickets} {isDemo ? 'sample' : 'passes'}
        </span>
      </div>

      {hasData ? (
        <div className="flex flex-col items-center gap-3 my-auto">
          <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={44}
                  outerRadius={62}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {data.map((_, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={sliceColors[index % sliceColors.length]}
                      stroke="transparent"
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Share']}
                  contentStyle={{
                    backgroundColor: isDark ? '#0B0D13' : '#181B22',
                    color: '#FFFFFF',
                    borderRadius: '10px',
                    border: '1px solid rgba(255,255,255,0.14)',
                    fontSize: '12px'
                  }}
                  itemStyle={{ color: '#7DD3FC' }}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
              <span className="font-mono text-lg font-extrabold text-[var(--rx-text)] leading-tight">
                {totalTickets}
              </span>
              <span className="text-[11px] font-semibold text-[var(--rx-muted)] uppercase tracking-wider">
                Passes
              </span>
            </div>
          </div>

          <div className="space-y-1.5 w-full text-xs">
            {data.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--rx-card-subtle)]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: sliceColors[idx % sliceColors.length] }}
                  />
                  <span className="text-[var(--rx-text)] font-semibold truncate">
                    {item.name}
                  </span>
                </div>
                <span
                  className={`font-mono font-bold px-2 py-0.5 rounded-full text-xs shrink-0 ${
                    chipClasses[idx % chipClasses.length]
                  }`}
                >
                  {item.value}%
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="h-56 flex flex-col items-center justify-center text-center bg-[var(--rx-card-subtle)] rounded-xl border border-dashed border-[var(--rx-card-border)] px-6">
          <Ticket className="w-7 h-7 text-[var(--rx-muted)] mb-2" />
          <p className="text-sm font-bold text-[var(--rx-text)]">No tickets sold yet</p>
          <p className="text-xs text-[var(--rx-muted)] mt-1">
            Ticket distribution by event appears once orders are confirmed.
          </p>
        </div>
      )}
    </div>
  );
}
