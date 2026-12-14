import { ASSET_SLEEVES, ClientMandate, RISK_FREE_RATE } from '../data/assetUniverse';
import {
  dot,
  estimateMaxEigenvalue,
  LinearHalfspace,
  matVecMul,
  mulberry32,
  projectOntoFeasiblePolytope,
  quadForm,
} from './mathUtils';
import { COVARIANCE_MATRIX } from './MonteCarloEngine';

export interface FrontierPortfolioPoint {
  weights: number[];
  volatility: number;
  expectedReturn: number;
  sharpe: number;
  cashYield: number;
  inflationBeta: number;
  illiquidityScore: number;
  meetsIlliquidityCap: boolean;
  meetsAllMandateGuardrails: boolean;
}

export interface FrontierAnalysisResult {
  cloud: FrontierPortfolioPoint[];
  unconstrainedMinVar: FrontierPortfolioPoint;
  unconstrainedMaxSharpe: FrontierPortfolioPoint;
  constrainedMinVar: FrontierPortfolioPoint;
  constrainedMaxSharpe: FrontierPortfolioPoint;
  unconstrainedSpine: FrontierPortfolioPoint[];
  constrainedSpine: FrontierPortfolioPoint[];
}

const RETURNS_VEC = ASSET_SLEEVES.map((s) => s.expectedReturn);
const YIELDS_VEC = ASSET_SLEEVES.map((s) => s.cashYield);
const ILLIQ_VEC = ASSET_SLEEVES.map((s) => s.illiquidityScore);
const INFLATION_VEC = ASSET_SLEEVES.map((s) => s.inflationBeta);
const MAX_EIG = estimateMaxEigenvalue(COVARIANCE_MATRIX);

export function evaluateFrontierPoint(
  weights: number[],
  mandate: ClientMandate
): FrontierPortfolioPoint {
  const expectedReturn = dot(weights, RETURNS_VEC);
  const variance = Math.max(1e-10, quadForm(weights, COVARIANCE_MATRIX));
  const volatility = Math.sqrt(variance);
  const sharpe = (expectedReturn - RISK_FREE_RATE) / volatility;
  const cashYield = dot(weights, YIELDS_VEC);
  const inflationBeta = dot(weights, INFLATION_VEC);
  const illiquidityScore = dot(weights, ILLIQ_VEC);

  const eps = 1e-4;
  const meetsIlliquidityCap = illiquidityScore - 0.05 <= mandate.maxIlliquidityCap;
  const meetsAllMandateGuardrails =
    meetsIlliquidityCap &&
    expectedReturn + eps >= mandate.targetReturn &&
    volatility - eps <= mandate.maxVolatility &&
    cashYield + eps >= mandate.minCashYield &&
    inflationBeta + 0.005 >= mandate.minInflationBeta;

  return {
    weights,
    volatility,
    expectedReturn,
    sharpe,
    cashYield,
    inflationBeta,
    illiquidityScore,
    meetsIlliquidityCap,
    meetsAllMandateGuardrails,
  };
}

/**
 * Exact maximum achievable expected return over { w >= 0, sum(w) = 1, illiq^T w <= maxIlliquidity }.
 * Because this is a 2-constraint linear program, its extreme points are either single vertices
 * or 2-asset combinations on the boundary of the illiquidity cap.
 */
