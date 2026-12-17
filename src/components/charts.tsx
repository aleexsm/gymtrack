import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/**
 * Gráficos de una sola serie con el color de acento (sin paleta categórica):
 * marcas finas, rejilla discreta, tooltip al tocar y tabla de datos accesible.
 */

export interface Point {
  key: string;
  label: string;
  value: number;
  /** Texto del tooltip y de la tabla. */
  display: string;
  detail?: string;
}

const axisTick = { fill: 'var(--text-3)', fontSize: 11 };

function TooltipBox({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl border border-line-strong bg-surface-2 px-3 py-2 text-[13px] shadow-card">
      <p className="text-ink-3">{p.detail ?? p.label}</p>
      <p className="tabular font-semibold text-ink">{p.display}</p>
    </div>
  );
}

export function BarSeries({ data, height = 200, yFormatter }: { data: Point[]; height?: number; yFormatter?: (v: number) => string }) {
  return (
    <div style={{ height }} role="img" aria-label={`Gráfico de barras: ${data.map((d) => `${d.label} ${d.display}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -12 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} interval="preserveStartEnd" minTickGap={4} />
          <YAxis tickLine={false} axisLine={false} tick={axisTick} width={44} allowDecimals={false} tickFormatter={yFormatter} />
          <Tooltip content={<TooltipBox />} cursor={{ fill: 'var(--surface-3)', opacity: 0.5 }} />
          <Bar dataKey="value" fill="var(--chart)" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={500} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LineSeries({ data, height = 220, yFormatter, reversed }: { data: Point[]; height?: number; yFormatter?: (v: number) => string; reversed?: boolean }) {
  return (
    <div style={{ height }} role="img" aria-label={`Gráfico de evolución: ${data.map((d) => `${d.label} ${d.display}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: -8 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} interval="preserveStartEnd" minTickGap={18} />
          <YAxis tickLine={false} axisLine={false} tick={axisTick} width={48} domain={['auto', 'auto']} reversed={reversed} tickFormatter={yFormatter} />
          <Tooltip content={<TooltipBox />} cursor={{ stroke: 'var(--border-strong)', strokeWidth: 1 }} />
          <Line type="monotone" dataKey="value" stroke="var(--chart)" strokeWidth={2} dot={{ r: 4, fill: 'var(--chart)', stroke: 'var(--surface)', strokeWidth: 2 }} activeDot={{ r: 6, stroke: 'var(--surface)', strokeWidth: 2 }} isAnimationActive animationDuration={500} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Tabla con los mismos datos del gráfico (accesibilidad y consulta exacta). */
export function DataTable({ data, valueLabel, labelHeader = 'Fecha' }: { data: Point[]; valueLabel: string; labelHeader?: string }) {
  return (
    <details className="mt-2 text-[13px]">
      <summary className="flex h-9 cursor-pointer items-center px-1 font-medium text-ink-3">Ver datos en tabla</summary>
      <table className="mt-1 w-full">
        <thead>
          <tr className="text-left text-ink-3">
            <th className="py-1 font-medium">{labelHeader}</th>
            <th className="py-1 text-right font-medium">{valueLabel}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.key} className="border-t border-line">
              <td className="py-1.5">{d.detail ?? d.label}</td>
              <td className="tabular py-1.5 text-right">{d.display}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Barras horizontales HTML (distribuciones por categoría), con valores escritos. */
export function HBarList({ items }: { items: { key: string; label: string; value: number; display: string; sub?: string }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.key}>
          <div className="flex items-baseline justify-between gap-2 text-[14px]">
            <span className="font-medium">{i.label}</span>
            <span className="tabular text-ink-2">
              {i.display}
              {i.sub && <span className="ml-1.5 text-[12px] text-ink-3">{i.sub}</span>}
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-[var(--chart)] transition-[width] duration-500" style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ChartEmpty({ children }: { children: ReactNode }) {
  return <div className="flex h-[160px] items-center justify-center rounded-2xl border border-dashed border-line-strong px-6 text-center text-[14px] leading-relaxed text-ink-3">{children}</div>;
}
