import {
  ASSET_SLEEVES,
  AssetSleeve,
  ClientMandate,
  INITIAL_AUM_MILLIONS,
  STRESS_REGIMES,
  StressRegimeDefinition,
} from '../data/assetUniverse';
import { ConceptId } from '../data/concepts';
import { dot, matVecMul, normalizeWeights, quadForm } from './mathUtils';
import {
  COVARIANCE_MATRIX,
  evaluatePortfolioMetrics,
  MonteCarloResult,
} from './MonteCarloEngine';

export interface SleeveMCTR {
  sleeve: AssetSleeve;
  weight: number;
  mctr: number; // marginal contribution to volatility (decimal)
  componentRisk: number; // w_i * mctr_i (sums to portfolio volatility)
  pctContributionToRisk: number; // 0-100% (sums to 100%)
  riskToWeightRatio: number; // PCR% / weight%
}

export interface MCTRAnalysis {
  portfolioVolatility: number;
  sleeves: SleeveMCTR[];
  topRiskContributor: SleeveMCTR;
  herfindahlRiskConcentration: number; // 0-100, higher = more concentrated
}

export interface SleeveReturnAttribution {
  sleeve: AssetSleeve;
  weight: number;
  cashYieldContribution: number;
  capitalAppreciationContribution: number;
  totalContribution: number;
}

export interface ReturnAttributionAnalysis {
  sleeves: SleeveReturnAttribution[];
  totalCashYield: number;
  totalCapitalAppreciation: number;
  totalExpectedReturn: number;
  incomeSharePct: number; // % of total return derived from cash yield
  appreciationSharePct: number;
}

export interface SleeveStressImpact {
  sleeve: AssetSleeve;
  weight: number;
  priceShock: number;
  stressedIncome: number;
  totalSleeveReturn: number;
  portfolioContribution: number; // weight * totalSleeveReturn
}

export interface StressRegimeResult {
  regime: StressRegimeDefinition;
  sleeveImpacts: SleeveStressImpact[];
  priceImpactPct: number;
  incomeCushionPct: number;
  fireSaleDragPct: number;
  totalReturnPct: number;
  dollarImpactM: number;
  // Liquidity run diagnostics (most critical in 2008 Liquidity Freeze)
  redemptionDemandPct: number;
  liquidCapacityPct: number;
  redemptionCoverageRatio: number; // > 1.0 means liquid sleeves cover full outflow
  liquidityShortfallPct: number;
  fireSaleLossDollarM: number;
  baselineIlliquidityScore: number;
  postRedemptionIlliquidityScore: number;
  denominatorEffectDrift: number; // percentage-point jump in illiquidity score
  liquidityStatus: 'COVERED' | 'STRAINED' | 'FIRE-SALE';
}

export interface CIOSuggestion {
  title: string;
  rationale: string;
  suggestedWeights: number[];
  deltaReturnPct: number;
  deltaVolPct: number;
  deltaYieldPct: number;
  deltaIlliquidityPts: number;
  resultingIlliquidityScore: number;
}

export interface CIODiagnosis {
  grade: 'A+' | 'A' | 'A-' | 'B+' | 'B' | 'C+' | 'C' | 'D';
  overallScore: number; // 0-100
  headline: string;
  pillars: {
    label: string;
    score: number; // 0-100
    status: 'STRONG' | 'SOLID' | 'WATCH' | 'BREACH';
    summary: string;
    conceptId: ConceptId;
  }[];
  commentary: {
    text: string;
    conceptId: ConceptId;
    severity: 'positive' | 'neutral' | 'warning' | 'critical';
  }[];
  suggestion: CIOSuggestion;
}

/**
 * Computes Marginal Contribution to Risk (MCTR) and Percentage Contribution to Risk (PCR)
 * across all 8 sleeves. Guarantees sum(componentRisk) === portfolioVolatility and sum(PCR) === 100%.
 */
