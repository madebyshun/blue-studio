import {isValidBaseAddress} from './auth';

export const BASE_MAINNET_CHAIN_ID=8453 as const;
export const BASE_SEPOLIA_CHAIN_ID=84532 as const;

export type BillingPlan={
  id:'starter'|'studio'|'pro';
  name:string;
  priceUsdMonthly:number;
  includedCreditsUsd:number;
  highlights:string[];
};

export const WEB2_PLANS:BillingPlan[]=[
  {
    id:'starter',
    name:'Starter',
    priceUsdMonthly:9,
    includedCreditsUsd:4.5,
    highlights:['All 16 Taste Presets','1–4 parallel image variants','Private workspace & ZIP export']
  },
  {
    id:'studio',
    name:'Studio',
    priceUsdMonthly:25,
    includedCreditsUsd:12.5,
    highlights:['3-Step Video Director (I2V + FFmpeg)','Priority worker queue','REST API & MCP access']
  },
  {
    id:'pro',
    name:'Pro',
    priceUsdMonthly:50,
    includedCreditsUsd:25,
    highlights:['Higher monthly spend cap','Custom Brand Kits & shared packs','Pay-as-you-go Base USDC / x402 top-ups']
  }
];

export type BillingStatus={
  web2CardReady:boolean;
  baseX402Ready:boolean;
  baseChainId:typeof BASE_MAINNET_CHAIN_ID|typeof BASE_SEPOLIA_CHAIN_ID;
  plans:BillingPlan[];
  missingEnv:string[];
};

export function getBillingStatus(env:NodeJS.ProcessEnv=process.env):BillingStatus{
  const missingEnv:string[]=[];
  const web2CardReady=Boolean(env.STRIPE_SECRET_KEY||env.CROSSMINT_API_KEY);
  const payTo=env.X402_PAY_TO_ADDRESS||'';
  const baseX402Ready=isValidBaseAddress(payTo);
  if(!web2CardReady)missingEnv.push('STRIPE_SECRET_KEY or CROSSMINT_API_KEY');
  if(!baseX402Ready)missingEnv.push('X402_PAY_TO_ADDRESS');
  const baseChainId=env.BASE_NETWORK==='sepolia'?BASE_SEPOLIA_CHAIN_ID:BASE_MAINNET_CHAIN_ID;
  return {web2CardReady,baseX402Ready,baseChainId,plans:WEB2_PLANS,missingEnv};
}

export type X402PaymentRequirement={
  scheme:'exact';
  network:'base'|'base-sepolia';
  chainId:8453|84532;
  asset:'USDC';
  maxAmountMicros:number;
  payTo:string;
  resource:string;
  expiresAt:string;
};

/**
 * Builds an x402 HTTP 402 Payment Required payload for Base USDC pay-per-run requests.
 * Requires an explicit verified payTo address — never invents or hardcodes a wallet.
 */
export function buildX402PaymentRequired(opts:{
  payTo:string;
  amountMicros:number;
  resource:string;
  testnet?:boolean;
  ttlSeconds?:number;
  nowMs?:number;
}):X402PaymentRequirement{
  if(!isValidBaseAddress(opts.payTo))throw new Error('Valid Base payTo address is required for x402');
  if(!Number.isSafeInteger(opts.amountMicros)||opts.amountMicros<=0)throw new Error('Positive amountMicros is required');
  const now=opts.nowMs??Date.now();
  const ttl=Math.max(60,Math.min(600,opts.ttlSeconds??300));
  return {
    scheme:'exact',
    network:opts.testnet?'base-sepolia':'base',
    chainId:opts.testnet?BASE_SEPOLIA_CHAIN_ID:BASE_MAINNET_CHAIN_ID,
    asset:'USDC',
    maxAmountMicros:opts.amountMicros,
    payTo:opts.payTo,
    resource:opts.resource,
    expiresAt:new Date(now+ttl*1000).toISOString()
  };
}

/**
 * Computes transparent contribution margin matching docs/06-business-and-brand.md.
 */
export function estimateUnitEconomics(input:{
  netRevenueUsd:number;
  providerAiUsd:number;
  infraUsd:number;
  feesAndRefundsUsd:number;
}){
  const contributionUsd=Number((input.netRevenueUsd-input.providerAiUsd-input.infraUsd-input.feesAndRefundsUsd).toFixed(4));
  const marginPct=input.netRevenueUsd>0?Number(((contributionUsd/input.netRevenueUsd)*100).toFixed(2)):0;
  return {contributionUsd,marginPct,meetsTarget:marginPct>=50};
}