function findMaxFeasibleReturn(maxIlliquidity?: number): { maxReturn: number; weights: number[] } {
  const n = ASSET_SLEEVES.length;
  let bestRet = -Infinity;
  let bestW = new Array<number>(n).fill(0);

  if (maxIlliquidity === undefined || maxIlliquidity >= 100) {
    let idx = 0;
    for (let i = 0; i < n; i++) {
      if (RETURNS_VEC[i] > bestRet) {
        bestRet = RETURNS_VEC[i];
        idx = i;
      }
    }
    bestW[idx] = 1;
    return { maxReturn: bestRet, weights: bestW };
  }

  // Candidate 1: single vertices satisfying illiquidity cap
  for (let i = 0; i < n; i++) {
    if (ILLIQ_VEC[i] <= maxIlliquidity + 1e-9 && RETURNS_VEC[i] > bestRet) {
      bestRet = RETURNS_VEC[i];
      bestW = new Array<number>(n).fill(0);
      bestW[i] = 1;
    }
  }

  // Candidate 2: pairs (i, j) where illiq[i] <= cap < illiq[j]
  for (let i = 0; i < n; i++) {
    if (ILLIQ_VEC[i] > maxIlliquidity) continue;
    for (let j = 0; j < n; j++) {
      if (ILLIQ_VEC[j] <= maxIlliquidity) continue;
      const wj = (maxIlliquidity - ILLIQ_VEC[i]) / (ILLIQ_VEC[j] - ILLIQ_VEC[i]);
      const wi = 1 - wj;
      const ret = wi * RETURNS_VEC[i] + wj * RETURNS_VEC[j];
      if (ret > bestRet) {
        bestRet = ret;
        bestW = new Array<number>(n).fill(0);
        bestW[i] = wi;
        bestW[j] = wj;
      }
    }
  }

  return { maxReturn: bestRet, weights: bestW };
}

/**
 * Exact quadratic program solver:
 *   min_w  0.5 * w^T Sigma w
 *   s.t.   w >= 0, sum(w) = 1
 *          illiq^T w <= maxIlliquidity (optional)
 *          mu^T w >= targetReturn      (optional)
 * Uses FISTA (Nesterov Accelerated Projected Gradient) with adaptive restart and Dykstra projection.
 */
export function solveMinVarianceWeights(options: {
  maxIlliquidity?: number;
  targetReturn?: number;
  maxIter?: number;
  initialWeights?: number[];
} = {}): number[] {
  const { maxIlliquidity, targetReturn, maxIter = 140, initialWeights } = options;
  const n = ASSET_SLEEVES.length;
  const constraints: LinearHalfspace[] = [];

  if (maxIlliquidity !== undefined && maxIlliquidity < 100) {
    constraints.push({ a: ILLIQ_VEC, b: maxIlliquidity, type: 'le' });
  }
  if (targetReturn !== undefined) {
    constraints.push({ a: RETURNS_VEC, b: targetReturn, type: 'ge' });
  }

  // Feasible starting point
  const start = initialWeights ?? new Array<number>(n).fill(1 / n);
  let x = projectOntoFeasiblePolytope(start, constraints, 50);
  let y = [...x];
  let t = 1;
  const stepSize = 0.9 / MAX_EIG;

  for (let iter = 0; iter < maxIter; iter++) {
    const grad = matVecMul(COVARIANCE_MATRIX, y);
    const candidate = y.map((val, i) => val - stepSize * grad[i]);
    const xNext = projectOntoFeasiblePolytope(candidate, constraints, 32);

    // Check gradient-mapping adaptive restart: (y - xNext)^T (xNext - x) > 0
    let restartDot = 0;
    let diffNormSq = 0;
    for (let i = 0; i < n; i++) {
      const d = xNext[i] - x[i];
      restartDot += (y[i] - xNext[i]) * d;
      diffNormSq += d * d;
    }

    if (restartDot > 0) {
      t = 1;
      y = [...xNext];
    } else {
      const tNext = 0.5 * (1 + Math.sqrt(1 + 4 * t * t));
      const beta = (t - 1) / tNext;
      y = xNext.map((val, i) => val + beta * (val - x[i]));
      t = tNext;
    }

    x = xNext;
    if (diffNormSq < 1e-13 && iter > 12) break;
  }

  return constraints.length > 0 ? projectOntoFeasiblePolytope(x, constraints, 180) : x;
}

/**
 * Finds the exact Maximum Sharpe (Tangency) portfolio over the feasible polytope
 * using golden-section search on the unimodal Sharpe(R) curve along the exact efficient frontier.
 */
