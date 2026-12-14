export type LiquidityTier = 'Instant Liquid' | 'Liquid' | 'Semi-Illiquid' | 'Illiquid';

export type SleeveId =
  | 'core-infra'
  | 'green-energy'
  | 'digital-infra'
  | 'private-credit'
  | 'public-equities'
  | 'fixed-income'
  | 'logistics-re'
  | 'cash-reserve';

export interface AssetSleeve {
  id: SleeveId;
  index: number;
  name: string;
  shortName: string;
  ticker: string;
  category: 'Real Assets' | 'Private Markets' | 'Public Markets' | 'Liquidity';
  description: string;
  expectedReturn: number; // decimal, e.g. 0.082
  cashYield: number; // decimal, e.g. 0.048
  capitalAppreciation: number; // expectedReturn - cashYield
  volatility: number; // annualized decimal, e.g. 0.085
  illiquidityScore: number; // 0 (instant liquid) to 100 (deeply illiquid)
  inflationBeta: number; // sensitivity to unexpected inflation (-0.5 to 1.0)
  duration: number; // effective interest rate duration in years
  liquidityTier: LiquidityTier;
  liquidatableShareInCrisis: number; // fraction redeemable within 90 days without fire-sale
  fireSaleHaircut: number; // secondary market discount if forced to sell during a freeze
  color: string;
}

export type MandateId =
  | 'superannuation'
  | 'sovereign-wealth'
  | 'insurance-ga'
  | 'semi-liquid-wealth';

export interface ClientMandate {
  id: MandateId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  targetReturn: number; // min annualized expected return (decimal)
  maxVolatility: number; // max annualized volatility (decimal)
  maxIlliquidityCap: number; // max weighted illiquidity score (0-100)
  minCashYield: number; // min annualized cash yield (decimal)
  minInflationBeta: number; // min portfolio inflation beta
  redemptionShockPct: number; // stressed quarterly outflow + capital call demand (decimal)
  benchmarkWeights: number[]; // length 8, sums to 1
  accentColor: string;
}

export type RegimeId =
  | 'stagflation'
  | 'rate-hike'
  | 'ai-electrification'
  | 'liquidity-freeze';

export interface StressRegimeDefinition {
  id: RegimeId;
  name: string;
  shortName: string;
  subtitle: string;
  description: string;
  macroIndicators: { label: string; value: string }[];
  // 1-year total shock return per sleeve (price shock + income component)
  priceShocks: number[];
  incomeMultipliers: number[]; // multiplier on baseline cash yield during regime
  isLiquidityCrisis: boolean;
  redemptionDemandPct: number; // portfolio % outflow demand in this regime
  accentColor: string;
}

export const RISK_FREE_RATE = 0.0425; // 4.25% T-Bill baseline
export const INITIAL_AUM_MILLIONS = 100; // $100M institutional portfolio reference

