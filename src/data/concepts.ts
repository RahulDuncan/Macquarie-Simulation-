import { ClientMandate, INITIAL_AUM_MILLIONS } from './assetUniverse';

export type ConceptId =
  | 'illiquidity-premium'
  | 'inflation-pass-through'
  | 'floating-rate-duration'
  | 'mctr'
  | 'denominator-effect'
  | 'cvar-95';

export interface LiveConceptContext {
  expectedReturn: number;
  volatility: number;
  sharpe: number;
  cashYield: number;
  illiquidityScore: number;
  inflationBeta: number;
  duration: number;
  privateCreditWeight: number;
  fixedIncomeWeight: number;
  realAssetsWeight: number;
  topMctrSleeveName: string;
  topMctrPct: number;
  topMctrWeightPct: number;
  var95Pct: number;
  cvar95Pct: number;
  liquidityFreezePostIlliq: number;
  liquidityFreezeFireSaleDragPct: number;
  mandate: ClientMandate;
}

export interface ConceptDefinition {
  id: ConceptId;
  label: string;
  shortLabel: string;
  category: 'Liquidity' | 'Macro & Rates' | 'Risk Engineering';
  definition: string;
  institutionalWhy: string;
  liveFormulaText: (ctx: LiveConceptContext) => string;
}

const pct = (v: number, digits = 1) => `${(v * 100).toFixed(digits)}%`;

