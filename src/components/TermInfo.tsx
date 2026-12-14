import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { BookOpen, Info, Sparkles, X } from 'lucide-react';
import { ConceptId } from '../data/concepts';
import { FINANCIAL_TERMS, FinancialTermId } from '../data/financialTerms';

interface TermInfoContextValue {
  openTerm: (id: FinancialTermId) => void;
}

const TermInfoContext = createContext<TermInfoContextValue | null>(null);

interface TermInfoProviderProps {
  children: React.ReactNode;
  onOpenConcept?: (id: ConceptId) => void;
}

export const TermInfoProvider: React.FC<TermInfoProviderProps> = ({
  children,
  onOpenConcept,
}) => {
  const [activeTermId, setActiveTermId] = useState<FinancialTermId | null>(null);

  const openTerm = useCallback((id: FinancialTermId) => {
    setActiveTermId(id);
  }, []);

  const closeTerm = useCallback(() => {
    setActiveTermId(null);
  }, []);

  useEffect(() => {
    if (!activeTermId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveTermId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTermId]);

  const activeTerm = activeTermId ? FINANCIAL_TERMS[activeTermId] : null;

  return (
    <TermInfoContext.Provider value={{ openTerm }}>
      {children}
      {activeTerm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={closeTerm}
          role="dialog"
          aria-modal="true"
          aria-labelledby="term-info-title"
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[var(--bg-card)] border border-[var(--border-strong)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-1.5 rounded-lg bg-[var(--info-soft)] border border-[var(--info-border)] shrink-0">
                  <Info className="w-4 h-4 text-[var(--info)]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[var(--info)]">
                    {activeTerm.category}
                  </div>
                  <h3
                    id="term-info-title"
                    className="text-base font-semibold text-[var(--text-primary)] truncate"
                  >
                    {activeTerm.term}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={closeTerm}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer shrink-0"
                aria-label="Close term explanation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  What it means
                </div>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  {activeTerm.meaning}
                </p>
              </div>

              <div className="space-y-1">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  Why it matters in asset management
                </div>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {activeTerm.assetManagementWhy}
                </p>
              </div>

              {activeTerm.inThisLab && (
                <div
                  className="p-3 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent-border)',
                  }}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] mb-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    In Macquarie Atlas
                  </div>
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                    {activeTerm.inThisLab}
                  </p>
                </div>
              )}

              {activeTerm.relatedConceptId && onOpenConcept && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const conceptId = activeTerm.relatedConceptId!;
                      closeTerm();
                      onOpenConcept(conceptId);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent-soft)] hover:opacity-85 border border-[var(--accent-border)] text-xs font-medium text-[var(--accent-text)] transition-opacity cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    See live portfolio math in Glossary
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </TermInfoContext.Provider>
  );
};

interface TermInfoIconProps {
  termId: FinancialTermId;
  className?: string;
  size?: 'xs' | 'sm';
}

export const TermInfoIcon: React.FC<TermInfoIconProps> = ({
  termId,
  className = '',
  size = 'xs',
}) => {
  const ctx = useContext(TermInfoContext);
  const def = FINANCIAL_TERMS[termId];
  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-3 h-3';

  const handleActivate = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    e.preventDefault();
    ctx?.openTerm(termId);
  };

  return (
    <span
      role="button"
      tabIndex={0}
      onClick={handleActivate}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          handleActivate(e);
        }
      }}
      title={`What is ${def.term}? Click for explanation`}
      aria-label={`Explain ${def.term}`}
      className={`inline-flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--accent-soft)] p-0.5 transition-colors cursor-pointer align-middle shrink-0 ${className}`}
    >
      <Info className={iconSize} />
    </span>
  );
};
