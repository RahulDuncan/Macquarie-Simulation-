import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Compass,
  LogOut,
  Moon,
  ShieldAlert,
  Sun,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ASSET_SLEEVES,
  CLIENT_MANDATES,
  getMandateById,
  MandateId,
  RegimeId,
} from './data/assetUniverse';
import { ConceptId, LiveConceptContext } from './data/concepts';
import { normalizeWeights } from './engine/mathUtils';
import { runMonteCarloSimulation } from './engine/MonteCarloEngine';
import { computeFrontierAnalysis } from './engine/FrontierOptimizer';
import {
  computeMCTR,
  computeReturnAttribution,
  generateCIODiagnosis,
  simulateAllRegimes,
} from './engine/PortfolioSimulator';
import { deskSynth } from './audio/DeskSynth';
import { Frontier3DScene, ZAxisMode } from './scene/Frontier3DScene';
import { AllocationMixer } from './components/AllocationMixer';
import { CIOMentorPanel } from './components/CIOMentorPanel';
import { MonteCarloChart } from './components/MonteCarloChart';
import { StressRegimePanel } from './components/StressRegimePanel';
import { AttributionPanel } from './components/AttributionPanel';
import { ConceptDecoderModal } from './components/ConceptDecoderModal';
import { LoginScreen, LoginSession } from './components/LoginScreen';
import { TermInfoIcon, TermInfoProvider } from './components/TermInfo';

