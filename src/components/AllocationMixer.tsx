import React from 'react';
import { Lock, RotateCcw, ShieldCheck, Sparkles, Unlock } from 'lucide-react';
import { ASSET_SLEEVES, ClientMandate } from '../data/assetUniverse';
import { MCTRAnalysis } from '../engine/PortfolioSimulator';
import { TermInfoIcon } from './TermInfo';

interface AllocationMixerProps {
  weights: number[];
  locked: boolean[];
  mandate: ClientMandate;
  mctr: MCTRAnalysis;
  illiquidityScore: number;
  onWeightChange: (index: number, nextWeight: number) => void;
  onToggleLock: (index: number) => void;
  onApplyPreset: (preset: 'benchmark' | 'max-sharpe' | 'min-var' | 'equal') => void;
}

export const AllocationMixer: React.FC<AllocationMixerProps> = ({
  weights,
  locked,
  mandate,
  mctr,
  illiquidityScore,
  onWeightChange,
  onToggleLock,
  onApplyPreset,
}) => {
  const illiqPctOfCap = Math.min(130, (illiquidityScore / mandate.maxIlliquidityCap) * 100);
  const illiqBreached = illiquidityScore - 0.05 > mandate.maxIlliquidityCap;

  const liquidWeight = weights[4] + weights[5] + weights[7];
  const privateRealWeight = 1 - liquidWeight;

  return (
    <div className="surface-card rounded-xl flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Asset Allocation
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Auto-balances to 100% · Lock to pin
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
            {(weights.reduce((a, b) => a + b, 0) * 100).toFixed(0)}%
          </span>
        </div>

        {/* Presets */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onApplyPreset('max-sharpe')}
            className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-soft)] hover:opacity-90 text-[var(--accent-text)] border border-[var(--accent-border)] transition-opacity cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Max Sharpe
            <TermInfoIcon termId="max-sharpe" />
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset('min-var')}
            className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
            Min Risk
            <TermInfoIcon termId="min-risk" />
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset('benchmark')}
            className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Benchmark
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset('equal')}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
          >
            Equal 12.5%
          </button>
        </div>
      </div>

      {/* Illiquidity Budget Meter */}
      <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)]">
            Illiquidity
            <TermInfoIcon termId="illiquidity-score" />
          </span>
          <span
            className="font-mono-num font-semibold"
            style={{ color: illiqBreached ? 'var(--danger)' : 'var(--text-primary)' }}
          >
            {illiquidityScore.toFixed(1)}% / {mandate.maxIlliquidityCap}% cap
          </span>
        </div>
        <div className="relative h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-200"
            style={{
              width: `${Math.min(100, illiqPctOfCap)}%`,
              backgroundColor: illiqBreached ? 'var(--danger)' : 'var(--accent)',
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono-num text-[var(--text-muted)] mt-1.5">
          <span>Liquid {(liquidWeight * 100).toFixed(0)}%</span>
          <span>Private &amp; Real {(privateRealWeight * 100).toFixed(0)}%</span>
        </div>
      </div>

      {/* 8 Sleeve Sliders */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {ASSET_SLEEVES.map((sleeve, idx) => {
          const weightPct = weights[idx] * 100;
          const mctrEntry = mctr.sleeves[idx];
          const isLocked = locked[idx];
          const highRiskShare = mctrEntry.pctContributionToRisk > 35;

          return (
            <div
              key={sleeve.id}
              className="p-2.5 rounded-lg border transition-colors"
              style={{
                backgroundColor: isLocked ? 'var(--warning-soft)' : 'var(--bg-subtle)',
                borderColor: isLocked ? 'var(--warning-border)' : 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: sleeve.color }}
                  />
                  <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {sleeve.shortName}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono-num text-xs font-semibold text-[var(--text-primary)] w-11 text-right">
                    {weightPct.toFixed(1)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleLock(idx)}
                    className="p-1 rounded transition-colors cursor-pointer"
                    style={{
                      color: isLocked ? 'var(--warning)' : 'var(--text-muted)',
                    }}
                    title={isLocked ? 'Unlock weight' : 'Lock weight'}
                    aria-label={`Toggle lock for ${sleeve.shortName}`}
                  >
                    {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={65}
                step={0.5}
                value={Number(weightPct.toFixed(1))}
                disabled={isLocked}
                onChange={(e) => onWeightChange(idx, parseFloat(e.target.value) / 100)}
                className="atlas-slider w-full"
                aria-label={`${sleeve.name} allocation percentage`}
              />

              <div className="flex items-center justify-between text-[11px] font-mono-num text-[var(--text-muted)] mt-1">
                <span>
                  Ret {(sleeve.expectedReturn * 100).toFixed(1)}% · Yld{' '}
                  {(sleeve.cashYield * 100).toFixed(1)}%
                </span>
                <span
                  style={{
                    color: highRiskShare ? 'var(--danger)' : 'var(--text-secondary)',
                    fontWeight: highRiskShare ? 600 : 400,
                  }}
                >
                  Risk {mctrEntry.pctContributionToRisk.toFixed(0)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
