import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { ConceptId } from '../data/concepts';
import { PortfolioMetrics } from '../engine/MonteCarloEngine';
import { CIODiagnosis } from '../engine/PortfolioSimulator';
import { ConceptTag } from './ConceptDecoderModal';
import { TermInfoIcon } from './TermInfo';

interface CIOMentorPanelProps {
  diagnosis: CIODiagnosis;
  metrics: PortfolioMetrics;
  onApplySuggestion: (weights: number[]) => void;
  onOpenConcept: (id: ConceptId) => void;
}

function gradeStyle(grade: CIODiagnosis['grade']): React.CSSProperties {
  if (grade.startsWith('A')) {
    return {
      backgroundColor: 'var(--positive-soft)',
      color: 'var(--positive)',
      borderColor: 'var(--positive-border)',
    };
  }
  if (grade.startsWith('B')) {
    return {
      backgroundColor: 'var(--accent-soft)',
      color: 'var(--accent-text)',
      borderColor: 'var(--accent-border)',
    };
  }
  if (grade.startsWith('C')) {
    return {
      backgroundColor: 'var(--warning-soft)',
      color: 'var(--warning)',
      borderColor: 'var(--warning-border)',
    };
  }
  return {
    backgroundColor: 'var(--danger-soft)',
    color: 'var(--danger)',
    borderColor: 'var(--danger-border)',
  };
}

function statusColor(status: 'STRONG' | 'SOLID' | 'WATCH' | 'BREACH'): string {
  switch (status) {
    case 'STRONG':
      return 'var(--positive)';
    case 'SOLID':
      return 'var(--accent)';
    case 'WATCH':
      return 'var(--warning)';
    case 'BREACH':
      return 'var(--danger)';
  }
}

