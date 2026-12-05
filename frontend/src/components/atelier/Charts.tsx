"use client";

/**
 * Lightweight SVG charts for the Atelier system (no chart library).
 * Single-series forms only, so no categorical palette is needed:
 *  - DailyBars: magnitude per day — charcoal bars, today in clay, 4px rounded
 *    data-ends anchored to the baseline, 2px gaps, hover tooltip.
 *  - ActivityHeatmap: logins/visits per day — moss sequential ramp (light→dark).
 *  - ScoreLine: change over time — 2px charcoal line, 8px markers on hover.
 * Grid and axes are recessive; all text uses text inks. Each chart pairs with
 * a table view through <ChartFrame>.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cx, Segmented } from "./ui";

/** Tracks an element's width. Callback ref, so it follows whichever node is actually mounted. */
function useWidth<T extends HTMLElement>() {
  const [width, setWidth] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((node: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!node) return;
    setWidth(Math.floor(node.getBoundingClientRect().width));
    observer.current = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.current.observe(node);
  }, []);
  useEffect(() => () => observer.current?.disconnect(), []);
  return [ref, width] as const;
}

const shortDay = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const weekday = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { weekday: "short" });

function niceMax(value: number) {
  if (value <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(value));
  const n = value / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
}

function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 70), Math.max(70, width - 70));
  return (
    <div role="tooltip" className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink" style={{ left, top: y - 8 }}>
      {children}
    </div>
  );
}

/** Card chrome with a Chart / Table switch so data is never colour-or-shape only. */
export function ChartFrame({ title, description, summary, chart, table, action }: { title: string; description?: string; summary?: ReactNode; chart: ReactNode; table: ReactNode; action?: ReactNode }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <section className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold">{title}</h3>
          {description ? <p className="mt-0.5 text-xs text-taupe">{description}</p> : null}
        </div>
        <div className="flex items-center gap-2">
          {action}
          <Segmented size="sm" label={`${title} view`} value={view} onChange={setView} options={[{ value: "chart", label: "Chart" }, { value: "table", label: "Table" }]} />
        </div>
      </div>
      {summary ? <div className="mt-3">{summary}</div> : null}
      <div className="mt-4">{view === "chart" ? chart : <div className="max-h-[280px] overflow-auto rounded-xl border border-line">{table}</div>}</div>
    </section>
  );
}

