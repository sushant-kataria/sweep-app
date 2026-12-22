import 'server-only';
import { z } from 'zod';

const quote = z.object({
  symbol: z.string(), series: z.literal('EQ'), latestTimestamp: z.string(),
  lastTradedPrice: z.number().positive(), change: z.number(), perChange: z.number(),
  lowPrice: z.number(), highPrice: z.number(), volume: z.number(),
});
const index = z.object({
  indexName: z.literal('NIFTY 50'), last: z.number().positive(),
  change: z.number(), percChange: z.number(), timeVal: z.string(),
});
const daily = z.object({ date: z.iso.date(), close: z.number().positive(), series: z.string() });

// NSE currently accepts stateless JSON-RPC tool calls with JSON responses.
async function call(endpoint: 'cmmkt' | 'bhavcopy/cm', name: string, args: Record<string, string | number>) {
  if (process.env.NODE_ENV !== 'development' || process.env.NSE_LOCAL_RESEARCH !== '1') {
    throw new Error('Local research only');
  }
  const response = await fetch(`https://mcp.nseindia.in/${endpoint}/mcp`, {
    method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  if (!response.ok) throw new Error('NSE unavailable');
  const { result } = await response.json();
  if (!result || result.isError || result.content?.[0]?.type !== 'text') throw new Error('No result');
  return JSON.parse(result.content[0].text);
}

export async function getIndiaMarket(symbol: string) {
  const [stock, nifty, history] = await Promise.all([
    call('cmmkt', 'cm_get_stock_quote', { symbol })
      .then(r => quote.parse(r.stock)).catch(() => null),
    call('cmmkt', 'cm_get_index_quote', { indexName: 'NIFTY 50' })
      .then(r => index.parse(r.index)).catch(() => null),
    call('bhavcopy/cm', 'get_stock_history', { symbol, months: 1, endDate: 'today' })
      .then(r => z.object({ symbol: z.literal(symbol), data: z.array(daily) }).parse(r).data)
      .catch(() => []),
  ]);
  return {
    stock: stock?.symbol === symbol ? stock : null,
    nifty,
    days: history.filter(row => row.series === 'EQ').sort((a, b) => a.date.localeCompare(b.date)),
  };
}
