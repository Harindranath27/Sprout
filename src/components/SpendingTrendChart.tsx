import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type { Transaction } from '../types/finance';
import { formatLocalDateKey, transactionsForDate } from '../utils/dateUtils';

interface SpendingTrendChartProps {
  transactions: Transaction[];
}

export const SpendingTrendChart: React.FC<SpendingTrendChartProps> = ({ transactions }) => {
  const [hoveredPoint, setHoveredPoint] = useState<{
    date: string;
    amount: number;
    x: number;
    y: number;
  } | null>(null);

  const chartData = useMemo(() => {
    const list: { date: string; label: string; amount: number }[] = [];
    const now = new Date();

    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      const dateStr = formatLocalDateKey(d);
      const label = d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });

      const daySpent = transactionsForDate(transactions, dateStr)
        .filter((t) => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

      list.push({
        date: dateStr,
        label,
        amount: daySpent,
      });
    }

    return list;
  }, [transactions]);

  const maxAmount = useMemo(() => {
    return Math.max(500, ...chartData.map((d) => d.amount));
  }, [chartData]);

  const width = 600;
  const height = 180;
  const paddingX = 40;
  const paddingY = 25;

  const points = chartData.map((d, index) => {
    const x = paddingX + (index / (chartData.length - 1)) * (width - paddingX * 2);
    const y = height - paddingY - (d.amount / maxAmount) * (height - paddingY * 2);
    return { x, y, ...d };
  });

  const pathD = useMemo(() => {
    if (points.length === 0) return '';
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i === 0 ? 0 : i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    return d;
  }, [points]);

  const areaD = useMemo(() => {
    if (!pathD || points.length === 0) return '';
    return `${pathD} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`;
  }, [pathD, points, height, paddingY]);

  return (
    <div className="bg-sprout-surface rounded-3xl p-5 sm:p-6 border border-[#E3DEC9] shadow-xs relative overflow-hidden">
      <div className="flex items-center justify-between pb-3 border-b border-[#EAE5D8] mb-2">
        <div>
          <h4 className="font-serif text-base sm:text-lg font-bold text-sprout-text">
            14-Day Spending Momentum
          </h4>
          <p className="text-xs text-sprout-muted">
            Smooth trajectory of daily recorded expenses
          </p>
        </div>
        <span className="text-xs font-bold text-sprout-primary bg-sprout-soft-green/60 px-2.5 py-1 rounded-xl">
          Peak: ₹{maxAmount.toLocaleString('en-IN')}
        </span>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none overflow-visible"
        >
          <defs>
            <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#456B43" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#456B43" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Gridlines */}
          <line
            x1={paddingX}
            y1={height - paddingY}
            x2={width - paddingX}
            y2={height - paddingY}
            stroke="#EAE5D8"
            strokeWidth="1"
          />
          <line
            x1={paddingX}
            y1={height / 2}
            x2={width - paddingX}
            y2={height / 2}
            stroke="#EAE5D8"
            strokeDasharray="4 4"
            strokeWidth="1"
          />

          {/* Area fill */}
          {areaD && (
            <motion.path
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6 }}
              d={areaD}
              fill="url(#trendGradient)"
            />
          )}

          {/* Animated line drawing */}
          {pathD && (
            <motion.path
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              d={pathD}
              fill="none"
              stroke="#456B43"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          )}

          {/* Points */}
          {points.map((p, idx) => (
            <motion.circle
              key={idx}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.4 + idx * 0.02, type: 'spring' }}
              cx={p.x}
              cy={p.y}
              r={p.amount > 0 ? 4 : 2}
              fill={p.amount > 0 ? '#456B43' : '#DDE8D5'}
              stroke="#FFFCF5"
              strokeWidth="2"
              onMouseEnter={() => setHoveredPoint(p)}
              onMouseLeave={() => setHoveredPoint(null)}
              className="cursor-pointer transition-transform hover:scale-150"
            />
          ))}
        </svg>

        {/* Hover Tooltip */}
        <AnimatePresence>
          {hoveredPoint && (
            <motion.div
              initial={{ opacity: 0, y: 4, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              style={{
                left: `${(hoveredPoint.x / width) * 100}%`,
                top: `${(hoveredPoint.y / height) * 100}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-12 pointer-events-none z-20 bg-[#26382C] text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-md whitespace-nowrap"
            >
              {hoveredPoint.date}: ₹{hoveredPoint.amount.toLocaleString('en-IN')}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Axis dates labels */}
      <div className="flex justify-between px-3 text-[10px] font-semibold text-sprout-muted pt-1">
        <span>{chartData[0]?.label}</span>
        <span>{chartData[Math.floor(chartData.length / 2)]?.label}</span>
        <span>Today ({chartData[chartData.length - 1]?.label})</span>
      </div>
    </div>
  );
};