export function computeMCTR(rawWeights: number[]): MCTRAnalysis {
  const weights = normalizeWeights(rawWeights);
  const variance = Math.max(1e-10, quadForm(weights, COVARIANCE_MATRIX));
  const portfolioVolatility = Math.sqrt(variance);
  const sigmaW = matVecMul(COVARIANCE_MATRIX, weights);

  const sleeves: SleeveMCTR[] = ASSET_SLEEVES.map((sleeve, i) => {
    const mctr = sigmaW[i] / portfolioVolatility;
    const componentRisk = weights[i] * mctr;
    const pctContributionToRisk = (componentRisk / portfolioVolatility) * 100;
    const weightPct = weights[i] * 100;
    const riskToWeightRatio = weightPct > 0.1 ? pctContributionToRisk / weightPct : 0;
    return {
      sleeve,
      weight: weights[i],
      mctr,
      componentRisk,
      pctContributionToRisk,
      riskToWeightRatio,
    };
  });

  let topRiskContributor = sleeves[0];
  let hhi = 0;
  for (const s of sleeves) {
    if (s.pctContributionToRisk > topRiskContributor.pctContributionToRisk) {
      topRiskContributor = s;
    }
    const share = Math.max(0, s.pctContributionToRisk / 100);
    hhi += share * share;
  }

  return {
    portfolioVolatility,
    sleeves,
    topRiskContributor,
    herfindahlRiskConcentration: hhi * 100,
  };
}

/**
 * Decomposes Expected Return into Income (Cash Yield) vs. Capital Appreciation across all 8 sleeves.
 */
export function computeReturnAttribution(rawWeights: number[]): ReturnAttributionAnalysis {
  const weights = normalizeWeights(rawWeights);
  const sleeves: SleeveReturnAttribution[] = ASSET_SLEEVES.map((sleeve, i) => {
    const cashYieldContribution = weights[i] * sleeve.cashYield;
    const capitalAppreciationContribution = weights[i] * sleeve.capitalAppreciation;
    return {
      sleeve,
      weight: weights[i],
      cashYieldContribution,
      capitalAppreciationContribution,
      totalContribution: cashYieldContribution + capitalAppreciationContribution,
    };
  });

  const totalCashYield = sleeves.reduce((acc, s) => acc + s.cashYieldContribution, 0);
  const totalCapitalAppreciation = sleeves.reduce(
    (acc, s) => acc + s.capitalAppreciationContribution,
    0
  );
  const totalExpectedReturn = totalCashYield + totalCapitalAppreciation;
  const incomeSharePct =
    totalExpectedReturn > 1e-9 ? (totalCashYield / totalExpectedReturn) * 100 : 0;

  return {
    sleeves,
    totalCashYield,
    totalCapitalAppreciation,
    totalExpectedReturn,
    incomeSharePct,
    appreciationSharePct: 100 - incomeSharePct,
  };
}

/**
 * Simulates a single institutional macro stress regime, including liquidity-freeze redemption
 * coverage, forced secondary-market fire-sale haircuts, and post-redemption Denominator Effect drift.
 */
