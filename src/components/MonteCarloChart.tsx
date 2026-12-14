import React from 'react';
import { RefreshCw } from 'lucide-react';
import { ThemeMode } from '../App';
import { ClientMandate } from '../data/assetUniverse';
import { ConceptId } from '../data/concepts';
import { MonteCarloResult } from '../engine/MonteCarloEngine';
import { ConceptTag } from './ConceptDecoderModal';
import { TermInfoIcon } from './TermInfo';

interface MonteCarloChartProps {
  theme: ThemeMode;
  result: MonteCarloResult;
  mandate: ClientMandate;
  onReseed: () => void;
  onOpenConcept: (id: ConceptId) => void;
}

export const MonteCarloChart: React.FC<MonteCarloChartProps> = ({
  theme,
  result,
  mandate,
  onReseed,
  onOpenConcept,
}) => {
  const isDark = theme === 'dark';
  const width = 620;
  const height = 228;
  const pad = { top: 18, right: 62, bottom: 28, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const cones = result.yearlyCones;
  const maxVal = Math.max(
    ...cones.map((c) => Math.max(c.p90, c.targetWealth)),
    ...result.samplePaths.flat(),
    result.initialAumM * 1.4
  );
  const minVal = Math.min(
    ...cones.map((c) => c.p10),
    ...result.samplePaths.flat(),
    result.initialAumM * 0.72
  );
  const yMax = Math.ceil(maxVal / 25) * 25;
  const yMin = Math.max(20, Math.floor(minVal / 20) * 20);

  const xScale = (yr: number) => pad.left + (yr / result.years) * plotW;
  const yScale = (val: number) =>
    pad.top + plotH - ((val - yMin) / Math.max(1, yMax - yMin)) * plotH;

  const buildLinePath = (vals: number[]) =>
    vals
      .map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${xScale(idx).toFixed(1)} ${yScale(v).toFixed(1)}`)
      .join(' ');

  const buildBandPath = (upper: number[], lower: number[]) => {
    const topPart = upper
      .map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${xScale(idx).toFixed(1)} ${yScale(v).toFixed(1)}`)
      .join(' ');
    const botPart = [...lower]
      .reverse()
      .map(
        (v, revIdx) =>
          `L ${xScale(lower.length - 1 - revIdx).toFixed(1)} ${yScale(v).toFixed(1)}`
      )
      .join(' ');
    return `${topPart} ${botPart} Z`;
  };

  const p10Arr = cones.map((c) => c.p10);
  const p25Arr = cones.map((c) => c.p25);
  const p50Arr = cones.map((c) => c.p50);
  const p75Arr = cones.map((c) => c.p75);
  const p90Arr = cones.map((c) => c.p90);
  const targetArr = cones.map((c) => c.targetWealth);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => yMin + t * (yMax - yMin));

  const gridStroke = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
  const tickFill = isDark ? '#768091' : '#6b7280';
  const sampleStroke = isDark ? 'rgba(96, 165, 250, 0.14)' : 'rgba(15, 118, 110, 0.12)';
  const bandOuterFill = isDark ? 'rgba(45, 212, 191, 0.10)' : 'rgba(15, 118, 110, 0.10)';
  const bandInnerFill = isDark ? 'rgba(45, 212, 191, 0.18)' : 'rgba(15, 118, 110, 0.18)';
  const p90Stroke = isDark ? '#60a5fa' : '#2563eb';
  const p50Stroke = isDark ? '#2dd4bf' : '#0f766e';
  const p10Stroke = isDark ? '#fb7185' : '#be123c';
  const targetStroke = isDark ? '#fbbf24' : '#d97706';

  return (
    <div className="space-y-3">
      {/* 5 Clean KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div className="p-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
          <div className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
            <span>Mandate Pass</span>
            <TermInfoIcon termId="mandate-pass" />
          </div>
          <div
            className="font-mono-num text-lg font-bold mt-0.5"
            style={{
              color:
                result.mandatePassProbability >= 55
                  ? 'var(--positive)'
                  : result.mandatePassProbability >= 40
                  ? 'var(--warning)'
                  : 'var(--danger)',
            }}
          >
            {result.mandatePassProbability.toFixed(1)}%
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono-num">
            Target ≥{(mandate.targetReturn * 100).toFixed(1)}%
          </div>
        </div>

        <div className="p-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
          <div className="text-xs text-[var(--text-muted)]">10Y Median</div>
          <div className="font-mono-num text-lg font-bold text-[var(--accent-text)] mt-0.5">
            ${result.terminalP50M.toFixed(1)}M
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono-num flex items-center gap-1">
            <span>{(result.medianCagr * 100).toFixed(2)}% CAGR</span>
            <TermInfoIcon termId="cagr" />
          </div>
        </div>

        <div className="p-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
          <div className="text-xs text-[var(--text-muted)]">10Y Range</div>
          <div className="font-mono-num text-sm font-bold text-[var(--text-primary)] mt-1.5">
            ${result.terminalP10M.toFixed(0)}M – ${result.terminalP90M.toFixed(0)}M
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono-num flex items-center gap-1">
            <span>P10 to P90</span>
            <TermInfoIcon termId="percentile-cone" />
          </div>
        </div>

        <div className="p-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
          <div className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
            <span>1Y 95% VaR</span>
            <TermInfoIcon termId="var-95" />
          </div>
          <div
            className="font-mono-num text-lg font-bold mt-0.5"
            style={{ color: 'var(--warning)' }}
          >
            -{(result.var95Pct * 100).toFixed(1)}%
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono-num">
            -${result.var95DollarM.toFixed(1)}M
          </div>
        </div>

        <div
          className="p-3 rounded-lg border"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--danger-border)',
          }}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
              <span>1Y CVaR</span>
              <TermInfoIcon termId="cvar-95" />
            </span>
            <ConceptTag conceptId="cvar-95" onOpen={onOpenConcept} compact />
          </div>
          <div
            className="font-mono-num text-lg font-bold mt-0.5"
            style={{ color: 'var(--danger)' }}
          >
            -{(result.cvar95Pct * 100).toFixed(1)}%
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono-num">
            -${result.cvar95DollarM.toFixed(1)}M tail avg
          </div>
        </div>
      </div>

      {/* SVG Fan Cone */}
      <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">
              10-Year Wealth Projection ($100M start)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-sm border"
                style={{ backgroundColor: bandInnerFill, borderColor: p50Stroke }}
              />
              P10–P90
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-[2px]" style={{ backgroundColor: p50Stroke }} />
              Median
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-[2px] border-t-2 border-dashed"
                style={{ borderColor: targetStroke }}
              />
              Target
            </span>
          </div>
          <button
            type="button"
            onClick={onReseed}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-mono-num text-[var(--text-secondary)] cursor-pointer transition-colors"
            title="Re-draw 500 correlated paths with a new random seed"
          >
            <RefreshCw className="w-3 h-3 text-[var(--accent-text)]" />
            Seed #{result.seed}
          </button>
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
          {yTicks.map((val, i) => {
            const y = yScale(val);
            return (
              <g key={i}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke={gridStroke}
                  strokeDasharray="2 3"
                />
                <text
                  x={pad.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  fill={tickFill}
                  className="text-[10px] font-mono-num"
                >
                  ${val.toFixed(0)}M
                </text>
              </g>
            );
          })}

          {[0, 2, 4, 6, 8, 10].map((yr) => (
            <text
              key={yr}
              x={xScale(yr)}
              y={height - 6}
              textAnchor="middle"
              fill={tickFill}
              className="text-[10px] font-mono-num"
            >
              Y{yr}
            </text>
          ))}

          {result.samplePaths.map((path, idx) => (
            <path
              key={idx}
              d={buildLinePath(path)}
              fill="none"
              stroke={sampleStroke}
              strokeWidth={0.9}
            />
          ))}

          <path d={buildBandPath(p90Arr, p10Arr)} fill={bandOuterFill} />
          <path d={buildBandPath(p75Arr, p25Arr)} fill={bandInnerFill} />

          <path d={buildLinePath(p90Arr)} fill="none" stroke={p90Stroke} strokeWidth={1.2} />
          <path d={buildLinePath(p10Arr)} fill="none" stroke={p10Stroke} strokeWidth={1.2} />

          <path
            d={buildLinePath(targetArr)}
            fill="none"
            stroke={targetStroke}
            strokeWidth={1.6}
            strokeDasharray="5 4"
          />

          <path d={buildLinePath(p50Arr)} fill="none" stroke={p50Stroke} strokeWidth={2.4} />

          <text
            x={width - pad.right + 6}
            y={yScale(result.terminalP90M) + 3}
            fill={p90Stroke}
            className="text-[10px] font-mono-num font-semibold"
          >
            P90 ${result.terminalP90M.toFixed(0)}M
          </text>
          <text
            x={width - pad.right + 6}
            y={yScale(result.terminalP50M) + 3}
            fill={p50Stroke}
            className="text-[10px] font-mono-num font-bold"
          >
            P50 ${result.terminalP50M.toFixed(0)}M
          </text>
          <text
            x={width - pad.right + 6}
            y={yScale(result.terminalP10M) + 3}
            fill={p10Stroke}
            className="text-[10px] font-mono-num font-semibold"
          >
            P10 ${result.terminalP10M.toFixed(0)}M
          </text>
        </svg>
      </div>
    </div>
  );
};
