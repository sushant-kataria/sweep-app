# Indian equities local learning demo

This branch is for individual, non-commercial study only. Keep it separate from the hosted product. See [NSE MCP terms](https://www.nseindia.in/nse-mcp) and [data policy](https://www.nseindia.in/static/market-data/nse-data-policy). Obtain appropriate rights and a licensed feed before considering public display.

With Sweep's usual local authentication configuration and dependencies installed, run

```sh
NSE_LOCAL_RESEARCH=1 npm run dev -- --hostname 127.0.0.1
```

Open http://127.0.0.1:3000/stock/india and enter an exact NSE EQ symbol such as TCS. Do not expose the dev server via a tunnel. The route returns 404 outside development, without opt-in or on non-local hosts.

On each lookup the server requests a delayed equity quote, the Nifty 50 index and one month of unadjusted daily closes from NSE MCP. These sources update independently. Check their dates. The demo does not send data to AI or store market history in a database. No trades or subscriptions are involved.

Verify a valid ticker, invalid input and the disabled route. The chart and quote should fail independently when one feed is unavailable. Index attribution requires additional data including effective starting weights and corporate-action adjustments.