export function simulateStressRegime(
  rawWeights: number[],
  regime: StressRegimeDefinition,
  mandate: ClientMandate
): StressRegimeResult {
  const weights = normalizeWeights(rawWeights);
  const baselineIlliquidityScore = dot(
    weights,
    ASSET_SLEEVES.map((s) => s.illiquidityScore)
  );

  const sleeveImpacts: SleeveStressImpact[] = ASSET_SLEEVES.map((sleeve, i) => {
    const priceShock = regime.priceShocks[i];
    const stressedIncome = sleeve.cashYield * regime.incomeMultipliers[i];
    const totalSleeveReturn = priceShock + stressedIncome;
    return {
      sleeve,
      weight: weights[i],
      priceShock,
      stressedIncome,
      totalSleeveReturn,
      portfolioContribution: weights[i] * totalSleeveReturn,
    };
  });

  const priceImpactPct = sleeveImpacts.reduce((acc, s) => acc + s.weight * s.priceShock, 0);
  const incomeCushionPct = sleeveImpacts.reduce((acc, s) => acc + s.weight * s.stressedIncome, 0);

  // Post-shock asset values per $1 of starting portfolio
  const postShockValues = sleeveImpacts.map((s) => Math.max(0, s.weight * (1 + s.totalSleeveReturn)));
  const totalPostShockValue = Math.max(0.01, postShockValues.reduce((a, b) => a + b, 0));

  // Redemption / capital-call outflow demand
  const redemptionDemandPct = regime.isLiquidityCrisis
    ? Math.max(regime.redemptionDemandPct, mandate.redemptionShockPct)
    : regime.redemptionDemandPct;
  const redemptionCashNeeded = redemptionDemandPct * totalPostShockValue;

  // Liquid capacity available within 90 days without fire-selling illiquid private assets
  const sleeveLiquidPool = postShockValues.map(
    (v, i) => v * ASSET_SLEEVES[i].liquidatableShareInCrisis
  );
  const totalLiquidCapacity = sleeveLiquidPool.reduce((a, b) => a + b, 0);
  const liquidCapacityPct = totalLiquidCapacity / totalPostShockValue;

  const redemptionCoverageRatio =
    redemptionCashNeeded > 1e-6 ? totalLiquidCapacity / redemptionCashNeeded : 9.99;

  // Calculate remaining sleeve values after meeting redemptions & any fire-sale haircut
  const remainingValues = [...postShockValues];
  let fireSaleDragPct = 0;
  let liquidityShortfallPct = 0;

  if (redemptionCashNeeded > 1e-6) {
    if (totalLiquidCapacity >= redemptionCashNeeded) {
      // Drain liquid sleeves cleanly, prioritizing Cash Reserve first, then remaining liquid capacity pro-rata
      let remainingNeed = redemptionCashNeeded;
      const cashIdx = 7;
      const cashUsed = Math.min(remainingNeed, sleeveLiquidPool[cashIdx]);
      remainingValues[cashIdx] -= cashUsed;
      remainingNeed -= cashUsed;

      if (remainingNeed > 1e-9) {
        const otherLiquidTotal = totalLiquidCapacity - sleeveLiquidPool[cashIdx];
        if (otherLiquidTotal > 1e-9) {
          const ratio = Math.min(1, remainingNeed / otherLiquidTotal);
          for (let i = 0; i < ASSET_SLEEVES.length; i++) {
            if (i === cashIdx) continue;
            remainingValues[i] -= sleeveLiquidPool[i] * ratio;
          }
        }
      }
    } else {
      // Liquid reserves exhausted — must fire-sell illiquid sleeves at secondary discounts!
      for (let i = 0; i < ASSET_SLEEVES.length; i++) {
        remainingValues[i] -= sleeveLiquidPool[i];
      }
      const shortfall = redemptionCashNeeded - totalLiquidCapacity;
      liquidityShortfallPct = shortfall / totalPostShockValue;

      // Weighted average fire-sale haircut across remaining illiquid pool
      const remainingIlliqTotal = remainingValues.reduce((a, b) => a + b, 0);
      if (remainingIlliqTotal > 1e-6) {
        let weightedHaircut = 0;
        for (let i = 0; i < ASSET_SLEEVES.length; i++) {
          weightedHaircut += (remainingValues[i] / remainingIlliqTotal) * ASSET_SLEEVES[i].fireSaleHaircut;
        }
        const effectiveHaircut = Math.min(0.45, Math.max(0.15, weightedHaircut));
        // To raise `shortfall` net cash at haircut h, must liquidate shortfall / (1 - h) of NAV
        const grossLiquidated = Math.min(remainingIlliqTotal, shortfall / (1 - effectiveHaircut));
        const haircutLoss = grossLiquidated * effectiveHaircut;
        fireSaleDragPct = haircutLoss; // relative to $1 initial AUM

        const stripRatio = grossLiquidated / remainingIlliqTotal;
        for (let i = 0; i < ASSET_SLEEVES.length; i++) {
          remainingValues[i] *= 1 - stripRatio;
        }
      }
    }
  }

  // Post-redemption Denominator Effect: compute illiquidity score of surviving portfolio
  const remainingTotal = Math.max(1e-6, remainingValues.reduce((a, b) => a + b, 0));
  let postRedemptionIlliquidityScore = 0;
  for (let i = 0; i < ASSET_SLEEVES.length; i++) {
    postRedemptionIlliquidityScore +=
      (remainingValues[i] / remainingTotal) * ASSET_SLEEVES[i].illiquidityScore;
  }
  const denominatorEffectDrift = postRedemptionIlliquidityScore - baselineIlliquidityScore;

  const totalReturnPct = priceImpactPct + incomeCushionPct - fireSaleDragPct;
  const dollarImpactM = totalReturnPct * INITIAL_AUM_MILLIONS;
  const fireSaleLossDollarM = fireSaleDragPct * INITIAL_AUM_MILLIONS;

  let liquidityStatus: 'COVERED' | 'STRAINED' | 'FIRE-SALE' = 'COVERED';
  if (fireSaleDragPct > 0.0001) {
    liquidityStatus = 'FIRE-SALE';
  } else if (
    regime.isLiquidityCrisis &&
    (redemptionCoverageRatio < 1.35 || postRedemptionIlliquidityScore > mandate.maxIlliquidityCap + 10)
  ) {
    liquidityStatus = 'STRAINED';
  }

  return {
    regime,
    sleeveImpacts,
    priceImpactPct,
    incomeCushionPct,
    fireSaleDragPct,
    totalReturnPct,
    dollarImpactM,
    redemptionDemandPct,
    liquidCapacityPct,
    redemptionCoverageRatio,
    liquidityShortfallPct,
    fireSaleLossDollarM,
    baselineIlliquidityScore,
    postRedemptionIlliquidityScore,
    denominatorEffectDrift,
    liquidityStatus,
  };
}

