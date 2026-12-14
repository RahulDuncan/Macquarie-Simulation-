import {
  ASSET_SLEEVES,
  ClientMandate,
  CORRELATION_MATRIX,
  INITIAL_AUM_MILLIONS,
  RISK_FREE_RATE,
} from '../data/assetUniverse';
import {
  buildCovarianceMatrix,
  choleskyDecompose,
  createGaussianRng,
  dot,
  normalizeWeights,
  percentile,
  quadForm,
} from './mathUtils';

export interface MandateGuardrailCheck {
  id: 'return' | 'volatility' | 'illiquidity' | 'yield' | 'inflation';
  label: string;
  actual: number;
  target: number;
  direction: 'min' | 'max';
  passed: boolean;
  formattedActual: string;
  formattedTarget: string;
  deltaLabel: string;
}

export interface PortfolioMetrics {
  weights: number[];
  expectedReturn: number;
  volatility: number;
  sharpe: number;
  cashYield: number;
  capitalAppreciation: number;
  illiquidityScore: number; // 0-100
  inflationBeta: number;
  duration: number;
  guardrails: MandateGuardrailCheck[];
  passedCount: number;
  allGuardrailsPassed: boolean;
}

export interface YearlyWealthConePoint {
  year: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  targetWealth: number;
}

export interface MonteCarloResult {
  seed: number;
  paths: number;
  years: number;
  initialAumM: number;
  metrics: PortfolioMetrics;
  yearlyCones: YearlyWealthConePoint[];
  samplePaths: number[][]; // subset of trajectories for visual fan rendering
  // 1-Year 95% tail risk (positive numbers representing loss magnitude; 0 if P5 return > 0)
  var95Pct: number;
  cvar95Pct: number;
  var95DollarM: number;
  cvar95DollarM: number;
  // Raw 1-Year P5 return and worst-5% average return (signed)
  year1ReturnP5: number;
  year1ReturnTailAvg: number;
  // 10-Year outcomes
  terminalP10M: number;
  terminalP50M: number;
  terminalP90M: number;
  medianCagr: number;
  mandatePassProbability: number; // 0-100% of paths achieving CAGR >= mandate.targetReturn
  portfolioIlliquidityScore: number; // 0-100
}

export const COVARIANCE_MATRIX = buildCovarianceMatrix(ASSET_SLEEVES, CORRELATION_MATRIX);
export const CHOLESKY_L = choleskyDecompose(COVARIANCE_MATRIX);

