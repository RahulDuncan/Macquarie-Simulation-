import { AssetSleeve, ASSET_SLEEVES, CORRELATION_MATRIX } from '../data/assetUniverse';

export function dot(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i];
  }
  return sum;
}

export function matVecMul(matrix: number[][], vec: number[]): number[] {
  const n = matrix.length;
  const out = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    const row = matrix[i];
    for (let j = 0; j < n; j++) {
      sum += row[j] * vec[j];
    }
    out[i] = sum;
  }
  return out;
}

export function quadForm(vec: number[], matrix: number[][]): number {
  const mv = matVecMul(matrix, vec);
  return dot(vec, mv);
}

export function buildCovarianceMatrix(
  sleeves: AssetSleeve[] = ASSET_SLEEVES,
  corrMatrix: number[][] = CORRELATION_MATRIX
): number[][] {
  const n = sleeves.length;
  const cov: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      cov[i][j] = sleeves[i].volatility * sleeves[j].volatility * corrMatrix[i][j];
    }
  }
  return cov;
}

/**
 * Cholesky decomposition: returns lower-triangular L such that L * L^T = A.
 * Throws if A is not symmetric positive-definite.
 */
export function choleskyDecompose(matrix: number[][]): number[][] {
  const n = matrix.length;
  const L: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) {
        sum += L[i][k] * L[j][k];
      }
      if (i === j) {
        const diag = matrix[i][i] - sum;
        if (diag <= 1e-14) {
          throw new Error(`Covariance matrix is not positive-definite at pivot ${i} (val=${diag})`);
        }
        L[i][j] = Math.sqrt(diag);
      } else {
        L[i][j] = (matrix[i][j] - sum) / L[j][j];
      }
    }
  }
  return L;
}

/**
 * Fast, deterministic 32-bit Mulberry32 PRNG returning uniform [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Seeded Box-Muller transform returning standard normal N(0, 1) draws.
 */
export function createGaussianRng(seed: number): () => number {
  const rand = mulberry32(seed);
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const val = spare;
      spare = null;
      return val;
    }
    let u1 = 0;
    let u2 = 0;
    while (u1 <= 1e-12) u1 = rand();
    u2 = rand();
    const mag = Math.sqrt(-2.0 * Math.log(u1));
    const angle = 2.0 * Math.PI * u2;
    spare = mag * Math.sin(angle);
    return mag * Math.cos(angle);
  };
}

/**
 * Exact Euclidean projection onto the probability simplex { w >= 0, sum(w) = 1 }
 * using Duchi et al. (2008) O(n log n) algorithm.
 */
export function projectOntoSimplex(v: number[]): number[] {
  const n = v.length;
  const u = [...v].sort((a, b) => b - a);
  let cssv = 0;
  let rho = -1;
  for (let i = 0; i < n; i++) {
    cssv += u[i];
    const t = (cssv - 1) / (i + 1);
    if (u[i] - t > 0) {
      rho = i;
    }
  }
  let sumRho = 0;
  for (let i = 0; i <= rho; i++) {
    sumRho += u[i];
  }
  const theta = (sumRho - 1) / (rho + 1);
  return v.map((val) => Math.max(0, val - theta));
}

export interface LinearHalfspace {
  a: number[]; // constraint normal vector
  b: number; // RHS
  type: 'le' | 'ge'; // a^T w <= b or a^T w >= b
}

function projectOntoHalfspace(v: number[], hs: LinearHalfspace): number[] {
  const lhs = dot(hs.a, v);
  const violation = hs.type === 'le' ? lhs - hs.b : hs.b - lhs;
  if (violation <= 0) return [...v];
  const normSq = dot(hs.a, hs.a);
  if (normSq < 1e-15) return [...v];
  const sign = hs.type === 'le' ? -1 : 1;
  const scale = (sign * violation) / normSq;
  return v.map((val, i) => val + scale * hs.a[i]);
}

