import React from 'react';
import { AlertTriangle, CheckCircle2, Flame, ShieldAlert, TrendingUp, Zap } from 'lucide-react';
import { ClientMandate, RegimeId } from '../data/assetUniverse';
import { ConceptId } from '../data/concepts';
import { StressRegimeResult } from '../engine/PortfolioSimulator';
import { ConceptTag } from './ConceptDecoderModal';
import { TermInfoIcon } from './TermInfo';

interface StressRegimePanelProps {
  results: StressRegimeResult[];
  activeRegimeId: RegimeId;
  mandate: ClientMandate;
  onSelectRegime: (id: RegimeId) => void;
  onOpenConcept: (id: ConceptId) => void;
}

function regimeIcon(id: RegimeId) {
  switch (id) {
    case 'stagflation':
      return <Flame className="w-4 h-4" style={{ color: 'var(--warning)' }} />;
    case 'rate-hike':
      return <Zap className="w-4 h-4" style={{ color: 'var(--danger)' }} />;
    case 'ai-electrification':
      return <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />;
    case 'liquidity-freeze':
      return <ShieldAlert className="w-4 h-4" style={{ color: 'var(--danger)' }} />;
  }
}

export const StressRegimePanel: React.FC<StressRegimePanelProps> = ({
  results,
  activeRegimeId,
  mandate,
  onSelectRegime,
  onOpenConcept,
}) => {
  const active = results.find((r) => r.regime.id === activeRegimeId) ?? results[0];
  const maxAbsContribution = Math.max(
    0.04,
    ...active.sleeveImpacts.map((s) => Math.abs(s.portfolioContribution))
  );

  return (
    <div className="space-y-3.5">
      {/* 4 Regime Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {results.map((res) => {
          const selected = res.regime.id === activeRegimeId;
          const isPositive = res.totalReturnPct >= 0;
          return (
            <button
              key={res.regime.id}
              type="button"
              onClick={() => onSelectRegime(res.regime.id)}
              className="text-left p-3 rounded-xl border transition-all cursor-pointer"
              style={{
                backgroundColor: selected ? 'var(--bg-card)' : 'var(--bg-subtle)',
                borderColor: selected ? 'var(--accent)' : 'var(--border-hairline)',
                boxShadow: selected ? '0 0 0 1px var(--accent)' : 'none',
              }}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] truncate">
                  {regimeIcon(res.regime.id)}
                  {res.regime.shortName}
                </span>
              </div>
              <div
                className="font-mono-num text-lg font-bold"
                style={{ color: isPositive ? 'var(--positive)' : 'var(--danger)' }}
              >
                {isPositive ? '+' : ''}
                {(res.totalReturnPct * 100).toFixed(1)}%
              </div>
              <div className="flex items-center justify-between gap-1 mt-0.5">
                <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                  {res.dollarImpactM >= 0 ? '+' : '-'}${Math.abs(res.dollarImpactM).toFixed(1)}M
                </span>
                {res.regime.isLiquidityCrisis && (
                  <span
                    className="text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded"
                    style={{
                      backgroundColor:
                        res.liquidityStatus === 'FIRE-SALE'
                          ? 'var(--danger-soft)'
                          : res.liquidityStatus === 'STRAINED'
                          ? 'var(--warning-soft)'
                          : 'var(--positive-soft)',
                      color:
                        res.liquidityStatus === 'FIRE-SALE'
                          ? 'var(--danger)'
                          : res.liquidityStatus === 'STRAINED'
                          ? 'var(--warning)'
                          : 'var(--positive)',
                    }}
                  >
                    {res.liquidityStatus}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Regime Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Left: Macro Context */}
        <div className="lg:col-span-5 p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] space-y-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {active.regime.name}
              </h3>
              {active.regime.id === 'stagflation' && (
                <ConceptTag conceptId="inflation-pass-through" onOpen={onOpenConcept} compact />
              )}
              {active.regime.id === 'rate-hike' && (
                <ConceptTag conceptId="floating-rate-duration" onOpen={onOpenConcept} compact />
              )}
              {active.regime.id === 'liquidity-freeze' && (
                <ConceptTag conceptId="denominator-effect" onOpen={onOpenConcept} compact />
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              {active.regime.description}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {active.regime.macroIndicators.map((ind) => (
              <div
                key={ind.label}
                className="p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] text-center"
              >
                <div className="text-[11px] text-[var(--text-muted)]">{ind.label}</div>
                <div className="font-mono-num text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                  {ind.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs font-mono-num">
            <div className="p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)]">
              <div className="text-[var(--text-muted)] text-[11px] font-sans">Price</div>
              <div
                className="font-bold mt-0.5"
                style={{ color: active.priceImpactPct >= 0 ? 'var(--positive)' : 'var(--danger)' }}
              >
                {active.priceImpactPct >= 0 ? '+' : ''}
                {(active.priceImpactPct * 100).toFixed(1)}%
              </div>
            </div>
            <div className="p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)]">
              <div className="text-[var(--text-muted)] text-[11px] font-sans">Income</div>
              <div className="font-bold text-[var(--accent-text)] mt-0.5">
                +{(active.incomeCushionPct * 100).toFixed(1)}%
              </div>
            </div>
            <div className="p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)]">
              <div className="text-[var(--text-muted)] text-[11px] font-sans flex items-center gap-1">
                <span>Fire-Sale</span>
                <TermInfoIcon termId="fire-sale-drag" />
              </div>
              <div
                className="font-bold mt-0.5"
                style={{
                  color: active.fireSaleDragPct > 0.0001 ? 'var(--danger)' : 'var(--positive)',
                }}
              >
                {active.fireSaleDragPct > 0.0001
                  ? `-${(active.fireSaleDragPct * 100).toFixed(2)}%`
                  : '0.00%'}
              </div>
            </div>
          </div>

          {active.regime.isLiquidityCrisis && (
            <div
              className="p-3 rounded-lg border space-y-1.5"
              style={{
                backgroundColor:
                  active.liquidityStatus === 'FIRE-SALE'
                    ? 'var(--danger-soft)'
                    : active.liquidityStatus === 'STRAINED'
                    ? 'var(--warning-soft)'
                    : 'var(--positive-soft)',
                borderColor:
                  active.liquidityStatus === 'FIRE-SALE'
                    ? 'var(--danger-border)'
                    : active.liquidityStatus === 'STRAINED'
                    ? 'var(--warning-border)'
                    : 'var(--positive-border)',
              }}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                  <span className="flex items-center gap-1.5">
                  {active.liquidityStatus === 'FIRE-SALE' ? (
                    <AlertTriangle className="w-3.5 h-3.5" style={{ color: 'var(--danger)' }} />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--positive)' }} />
                  )}
                  Liquidity Coverage
                  <TermInfoIcon termId="liquidity-coverage" />
                </span>
                <span className="font-mono-num">
                  {active.redemptionCoverageRatio.toFixed(2)}x
                </span>
              </div>
              <div className="text-[11px] font-mono-num text-[var(--text-secondary)] space-y-0.5">
                <div className="flex justify-between">
                  <span>Liquid available: {(active.liquidCapacityPct * 100).toFixed(1)}%</span>
                  <span>Outflow: {(active.redemptionDemandPct * 100).toFixed(0)}%</span>
                </div>
                <div className="flex items-center gap-1">
                  <span>
                    Illiquidity drift: {active.baselineIlliquidityScore.toFixed(1)}% →{' '}
                    <strong>{active.postRedemptionIlliquidityScore.toFixed(1)}%</strong> (Cap{' '}
                    {mandate.maxIlliquidityCap}%)
                  </span>
                  <TermInfoIcon termId="illiquidity-drift" />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Sleeve Impact */}
        <div className="lg:col-span-7 p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Impact by Sleeve ({active.regime.shortName})
            </span>
            <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
              Weighted P&amp;L
            </span>
          </div>
          <div className="space-y-2">
            {active.sleeveImpacts.map((item) => {
              const widthPct = Math.min(
                100,
                (Math.abs(item.portfolioContribution) / maxAbsContribution) * 100
              );
              const pos = item.portfolioContribution >= 0;
              return (
                <div key={item.sleeve.id} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <div className="col-span-4 flex items-center gap-1.5 truncate">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.sleeve.color }}
                    />
                    <span className="text-[var(--text-primary)] truncate">
                      {item.sleeve.shortName}
                    </span>
                    <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                      {(item.weight * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="col-span-5 flex items-center gap-1">
                    <div className="w-1/2 flex justify-end">
                      {!pos && (
                        <div
                          className="h-2.5 rounded-l transition-all duration-200"
                          style={{ width: `${widthPct}%`, backgroundColor: 'var(--danger)' }}
                        />
                      )}
                    </div>
                    <div className="w-[1px] h-3.5 bg-[var(--border-strong)]" />
                    <div className="w-1/2 flex justify-start">
                      {pos && (
                        <div
                          className="h-2.5 rounded-r transition-all duration-200"
                          style={{ width: `${widthPct}%`, backgroundColor: 'var(--positive)' }}
                        />
                      )}
                    </div>
                  </div>
                  <div className="col-span-3 text-right font-mono-num text-[11px]">
                    <span className="text-[var(--text-muted)] mr-1.5">
                      {item.totalSleeveReturn >= 0 ? '+' : ''}
                      {(item.totalSleeveReturn * 100).toFixed(0)}%
                    </span>
                    <span
                      className="font-semibold"
                      style={{ color: pos ? 'var(--positive)' : 'var(--danger)' }}
                    >
                      {pos ? '+' : ''}
                      {(item.portfolioContribution * 100).toFixed(2)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
