import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Briefcase,
  Compass,
  Layers,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  Target,
  User,
} from 'lucide-react';
import { CLIENT_MANDATES, MandateId } from '../data/assetUniverse';
import type { ThemeMode } from '../App';
import { TermInfoIcon } from './TermInfo';

export interface LoginSession {
  analystName: string;
  role: string;
  startingMandateId: MandateId;
}

interface LoginScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLogin: (session: LoginSession) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  theme,
  onToggleTheme,
  onLogin,
}) => {
  const [analystName, setAnalystName] = useState('');
  const [passcode, setPasscode] = useState('');
  const [selectedMandate, setSelectedMandate] = useState<MandateId>('superannuation');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = analystName.trim();
    if (!trimmed) {
      setError('Enter an analyst name or use Quick Demo Access below.');
      return;
    }
    setError(null);
    onLogin({
      analystName: trimmed,
      role: 'Portfolio Strategist',
      startingMandateId: selectedMandate,
    });
  };

  const handleDemoAccess = () => {
    setError(null);
    onLogin({
      analystName: 'Demo Analyst',
      role: 'Guest Desk',
      startingMandateId: selectedMandate,
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Top Navigation */}
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-card)]">
        <div className="max-w-6xl mx-auto px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center font-bold text-sm tracking-tight shadow-sm">
              M
            </div>
            <div>
              <span className="text-sm font-semibold text-[var(--text-primary)] block leading-tight">
                Macquarie Atlas
              </span>
              <span className="text-xs text-[var(--text-muted)] block">
                Real Assets Portfolio Lab
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            aria-label="Toggle color theme"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Front Page Content */}
      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Product Overview */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] text-xs font-medium">
              <Compass className="w-3.5 h-3.5" />
              Institutional Multi-Asset Simulation Desk
            </div>

            <div className="space-y-2.5">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] leading-tight">
                Construct resilient real-asset portfolios under live mandate guardrails.
              </h1>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                An interactive portfolio engineering lab where you allocate capital across 8
                infrastructure, private credit, real estate, and liquid sleeves while testing
                real-world risk, yield, and liquidity trade-offs.
              </p>
            </div>

            {/* What You Can Do / Why It's Important / Asset Management Connection */}
            <div className="grid grid-cols-1 gap-2.5">
              <div className="p-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] shadow-xs flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0 mt-0.5">
                  <Layers className="w-4 h-4" />
                </div>
                <div className="space-y-0.5 text-xs">
                  <div className="font-semibold text-[var(--text-primary)]">What you can do</div>
                  <p className="text-[var(--text-secondary)] leading-relaxed">
                    Mix weights across 8 asset sleeves, explore 1,500 portfolios on the 3D{' '}
                    <span className="font-medium text-[var(--text-primary)]">
                      efficient frontier
                    </span>
                    <TermInfoIcon termId="efficient-frontier" className="ml-0.5 mr-1" />, run
                    10-year{' '}
                    <span className="font-medium text-[var(--text-primary)]">Monte Carlo</span>
                    <TermInfoIcon termId="monte-carlo" className="ml-0.5 mr-1" /> wealth paths,
                    and stress-test allocations under historical macro shocks.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] shadow-xs flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0 mt-0.5">
                  <Target className="w-4 h-4" />
                </div>
                <div className="space-y-0.5 text-xs">
                  <div className="font-semibold text-[var(--text-primary)]">
                    Why it&apos;s important
                  </div>
                  <p className="text-[var(--text-secondary)] leading-relaxed">
                    Chasing high returns without{' '}
                    <span className="font-medium text-[var(--text-primary)]">
                      mandate guardrails
                    </span>
                    <TermInfoIcon termId="mandate-guardrails" className="ml-0.5 mr-1" /> can leave
                    a fund exposed to hidden{' '}
                    <span className="font-medium text-[var(--text-primary)]">MCTR</span>
                    <TermInfoIcon termId="mctr" className="ml-0.5 mr-1" /> risk concentration,
                    inflation erosion, or forced{' '}
                    <span className="font-medium text-[var(--text-primary)]">fire-sale</span>
                    <TermInfoIcon termId="fire-sale-drag" className="ml-0.5 mr-1" /> losses during
                    liquidity freezes.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] shadow-xs flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0 mt-0.5">
                  <Briefcase className="w-4 h-4" />
                </div>
                <div className="space-y-0.5 text-xs">
                  <div className="font-semibold text-[var(--text-primary)]">
                    How it relates to asset management
                  </div>
                  <p className="text-[var(--text-secondary)] leading-relaxed">
                    Institutional asset managers—such as Macquarie Asset Management—balance
                    illiquid real assets (infrastructure, private credit, real estate) with liquid
                    reserves to maximize{' '}
                    <span className="font-medium text-[var(--text-primary)]">Sharpe ratio</span>
                    <TermInfoIcon termId="sharpe-ratio" className="ml-0.5 mr-1" /> and cash yield
                    for pensions, insurers, endowments, and sovereign funds.
                  </p>
                </div>
              </div>
            </div>

            {/* Key Lab Capabilities */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] shadow-xs space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
                    <Compass className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    3D Frontier
                  </div>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                  1,500 simulated portfolios plotted by risk, return, yield, and illiquidity.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] shadow-xs space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
                    <Activity className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    Stress Regimes
                  </div>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                  Test stagflation, rate shocks, and liquidity freezes against mandate caps.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] shadow-xs space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
                    <BarChart3 className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    CIO Review
                  </div>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                  Live MCTR risk attribution, Sharpe diagnostics, and one-click rebalancing.
                </p>
              </div>
            </div>
          </div>

          {/* Right: Sign-In Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-strong)] shadow-xl p-6 space-y-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent-text)]">
                  <ShieldCheck className="w-4 h-4" />
                  Desk Access
                </div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Sign in to Portfolio Lab
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Select a client mandate and enter your desk session.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="analyst-name"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Analyst Name or Desk ID
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="analyst-name"
                      type="text"
                      value={analystName}
                      onChange={(e) => {
                        setAnalystName(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="e.g. Alex Morgan"
                      autoComplete="name"
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] focus:border-[var(--accent)] focus:outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="desk-passcode"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Access Passcode <span className="text-[var(--text-muted)]">(optional for demo)</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="desk-passcode"
                      type="password"
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] focus:border-[var(--accent)] focus:outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[var(--text-secondary)]">
                    Starting Client Mandate
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CLIENT_MANDATES.map((m) => {
                      const active = m.id === selectedMandate;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSelectedMandate(m.id)}
                          className={`px-2.5 py-2 rounded-lg text-xs font-medium border text-left flex items-center gap-1.5 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)]'
                              : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: m.accentColor }}
                          />
                          <span className="truncate">{m.shortName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {error && (
                  <div className="px-3 py-2 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger)] text-xs">
                    {error}
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Enter Portfolio Lab</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleDemoAccess}
                    className="w-full py-2 px-4 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    Continue as Demo Analyst
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-card)] py-3 px-5">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <span>Macquarie Atlas · Interactive Real Assets Simulation</span>
          <span>Educational &amp; scenario modeling environment — not investment advice</span>
        </div>
      </footer>
    </div>
  );
};