/**
 * Dykstra's alternating projection algorithm onto the intersection of:
 *   1. Probability simplex { w >= 0, sum(w) = 1 }
 *   2. Any number of linear half-space constraints (e.g., illiquidity cap, return floor).
 */
export function projectOntoFeasiblePolytope(
  v: number[],
  constraints: LinearHalfspace[],
  maxIter = 35
): number[] {
  const simplexProj = projectOntoSimplex(v);
  if (constraints.length === 0) {
    return simplexProj;
  }

  // Fast path: if simplex projection already satisfies all half-spaces, we have the exact projection!
  let allSatisfied = true;
  for (let c = 0; c < constraints.length; c++) {
    const hs = constraints[c];
    const lhs = dot(hs.a, simplexProj);
    const violation = hs.type === 'le' ? lhs - hs.b : hs.b - lhs;
    if (violation > 1e-9) {
      allSatisfied = false;
      break;
    }
  }
  if (allSatisfied) {
    return simplexProj;
  }

  const n = v.length;
  const numSets = 1 + constraints.length;
  const increments: number[][] = Array.from({ length: numSets }, () => new Array<number>(n).fill(0));
  let x = [...v];

  for (let iter = 0; iter < maxIter; iter++) {
    let maxChange = 0;

    // Set 0: Probability Simplex
    {
      const y = x.map((val, i) => val + increments[0][i]);
      const next = projectOntoSimplex(y);
      for (let i = 0; i < n; i++) {
        increments[0][i] = y[i] - next[i];
        const diff = Math.abs(next[i] - x[i]);
        if (diff > maxChange) maxChange = diff;
      }
      x = next;
    }

    // Sets 1..k: Linear half-spaces
    for (let c = 0; c < constraints.length; c++) {
      const idx = c + 1;
      const y = x.map((val, i) => val + increments[idx][i]);
      const next = projectOntoHalfspace(y, constraints[c]);
      for (let i = 0; i < n; i++) {
        increments[idx][i] = y[i] - next[i];
        const diff = Math.abs(next[i] - x[i]);
        if (diff > maxChange) maxChange = diff;
      }
      x = next;
    }

    if (maxChange < 1e-8) {
      let feasible = true;
      for (let c = 0; c < constraints.length; c++) {
        const hs = constraints[c];
        const lhs = dot(hs.a, x);
        const violation = hs.type === 'le' ? lhs - hs.b : hs.b - lhs;
        if (violation > 1e-6) {
          feasible = false;
          break;
        }
      }
      if (feasible) break;
    }
  }

  // Final cleanup to avoid tiny negative rounding dust like -1e-16
  const cleaned = x.map((val) => (val < 0 ? 0 : val));
  const sum = cleaned.reduce((acc, val) => acc + val, 0);
  if (sum > 0) {
    return cleaned.map((val) => val / sum);
  }
  return simplexProj;
}

/**
 * Largest eigenvalue estimate via power iteration (for Lipschitz step-size in FISTA).
 */
export function estimateMaxEigenvalue(matrix: number[][], iterations = 24): number {
  const n = matrix.length;
  let b = new Array<number>(n).fill(1 / Math.sqrt(n));
  let lambda = 0;
  for (let k = 0; k < iterations; k++) {
    const ab = matVecMul(matrix, b);
    const norm = Math.sqrt(dot(ab, ab));
    if (norm < 1e-15) return 1e-6;
    b = ab.map((val) => val / norm);
    lambda = dot(b, matVecMul(matrix, b));
  }
  return Math.max(lambda, 1e-6);
}

export function normalizeWeights(weights: number[]): number[] {
  const clamped = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const sum = clamped.reduce((acc, w) => acc + w, 0);
  if (sum <= 1e-12) {
    return new Array<number>(weights.length).fill(1 / weights.length);
  }
  return clamped.map((w) => w / sum);
}

export function percentile(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return 0;
  const idx = (sortedAsc.length - 1) * Math.min(1, Math.max(0, p));
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sortedAsc[lo];
  const frac = idx - lo;
  return sortedAsc[lo] * (1 - frac) + sortedAsc[hi] * frac;
}