export function simulateAllRegimes(
  rawWeights: number[],
  mandate: ClientMandate
): StressRegimeResult[] {
  return STRESS_REGIMES.map((regime) => simulateStressRegime(rawWeights, regime, mandate));
}

/**
 * Generates live Institutional CIO Diagnosis & concrete quantitative counterfactual suggestion.
 */
export function generateCIODiagnosis(
  rawWeights: number[],
  mandate: ClientMandate,
  mcResult: MonteCarloResult,
  mctrResult: MCTRAnalysis,
  stressResults: StressRegimeResult[],
  optimalConstrainedWeights: number[]
): CIODiagnosis {
  const weights = normalizeWeights(rawWeights);
  const metrics = mcResult.metrics;
  const freezeStress = stressResults.find((r) => r.regime.id === 'liquidity-freeze') ?? stressResults[3];
  const stagflationStress = stressResults.find((r) => r.regime.id === 'stagflation') ?? stressResults[0];

  // 1. Sharpe Efficiency score (0-100)
  const optMetrics = evaluatePortfolioMetrics(optimalConstrainedWeights, mandate);
  const sharpeRatioToOpt = optMetrics.sharpe > 0 ? metrics.sharpe / optMetrics.sharpe : 0.5;
  const sharpeScore = Math.round(Math.min(100, Math.max(15, sharpeRatioToOpt * 100)));

  // 2. MCTR Concentration score (penalize single sleeve > 40% of total risk)
  const topPct = mctrResult.topRiskContributor.pctContributionToRisk;
  const mctrScore = Math.round(Math.min(100, Math.max(15, 118 - topPct * 1.45)));

  // 3. Illiquidity Budget score
  const illiqGap = mandate.maxIlliquidityCap - metrics.illiquidityScore;
  const illiqScore =
    illiqGap >= 0
      ? Math.round(Math.min(100, 78 + Math.min(22, illiqGap * 1.1)))
      : Math.round(Math.max(10, 62 + illiqGap * 2.4));

  // 4. Inflation Protection score
  const infGap = metrics.inflationBeta - mandate.minInflationBeta;
  const infScore = Math.round(Math.min(100, Math.max(15, 76 + infGap * 95)));

  const guardrailPenalty = (5 - metrics.passedCount) * 7;
  const overallScore = Math.round(
    Math.max(
      12,
      Math.min(
        100,
        sharpeScore * 0.3 + mctrScore * 0.2 + illiqScore * 0.28 + infScore * 0.22 - guardrailPenalty
      )
    )
  );

  const grade: CIODiagnosis['grade'] =
    overallScore >= 92
      ? 'A+'
      : overallScore >= 85
      ? 'A'
      : overallScore >= 79
      ? 'A-'
      : overallScore >= 73
      ? 'B+'
      : overallScore >= 66
      ? 'B'
      : overallScore >= 58
      ? 'C+'
      : overallScore >= 48
      ? 'C'
      : 'D';

  const statusFromScore = (s: number, breached = false): 'STRONG' | 'SOLID' | 'WATCH' | 'BREACH' => {
    if (breached) return 'BREACH';
    if (s >= 84) return 'STRONG';
    if (s >= 68) return 'SOLID';
    return 'WATCH';
  };

  const pillars: CIODiagnosis['pillars'] = [
    {
      label: 'Sharpe Efficiency',
      score: sharpeScore,
      status: statusFromScore(sharpeScore),
      summary: `${metrics.sharpe.toFixed(2)} vs ${optMetrics.sharpe.toFixed(2)} mandate frontier max`,
      conceptId: 'illiquidity-premium',
    },
    {
      label: 'MCTR Risk Balance',
      score: mctrScore,
      status: statusFromScore(mctrScore, topPct > 65),
      summary: `${mctrResult.topRiskContributor.sleeve.shortName} drives ${topPct.toFixed(0)}% of risk`,
      conceptId: 'mctr',
    },
    {
      label: 'Illiquidity Budget',
      score: illiqScore,
      status: statusFromScore(illiqScore, illiqGap < -0.05),
      summary: `${metrics.illiquidityScore.toFixed(1)}% / ${mandate.maxIlliquidityCap}% cap`,
      conceptId: 'denominator-effect',
    },
    {
      label: 'Inflation Shield',
      score: infScore,
      status: statusFromScore(infScore, infGap < -0.005),
      summary: `${metrics.inflationBeta.toFixed(2)}β (${stagflationStress.totalReturnPct >= 0 ? '+' : ''}${(stagflationStress.totalReturnPct * 100).toFixed(1)}% CPI shock)`,
      conceptId: 'inflation-pass-through',
    },
  ];

  // Build tailored commentary items
  const commentary: CIODiagnosis['commentary'] = [];

  if (illiqGap < -0.05) {
    commentary.push({
      text: `Illiquidity ceiling breached: ${metrics.illiquidityScore.toFixed(1)}% exceeds the ${mandate.shortName} ${mandate.maxIlliquidityCap}% cap by ${Math.abs(illiqGap).toFixed(1)} pts. In a 2008-style freeze, outflows trigger ${
        freezeStress.fireSaleDragPct > 0
          ? `a -${(freezeStress.fireSaleDragPct * 100).toFixed(1)}% secondary fire-sale loss`
          : `a +${freezeStress.denominatorEffectDrift.toFixed(1)} pt Denominator Effect spike`
      }.`,
      conceptId: 'denominator-effect',
      severity: 'critical',
    });
  } else {
    commentary.push({
      text: `Illiquidity budget compliant at ${metrics.illiquidityScore.toFixed(1)}% (${illiqGap.toFixed(1)} pts below the ${mandate.maxIlliquidityCap}% cap). Liquid reserves cover ${freezeStress.redemptionCoverageRatio.toFixed(2)}x of a ${(freezeStress.redemptionDemandPct * 100).toFixed(0)}% redemption wave.`,
      conceptId: 'illiquidity-premium',
      severity: freezeStress.liquidityStatus === 'COVERED' ? 'positive' : 'warning',
    });
  }

  if (topPct > 45) {
    commentary.push({
      text: `Concentrated risk budget: ${mctrResult.topRiskContributor.sleeve.shortName} holds ${(mctrResult.topRiskContributor.weight * 100).toFixed(0)}% of capital but generates ${topPct.toFixed(1)}% of total volatility (${mctrResult.topRiskContributor.riskToWeightRatio.toFixed(1)}x risk leverage).`,
      conceptId: 'mctr',
      severity: 'warning',
    });
  } else {
    commentary.push({
      text: `Well-diversified risk contribution: largest MCTR driver (${mctrResult.topRiskContributor.sleeve.shortName}) is contained at ${topPct.toFixed(1)}% of portfolio volatility.`,
      conceptId: 'mctr',
      severity: 'positive',
    });
  }

  if (metrics.duration > 3.6 && weights[3] < 0.12) {
    commentary.push({
      text: `Elevated rate sensitivity (${metrics.duration.toFixed(1)} yr duration) with only ${(weights[3] * 100).toFixed(0)}% in floating-rate Private Credit. Expanding direct lending adds 8.4% cash yield while hedging +300 bps rate shocks.`,
      conceptId: 'floating-rate-duration',
      severity: 'warning',
    });
  } else {
    commentary.push({
      text: `Balanced duration profile (${metrics.duration.toFixed(1)} yrs) with ${(metrics.cashYield * 100).toFixed(2)}% portfolio cash yield and ${(mcResult.cvar95Pct * 100).toFixed(1)}% 1Y 95% CVaR ($${mcResult.cvar95DollarM.toFixed(1)}M tail risk).`,
      conceptId: 'cvar-95',
      severity: 'neutral',
    });
  }

  // Construct an actionable, mathematically evaluated counterfactual suggestion
  let suggestedWeights = [...weights];
  let actionTitle = '';

  if (illiqGap < -0.05) {
    // Shift toward mandate-compliant frontier blend to eliminate illiquidity breach
    suggestedWeights = weights.map((w, i) => w * 0.45 + optimalConstrainedWeights[i] * 0.55);
    // Ensure strict compliance
    let check = evaluatePortfolioMetrics(suggestedWeights, mandate);
    if (check.illiquidityScore > mandate.maxIlliquidityCap) {
      suggestedWeights = [...optimalConstrainedWeights];
    }
    actionTitle = `Rebalance Under ${mandate.maxIlliquidityCap}% Illiquidity Cap`;
  } else if (metrics.cashYield < mandate.minCashYield || metrics.inflationBeta < mandate.minInflationBeta) {
    // Shift +15% into Core Infra (idx 0) & Private Credit (idx 3) funded from Equities/Bonds/Cash
    const shiftTotal = 0.15;
    const fundingIndices = [4, 5, 7];
    const availFunding = fundingIndices.reduce((acc, idx) => acc + weights[idx], 0);
    const actualShift = Math.min(shiftTotal, availFunding * 0.75);
    const next = [...weights];
    if (actualShift > 0.02) {
      for (const idx of fundingIndices) {
        next[idx] -= actualShift * (weights[idx] / availFunding);
      }
      // Split between Core Infra & Private Credit respecting illiquidity headroom
      next[0] += actualShift * 0.55;
      next[3] += actualShift * 0.45;
      const testM = evaluatePortfolioMetrics(next, mandate);
      suggestedWeights =
        testM.illiquidityScore <= mandate.maxIlliquidityCap
          ? normalizeWeights(next)
          : weights.map((w, i) => w * 0.35 + optimalConstrainedWeights[i] * 0.65);
    } else {
      suggestedWeights = [...optimalConstrainedWeights];
    }
    actionTitle = 'Add Core Infra & Private Credit Yield Cushion';
  } else {
    // Blend 50% toward Constrained Max Sharpe to lift risk-adjusted efficiency
    suggestedWeights = normalizeWeights(
      weights.map((w, i) => w * 0.35 + optimalConstrainedWeights[i] * 0.65)
    );
    actionTitle = 'Optimize Toward Mandate Efficient Frontier';
  }

  const nextMetrics = evaluatePortfolioMetrics(suggestedWeights, mandate);
  const deltaReturnPct = (nextMetrics.expectedReturn - metrics.expectedReturn) * 100;
  const deltaVolPct = (nextMetrics.volatility - metrics.volatility) * 100;
  const deltaYieldPct = (nextMetrics.cashYield - metrics.cashYield) * 100;
  const deltaIlliquidityPts = nextMetrics.illiquidityScore - metrics.illiquidityScore;

  const rationale =
    illiqGap < -0.05
      ? `Trimming illiquid sleeves into liquid reserves and Core Infra reduces your Illiquidity Score by ${Math.abs(deltaIlliquidityPts).toFixed(1)} pts (to ${nextMetrics.illiquidityScore.toFixed(1)}% ≤ ${mandate.maxIlliquidityCap}% cap) while moving Sharpe to ${nextMetrics.sharpe.toFixed(2)}.`
      : `Shifting toward Core Infrastructure & Private Credit ${
          deltaYieldPct >= 0 ? `raises cash yield by +${deltaYieldPct.toFixed(2)}%` : `preserves ${(nextMetrics.cashYield * 100).toFixed(2)}% cash yield`
        }, shifts volatility by ${deltaVolPct >= 0 ? '+' : ''}${deltaVolPct.toFixed(2)}%, and lifts Sharpe to ${nextMetrics.sharpe.toFixed(2)} while keeping your Illiquidity Ratio at ${nextMetrics.illiquidityScore.toFixed(1)}% (under the ${mandate.maxIlliquidityCap}% cap).`;

  const headline = metrics.allGuardrailsPassed
    ? `Mandate Compliant (${metrics.passedCount}/5 Guardrails) — ${grade} Institutional Grade`
    : `Action Required (${metrics.passedCount}/5 Guardrails Passed) — Review Highlighted Breaches`;

  return {
    grade,
    overallScore,
    headline,
    pillars,
    commentary,
    suggestion: {
      title: actionTitle,
      rationale,
      suggestedWeights,
      deltaReturnPct,
      deltaVolPct,
      deltaYieldPct,
      deltaIlliquidityPts,
      resultingIlliquidityScore: nextMetrics.illiquidityScore,
    },
  };
}