type AnalyticsTab = 'montecarlo' | 'stress' | 'attribution';
export type ThemeMode = 'light' | 'dark';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('atlas-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('atlas-theme', theme);
  }, [theme]);

  const [mandateId, setMandateId] = useState<MandateId>('superannuation');
  const mandate = useMemo(() => getMandateById(mandateId), [mandateId]);

  const [session, setSession] = useState<LoginSession | null>(null);

  const [weights, setWeights] = useState<number[]>(() => [...CLIENT_MANDATES[0].benchmarkWeights]);
  const [locked, setLocked] = useState<boolean[]>(() => new Array(ASSET_SLEEVES.length).fill(false));
  const [zAxisMode, setZAxisMode] = useState<ZAxisMode>('yield');
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('montecarlo');
  const [activeRegimeId, setActiveRegimeId] = useState<RegimeId>('liquidity-freeze');
  const [mcSeed, setMcSeed] = useState<number>(202604);
  const [activeConceptId, setActiveConceptId] = useState<ConceptId | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Audio controls
  const [audioEnabled, setAudioEnabled] = useState(false);

  useEffect(() => {
    return () => {
      deskSynth.dispose();
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Quantitative Engines
  const frontier = useMemo(() => computeFrontierAnalysis(mandate, 1500), [mandate]);

  const mcResult = useMemo(
    () => runMonteCarloSimulation(weights, mandate, { paths: 500, years: 10, seed: mcSeed }),
    [weights, mandate, mcSeed]
  );

  const mctr = useMemo(() => computeMCTR(weights), [weights]);
  const attribution = useMemo(() => computeReturnAttribution(weights), [weights]);
  const stressResults = useMemo(() => simulateAllRegimes(weights, mandate), [weights, mandate]);

  const cioDiagnosis = useMemo(
    () =>
      generateCIODiagnosis(
        weights,
        mandate,
        mcResult,
        mctr,
        stressResults,
        frontier.constrainedMaxSharpe.weights
      ),
    [weights, mandate, mcResult, mctr, stressResults, frontier.constrainedMaxSharpe.weights]
  );

  const liveConceptContext = useMemo<LiveConceptContext>(() => {
    const freeze = stressResults.find((r) => r.regime.id === 'liquidity-freeze') ?? stressResults[3];
    const m = mcResult.metrics;
    const realAssetsWeight = weights[0] + weights[1] + weights[2] + weights[6];
    return {
      expectedReturn: m.expectedReturn,
      volatility: m.volatility,
      sharpe: m.sharpe,
      cashYield: m.cashYield,
      illiquidityScore: m.illiquidityScore,
      inflationBeta: m.inflationBeta,
      duration: m.duration,
      privateCreditWeight: weights[3],
      fixedIncomeWeight: weights[5],
      realAssetsWeight,
      topMctrSleeveName: mctr.topRiskContributor.sleeve.name,
      topMctrPct: mctr.topRiskContributor.pctContributionToRisk,
      topMctrWeightPct: mctr.topRiskContributor.weight * 100,
      var95Pct: mcResult.var95Pct,
      cvar95Pct: mcResult.cvar95Pct,
      liquidityFreezePostIlliq: freeze.postRedemptionIlliquidityScore,
      liquidityFreezeFireSaleDragPct: freeze.fireSaleDragPct,
      mandate,
    };
  }, [weights, mcResult, mctr, stressResults, mandate]);

  const handleWeightChange = useCallback(
    (index: number, requestedWeight: number) => {
      setWeights((prev) => {
        const lockedTotal = prev.reduce(
          (acc, w, i) => (i !== index && locked[i] ? acc + w : acc),
          0
        );
        const maxAllowed = Math.max(0, 1 - lockedTotal);
        const clamped = Math.max(0, Math.min(maxAllowed, requestedWeight));

        const unlockedIndices: number[] = [];
        let unlockedCurrentSum = 0;
        for (let i = 0; i < prev.length; i++) {
          if (i !== index && !locked[i]) {
            unlockedIndices.push(i);
            unlockedCurrentSum += prev[i];
          }
        }

        if (unlockedIndices.length === 0) return prev;

        const remainder = Math.max(0, 1 - lockedTotal - clamped);
        const next = [...prev];
        next[index] = clamped;

        if (unlockedCurrentSum > 1e-6) {
          for (const i of unlockedIndices) {
            next[i] = (prev[i] / unlockedCurrentSum) * remainder;
          }
        } else {
          const share = remainder / unlockedIndices.length;
          for (const i of unlockedIndices) {
            next[i] = share;
          }
        }
        return normalizeWeights(next);
      });

      deskSynth.playPortfolioChime(
        mcResult.metrics.sharpe,
        mcResult.metrics.allGuardrailsPassed
      );
    },
    [locked, mcResult.metrics.sharpe, mcResult.metrics.allGuardrailsPassed]
  );

  const handleToggleLock = useCallback((index: number) => {
    setLocked((prev) => {
      const next = [...prev];
      next[index] = !next[index];
      if (next.every(Boolean)) {
        next[index] = false;
      }
      return next;
    });
  }, []);

  const handleMandateChange = useCallback(
    (nextId: MandateId) => {
      const nextMandate = getMandateById(nextId);
      setMandateId(nextId);
      setWeights([...nextMandate.benchmarkWeights]);
      setLocked(new Array(ASSET_SLEEVES.length).fill(false));
      deskSynth.playOptimizeSnap();
      showToast(`Switched to ${nextMandate.shortName} mandate`);
    },
    [showToast]
  );

  const handleApplyWeights = useCallback(
    (nextW: number[], label?: string) => {
      setWeights(normalizeWeights(nextW));
      deskSynth.playOptimizeSnap();
      if (label) showToast(`Applied ${label}`);
    },
    [showToast]
  );

  const handleApplyPreset = useCallback(
    (preset: 'benchmark' | 'max-sharpe' | 'min-var' | 'equal') => {
      setLocked(new Array(ASSET_SLEEVES.length).fill(false));
      if (preset === 'benchmark') {
        handleApplyWeights(mandate.benchmarkWeights, `${mandate.shortName} Benchmark`);
      } else if (preset === 'max-sharpe') {
        handleApplyWeights(
          frontier.constrainedMaxSharpe.weights,
          `Max Sharpe (≤${mandate.maxIlliquidityCap}% Illiquidity)`
        );
      } else if (preset === 'min-var') {
        handleApplyWeights(
          frontier.constrainedMinVar.weights,
          `Min Risk (≤${mandate.maxIlliquidityCap}% Illiquidity)`
        );
      } else {
        handleApplyWeights(
          new Array(ASSET_SLEEVES.length).fill(1 / ASSET_SLEEVES.length),
          'Equal Weight (12.5% each)'
        );
      }
    },
    [mandate, frontier, handleApplyWeights]
  );

  const handleSelectRegime = useCallback(
    (id: RegimeId) => {
      setActiveRegimeId(id);
      const res = stressResults.find((r) => r.regime.id === id);
      if (res) {
        deskSynth.playRegimeSwitch(
          res.totalReturnPct >= 0,
          res.liquidityStatus === 'FIRE-SALE'
        );
      }
    },
    [stressResults]
  );

  const toggleAudio = () => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    deskSynth.setEnabled(next);
  };

  const handleLogin = useCallback(
    (nextSession: LoginSession) => {
      const nextMandate = getMandateById(nextSession.startingMandateId);
      setMandateId(nextSession.startingMandateId);
      setWeights([...nextMandate.benchmarkWeights]);
      setLocked(new Array(ASSET_SLEEVES.length).fill(false));
      setSession(nextSession);
      showToast(`Signed in as ${nextSession.analystName}`);
    },
    [showToast]
  );

  const handleLogout = useCallback(() => {
    setActiveConceptId(null);
    setSession(null);
  }, []);

  if (!session) {
    return (
      <TermInfoProvider>
        <LoginScreen
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          onLogin={handleLogin}
        />
      </TermInfoProvider>
    );
  }

  const m = mcResult.metrics;
  const illiqBreached = m.illiquidityScore > mandate.maxIlliquidityCap + 0.05;

  return (
    <TermInfoProvider onOpenConcept={setActiveConceptId}>
      <div className="min-h-screen flex flex-col bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Clean Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-card)]">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center font-bold text-sm tracking-tight shadow-sm">
              M
            </div>
            <div>
              <h1 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">
                Macquarie Atlas
              </h1>
              <p className="text-xs text-[var(--text-muted)] hidden sm:block">
                Real Assets Portfolio Lab
              </p>
            </div>
          </div>

          {/* 4 Mandate Selector Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            {CLIENT_MANDATES.map((item) => {
              const active = item.id === mandateId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleMandateChange(item.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.accentColor }}
                  />
                  <span>{item.shortName}</span>
                </button>
              );
            })}
          </div>

          {/* Right Utilities */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveConceptId('illiquidity-premium')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] cursor-pointer transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              <span>Glossary</span>
            </button>

            <button
              type="button"
              onClick={toggleAudio}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                audioEnabled
                  ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)]'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              title={audioEnabled ? 'Mute desk audio' : 'Enable subtle desk audio'}
              aria-label="Toggle desk audio"
            >
              {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              className="p-2 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              aria-label="Toggle color theme"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <div className="hidden sm:flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
              <User className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              <span className="font-medium text-[var(--text-primary)] max-w-[120px] truncate">
                {session.analystName}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
                title="Sign out to front page"
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Clean Summary Strip */}
        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
          <div className="max-w-[1800px] mx-auto px-4 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border"
                style={
                  m.allGuardrailsPassed
                    ? {
                        backgroundColor: 'var(--positive-soft)',
                        color: 'var(--positive)',
                        borderColor: 'var(--positive-border)',
                      }
                    : {
                        backgroundColor: 'var(--danger-soft)',
                        color: 'var(--danger)',
                        borderColor: 'var(--danger-border)',
                      }
                }
              >
                {m.allGuardrailsPassed ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5" />
                )}
                {m.allGuardrailsPassed ? 'Compliant' : `Breach (${m.passedCount}/5)`}
              </span>
              <span className="text-xs font-medium text-[var(--text-secondary)] truncate hidden md:inline">
                {mandate.name}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs">
              <div className="flex items-center gap-1">
                <span className="text-[var(--text-muted)]">Exp. Return</span>
                <TermInfoIcon termId="expected-return" />
                <span className="font-mono-num font-semibold text-[var(--text-primary)] ml-0.5">
                  {(m.expectedReturn * 100).toFixed(2)}%
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[var(--text-muted)]">Volatility</span>
                <TermInfoIcon termId="volatility" />
                <span className="font-mono-num font-semibold text-[var(--text-primary)] ml-0.5">
                  {(m.volatility * 100).toFixed(2)}%
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[var(--text-muted)]">Sharpe</span>
                <TermInfoIcon termId="sharpe-ratio" />
                <span className="font-mono-num font-semibold text-[var(--accent-text)] ml-0.5">
                  {m.sharpe.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[var(--text-muted)]">Cash Yield</span>
                <TermInfoIcon termId="cash-yield" />
                <span className="font-mono-num font-semibold text-[var(--text-primary)] ml-0.5">
                  {(m.cashYield * 100).toFixed(2)}%
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[var(--text-muted)]">Illiquidity</span>
                <TermInfoIcon termId="illiquidity-score" />
                <span
                  className="font-mono-num font-semibold ml-0.5"
                  style={{ color: illiqBreached ? 'var(--danger)' : 'var(--text-primary)' }}
                >
                  {m.illiquidityScore.toFixed(1)}%
                </span>
                <span className="font-mono-num text-[var(--text-muted)]">
                  / {mandate.maxIlliquidityCap}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main 3-Column Workspace */}
      <main className="flex-1 max-w-[1800px] w-full mx-auto p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Asset Allocation */}
        <section className="xl:col-span-3 xl:h-[calc(100vh-132px)] xl:sticky xl:top-[112px]">
          <AllocationMixer
            weights={weights}
            locked={locked}
            mandate={mandate}
            mctr={mctr}
            illiquidityScore={m.illiquidityScore}
            onWeightChange={handleWeightChange}
            onToggleLock={handleToggleLock}
            onApplyPreset={handleApplyPreset}
          />
        </section>

        {/* Center: 3D Frontier + Analytics */}
        <section className="xl:col-span-6 flex flex-col gap-4 min-w-0">
          <div className="h-[420px] lg:h-[460px]">
            <Frontier3DScene
              theme={theme}
              frontier={frontier}
              liveMetrics={m}
              mandate={mandate}
              zAxisMode={zAxisMode}
              onZAxisModeChange={setZAxisMode}
              onApplyWeights={handleApplyWeights}
            />
          </div>

          <div className="surface-card rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    {
                      id: 'montecarlo',
                      label: 'Monte Carlo',
                      icon: <Activity className="w-3.5 h-3.5" />,
                    },
                    {
                      id: 'stress',
                      label: 'Stress Tests',
                      icon: <ShieldAlert className="w-3.5 h-3.5" />,
                    },
                    {
                      id: 'attribution',
                      label: 'Risk & Yield',
                      icon: <BarChart3 className="w-3.5 h-3.5" />,
                    },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                        active
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]'
                          : 'bg-transparent text-[var(--text-secondary)] border-transparent hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {tab.icon}
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <span className="hidden sm:inline-flex items-center gap-1 text-xs font-mono-num text-[var(--text-muted)]">
                8×8 Cholesky · RF 4.25%
                <TermInfoIcon termId="cholesky-rf" />
              </span>
            </div>

            {activeTab === 'montecarlo' && (
              <MonteCarloChart
                theme={theme}
                result={mcResult}
                mandate={mandate}
                onReseed={() => setMcSeed((s) => ((s * 1664525 + 1013904223) >>> 0) % 999999)}
                onOpenConcept={setActiveConceptId}
              />
            )}

            {activeTab === 'stress' && (
              <StressRegimePanel
                results={stressResults}
                activeRegimeId={activeRegimeId}
                mandate={mandate}
                onSelectRegime={handleSelectRegime}
                onOpenConcept={setActiveConceptId}
              />
            )}

            {activeTab === 'attribution' && (
              <AttributionPanel
                mctr={mctr}
                attribution={attribution}
                onOpenConcept={setActiveConceptId}
              />
            )}
          </div>
        </section>

        {/* Right: Portfolio Review */}
        <section className="xl:col-span-3 xl:h-[calc(100vh-132px)] xl:sticky xl:top-[112px]">
          <CIOMentorPanel
            diagnosis={cioDiagnosis}
            metrics={m}
            onApplySuggestion={(nextW) =>
              handleApplyWeights(nextW, 'recommended allocation')
            }
            onOpenConcept={setActiveConceptId}
          />
        </section>
      </main>

      <ConceptDecoderModal
        activeConceptId={activeConceptId}
        context={liveConceptContext}
        onSelectConcept={setActiveConceptId}
        onClose={() => setActiveConceptId(null)}
      />

      {toastMessage && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-[var(--bg-card)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium shadow-lg flex items-center gap-2">
          <Compass className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          {toastMessage}
        </div>
      )}
      </div>
    </TermInfoProvider>
  );
}

export default App;