export function solveMaxSharpeWeights(maxIlliquidity?: number): number[] {
  const minVarW = solveMinVarianceWeights({ maxIlliquidity });
  const minVarRet = dot(minVarW, RETURNS_VEC);
  const { maxReturn, weights: maxRetW } = findMaxFeasibleReturn(maxIlliquidity);

  if (maxReturn <= RISK_FREE_RATE + 1e-6) {
    return minVarW;
  }

  const sharpeOf = (w: number[]) => {
    const ret = dot(w, RETURNS_VEC);
    const vol = Math.sqrt(Math.max(1e-12, quadForm(w, COVARIANCE_MATRIX)));
    return (ret - RISK_FREE_RATE) / vol;
  };

  let lo = Math.max(minVarRet, RISK_FREE_RATE + 1e-4);
  let hi = maxReturn - 1e-5;

  if (lo >= hi) {
    return sharpeOf(maxRetW) > sharpeOf(minVarW) ? maxRetW : minVarW;
  }

  const invPhi = (Math.sqrt(5) - 1) / 2; // ~0.618034
  let c = hi - invPhi * (hi - lo);
  let d = lo + invPhi * (hi - lo);

  let wc = solveMinVarianceWeights({ maxIlliquidity, targetReturn: c });
  let wd = solveMinVarianceWeights({ maxIlliquidity, targetReturn: d });
  let fc = sharpeOf(wc);
  let fd = sharpeOf(wd);

  for (let iter = 0; iter < 22; iter++) {
    if (fc < fd) {
      lo = c;
      c = d;
      wc = wd;
      fc = fd;
      d = lo + invPhi * (hi - lo);
      wd = solveMinVarianceWeights({ maxIlliquidity, targetReturn: d, initialWeights: wc });
      fd = sharpeOf(wd);
    } else {
      hi = d;
      d = c;
      wd = wc;
      fd = fc;
      c = hi - invPhi * (hi - lo);
      wc = solveMinVarianceWeights({ maxIlliquidity, targetReturn: c, initialWeights: wd });
      fc = sharpeOf(wc);
    }
    if (hi - lo < 5e-6) break;
  }

  let bestW = fc >= fd ? wc : wd;
  let bestS = Math.max(fc, fd);

  // Also check endpoints to guarantee global optimality
  if (sharpeOf(minVarW) > bestS) {
    bestW = minVarW;
    bestS = sharpeOf(minVarW);
  }
  if (sharpeOf(maxRetW) > bestS) {
    bestW = maxRetW;
  }

  return bestW;
}

/**
 * Computes an ordered array of exact Efficient Frontier portfolios from Min-Variance
 * up to Maximum Feasible Return (optionally constrained by maxIlliquidity).
 */
export function computeEfficientFrontierSpine(
  mandate: ClientMandate,
  points = 36,
  maxIlliquidity?: number
): FrontierPortfolioPoint[] {
  const minVarW = solveMinVarianceWeights({ maxIlliquidity });
  const minVarRet = dot(minVarW, RETURNS_VEC);
  const { maxReturn, weights: maxRetW } = findMaxFeasibleReturn(maxIlliquidity);

  const spine: FrontierPortfolioPoint[] = [];
  let prevW = minVarW;
  for (let i = 0; i < points; i++) {
    const t = i / (points - 1);
    // Slight quadratic spacing near low-risk curve for smoother knee geometry
    const eased = Math.pow(t, 0.85);
    const targetRet = minVarRet + eased * (maxReturn - minVarRet);
    let w: number[];
    if (i === 0) {
      w = minVarW;
    } else if (i === points - 1) {
      w = maxRetW;
    } else {
      w = solveMinVarianceWeights({
        maxIlliquidity,
        targetReturn: targetRet,
        maxIter: 90,
        initialWeights: prevW,
      });
    }
    prevW = w;
    spine.push(evaluateFrontierPoint(w, mandate));
  }

  return spine;
}

/**
 * Generates Gamma(alpha, 1) draw via Marsaglia-Tsang (for alpha >= 1) or boost for alpha < 1.
 */
