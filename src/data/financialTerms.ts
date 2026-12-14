import { ConceptId } from './concepts';

export type FinancialTermId =
  | 'expected-return'
  | 'volatility'
  | 'sharpe-ratio'
  | 'cash-yield'
  | 'illiquidity-score'
  | 'mandate-guardrails'
  | 'efficient-frontier'
  | 'max-sharpe'
  | 'min-risk'
  | 'inflation-beta'
  | 'cholesky-rf'
  | 'monte-carlo'
  | 'mandate-pass'
  | 'cagr'
  | 'percentile-cone'
  | 'var-95'
  | 'cvar-95'
  | 'mctr'
  | 'capital-appreciation'
  | 'stagflation'
  | 'duration'
  | 'denominator-effect'
  | 'fire-sale-drag'
  | 'liquidity-coverage'
  | 'illiquidity-drift';

export interface FinancialTermDefinition {
  id: FinancialTermId;
  term: string;
  category: 'Return & Yield' | 'Risk & Tail' | 'Portfolio Theory' | 'Macro & Liquidity';
  meaning: string;
  assetManagementWhy: string;
  inThisLab?: string;
  relatedConceptId?: ConceptId;
}

export const FINANCIAL_TERMS: Record<FinancialTermId, FinancialTermDefinition> = {
  'expected-return': {
    id: 'expected-return',
    term: 'Expected Return',
    category: 'Return & Yield',
    meaning:
      'The annualized total return a portfolio is projected to earn on average, combining ongoing cash income (yield) and long-term asset price growth (capital appreciation).',
    assetManagementWhy:
      'Asset managers size expected return against each client’s target hurdle (such as CPI + 4% for a superannuation fund) to ensure liabilities or payouts can be met.',
    inThisLab: 'Calculated as the weighted sum of each of the 8 asset sleeves’ expected returns.',
  },
  volatility: {
    id: 'volatility',
    term: 'Annualized Volatility (σ)',
    category: 'Risk & Tail',
    meaning:
      'The standard deviation of annual portfolio returns—measuring how widely returns fluctuate around the average in a typical year.',
    assetManagementWhy:
      'Lower volatility smooths the compounding path and reduces the chance of painful drawdowns that force clients to sell at the bottom.',
    inThisLab:
      'Computed using the full 8×8 asset covariance matrix (Σ), capturing how diversification across uncorrelated sleeves dampens total risk.',
  },
  'sharpe-ratio': {
    id: 'sharpe-ratio',
    term: 'Sharpe Ratio',
    category: 'Portfolio Theory',
    meaning:
      'Risk-adjusted return: how much excess return above the Risk-Free Rate (4.25%) the portfolio earns per unit of volatility: (Expected Return − RF) / Volatility.',
    assetManagementWhy:
      'A higher Sharpe ratio means you are being compensated more efficiently for every unit of risk taken, rather than just taking more risk to chase return.',
    inThisLab:
      'Used to color-code the 1,500 simulated portfolios in the 3D Frontier Observatory and identify the optimal Max Sharpe portfolio.',
  },
  'cash-yield': {
    id: 'cash-yield',
    term: 'Cash Yield',
    category: 'Return & Yield',
    meaning:
      'The annual income distributed in cash—such as infrastructure tolls, private credit interest coupons, real estate rents, and bond/dividend payouts—before any price appreciation.',
    assetManagementWhy:
      'High contractual cash yield provides steady liquidity to pay pension benefits or insurance claims without having to sell assets during a downturn.',
    inThisLab:
      'Shown both as a top-level metric and in the Income vs. Growth Attribution breakdown.',
    relatedConceptId: 'illiquidity-premium',
  },
  'illiquidity-score': {
    id: 'illiquidity-score',
    term: 'Illiquidity Score & Cap',
    category: 'Macro & Liquidity',
    meaning:
      'A 0–100% measure of how much capital is locked in private or slow-to-trade assets (infrastructure, private credit, real estate) versus daily-liquid public markets.',
    assetManagementWhy:
      'Private assets can earn an illiquidity premium, but exceeding a fund’s illiquidity cap risks gating redemptions or forced fire-sales when clients withdraw cash.',
    inThisLab:
      'Each client mandate enforces its own maximum illiquidity cap (e.g., 45% for Superannuation, 25% for Wealth Open-Ended).',
    relatedConceptId: 'illiquidity-premium',
  },
  'mandate-guardrails': {
    id: 'mandate-guardrails',
    term: 'Mandate Guardrails',
    category: 'Portfolio Theory',
    meaning:
      'The five binding investment rules set by a client’s Investment Policy Statement (IPS): minimum return, maximum volatility, maximum illiquidity cap, minimum cash yield, and minimum inflation beta.',
    assetManagementWhy:
      'Institutional asset managers cannot simply maximize return—they must stay compliant with client-specific risk, income, and liquidity constraints at all times.',
    inThisLab:
      'Live-checked across all 5 rules in the top status badge and the Portfolio Review Checks tab.',
  },
  'efficient-frontier': {
    id: 'efficient-frontier',
    term: '3D Efficient Frontier',
    category: 'Portfolio Theory',
    meaning:
      'The curve (or surface) of optimal portfolios that deliver the highest possible expected return for a given level of risk—or the lowest risk for a given return.',
    assetManagementWhy:
      'Visualizing the frontier helps portfolio managers spot inefficient allocations ("inside" the frontier) and rebalance toward higher risk-adjusted efficiency.',
    inThisLab:
      'Plotted in 3D with Volatility (X), Expected Return (Y), and selectable Z-axis (Yield, Inflation β, or Illiquidity) across 1,500 random portfolios.',
  },
  'max-sharpe': {
    id: 'max-sharpe',
    term: 'Max Sharpe Portfolio',
    category: 'Portfolio Theory',
    meaning:
      'The single portfolio allocation that achieves the highest Sharpe ratio (return per unit of risk) while respecting the active mandate’s illiquidity cap.',
    assetManagementWhy:
      'Serves as the mathematical "tangency" benchmark for capital efficiency before layering on bespoke client preferences.',
    inThisLab:
      'Solved exactly by the Frontier Optimizer and available as a one-click preset.',
  },
  'min-risk': {
    id: 'min-risk',
    term: 'Min Risk (Minimum Variance)',
    category: 'Portfolio Theory',
    meaning:
      'The portfolio mix that produces the lowest possible annualized volatility across the 8 asset sleeves while staying within the mandate’s illiquidity cap.',
    assetManagementWhy:
      'Useful for defensive mandates or capital-preservation sleeves where minimizing drawdowns matters more than maximizing upside.',
    inThisLab:
      'Solved by the Frontier Optimizer; blends low-volatility liquid assets with diversifying real assets.',
  },
  'inflation-beta': {
    id: 'inflation-beta',
    term: 'Inflation Beta (β)',
    category: 'Macro & Liquidity',
    meaning:
      'Measures how strongly a portfolio’s returns respond when inflation rises by 1%. A beta of +0.60 means returns tend to rise by 0.60% per 1% surprise jump in CPI.',
    assetManagementWhy:
      'Real assets with CPI-linked contracts (regulated utilities, toll roads, real estate) protect purchasing power when inflation erodes nominal bonds.',
    relatedConceptId: 'inflation-pass-through',
  },
  'cholesky-rf': {
    id: 'cholesky-rf',
    term: '8×8 Cholesky & Risk-Free Rate (RF)',
    category: 'Portfolio Theory',
    meaning:
      'Cholesky decomposition factors the 8×8 asset correlation matrix into a lower-triangular matrix (L·Lᵀ = Σ) so simulated shocks preserve realistic co-movements across assets. RF (4.25%) is the baseline cash/treasury rate.',
    assetManagementWhy:
      'Without correlated shocks, simulations would understate how equities, credit, and real estate move together during market stress.',
    inThisLab:
      'Powers all 500 correlated 10-year Monte Carlo paths and Sharpe ratio calculations (RF = 4.25%).',
  },
  'monte-carlo': {
    id: 'monte-carlo',
    term: 'Monte Carlo Simulation',
    category: 'Risk & Tail',
    meaning:
      'A computational technique that runs hundreds of randomized, correlated market paths over 10 years to map out the full range of possible future wealth outcomes.',
    assetManagementWhy:
      'Single-point averages hide sequence-of-returns risk. Monte Carlo shows the probability of actually hitting a client’s long-term return target.',
    inThisLab:
      'Simulates 500 correlated 10-year paths starting from $100M AUM.',
  },
  'mandate-pass': {
    id: 'mandate-pass',
    term: 'Mandate Pass Probability',
    category: 'Portfolio Theory',
    meaning:
      'The percentage of the 500 simulated 10-year Monte Carlo paths whose compound annual return meets or exceeds the client mandate’s target return.',
    assetManagementWhy:
      'Gives investment committees a concrete confidence level (e.g., 65% vs 35%) on whether a strategy will fulfill its long-term obligations.',
  },
  cagr: {
    id: 'cagr',
    term: 'CAGR (Compound Annual Growth Rate)',
    category: 'Return & Yield',
    meaning:
      'The smoothed annual rate at which the portfolio grows over the 10-year horizon, accounting for compounding.',
    assetManagementWhy:
      'Because volatility drags down compounding ("volatility drag"), median CAGR is typically lower than simple arithmetic expected return.',
  },
  'percentile-cone': {
    id: 'percentile-cone',
    term: 'P10–P90 Percentile Cone',
    category: 'Risk & Tail',
    meaning:
      'The shaded fan showing the spread of outcomes: P10 is the 10th percentile (a bad 1-in-10 market decade), P50 is the median, and P90 is the 90th percentile (a strong decade).',
    assetManagementWhy:
      'Helps trustees see both upside potential and downside dispersion over a 10-year horizon.',
  },
  'var-95': {
    id: 'var-95',
    term: '1Y 95% Value at Risk (VaR)',
    category: 'Risk & Tail',
    meaning:
      'The 1-year loss threshold that is only exceeded in the worst 5% of simulated outcomes (1-in-20 bad year).',
    assetManagementWhy:
      'A standard risk-desk benchmark for sizing short-term drawdown tolerance, though it does not measure how severe losses are beyond the 5% cutoff.',
    relatedConceptId: 'cvar-95',
  },
  'cvar-95': {
    id: 'cvar-95',
    term: '95% Conditional VaR (CVaR)',
    category: 'Risk & Tail',
    meaning:
      'Also called Expected Shortfall: the average loss across the worst 5% of 1-year outcomes—capturing true tail severity beyond the VaR threshold.',
    assetManagementWhy:
      'Preferred by institutional risk committees because it reveals how deep crisis losses can get, not just where the worst 5% begins.',
    relatedConceptId: 'cvar-95',
  },
  mctr: {
    id: 'mctr',
    term: 'Marginal Contribution to Risk (MCTR)',
    category: 'Risk & Tail',
    meaning:
      'Measures each sleeve’s true share of total portfolio volatility, accounting for both its own volatility and how it correlates with every other sleeve.',
    assetManagementWhy:
      'A sleeve with 25% of capital can easily drive 50%+ of total risk if it is volatile and highly correlated. MCTR exposes hidden risk concentration.',
    relatedConceptId: 'mctr',
  },
  'capital-appreciation': {
    id: 'capital-appreciation',
    term: 'Capital Appreciation vs. Yield',
    category: 'Return & Yield',
    meaning:
      'Total expected return split into two sources: contractual Cash Yield (income paid out) and Capital Appreciation (price/NAV growth over time).',
    assetManagementWhy:
      'Income-heavy portfolios are steadier and less reliant on market multiple expansion, whereas growth-heavy portfolios carry more valuation risk.',
  },
  stagflation: {
    id: 'stagflation',
    term: 'Stagflation Regime',
    category: 'Macro & Liquidity',
    meaning:
      'A macro environment combining persistent high inflation (+450 bps CPI shock) with stagnant or slowing economic growth.',
    assetManagementWhy:
      'Traditional 60/40 equity-bond portfolios often suffer together in stagflation, making inflation-linked real assets essential stabilizers.',
    relatedConceptId: 'inflation-pass-through',
  },
  duration: {
    id: 'duration',
    term: 'Interest-Rate Duration',
    category: 'Macro & Liquidity',
    meaning:
      'Sensitivity of an asset’s price to a +1% rise in interest rates, measured in years. A 6.5-year duration bond loses roughly 6.5% when yields jump 1%.',
    assetManagementWhy:
      'Pairing long-duration fixed income with floating-rate private credit (0.4 yr duration) protects portfolios during aggressive central-bank rate hikes.',
    relatedConceptId: 'floating-rate-duration',
  },
  'denominator-effect': {
    id: 'denominator-effect',
    term: 'Denominator Effect',
    category: 'Macro & Liquidity',
    meaning:
      'When public markets drop or liquid assets are sold to meet outflows, total portfolio value shrinks while private assets reprice slowly—causing illiquid % to spike.',
    assetManagementWhy:
      'Can push a compliant fund above its illiquidity limit during a crisis, forcing painful secondary sales.',
    relatedConceptId: 'denominator-effect',
  },
  'fire-sale-drag': {
    id: 'fire-sale-drag',
    term: 'Fire-Sale Haircut / Drag',
    category: 'Macro & Liquidity',
    meaning:
      'The forced discount loss incurred when a fund runs out of liquid reserves during a redemption wave and must sell illiquid private assets at steep secondary-market haircuts.',
    assetManagementWhy:
      'Maintaining an adequate liquid buffer prevents permanent capital impairment during market freezes.',
    relatedConceptId: 'denominator-effect',
  },
  'liquidity-coverage': {
    id: 'liquidity-coverage',
    term: 'Liquidity Coverage Ratio',
    category: 'Macro & Liquidity',
    meaning:
      'The ratio of available liquid reserves (public equities, bonds, cash) to stressed redemption outflows (e.g., 25% outflow wave). Above 1.0x means outflows are fully covered.',
    assetManagementWhy:
      'Directly measures whether an open-ended fund or insurer can honor investor withdrawals without gating or fire-sales.',
  },
  'illiquidity-drift': {
    id: 'illiquidity-drift',
    term: 'Post-Redemption Illiquidity Drift',
    category: 'Macro & Liquidity',
    meaning:
      'How much the portfolio’s Illiquidity Score rises after liquid assets are paid out to meet a crisis redemption wave.',
    assetManagementWhy:
      'Even if a fund starts below its illiquidity cap, redemptions can cause illiquidity to drift well above the mandate limit.',
    relatedConceptId: 'denominator-effect',
  },
};