export const CIOMentorPanel: React.FC<CIOMentorPanelProps> = ({
  diagnosis,
  metrics,
  onApplySuggestion,
  onOpenConcept,
}) => {
  const [tab, setTab] = useState<'overview' | 'checks'>('overview');

  return (
    <div className="surface-card rounded-xl flex flex-col h-full overflow-hidden">
      {/* Header + Grade */}
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">
            Portfolio Review
          </h2>
          <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
            {diagnosis.headline}
          </p>
        </div>
        <div
          className="shrink-0 px-2.5 py-1 rounded-lg border font-mono-num text-center"
          style={gradeStyle(diagnosis.grade)}
        >
          <div className="text-base font-bold leading-none">{diagnosis.grade}</div>
          <div className="text-[10px] opacity-85 mt-0.5">{diagnosis.overallScore}/100</div>
        </div>
      </div>

      {/* Sub-tabs to keep the sidebar calm and focused */}
      <div className="px-4 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTab('overview')}
          className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            tab === 'overview'
              ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm border border-[var(--border-hairline)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Summary &amp; Notes
        </button>
        <button
          type="button"
          onClick={() => setTab('checks')}
          className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
            tab === 'checks'
              ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm border border-[var(--border-hairline)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span>Checks</span>
          <span
            className="font-mono-num text-[11px] font-semibold"
            style={{ color: metrics.allGuardrailsPassed ? 'var(--positive)' : 'var(--danger)' }}
          >
            {metrics.passedCount}/5
          </span>
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5">
        {tab === 'overview' ? (
          <>
            {/* Suggested Adjustment */}
            <div
              className="p-3.5 rounded-xl border space-y-2.5"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent-border)',
              }}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                {diagnosis.suggestion.title}
              </div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                {diagnosis.suggestion.rationale}
              </p>
              <div className="flex flex-wrap gap-2 text-[11px] font-mono-num text-[var(--text-secondary)]">
                <span>
                  Yield {diagnosis.suggestion.deltaYieldPct >= 0 ? '+' : ''}
                  {diagnosis.suggestion.deltaYieldPct.toFixed(2)}%
                </span>
                <span>·</span>
                <span>
                  Vol {diagnosis.suggestion.deltaVolPct >= 0 ? '+' : ''}
                  {diagnosis.suggestion.deltaVolPct.toFixed(2)}%
                </span>
                <span>·</span>
                <span>Illiq {diagnosis.suggestion.resultingIlliquidityScore.toFixed(1)}%</span>
              </div>
              <button
                type="button"
                onClick={() => onApplySuggestion(diagnosis.suggestion.suggestedWeights)}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors cursor-pointer"
              >
                Apply suggestion
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Key Observations */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                Key Observations
              </div>
              {diagnosis.commentary.map((item, idx) => {
                const isCrit = item.severity === 'critical';
                const isWarn = item.severity === 'warning';
                const isPos = item.severity === 'positive';

                return (
                  <div
                    key={idx}
                    className="p-3 rounded-lg border text-xs leading-relaxed space-y-2"
                    style={{
                      backgroundColor: isCrit
                        ? 'var(--danger-soft)'
                        : isWarn
                        ? 'var(--warning-soft)'
                        : isPos
                        ? 'var(--positive-soft)'
                        : 'var(--bg-subtle)',
                      borderColor: isCrit
                        ? 'var(--danger-border)'
                        : isWarn
                        ? 'var(--warning-border)'
                        : isPos
                        ? 'var(--positive-border)'
                        : 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-start gap-2 text-[var(--text-primary)]">
                      {isCrit && (
                        <AlertCircle
                          className="w-4 h-4 shrink-0 mt-0.5"
                          style={{ color: 'var(--danger)' }}
                        />
                      )}
                      <p>{item.text}</p>
                    </div>
                    <div>
                      <ConceptTag conceptId={item.conceptId} onOpen={onOpenConcept} compact />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <>
            {/* 5 Mandate Guardrails */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1">
                  <span>Mandate Guardrails</span>
                  <TermInfoIcon termId="mandate-guardrails" />
                </span>
                <span
                  className="font-mono-num font-semibold"
                  style={{
                    color: metrics.allGuardrailsPassed ? 'var(--positive)' : 'var(--danger)',
                  }}
                >
                  {metrics.passedCount}/5 passed
                </span>
              </div>
              <div className="space-y-1.5">
                {metrics.guardrails.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border text-xs"
                    style={{
                      backgroundColor: g.passed ? 'var(--bg-subtle)' : 'var(--danger-soft)',
                      borderColor: g.passed ? 'var(--border-hairline)' : 'var(--danger-border)',
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {g.passed ? (
                        <CheckCircle2
                          className="w-4 h-4 shrink-0"
                          style={{ color: 'var(--positive)' }}
                        />
                      ) : (
                        <XCircle
                          className="w-4 h-4 shrink-0"
                          style={{ color: 'var(--danger)' }}
                        />
                      )}
                      <span className="text-[var(--text-primary)] font-medium truncate">
                        {g.label}
                      </span>
                    </div>
                    <div className="font-mono-num text-right shrink-0 ml-2">
                      <span
                        className="font-semibold"
                        style={{ color: g.passed ? 'var(--text-primary)' : 'var(--danger)' }}
                      >
                        {g.formattedActual}
                      </span>
                      <span className="text-[var(--text-muted)] ml-1.5 text-[11px]">
                        {g.formattedTarget}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 4 Health Pillars */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                Portfolio Health
              </div>
              <div className="grid grid-cols-2 gap-2">
                {diagnosis.pillars.map((pillar) => {
                  const col = statusColor(pillar.status);
                  return (
                    <button
                      key={pillar.label}
                      type="button"
                      onClick={() => onOpenConcept(pillar.conceptId)}
                      className="text-left p-2.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--text-secondary)] font-medium">
                          {pillar.label}
                        </span>
                        <span className="font-mono-num font-semibold" style={{ color: col }}>
                          {pillar.status}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden my-1.5">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pillar.score}%`, backgroundColor: col }}
                        />
                      </div>
                      <div className="text-[11px] font-mono-num text-[var(--text-primary)] truncate">
                        {pillar.summary}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenConcept('illiquidity-premium')}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              Open full glossary
            </button>
          </>
        )}
      </div>
    </div>
  );
};
