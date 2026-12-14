import React from 'react';
import { BookOpen, Sparkles, X } from 'lucide-react';
import {
  CONCEPT_LIST,
  ConceptId,
  INSTITUTIONAL_CONCEPTS,
  LiveConceptContext,
} from '../data/concepts';

export const ConceptTag: React.FC<{
  conceptId: ConceptId;
  onOpen: (id: ConceptId) => void;
  compact?: boolean;
}> = ({ conceptId, onOpen, compact = false }) => {
  const def = INSTITUTIONAL_CONCEPTS[conceptId];
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen(conceptId);
      }}
      className={`inline-flex items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)] hover:opacity-85 transition-opacity cursor-pointer ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
      title={`Learn more: ${def.label}`}
    >
      <BookOpen className="w-3 h-3 shrink-0" />
      <span className="font-medium">{def.shortLabel}</span>
    </button>
  );
};

interface ConceptDecoderModalProps {
  activeConceptId: ConceptId | null;
  context: LiveConceptContext;
  onSelectConcept: (id: ConceptId) => void;
  onClose: () => void;
}

export const ConceptDecoderModal: React.FC<ConceptDecoderModalProps> = ({
  activeConceptId,
  context,
  onSelectConcept,
  onClose,
}) => {
  if (!activeConceptId) return null;
  const concept = INSTITUTIONAL_CONCEPTS[activeConceptId];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[var(--bg-card)] border border-[var(--border-strong)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)]">
              <BookOpen className="w-4 h-4 text-[var(--accent-text)]" />
            </div>
            <div>
              <div className="text-[11px] font-medium text-[var(--accent-text)]">
                Portfolio Glossary
              </div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {concept.label}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            aria-label="Close glossary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Concept Pill Strip */}
        <div className="flex flex-wrap gap-1.5 px-5 py-2.5 bg-[var(--bg-app)] border-b border-[var(--border-hairline)]">
          {CONCEPT_LIST.map((item) => {
            const active = item.id === activeConceptId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectConcept(item.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer border ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]'
                    : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-xs font-medium bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
              {concept.category}
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              Mandate: <strong className="text-[var(--text-primary)]">{context.mandate.name}</strong>
            </span>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-semibold text-[var(--text-secondary)]">Definition</div>
            <p className="text-sm text-[var(--text-primary)] leading-relaxed">
              {concept.definition}
            </p>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-semibold text-[var(--text-secondary)]">
              Why it matters in practice
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {concept.institutionalWhy}
            </p>
          </div>

          {/* Live Portfolio Readout */}
          <div
            className="p-3.5 rounded-xl border"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
            }}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              In your current portfolio
            </div>
            <p className="text-xs text-[var(--text-primary)] leading-relaxed font-mono-num">
              {concept.liveFormulaText(context)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