export function DataTable({ columns, rows }: { columns: string[]; rows: Array<Array<ReactNode>> }) {
  return (
    <table className="w-full text-left text-xs">
      <thead className="sticky top-0 bg-canvas text-taupe">
        <tr>{columns.map((column, index) => <th key={column} className={cx("px-3 py-2 font-medium", index > 0 && "text-right")}>{column}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={rowIndex} className="border-t border-line">
            {row.map((cell, index) => <td key={index} className={cx("px-3 py-1.5", index > 0 && "text-right font-mono tabular")}>{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ─── Daily bars ─────────────────────────────────────────────────────────────

export function DailyBars({ data, format, unitLabel, height = 180, highlightLast = true, ariaLabel }: {
  data: Array<{ day: string; value: number; detail?: string }>;
  format: (value: number) => string;
  unitLabel: string;
  height?: number;
  highlightLast?: boolean;
  ariaLabel: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const padLeft = 52, padBottom = 22, padTop = 8;
  const plotW = Math.max(0, width - padLeft);
  const plotH = height - padBottom - padTop;
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const slot = data.length ? plotW / data.length : 0;
  const gap = 2;
  const barW = Math.max(2, Math.min(28, slot - gap));
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(plotW / 56))));
  const ticks = [0, max / 2, max];

  return (
    <div ref={ref} className="relative w-full" style={{ height }} onMouseLeave={() => setHover(null)}>
      {width > 0 ? (
        <svg width={width} height={height} role="img" aria-label={ariaLabel}>
          {ticks.map((tick) => {
            const y = padTop + plotH - (tick / max) * plotH;
            return (
              <g key={tick}>
                <line x1={padLeft} x2={width} y1={y} y2={y} stroke="rgba(50,50,50,0.08)" strokeDasharray={tick === 0 ? undefined : "2 4"} />
                <text x={padLeft - 8} y={y + 3} textAnchor="end" className="fill-taupe font-mono" fontSize={10}>{format(tick)}</text>
              </g>
            );
          })}
          {data.map((d, index) => {
            const h = d.value > 0 ? Math.max(3, (d.value / max) * plotH) : 0;
            const x = padLeft + index * slot + (slot - barW) / 2;
            const y = padTop + plotH - h;
            const r = Math.min(4, barW / 2, h);
            const isToday = highlightLast && index === data.length - 1;
            const fill = isToday ? "#C86D51" : hover === index ? "#1F1F1F" : "#323232";
            return (
              <g key={d.day}>
                {h > 0 ? <path d={`M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${y + h} Z`} fill={fill} opacity={hover === null || hover === index ? 1 : 0.55} /> : <rect x={x} y={padTop + plotH - 1} width={barW} height={1} fill="rgba(50,50,50,0.18)" />}
                {index % labelEvery === 0 || index === data.length - 1 ? <text x={index === data.length - 1 ? Math.min(width, x + barW) : x + barW / 2} y={height - 6} textAnchor={index === data.length - 1 ? "end" : "middle"} className="fill-taupe" fontSize={10}>{index === data.length - 1 && highlightLast ? "Today" : shortDay(d.day)}</text> : null}
                <rect x={padLeft + index * slot} y={padTop} width={slot} height={plotH} fill="transparent" onMouseEnter={() => setHover(index)} onFocus={() => setHover(index)} tabIndex={-1} />
              </g>
            );
          })}
        </svg>
      ) : null}
      {hover !== null && data[hover] ? (
        <Tooltip x={padLeft + hover * slot + slot / 2} y={padTop + plotH - (data[hover].value / max) * plotH} width={width}>
          <p className="text-taupe">{weekday(data[hover].day)}, {shortDay(data[hover].day)}</p>
          <p className="font-mono font-medium">{format(data[hover].value)} <span className="font-sans font-normal text-taupe">{unitLabel}</span></p>
          {data[hover].detail ? <p className="text-taupe">{data[hover].detail}</p> : null}
        </Tooltip>
      ) : null}
    </div>
  );
}

// ─── Activity heatmap ───────────────────────────────────────────────────────

const RAMP = ["rgba(50,50,50,0.06)", "#D3E3D7", "#A6C8AF", "#6B9F79", "#2E6F40"];

export function ActivityHeatmap({ data, ariaLabel }: { data: Array<{ day: string; value: number; detail?: string }>; ariaLabel: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  // Pad the start so columns are calendar weeks (Mon first).
  const firstDow = data.length ? (new Date(`${data[0].day}T00:00:00`).getDay() + 6) % 7 : 0;
  const cells = useMemo(() => [...Array.from({ length: firstDow }, () => null), ...data], [data, firstDow]);
  const weeks = Math.ceil(cells.length / 7);
  const padLeft = 26;
  const size = Math.max(10, Math.min(22, Math.floor((width - padLeft) / Math.max(1, weeks)) - 3));
  const step = size + 3;
  const level = (value: number) => (value <= 0 ? 0 : Math.min(4, 1 + Math.floor(((value - 0.0001) / max) * 4)));

  return (
    <div ref={ref} className="relative w-full" onMouseLeave={() => setHover(null)}>
      {width > 0 ? (
        <svg width={Math.min(width, padLeft + weeks * step)} height={7 * step + 2} role="img" aria-label={ariaLabel}>
          {["Mon", "Wed", "Fri"].map((label, index) => <text key={label} x={0} y={(index * 2) * step + size - 2} className="fill-taupe" fontSize={9}>{label}</text>)}
          {cells.map((cell, index) => {
            if (!cell) return null;
            const col = Math.floor(index / 7);
            const row = index % 7;
            const dataIndex = index - firstDow;
            return <rect key={cell.day} x={padLeft + col * step} y={row * step} width={size} height={size} rx={3} fill={RAMP[level(cell.value)]} stroke={hover === dataIndex ? "#323232" : "none"} strokeWidth={1.5} onMouseEnter={() => setHover(dataIndex)} />;
          })}
        </svg>
      ) : null}
      <div className="mt-2 flex items-center gap-1.5 text-[10px] text-taupe">
        <span>Less</span>{RAMP.map((color) => <span key={color} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: color }} />)}<span>More</span>
      </div>
      {hover !== null && data[hover] ? (() => {
        const index = hover + firstDow;
        return (
          <Tooltip x={padLeft + Math.floor(index / 7) * step + size / 2} y={(index % 7) * step} width={width}>
            <p className="text-taupe">{weekday(data[hover].day)}, {shortDay(data[hover].day)}</p>
            <p className="font-mono font-medium">{data[hover].detail ?? data[hover].value}</p>
          </Tooltip>
        );
      })() : null}
    </div>
  );
}

// ─── Score line ─────────────────────────────────────────────────────────────

export function ScoreLine({ data, height = 180, ariaLabel }: { data: Array<{ at: string; score: number; label?: string }>; height?: number; ariaLabel: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const padLeft = 30, padRight = 10, padTop = 10, padBottom = 22;
  const plotW = Math.max(0, width - padLeft - padRight);
  const plotH = height - padTop - padBottom;
  const x = (index: number) => padLeft + (data.length <= 1 ? plotW / 2 : (index / (data.length - 1)) * plotW);
  const y = (score: number) => padTop + plotH - (score / 100) * plotH;
  const path = data.map((d, index) => `${index ? "L" : "M"}${x(index)},${y(d.score)}`).join(" ");

  return (
    <div ref={ref} className="relative w-full" style={{ height }} onMouseLeave={() => setHover(null)}
      onMouseMove={(event) => {
        if (!data.length) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const rel = (event.clientX - rect.left - padLeft) / Math.max(1, plotW);
        setHover(Math.max(0, Math.min(data.length - 1, Math.round(rel * (data.length - 1)))));
      }}>
      {width > 0 ? (
        <svg width={width} height={height} role="img" aria-label={ariaLabel}>
          {[0, 50, 75, 100].map((tick) => (
            <g key={tick}>
              <line x1={padLeft} x2={width - padRight} y1={y(tick)} y2={y(tick)} stroke="rgba(50,50,50,0.08)" strokeDasharray={tick === 0 ? undefined : "2 4"} />
              <text x={padLeft - 6} y={y(tick) + 3} textAnchor="end" className="fill-taupe font-mono" fontSize={10}>{tick}</text>
            </g>
          ))}
          {data.length > 1 ? <path d={path} fill="none" stroke="#323232" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" /> : null}
          {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={padTop} y2={padTop + plotH} stroke="rgba(50,50,50,0.25)" /> : null}
          {data.map((d, index) => {
            const show = hover === index || index === data.length - 1 || data.length === 1;
            return show ? <circle key={index} cx={x(index)} cy={y(d.score)} r={4.5} fill={index === data.length - 1 ? "#C86D51" : "#323232"} stroke="#fff" strokeWidth={2} /> : null;
          })}
          {data.length ? <text x={x(data.length - 1)} y={y(data[data.length - 1].score) - 10} textAnchor="end" className="fill-ink font-mono" fontSize={11} fontWeight={500}>{data[data.length - 1].score}</text> : null}
          {data.length > 1 ? (
            <>
              <text x={padLeft} y={height - 6} className="fill-taupe" fontSize={10}>{new Date(data[0].at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</text>
              <text x={width - padRight} y={height - 6} textAnchor="end" className="fill-taupe" fontSize={10}>{new Date(data[data.length - 1].at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</text>
            </>
          ) : null}
        </svg>
      ) : null}
      {hover !== null && data[hover] ? (
        <Tooltip x={x(hover)} y={y(data[hover].score)} width={width}>
          <p className="text-taupe">{new Date(data[hover].at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</p>
          <p className="font-mono font-medium">{data[hover].score}<span className="text-taupe">/100</span></p>
          {data[hover].label ? <p className="text-taupe">{data[hover].label}</p> : null}
        </Tooltip>
      ) : null}
    </div>
  );
}

/** Small inline sparkline for KPI tiles (no axes). */
export function Sparkline({ values, width = 96, height = 28, ariaLabel }: { values: number[]; width?: number; height?: number; ariaLabel: string }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const points = values.map((value, index) => `${(index / (values.length - 1)) * (width - 4) + 2},${height - 3 - (value / max) * (height - 6)}`).join(" ");
  const [lx, ly] = points.split(" ").pop()!.split(",").map(Number);
  return (
    <svg width={width} height={height} role="img" aria-label={ariaLabel}>
      <polyline points={points} fill="none" stroke="#323232" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r={2.5} fill="#C86D51" />
    </svg>
  );
}