export const ASSET_SLEEVES: AssetSleeve[] = [
  {
    id: 'core-infra',
    index: 0,
    name: 'Core Global Infrastructure',
    shortName: 'Core Infra',
    ticker: 'CINF',
    category: 'Real Assets',
    description:
      'Regulated utilities, toll roads, airports & ports — CPI-linked concession revenues, low equity beta, semi-illiquid.',
    expectedReturn: 0.082,
    cashYield: 0.048,
    capitalAppreciation: 0.034,
    volatility: 0.085,
    illiquidityScore: 65,
    inflationBeta: 0.85,
    duration: 4.2,
    liquidityTier: 'Semi-Illiquid',
    liquidatableShareInCrisis: 0.15,
    fireSaleHaircut: 0.22,
    color: '#00D4C5',
  },
  {
    id: 'green-energy',
    index: 1,
    name: 'Green Energy & Grid Transition',
    shortName: 'Green Energy',
    ticker: 'GRID',
    category: 'Real Assets',
    description:
      'Utility-scale renewables, BESS battery storage & high-voltage transmission — high secular growth, rate & policy sensitive.',
    expectedReturn: 0.104,
    cashYield: 0.032,
    capitalAppreciation: 0.072,
    volatility: 0.145,
    illiquidityScore: 85,
    inflationBeta: 0.65,
    duration: 6.8,
    liquidityTier: 'Illiquid',
    liquidatableShareInCrisis: 0.05,
    fireSaleHaircut: 0.28,
    color: '#22C55E',
  },
  {
    id: 'digital-infra',
    index: 2,
    name: 'Digital Infrastructure (Data Centers & Fiber)',
    shortName: 'Digital Infra',
    ticker: 'DINF',
    category: 'Real Assets',
    description:
      'Hyperscale AI compute campuses, subsea cables & metro fiber — strong secular demand, capex-heavy.',
    expectedReturn: 0.116,
    cashYield: 0.026,
    capitalAppreciation: 0.09,
    volatility: 0.158,
    illiquidityScore: 80,
    inflationBeta: 0.6,
    duration: 5.5,
    liquidityTier: 'Illiquid',
    liquidatableShareInCrisis: 0.08,
    fireSaleHaircut: 0.26,
    color: '#38BDF8',
  },
  {
    id: 'private-credit',
    index: 3,
    name: 'Private Credit & Senior Direct Lending',
    shortName: 'Private Credit',
    ticker: 'PCRD',
    category: 'Private Markets',
    description:
      'First-lien floating-rate senior corporate & infrastructure debt — high contractual cash yield, near-zero rate duration.',
    expectedReturn: 0.091,
    cashYield: 0.084,
    capitalAppreciation: 0.007,
    volatility: 0.072,
    illiquidityScore: 90,
    inflationBeta: 0.55,
    duration: 0.4,
    liquidityTier: 'Illiquid',
    liquidatableShareInCrisis: 0.08,
    fireSaleHaircut: 0.24,
    color: '#F5B041',
  },
  {
    id: 'public-equities',
    index: 4,
    name: 'Global Listed Equities (Public Core)',
    shortName: 'Listed Equities',
    ticker: 'GLEQ',
    category: 'Public Markets',
    description:
      'Liquid developed-market public equities — primary public capital appreciation engine with daily market liquidity.',
    expectedReturn: 0.094,
    cashYield: 0.019,
    capitalAppreciation: 0.075,
    volatility: 0.165,
    illiquidityScore: 5,
    inflationBeta: 0.35,
    duration: 0.0,
    liquidityTier: 'Liquid',
    liquidatableShareInCrisis: 0.95,
    fireSaleHaircut: 0.02,
    color: '#818CF8',
  },
  {
    id: 'fixed-income',
    index: 5,
    name: 'Global Fixed Income (Sovereign & IG Credit)',
    shortName: 'Fixed Income',
    ticker: 'GFIX',
    category: 'Public Markets',
    description:
      'Sovereign bonds and investment-grade corporate credit — liquid duration anchor and recession flight-to-quality hedge.',
    expectedReturn: 0.049,
    cashYield: 0.044,
    capitalAppreciation: 0.005,
    volatility: 0.058,
    illiquidityScore: 10,
    inflationBeta: -0.25,
    duration: 6.5,
    liquidityTier: 'Liquid',
    liquidatableShareInCrisis: 0.92,
    fireSaleHaircut: 0.03,
    color: '#60A5FA',
  },
  {
    id: 'logistics-re',
    index: 6,
    name: 'Core Logistics & Industrial Real Estate',
    shortName: 'Logistics RE',
    ticker: 'LGRE',
    category: 'Real Assets',
    description:
      'Last-mile & supply-chain distribution hubs — strong mark-to-market rent pass-through, cap-rate sensitive.',
    expectedReturn: 0.08,
    cashYield: 0.046,
    capitalAppreciation: 0.034,
    volatility: 0.102,
    illiquidityScore: 70,
    inflationBeta: 0.75,
    duration: 4.5,
    liquidityTier: 'Semi-Illiquid',
    liquidatableShareInCrisis: 0.12,
    fireSaleHaircut: 0.25,
    color: '#F472B6',
  },
  {
    id: 'cash-reserve',
    index: 7,
    name: 'Institutional Cash & Liquidity Reserve',
    shortName: 'Cash Reserve',
    ticker: 'CASH',
    category: 'Liquidity',
    description:
      'Short-dated sovereign T-Bills & repo liquidity — dry powder for unfunded capital calls and investor redemptions.',
    expectedReturn: 0.0425,
    cashYield: 0.0425,
    capitalAppreciation: 0.0,
    volatility: 0.008,
    illiquidityScore: 0,
    inflationBeta: 0.4,
    duration: 0.2,
    liquidityTier: 'Instant Liquid',
    liquidatableShareInCrisis: 1.0,
    fireSaleHaircut: 0.0,
    color: '#94A3B8',
  },
];

