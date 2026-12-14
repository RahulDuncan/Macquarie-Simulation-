import { describe, expect, it } from 'vitest';
import { ASSET_SLEEVES, CLIENT_MANDATES, CORRELATION_MATRIX, STRESS_REGIMES } from '../../data/assetUniverse';
import { choleskyDecompose } from '../mathUtils';
import { COVARIANCE_MATRIX, evaluatePortfolioMetrics, runMonteCarloSimulation } from '../MonteCarloEngine';
import { computeFrontierAnalysis, solveMaxSharpeWeights, solveMinVarianceWeights } from '../FrontierOptimizer';
import { computeMCTR, computeReturnAttribution, simulateStressRegime } from '../PortfolioSimulator';

describe('Macquarie Atlas 3D Quantitative Engines', () => {
  it('verifies 8x8 correlation and covariance matrices are symmetric and strictly positive-definite (L*L^T = Sigma)', () => {
    expect(ASSET_SLEEVES.length).toBe(8);
    expect(CORRELATION_MATRIX.length).toBe(8);

    for (let i = 0; i < 8; i++) {
      expect(CORRELATION_MATRIX[i][i]).toBe(1);
      for (let j = 0; j < 8; j++) {
        expect(CORRELATION_MATRIX[i][j]).toBeCloseTo(CORRELATION_MATRIX[j][i], 10);
      }
    }

    const L = choleskyDecompose(COVARIANCE_MATRIX);
    // Reconstruct L * L^T
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        let sum = 0;
        for (let k = 0; k < 8; k++) {
          sum += L[i][k] * L[j][k];
        }
        expect(sum).toBeCloseTo(COVARIANCE_MATRIX[i][j], 10);
      }
    }
  });

  it('verifies all 4 institutional client mandate benchmark portfolios satisfy their 5 guardrails', () => {
    for (const mandate of CLIENT_MANDATES) {
      const sumW = mandate.benchmarkWeights.reduce((a, b) => a + b, 0);
      expect(sumW).toBeCloseTo(1, 6);
      const m = evaluatePortfolioMetrics(mandate.benchmarkWeights, mandate);
      expect(m.allGuardrailsPassed).toBe(true);
    }
  });

  it('runs deterministic 500-path 10-year Cholesky Monte Carlo with valid VaR/CVaR and cone ordering', () => {
    const mandate = CLIENT_MANDATES[0];
    const run1 = runMonteCarloSimulation(mandate.benchmarkWeights, mandate, {
      paths: 500,
      years: 10,
      seed: 12345,
    });
    const run2 = runMonteCarloSimulation(mandate.benchmarkWeights, mandate, {
      paths: 500,
      years: 10,
      seed: 12345,
    });

    expect(run1.terminalP50M).toBeCloseTo(run2.terminalP50M, 10);
    expect(run1.var95Pct).toBeCloseTo(run2.var95Pct, 10);
    expect(run1.yearlyCones.length).toBe(11);

    for (const cone of run1.yearlyCones) {
      expect(cone.p10).toBeLessThanOrEqual(cone.p25 + 1e-9);
      expect(cone.p25).toBeLessThanOrEqual(cone.p50 + 1e-9);
      expect(cone.p50).toBeLessThanOrEqual(cone.p75 + 1e-9);
      expect(cone.p75).toBeLessThanOrEqual(cone.p90 + 1e-9);
    }

    expect(run1.cvar95Pct).toBeGreaterThanOrEqual(run1.var95Pct - 1e-9);
    expect(run1.mandatePassProbability).toBeGreaterThanOrEqual(0);
    expect(run1.mandatePassProbability).toBeLessThanOrEqual(100);
  });

  it('solves exact Min-Variance and Max Sharpe portfolios (unconstrained and <=35% illiquidity constrained)', () => {
    const semiLiquidMandate = CLIENT_MANDATES.find((m) => m.id === 'semi-liquid-wealth')!;
    const analysis = computeFrontierAnalysis(semiLiquidMandate, 1500);

    expect(analysis.cloud.length).toBe(1500);

    // Check simplex & illiquidity constraints on constrained optimal portfolios
    for (const pt of [analysis.constrainedMinVar, analysis.constrainedMaxSharpe]) {
      const sum = pt.weights.reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1, 5);
      for (const w of pt.weights) {
        expect(w).toBeGreaterThanOrEqual(-1e-6);
      }
      expect(pt.illiquidityScore).toBeLessThanOrEqual(semiLiquidMandate.maxIlliquidityCap + 0.05);
    }

    // Unconstrained Max Sharpe >= Constrained Max Sharpe
    expect(analysis.unconstrainedMaxSharpe.sharpe).toBeGreaterThanOrEqual(
      analysis.constrainedMaxSharpe.sharpe - 1e-4
    );

    // Constrained Max Sharpe beats every illiquidity-compliant random cloud portfolio
    const compliantCloud = analysis.cloud.filter((p) => p.meetsIlliquidityCap);
    expect(compliantCloud.length).toBeGreaterThan(200);
    for (const p of compliantCloud) {
      expect(analysis.constrainedMaxSharpe.sharpe).toBeGreaterThanOrEqual(p.sharpe - 1e-3);
    }

    // Constrained Min Variance has lower volatility than Constrained Max Sharpe
    expect(analysis.constrainedMinVar.volatility).toBeLessThanOrEqual(
      analysis.constrainedMaxSharpe.volatility + 1e-4
    );

    // Verify helper exports work standalone
    const minW = solveMinVarianceWeights({ maxIlliquidity: 35 });
    const maxW = solveMaxSharpeWeights(35);
    expect(minW.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
    expect(maxW.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
  });

  it('verifies MCTR Euler decomposition (sum PCR = 100%) and Income vs Capital Appreciation attribution', () => {
    const mandate = CLIENT_MANDATES[1];
    const mctr = computeMCTR(mandate.benchmarkWeights);
    const totalComponentRisk = mctr.sleeves.reduce((a, s) => a + s.componentRisk, 0);
    const totalPCR = mctr.sleeves.reduce((a, s) => a + s.pctContributionToRisk, 0);

    expect(totalComponentRisk).toBeCloseTo(mctr.portfolioVolatility, 8);
    expect(totalPCR).toBeCloseTo(100, 6);

    const attr = computeReturnAttribution(mandate.benchmarkWeights);
    const metrics = evaluatePortfolioMetrics(mandate.benchmarkWeights, mandate);
    expect(attr.totalCashYield + attr.totalCapitalAppreciation).toBeCloseTo(
      metrics.expectedReturn,
      8
    );
  });

  it('models 2008 Liquidity Freeze fire-sale haircut on illiquid portfolios and zero drag on liquid portfolios', () => {
    const semiLiquidMandate = CLIENT_MANDATES.find((m) => m.id === 'semi-liquid-wealth')!;
    const freezeRegime = STRESS_REGIMES.find((r) => r.id === 'liquidity-freeze')!;

    // Heavily illiquid portfolio: 90% private/real assets, 10% liquid
    const illiquidWeights = [0.25, 0.2, 0.2, 0.25, 0.05, 0.03, 0.02, 0.0];
    const illiquidStress = simulateStressRegime(illiquidWeights, freezeRegime, semiLiquidMandate);
    expect(illiquidStress.liquidityStatus).toBe('FIRE-SALE');
    expect(illiquidStress.fireSaleDragPct).toBeGreaterThan(0.01);
    expect(illiquidStress.redemptionCoverageRatio).toBeLessThan(1.0);
    expect(illiquidStress.denominatorEffectDrift).toBeGreaterThan(0);

    // Liquid-heavy portfolio: 60% liquid sleeves
    const liquidWeights = [0.15, 0.05, 0.05, 0.1, 0.25, 0.2, 0.05, 0.15];
    const liquidStress = simulateStressRegime(liquidWeights, freezeRegime, semiLiquidMandate);
    expect(liquidStress.fireSaleDragPct).toBeCloseTo(0, 8);
    expect(liquidStress.redemptionCoverageRatio).toBeGreaterThan(1.0);
  });
});
