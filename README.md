# iPulse AI Finance Tools

Run 14 investment, borrowing, retirement and precious metal calculators on your own inputs. The models use no network calls or runtime dependencies. They run in Node.js and in browsers. The [iPulse AI directory](https://ipulseai.com/tools) also includes 12 independently released calculators listed below.

[Download the offline demo](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/download/v1.0.0/demo.html) · [View the release](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) · [Read the license](LICENSE)

## Run a calculation

With Node.js 24, install the package directly from the GitHub release.

```sh
npm install https://github.com/TheFutureEdge/ipulse-finance-tools/releases/download/v1.0.0/thefutureedge-ipulse-finance-tools-1.0.0.tgz
```

```js
import { calculate, defaults, metalValue, amountText } from '@thefutureedge/ipulse-finance-tools';

const cd = calculate('cd', {
  ...defaults('cd'), deposit: '10000', apy: '4.5', date: '2027-01-01', months: '12'
});
console.log(cd.value); // $10,450.00

// Example price in USD per troy ounce. The item weighs 10 g and is 18K gold.
const gold = metalValue(10, 'g', 18/24, 3606.28, 1, 5, 95);
if (gold) console.log(amountText(gold.melt)); // 869.58

// Sterling silver at a user-supplied price with a 90% dealer payout.
const silver = metalValue(20, 'g', 0.925, 30, 1, 0, 90);
if (silver) console.log(amountText(silver.payout));
```

## Model guide

- [Twelve worksheets](src/finance.ts) accept strings keyed by the model’s fields. Start with `defaults(model)` and inspect `fields[model]` for labels, ranges and example values. The result includes a headline, formatted value, metrics, table and a note on assumptions. Invalid inputs throw a `RangeError`.
- [Gold and silver](src/metals.ts) use `metalValue(weight, unit, purity, usdPerOunce, localPerUsd, premiumPct, payoutPct)`. Units are grams (`g`) or troy ounces (`oz`). Supply a fine fraction between zero and one, excluding zero. Divide karat by 24 or fineness by 1,000. The result includes fine grams, melt value, purchase cost, payout and spread. Invalid inputs return `null`. The live website supplies its own prices. No market data subscription is required to use the model.
- Monetary inputs are in major currency units. Enter 5 for a rate of 5%. Monetary reports display at most two decimals. Fractional holdings, physical weights and rates retain their own precision. `allocateMoney` reconciles allocations to whole cents by largest remainder, with ties broken in input order.
- Growth scenarios use example rates and month-end deposits. Mortgage results model principal and interest. The Roth IRA worksheet models growth and purchasing power only. Check the returned assumptions before interpreting results. All example values are illustrative.

## Live calculators and source

The 12 standalone projects have their own licenses and release histories. Model keys identify the 14 tools covered by this package. The [machine-readable catalog](catalog.json) connects the pages to their released code.

| Calculator | Model key or repository | Source release |
| --- | --- | --- |
| [ETF overlap tool](https://ipulseai.com/tools/etf-overlap-tool) | [etf-overlap](https://github.com/TheFutureEdge/etf-overlap) | [v1.2.0](https://github.com/TheFutureEdge/etf-overlap/releases/tag/v1.2.0) |
| [Savings rate calculator](https://ipulseai.com/tools/savings-rate-calculator) | [savings-rate-calculator](https://github.com/TheFutureEdge/savings-rate-calculator) | [v1.1.0](https://github.com/TheFutureEdge/savings-rate-calculator/releases/tag/v1.1.0) |
| [Investment goal calculator](https://ipulseai.com/tools/investment-goal-calculator) | [investment-goal-calculator](https://github.com/TheFutureEdge/investment-goal-calculator) | [v1.1.0](https://github.com/TheFutureEdge/investment-goal-calculator/releases/tag/v1.1.0) |
| [Bond ladder calculator](https://ipulseai.com/tools/bond-ladder-calculator) | [bond-ladder-calculator](https://github.com/TheFutureEdge/bond-ladder-calculator) | [v1.1.0](https://github.com/TheFutureEdge/bond-ladder-calculator/releases/tag/v1.1.0) |
| [CD ladder calculator](https://ipulseai.com/tools/cd-ladder-calculator) | [cd-ladder-calculator](https://github.com/TheFutureEdge/cd-ladder-calculator) | [v1.1.0](https://github.com/TheFutureEdge/cd-ladder-calculator/releases/tag/v1.1.0) |
| [DCA calculator](https://ipulseai.com/tools/dca-calculator) | [dca-calculator](https://github.com/TheFutureEdge/dca-calculator) | [v1.1.1](https://github.com/TheFutureEdge/dca-calculator/releases/tag/v1.1.1) |
| [Dividend income and reinvestment calculator](https://ipulseai.com/tools/dividend-calculator) | [dividend-cashflow](https://github.com/TheFutureEdge/dividend-cashflow) | [v1.1.0](https://github.com/TheFutureEdge/dividend-cashflow/releases/tag/v1.1.0) |
| [Stock average calculator](https://ipulseai.com/tools/stock-average-calculator) | [stock-average-calculator](https://github.com/TheFutureEdge/stock-average-calculator) | [v1.1.1](https://github.com/TheFutureEdge/stock-average-calculator/releases/tag/v1.1.1) |
| [Asset allocation calculator](https://ipulseai.com/tools/asset-allocation-calculator) | [asset-allocation-calculator](https://github.com/TheFutureEdge/asset-allocation-calculator) | [v1.1.0](https://github.com/TheFutureEdge/asset-allocation-calculator/releases/tag/v1.1.0) |
| [Expense ratio calculator](https://ipulseai.com/tools/expense-ratio-calculator) | [expense-ratio-calculator](https://github.com/TheFutureEdge/expense-ratio-calculator) | [v1.2.1](https://github.com/TheFutureEdge/expense-ratio-calculator/releases/tag/v1.2.1) |
| [Coast FIRE calculator](https://ipulseai.com/tools/coast-fire-calculator) | [coast-fire-calculator](https://github.com/TheFutureEdge/coast-fire-calculator) | [v1.1.1](https://github.com/TheFutureEdge/coast-fire-calculator/releases/tag/v1.1.1) |
| [Retirement withdrawal calculator](https://ipulseai.com/tools/retirement-withdrawal-calculator) | [retirement-withdrawal-calculator](https://github.com/TheFutureEdge/retirement-withdrawal-calculator) | [v1.1.0](https://github.com/TheFutureEdge/retirement-withdrawal-calculator/releases/tag/v1.1.0) |
| [Gold calculator](https://ipulseai.com/tools/gold-calculator) | `gold` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [Silver calculator](https://ipulseai.com/tools/silver-calculator) | `silver` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [CD calculator](https://ipulseai.com/tools/cd-calculator) | `cd` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [Treasury bill calculator](https://ipulseai.com/tools/treasury-bill-calculator) | `treasury-bill` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [Bond yield calculator](https://ipulseai.com/tools/bond-yield-calculator) | `bond-yield` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [Mortgage recast calculator](https://ipulseai.com/tools/mortgage-recast-calculator) | `mortgage-recast` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [Mortgage payoff calculator](https://ipulseai.com/tools/mortgage-payoff-calculator) | `mortgage-payoff` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [Roth IRA calculator](https://ipulseai.com/tools/roth-ira-calculator) | `roth-ira` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [401(k) match calculator](https://ipulseai.com/tools/401k-match-calculator) | `401k-match` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [Future value calculator](https://ipulseai.com/tools/future-value-calculator) | `future-value` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [Stock profit calculator](https://ipulseai.com/tools/stock-profit-calculator) | `stock-profit` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [Stock split calculator](https://ipulseai.com/tools/stock-split-calculator) | `stock-split` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [Dividend yield calculator](https://ipulseai.com/tools/dividend-yield-calculator) | `dividend-yield` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |
| [Portfolio rebalancing calculator](https://ipulseai.com/tools/portfolio-rebalancing-calculator) | `portfolio-rebalancing` | [v1.0.0](https://github.com/TheFutureEdge/ipulse-finance-tools/releases/tag/v1.0.0) |

## Develop and verify

```sh
npm ci
npm test
npm pack
```

The build produces JavaScript and declarations in `dist/` and a self-contained `demo.html`. Open that file locally and change any assumption to recalculate. The demo does not save data or fetch quotes.

Every new calculator needs a public model, example, boundary tests and an entry in the catalog with its canonical iPulse AI link. Run the release checks before updating the website to a new version. Keep private data, provider integrations, authentication and credentials out of contributions.

MIT © 2026 Future Edge Group FZE.
