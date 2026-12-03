import React from 'react';
import { GoalEntry, MacroTotals } from '../types';
import { fmtKcal, fmtNum } from '../lib/csv';

interface MacroSummaryCardProps {
  totals: MacroTotals;
  goal: GoalEntry;
}

export const MacroSummaryCard: React.FC<MacroSummaryCardProps> = ({ totals, goal }) => {
  const kcalPct = goal.kcal > 0 ? Math.min(100, (totals.kcal / goal.kcal) * 100) : 0;
  const remaining = Math.round(goal.kcal - totals.kcal);
  const isOver = remaining < 0;

  const macros = [
    {
      key: 'p',
      label: 'Proteína',
      value: totals.p,
      target: goal.p,
      barColor: 'bg-sky-400',
    },
    {
      key: 'c',
      label: 'Carbos',
      value: totals.c,
      target: goal.c,
      barColor: 'bg-amber-400',
    },
    {
      key: 'f',
      label: 'Grasas',
      value: totals.f,
      target: goal.f,
      barColor: 'bg-rose-400',
    },
  ];

  return (
    <div className="rounded-2xl bg-zinc-900/70 px-4 py-4 space-y-4">
      {/* Calories Header */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span className="text-3xl font-semibold tracking-tight text-white">
              {fmtKcal(totals.kcal)}
            </span>
            <span className="text-xs text-zinc-500">/ {fmtKcal(goal.kcal)} kcal</span>
          </div>
          <span
            className={`text-xs font-medium tabular-nums ${
              isOver ? 'text-rose-400' : 'text-zinc-400'
            }`}
          >
            {isOver ? `+${Math.abs(remaining)} extra` : `${remaining} rest.`}
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isOver ? 'bg-rose-400' : 'bg-emerald-400'
            }`}
            style={{ width: `${kcalPct}%` }}
          />
        </div>
      </div>

      {/* 3 Minimal Macro Columns */}
      <div className="grid grid-cols-3 gap-4 pt-0.5">
        {macros.map((m) => {
          const pct = m.target > 0 ? Math.min(100, (m.value / m.target) * 100) : 0;
          return (
            <div key={m.key} className="space-y-1.5">
              <div className="flex items-baseline justify-between text-[11px]">
                <span className="text-zinc-400">{m.label}</span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${m.barColor}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-xs tabular-nums text-zinc-300">
                <span className="font-semibold text-white">{fmtNum(m.value)}</span>
                <span className="text-zinc-500"> / {fmtNum(m.target)}g</span>
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
