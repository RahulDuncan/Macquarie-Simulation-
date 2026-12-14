import React from 'react';
import { ConceptId } from '../data/concepts';
import { MCTRAnalysis, ReturnAttributionAnalysis } from '../engine/PortfolioSimulator';
import { ConceptTag } from './ConceptDecoderModal';
import { TermInfoIcon } from './TermInfo';

interface AttributionPanelProps {
  mctr: MCTRAnalysis;
  attribution: ReturnAttributionAnalysis;
  onOpenConcept: (id: ConceptId) => void;
}

export const AttributionPanel: React.FC<AttributionPanelProps> = ({
  mctr,
  attribution,
  onOpenConcept,
}) => {
  const maxBarPct = Math.max(
    35,
    ...mctr.sleeves.map((s) => Math.max(s.weight * 100, s.pctContributionToRisk))
  );

  const maxRetContrib = Math.max(
    0.02,
    ...attribution.sleeves.map((s) => s.totalContribution)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
      {/* Left: MCTR Risk Contribution vs Capital Weight */}
      <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1">
              <span>Risk Contribution (MCTR)</span>
              <TermInfoIcon termId="mctr" />
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Capital weight vs. share of portfolio volatility
            </p>
          </div>
          <ConceptTag conceptId="mctr" onOpen={onOpenConcept} compact />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2 rounded-sm bg-[var(--border-strong)]" />
            Weight
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2 rounded-sm"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            Risk Share
          </span>
          <span className="ml-auto text-[var(--text-secondary)]">
            Top:{' '}
            <strong className="text-[var(--text-primary)]">
              {mctr.topRiskContributor.sleeve.shortName} (
              {mctr.topRiskContributor.pctContributionToRisk.toFixed(0)}%)
            </strong>
          </span>
        </div>

        <div className="space-y-2.5">
          {mctr.sleeves.map((item) => {
            const wPct = item.weight * 100;
            const rPct = Math.max(0, item.pctContributionToRisk);
            const isOverRisked = rPct > wPct + 8;

            return (
              <div key={item.sleeve.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-[var(--text-primary)]">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: item.sleeve.color }}
                    />
                    {item.sleeve.shortName}
                  </span>
                  <span className="font-mono-num text-[11px]">
                    <span className="text-[var(--text-muted)]">W {wPct.toFixed(1)}%</span>
                    <span className="mx-1.5 text-[var(--border-strong)]">|</span>
                    <span
                      className="font-semibold"
                      style={{ color: isOverRisked ? 'var(--danger)' : 'var(--accent-text)' }}
                    >
                      Risk {rPct.toFixed(1)}%
                    </span>
                  </span>
                </div>
                <div className="space-y-[3px]">
                  <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${(wPct / maxBarPct) * 100}%`,
                        backgroundColor: 'var(--border-strong)',
                      }}
                    />
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${(rPct / maxBarPct) * 100}%`,
                        backgroundColor: isOverRisked ? 'var(--danger)' : 'var(--accent)',
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Income vs Capital Appreciation */}
      <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1">
              <span>Income vs. Growth Attribution</span>
              <TermInfoIcon termId="capital-appreciation" />
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Cash yield vs. capital appreciation
            </p>
          </div>
          <div className="text-right font-mono-num">
            <div className="text-sm font-bold text-[var(--text-primary)]">
              {(attribution.totalExpectedReturn * 100).toFixed(2)}%
            </div>
            <div className="text-[11px] text-[var(--accent-text)]">
              {attribution.incomeSharePct.toFixed(0)}% from yield
            </div>
          </div>
        </div>

        {/* Portfolio-wide split bar */}
        <div className="space-y-1.5">
          <div className="h-2.5 rounded-full overflow-hidden flex bg-[var(--bg-elevated)]">
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${attribution.incomeSharePct}%`,
                backgroundColor: 'var(--accent)',
              }}
              title={`Cash Yield: ${(attribution.totalCashYield * 100).toFixed(2)}%`}
            />
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${attribution.appreciationSharePct}%`,
                backgroundColor: 'var(--warning)',
              }}
              title={`Capital Appreciation: ${(attribution.totalCapitalAppreciation * 100).toFixed(2)}%`}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono-num">
            <span style={{ color: 'var(--accent-text)' }}>
              ● Yield +{(attribution.totalCashYield * 100).toFixed(2)}% (
              {attribution.incomeSharePct.toFixed(0)}%)
            </span>
            <span style={{ color: 'var(--warning)' }}>
              ● Growth +{(attribution.totalCapitalAppreciation * 100).toFixed(2)}% (
              {attribution.appreciationSharePct.toFixed(0)}%)
            </span>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          {attribution.sleeves.map((item) => {
            const yieldW = (item.cashYieldContribution / maxRetContrib) * 100;
            const growthW = (item.capitalAppreciationContribution / maxRetContrib) * 100;
            return (
              <div key={item.sleeve.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-primary)]">{item.sleeve.shortName}</span>
                  <span className="font-mono-num text-[11px]">
                    <span style={{ color: 'var(--accent-text)' }}>
                      +{(item.cashYieldContribution * 100).toFixed(2)}%
                    </span>
                    <span className="text-[var(--text-muted)] mx-1">+</span>
                    <span style={{ color: 'var(--warning)' }}>
                      {(item.capitalAppreciationContribution * 100).toFixed(2)}%
                    </span>
                    <span className="text-[var(--text-secondary)] ml-1.5 font-semibold">
                      = {(item.totalContribution * 100).toFixed(2)}%
                    </span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden flex">
                  <div
                    className="h-full transition-all duration-200"
                    style={{ width: `${yieldW}%`, backgroundColor: 'var(--accent)' }}
                  />
                  <div
                    className="h-full transition-all duration-200"
                    style={{ width: `${growthW}%`, backgroundColor: 'var(--warning)' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