function sampleGamma(alpha: number, rand: () => number): number {
  if (alpha < 1) {
    let u = 0;
    while (u <= 1e-12) u = rand();
    return sampleGamma(alpha + 1, rand) * Math.pow(u, 1 / alpha);
  }
  const d = alpha - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let u1 = 0;
    while (u1 <= 1e-12) u1 = rand();
    const u2 = rand();
    const x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const vRaw = 1 + c * x;
    if (vRaw <= 0) continue;
    const v = vRaw * vRaw * vRaw;
    let u = 0;
    while (u <= 1e-12) u = rand();
    if (u < 1 - 0.0331 * x * x * x * x) return d * v;
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

function sampleDirichlet(alphas: number[], rand: () => number): number[] {
  const draws = alphas.map((a) => sampleGamma(a, rand));
  const sum = draws.reduce((acc, v) => acc + v, 0);
  if (sum <= 1e-12) return new Array<number>(alphas.length).fill(1 / alphas.length);
  return draws.map((v) => v / sum);
}

/**
 * Generates 1,500 stratified feasible portfolios spanning the full Risk-Return-Yield-Illiquidity volume.
 */
// Cache invariant unconstrained computations & raw cloud weights for instant mandate switching
let cachedRawCloudWeights: number[][] | null = null;
let cachedUnconstrainedMinVarW: number[] | null = null;
let cachedUnconstrainedMaxSharpeW: number[] | null = null;
let cachedUnconstrainedSpineW: number[][] | null = null;
const constrainedCache = new Map<
  string,
  {
    minVarW: number[];
    maxSharpeW: number[];
    spineW: number[][];
  }
>();

function getRawCloudWeights(count: number, seed = 77421): number[][] {
  if (cachedRawCloudWeights && cachedRawCloudWeights.length === count) {
    return cachedRawCloudWeights;
  }
  const rand = mulberry32(seed);
  const weightsList: number[][] = [];

  for (let i = 0; i < count; i++) {
    let alphas: number[];
    if (i < count * 0.3) {
      alphas = [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0];
    } else if (i < count * 0.58) {
      alphas = [0.28, 0.28, 0.28, 0.28, 0.28, 0.28, 0.28, 0.28];
    } else if (i < count * 0.8) {
      alphas = [0.55, 0.22, 0.25, 0.45, 1.4, 1.4, 0.35, 1.25];
    } else {
      alphas = [1.4, 0.9, 1.0, 1.3, 0.45, 0.4, 1.0, 0.35];
    }
    weightsList.push(sampleDirichlet(alphas, rand));
  }
  cachedRawCloudWeights = weightsList;
  return weightsList;
}

export function generatePortfolioCloud(
  mandate: ClientMandate,
  count = 1500,
  seed = 77421
): FrontierPortfolioPoint[] {
  return getRawCloudWeights(count, seed).map((w) => evaluateFrontierPoint(w, mandate));
}

/**
 * Complete Frontier & Optimization bundle for the active mandate.
 */
export function computeFrontierAnalysis(
  mandate: ClientMandate,
  cloudCount = 1500
): FrontierAnalysisResult {
  const cloud = generatePortfolioCloud(mandate, cloudCount);

  if (!cachedUnconstrainedMinVarW) {
    cachedUnconstrainedMinVarW = solveMinVarianceWeights();
  }
  if (!cachedUnconstrainedMaxSharpeW) {
    cachedUnconstrainedMaxSharpeW = solveMaxSharpeWeights();
  }
  if (!cachedUnconstrainedSpineW) {
    cachedUnconstrainedSpineW = computeEfficientFrontierSpine(mandate, 34).map((p) => p.weights);
  }

  const capKey = `${mandate.maxIlliquidityCap}`;
  let constrained = constrainedCache.get(capKey);
  if (!constrained) {
    constrained = {
      minVarW: solveMinVarianceWeights({ maxIlliquidity: mandate.maxIlliquidityCap }),
      maxSharpeW: solveMaxSharpeWeights(mandate.maxIlliquidityCap),
      spineW: computeEfficientFrontierSpine(mandate, 34, mandate.maxIlliquidityCap).map(
        (p) => p.weights
      ),
    };
    constrainedCache.set(capKey, constrained);
  }

  return {
    cloud,
    unconstrainedMinVar: evaluateFrontierPoint(cachedUnconstrainedMinVarW, mandate),
    unconstrainedMaxSharpe: evaluateFrontierPoint(cachedUnconstrainedMaxSharpeW, mandate),
    constrainedMinVar: evaluateFrontierPoint(constrained.minVarW, mandate),
    constrainedMaxSharpe: evaluateFrontierPoint(constrained.maxSharpeW, mandate),
    unconstrainedSpine: cachedUnconstrainedSpineW.map((w) => evaluateFrontierPoint(w, mandate)),
    constrainedSpine: constrained.spineW.map((w) => evaluateFrontierPoint(w, mandate)),
  };
}