export function evaluatePortfolioMetrics(
  rawWeights: number[],
  mandate: ClientMandate
): PortfolioMetrics {
  const weights = normalizeWeights(rawWeights);
  const expectedReturn = dot(
    weights,
    ASSET_SLEEVES.map((s) => s.expectedReturn)
  );
  const cashYield = dot(
    weights,
    ASSET_SLEEVES.map((s) => s.cashYield)
  );
  const capitalAppreciation = expectedReturn - cashYield;
  const variance = Math.max(1e-10, quadForm(weights, COVARIANCE_MATRIX));
  const volatility = Math.sqrt(variance);
  const sharpe = (expectedReturn - RISK_FREE_RATE) / volatility;
  const illiquidityScore = dot(
    weights,
    ASSET_SLEEVES.map((s) => s.illiquidityScore)
  );
  const inflationBeta = dot(
    weights,
    ASSET_SLEEVES.map((s) => s.inflationBeta)
  );
  const duration = dot(
    weights,
    ASSET_SLEEVES.map((s) => s.duration)
  );

  const eps = 1e-4;
  const retPassed = expectedReturn + eps >= mandate.targetReturn;
  const volPassed = volatility - eps <= mandate.maxVolatility;
  const illiqPassed = illiquidityScore - 0.05 <= mandate.maxIlliquidityCap;
  const yieldPassed = cashYield + eps >= mandate.minCashYield;
  const infPassed = inflationBeta + 0.005 >= mandate.minInflationBeta;

  const guardrails: MandateGuardrailCheck[] = [
    {
      id: 'return',
      label: 'Target Return',
      actual: expectedReturn,
      target: mandate.targetReturn,
      direction: 'min',
      passed: retPassed,
      formattedActual: `${(expectedReturn * 100).toFixed(2)}%`,
      formattedTarget: `≥ ${(mandate.targetReturn * 100).toFixed(1)}%`,
      deltaLabel: `${expectedReturn >= mandate.targetReturn ? '+' : ''}${((expectedReturn - mandate.targetReturn) * 100).toFixed(2)}%`,
    },
    {
      id: 'volatility',
      label: 'Max Volatility',
      actual: volatility,
      target: mandate.maxVolatility,
      direction: 'max',
      passed: volPassed,
      formattedActual: `${(volatility * 100).toFixed(2)}%`,
      formattedTarget: `≤ ${(mandate.maxVolatility * 100).toFixed(1)}%`,
      deltaLabel: `${volatility <= mandate.maxVolatility ? '' : '+'}${((volatility - mandate.maxVolatility) * 100).toFixed(2)}%`,
    },
    {
      id: 'illiquidity',
      label: 'Illiquidity Cap',
      actual: illiquidityScore,
      target: mandate.maxIlliquidityCap,
      direction: 'max',
      passed: illiqPassed,
      formattedActual: `${illiquidityScore.toFixed(1)}%`,
      formattedTarget: `≤ ${mandate.maxIlliquidityCap}%`,
      deltaLabel: `${illiquidityScore <= mandate.maxIlliquidityCap ? '' : '+'}${(illiquidityScore - mandate.maxIlliquidityCap).toFixed(1)} pts`,
    },
    {
      id: 'yield',
      label: 'Min Cash Yield',
      actual: cashYield,
      target: mandate.minCashYield,
      direction: 'min',
      passed: yieldPassed,
      formattedActual: `${(cashYield * 100).toFixed(2)}%`,
      formattedTarget: `≥ ${(mandate.minCashYield * 100).toFixed(1)}%`,
      deltaLabel: `${cashYield >= mandate.minCashYield ? '+' : ''}${((cashYield - mandate.minCashYield) * 100).toFixed(2)}%`,
    },
    {
      id: 'inflation',
      label: 'Inflation Beta',
      actual: inflationBeta,
      target: mandate.minInflationBeta,
      direction: 'min',
      passed: infPassed,
      formattedActual: `${inflationBeta.toFixed(2)}β`,
      formattedTarget: `≥ ${mandate.minInflationBeta.toFixed(2)}β`,
      deltaLabel: `${inflationBeta >= mandate.minInflationBeta ? '+' : ''}${(inflationBeta - mandate.minInflationBeta).toFixed(2)}`,
    },
  ];

  const passedCount = guardrails.filter((g) => g.passed).length;

  return {
    weights,
    expectedReturn,
    volatility,
    sharpe,
    cashYield,
    capitalAppreciation,
    illiquidityScore,
    inflationBeta,
    duration,
    guardrails,
    passedCount,
    allGuardrailsPassed: passedCount === guardrails.length,
  };
}

export interface MonteCarloOptions {
  paths?: number;
  years?: number;
  seed?: number;
  initialAumM?: number;
}

/**
 * Cholesky Monte Carlo Engine:
 * Runs 500 correlated 10-year paths using Cholesky L (L*L^T = Sigma) and seeded Box-Muller draws.
 */
