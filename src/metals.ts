// SPDX-License-Identifier: MIT
// Copyright 2026 Future Edge Group FZE
// Prices are supplied by the caller in USD per troy ounce.
export const grams = 31.1034768;
export type Quote = {price:number;timestamp:string};
export const positive = (value:unknown):value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

export function ratioForDay(gold?:Quote, silver?:Quote) {
  if (!gold || !silver || !positive(gold.price) || !positive(silver.price)
    || gold.timestamp.slice(0,10) !== silver.timestamp.slice(0,10)) return null;
  return gold.price/silver.price;
}

export function metalValue(weight:number, unit:'g'|'oz', purity:number, usdPerOunce:number,
    localPerUsd:number, premiumPct:number, payoutPct:number) {
  if ((unit!=='g' && unit!=='oz') || ![weight,purity,usdPerOunce,localPerUsd].every(positive) || weight>1e9 || purity>1 ||
      !Number.isFinite(premiumPct) || premiumPct<0 || premiumPct>1000 ||
      !Number.isFinite(payoutPct) || payoutPct<0 || payoutPct>100) return null;
  const fineGrams = weight * (unit === 'g' ? 1 : grams) * purity;
  const perGram = usdPerOunce * localPerUsd / grams;
  const melt = fineGrams * perGram;
  const cost = melt*(1+premiumPct/100);
  const payout = melt*payoutPct/100;
  return {fineGrams,perGram,perItemGram:perGram*purity,melt,cost,payout,spread:cost-payout};
}