export const INSTITUTIONAL_CONCEPTS: Record<ConceptId, ConceptDefinition> = {
  'illiquidity-premium': {
    id: 'illiquidity-premium',
    label: 'Illiquidity Premium',
    shortLabel: 'Illiquidity Premium',
    category: 'Liquidity',
    definition:
      'The incremental return and cash-yield spread earned by locking up capital in private infrastructure, direct lending, and real estate instead of daily-traded public markets.',
    institutionalWhy:
      'Long-horizon investors (pensions, sovereign funds) harvest this structural spread to lift Sharpe ratios—provided they stay below their redemption-driven illiquidity ceiling.',
    liveFormulaText: (ctx) =>
      `Your portfolio carries a ${ctx.illiquidityScore.toFixed(1)}% Illiquidity Score against the ${ctx.mandate.shortName} cap of ${ctx.mandate.maxIlliquidityCap}% (${
        ctx.illiquidityScore <= ctx.mandate.maxIlliquidityCap
          ? `${(ctx.mandate.maxIlliquidityCap - ctx.illiquidityScore).toFixed(1)} pts of headroom`
          : `BREACHED by ${(ctx.illiquidityScore - ctx.mandate.maxIlliquidityCap).toFixed(1)} pts`
      }), generating ${pct(ctx.cashYield)} cash yield and a ${ctx.sharpe.toFixed(2)} Sharpe ratio.`,
  },
  'inflation-pass-through': {
    id: 'inflation-pass-through',
    label: 'Inflation Pass-Through',
    shortLabel: 'Inflation Pass-Through',
    category: 'Macro & Rates',
    definition:
      'Contractual or regulatory mechanisms—such as CPI-linked toll-road concessions, regulated utility rate bases, and short-lease logistics warehouses—that automatically adjust revenues upward when inflation spikes.',
    institutionalWhy:
      'Unlike nominal fixed-rate bonds (which lose purchasing power when CPI jumps), real assets with high inflation beta preserve real cash flows during stagflation regimes.',
    liveFormulaText: (ctx) =>
      `With ${pct(ctx.realAssetsWeight, 0)} allocated to Real Assets, your portfolio Inflation Beta is ${ctx.inflationBeta.toFixed(2)} (mandate target ≥ ${ctx.mandate.minInflationBeta.toFixed(2)}). A +450 bps CPI shock passes through strongly when Inflation Beta exceeds 0.50.`,
  },
  'floating-rate-duration': {
    id: 'floating-rate-duration',
    label: 'Floating-Rate Duration Hedge',
    shortLabel: 'Floating-Rate Hedge',
    category: 'Macro & Rates',
    definition:
      'Using floating-rate senior private credit (where coupons reset every 90 days with SOFR/central bank rates) to keep effective portfolio interest-rate duration low while earning high current income.',
    institutionalWhy:
      'During aggressive central-bank rate hikes (+300 bps), long-duration fixed income suffers steep mark-to-market losses, whereas floating-rate private credit sees its cash yield rise.',
    liveFormulaText: (ctx) =>
      `Your portfolio's effective duration is ${ctx.duration.toFixed(2)} yrs, balancing ${pct(ctx.privateCreditWeight, 0)} Private Credit (0.4 yr duration, 8.4% floating yield) against ${pct(ctx.fixedIncomeWeight, 0)} Fixed Income (6.5 yr duration).`,
  },
  mctr: {
    id: 'mctr',
    label: 'Marginal Contribution to Risk (MCTR)',
    shortLabel: 'MCTR Risk Share',
    category: 'Risk Engineering',
    definition:
      'The exact partial derivative of portfolio volatility with respect to a sleeve’s weight (MCTR_i = (Σw)_i / σ_p). Multiplying weight by MCTR gives each sleeve’s true Percentage Contribution to Risk (PCR), summing to 100%.',
    institutionalWhy:
      'A classic institutional pitfall is a "60/40" portfolio where equities are 60% of dollars but >85% of total risk. MCTR exposes hidden volatility concentration.',
    liveFormulaText: (ctx) =>
      `Your #1 risk driver right now is ${ctx.topMctrSleeveName}: it represents ${ctx.topMctrWeightPct.toFixed(1)}% of capital weight, yet drives ${ctx.topMctrPct.toFixed(1)}% of total portfolio volatility (${pct(ctx.volatility)}).`,
  },
  'denominator-effect': {
    id: 'denominator-effect',
    label: 'Denominator Effect',
    shortLabel: 'Denominator Effect',
    category: 'Liquidity',
    definition:
      'When public markets sell off sharply or liquid assets are sold to meet redemptions, the total portfolio value (the denominator) shrinks while slow-repricing private assets stay flat—causing illiquid weights to spike involuntarily above mandate limits.',
    institutionalWhy:
      'Open-ended wealth funds and insurers monitor post-redemption illiquidity drift carefully so a crisis never forces them to gate investors or dump infrastructure on the secondary market.',
    liveFormulaText: (ctx) =>
      `In the 2008 Liquidity Freeze stress test (25% outflow wave), draining liquid reserves causes your effective Illiquidity Score to jump from ${ctx.illiquidityScore.toFixed(1)}% → ${ctx.liquidityFreezePostIlliq.toFixed(1)}%${
        ctx.liquidityFreezeFireSaleDragPct > 0.0001
          ? `, triggering a -${pct(ctx.liquidityFreezeFireSaleDragPct)} forced secondary fire-sale drag.`
          : ' with zero forced fire-sale losses.'
      }`,
  },
  'cvar-95': {
    id: 'cvar-95',
    label: '95% Conditional VaR (CVaR)',
    shortLabel: '95% CVaR',
    category: 'Risk Engineering',
    definition:
      'Also known as Expected Shortfall, 95% CVaR measures the average loss across the worst 5% of simulated outcomes—capturing extreme tail severity beyond the 95% Value-at-Risk (VaR) threshold.',
    institutionalWhy:
      'Institutional risk committees prefer CVaR over VaR because VaR ignores how deep losses go once the 95% barrier breaks, whereas CVaR directly sizes capital buffers for tail events.',
    liveFormulaText: (ctx) =>
      `On a $${INITIAL_AUM_MILLIONS}M mandate, your 1-Year 95% VaR is -${pct(ctx.var95Pct)} (-$${(ctx.var95Pct * INITIAL_AUM_MILLIONS).toFixed(1)}M), while your 95% CVaR (average of the worst 5% paths) is -${pct(ctx.cvar95Pct)} (-$${(ctx.cvar95Pct * INITIAL_AUM_MILLIONS).toFixed(1)}M).`,
  },
};

export const CONCEPT_LIST: ConceptDefinition[] = Object.values(INSTITUTIONAL_CONCEPTS);