export function runMonteCarloSimulation(
  rawWeights: number[],
  mandate: ClientMandate,
  options: MonteCarloOptions = {}
): MonteCarloResult {
  const paths = options.paths ?? 500;
  const years = options.years ?? 10;
  const seed = options.seed ?? 202604;
  const initialAumM = options.initialAumM ?? INITIAL_AUM_MILLIONS;

  const metrics = evaluatePortfolioMetrics(rawWeights, mandate);
  const w = metrics.weights;
  const n = ASSET_SLEEVES.length;
  const rng = createGaussianRng(seed);

  // Precompute log-drift mu_i - 0.5 * sigma_i^2 for lognormal compounding per sleeve
  const logDrifts = ASSET_SLEEVES.map(
    (s) => Math.log(1 + s.expectedReturn) - 0.5 * s.volatility * s.volatility
  );

  // Store wealth per year across all paths: wealthByYear[t][p]
  const wealthByYear: number[][] = Array.from({ length: years + 1 }, () => new Array<number>(paths));
  for (let p = 0; p < paths; p++) {
    wealthByYear[0][p] = initialAumM;
  }

  const year1Returns = new Array<number>(paths);
  const sampleCount = 24;
  const sampleStride = Math.max(1, Math.floor(paths / sampleCount));
  const samplePaths: number[][] = [];

  const z = new Array<number>(n);

  for (let p = 0; p < paths; p++) {
    let wealth = initialAumM;
    const trackSample = p % sampleStride === 0 && samplePaths.length < sampleCount;
    const pathArr = trackSample ? [wealth] : null;

    for (let t = 1; t <= years; t++) {
      for (let i = 0; i < n; i++) {
        z[i] = rng();
      }

      // Compute correlated sleeve returns via L * z
      let portfolioReturn = 0;
      for (let i = 0; i < n; i++) {
        let corrShock = 0;
        const rowL = CHOLESKY_L[i];
        for (let j = 0; j <= i; j++) {
          corrShock += rowL[j] * z[j];
        }
        const sleeveReturn = Math.exp(logDrifts[i] + corrShock) - 1;
        portfolioReturn += w[i] * sleeveReturn;
      }

      // Guard against impossible < -95% single-year collapse
      const boundedReturn = Math.max(-0.95, portfolioReturn);
      if (t === 1) {
        year1Returns[p] = boundedReturn;
      }
      wealth *= 1 + boundedReturn;
      wealthByYear[t][p] = wealth;
      if (pathArr) pathArr.push(wealth);
    }

    if (pathArr) samplePaths.push(pathArr);
  }

  // Build P10 / P25 / P50 / P75 / P90 cones across years 0..10
  const yearlyCones: YearlyWealthConePoint[] = [];
  for (let t = 0; t <= years; t++) {
    const sorted = [...wealthByYear[t]].sort((a, b) => a - b);
    yearlyCones.push({
      year: t,
      p10: percentile(sorted, 0.1),
      p25: percentile(sorted, 0.25),
      p50: percentile(sorted, 0.5),
      p75: percentile(sorted, 0.75),
      p90: percentile(sorted, 0.9),
      targetWealth: initialAumM * Math.pow(1 + mandate.targetReturn, t),
    });
  }

  // 1-Year 95% VaR and 95% CVaR (Expected Shortfall on worst 5% of Year-1 returns)
  const sortedY1 = [...year1Returns].sort((a, b) => a - b);
  const year1ReturnP5 = percentile(sortedY1, 0.05);
  const tailCount = Math.max(1, Math.floor(paths * 0.05));
  let tailSum = 0;
  for (let i = 0; i < tailCount; i++) {
    tailSum += sortedY1[i];
  }
  const year1ReturnTailAvg = tailSum / tailCount;

  // Express VaR and CVaR as positive downside loss magnitudes (if return < 0)
  const var95Pct = Math.max(0, -year1ReturnP5);
  const cvar95Pct = Math.max(var95Pct, -year1ReturnTailAvg);
  const var95DollarM = var95Pct * initialAumM;
  const cvar95DollarM = cvar95Pct * initialAumM;

  // Mandate Pass Probability: % of paths where 10Y realized CAGR >= mandate.targetReturn
  const terminalWealths = wealthByYear[years];
  const targetTerminalWealth = initialAumM * Math.pow(1 + mandate.targetReturn, years);
  let passingPaths = 0;
  for (let p = 0; p < paths; p++) {
    if (terminalWealths[p] >= targetTerminalWealth) {
      passingPaths++;
    }
  }
  const mandatePassProbability = (passingPaths / paths) * 100;

  const lastCone = yearlyCones[years];
  const medianCagr = Math.pow(lastCone.p50 / initialAumM, 1 / years) - 1;

  return {
    seed,
    paths,
    years,
    initialAumM,
    metrics,
    yearlyCones,
    samplePaths,
    var95Pct,
    cvar95Pct,
    var95DollarM,
    cvar95DollarM,
    year1ReturnP5,
    year1ReturnTailAvg,
    terminalP10M: lastCone.p10,
    terminalP50M: lastCone.p50,
    terminalP90M: lastCone.p90,
    medianCagr,
    mandatePassProbability,
    portfolioIlliquidityScore: metrics.illiquidityScore,
  };
}