// Symmetric, strictly positive-definite 8x8 correlation matrix aligned with ASSET_SLEEVES order
export const CORRELATION_MATRIX: number[][] = [
  // CINF   GRID   DINF   PCRD   GLEQ   GFIX   LGRE   CASH
  [1.0, 0.48, 0.42, 0.28, 0.34, 0.14, 0.46, 0.04], // 0 Core Infra
  [0.48, 1.0, 0.54, 0.26, 0.52, 0.08, 0.38, 0.02], // 1 Green Energy
  [0.42, 0.54, 1.0, 0.32, 0.58, -0.02, 0.44, 0.02], // 2 Digital Infra
  [0.28, 0.26, 0.32, 1.0, 0.38, -0.1, 0.3, 0.12], // 3 Private Credit
  [0.34, 0.52, 0.58, 0.38, 1.0, -0.16, 0.48, -0.04], // 4 Listed Equities
  [0.14, 0.08, -0.02, -0.1, -0.16, 1.0, 0.12, 0.18], // 5 Fixed Income
  [0.46, 0.38, 0.44, 0.3, 0.48, 0.12, 1.0, 0.03], // 6 Logistics RE
  [0.04, 0.02, 0.02, 0.12, -0.04, 0.18, 0.03, 1.0], // 7 Cash Reserve
];

export const CLIENT_MANDATES: ClientMandate[] = [
  {
    id: 'superannuation',
    name: 'Superannuation / Pension Infrastructure Fund',
    shortName: 'Super / Pension',
    tagline: 'CPI+4.0% Inflation-Protected Core Real-Assets Mandate',
    description:
      'Long-dated defined-benefit & superannuation pool targeting steady inflation-linked cash yields with moderate illiquidity tolerance.',
    targetReturn: 0.078,
    maxVolatility: 0.095,
    maxIlliquidityCap: 55,
    minCashYield: 0.042,
    minInflationBeta: 0.48,
    redemptionShockPct: 0.18,
    benchmarkWeights: [0.24, 0.08, 0.1, 0.14, 0.16, 0.12, 0.1, 0.06],
    accentColor: '#00D4C5',
  },
  {
    id: 'sovereign-wealth',
    name: 'Sovereign Wealth Real-Assets Mandate',
    shortName: 'Sovereign Wealth',
    tagline: 'Multi-Decade Compounding & Energy/AI Transition Tilt',
    description:
      'Perpetual sovereign capital with high private-markets tolerance, leaning into AI digital infrastructure and energy transition platforms.',
    targetReturn: 0.092,
    maxVolatility: 0.12,
    maxIlliquidityCap: 75,
    minCashYield: 0.035,
    minInflationBeta: 0.52,
    redemptionShockPct: 0.12,
    benchmarkWeights: [0.18, 0.18, 0.22, 0.12, 0.16, 0.02, 0.09, 0.03],
    accentColor: '#F5B041',
  },
  {
    id: 'insurance-ga',
    name: 'Insurance General Account',
    shortName: 'Insurance GA',
    tagline: 'Capital-Efficient Yield & Strict Drawdown Cap',
    description:
      'ALM-constrained insurer general account prioritizing contractual private credit + IG fixed income yield under a tight volatility ceiling.',
    targetReturn: 0.068,
    maxVolatility: 0.068,
    maxIlliquidityCap: 45,
    minCashYield: 0.05,
    minInflationBeta: 0.3,
    redemptionShockPct: 0.2,
    benchmarkWeights: [0.13, 0.02, 0.02, 0.27, 0.06, 0.34, 0.06, 0.1],
    accentColor: '#38BDF8',
  },
  {
    id: 'semi-liquid-wealth',
    name: 'Open-Ended Semi-Liquid Wealth Fund',
    shortName: 'Semi-Liquid Wealth',
    tagline: 'Strict ≤35% Illiquidity Ceiling for Quarterly Redemptions',
    description:
      'Evergreen private-wealth vehicle balancing real-assets yield with a hard 35% illiquidity cap so quarterly investor redemptions never trigger gating.',
    targetReturn: 0.075,
    maxVolatility: 0.105,
    maxIlliquidityCap: 35,
    minCashYield: 0.038,
    minInflationBeta: 0.38,
    redemptionShockPct: 0.25,
    benchmarkWeights: [0.17, 0.04, 0.05, 0.11, 0.28, 0.18, 0.04, 0.13],
    accentColor: '#A78BFA',
  },
];

export const STRESS_REGIMES: StressRegimeDefinition[] = [
  {
    id: 'stagflation',
    name: 'Stagflation & CPI Surge',
    shortName: 'Stagflation CPI+',
    subtitle: 'Inflation Pass-Through Stress Test',
    description:
      'Sticky +450 bps headline CPI spike paired with stagnant real GDP. Regulated infrastructure, logistics rent escalators, and floating-rate credit cushion losses while nominal bonds and equity multiples compress.',
    macroIndicators: [
      { label: 'CPI Surprise', value: '+450 bps' },
      { label: 'Real GDP', value: '-0.8%' },
      { label: '10Y Real Yield', value: '+140 bps' },
    ],
    // [CINF, GRID, DINF, PCRD, GLEQ, GFIX, LGRE, CASH]
    priceShocks: [0.025, -0.065, -0.045, -0.025, -0.185, -0.145, 0.015, 0.0],
    incomeMultipliers: [1.28, 1.12, 1.1, 1.32, 0.95, 1.0, 1.22, 1.4],
    isLiquidityCrisis: false,
    redemptionDemandPct: 0.08,
    accentColor: '#F59E0B',
  },
  {
    id: 'rate-hike',
    name: 'Aggressive Rate-Hike Shock',
    shortName: 'Rate-Hike +300bp',
    subtitle: 'Duration vs. Floating-Rate Private Credit',
    description:
      'Central banks tighten +300 bps across the curve in 12 months. Long-duration Sovereign/IG bonds and cap-rate-sensitive renewables reprice down, whereas floating-rate Private Credit and Cash see rising coupons.',
    macroIndicators: [
      { label: 'Policy Rate', value: '+300 bps' },
      { label: 'SOFR Reset', value: '+290 bps' },
      { label: 'Cap Rates', value: '+125 bps' },
    ],
    priceShocks: [-0.075, -0.165, -0.115, -0.018, -0.125, -0.175, -0.11, 0.0],
    incomeMultipliers: [1.05, 1.02, 1.05, 1.38, 1.0, 1.04, 1.04, 1.55],
    isLiquidityCrisis: false,
    redemptionDemandPct: 0.1,
    accentColor: '#EF4444',
  },
  {
    id: 'ai-electrification',
    name: 'AI & Electrification Capex Boom',
    shortName: 'AI & Grid Boom',
    subtitle: 'Secular Compute & Power Demand Surge',
    description:
      'Hyperscale AI data-center buildout drives multi-trillion grid modernization and fiber expansion. Digital Infra, Green Energy, and Equities surge while higher growth expectations slightly pressure sovereign bond prices.',
    macroIndicators: [
      { label: 'AI Capex YoY', value: '+42%' },
      { label: 'Grid Power Load', value: '+6.5%/yr' },
      { label: '10Y Nominal', value: '+65 bps' },
    ],
    priceShocks: [0.065, 0.215, 0.285, 0.025, 0.175, -0.038, 0.095, 0.0],
    incomeMultipliers: [1.08, 1.15, 1.18, 1.08, 1.06, 1.0, 1.12, 1.05],
    isLiquidityCrisis: false,
    redemptionDemandPct: 0.0,
    accentColor: '#00D4C5',
  },
  {
    id: 'liquidity-freeze',
    name: '2008-Style Liquidity Freeze & Redemption Run',
    shortName: '2008 Liquidity Freeze',
    subtitle: 'Redemption Coverage & Fire-Sale Haircut Test',
    description:
      'Credit markets seize, equities gap down -32%, and LPs submit simultaneous redemption notices plus unfunded capital calls. Tests whether liquid sleeves cover outflows without fire-selling illiquid infrastructure at deep secondary discounts.',
    macroIndicators: [
      { label: 'IG/HY Spreads', value: '+480 bps' },
      { label: 'Redemption Wave', value: '25% AUM' },
      { label: 'Secondary Haircut', value: '22–28%' },
    ],
    priceShocks: [-0.11, -0.19, -0.18, -0.14, -0.32, 0.055, -0.165, 0.0],
    incomeMultipliers: [0.95, 0.92, 0.94, 0.88, 0.85, 1.02, 0.92, 0.8],
    isLiquidityCrisis: true,
    redemptionDemandPct: 0.25,
    accentColor: '#F43F5E',
  },
];

export function getMandateById(id: MandateId): ClientMandate {
  return CLIENT_MANDATES.find((m) => m.id === id) ?? CLIENT_MANDATES[0];
}
