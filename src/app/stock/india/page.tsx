import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getIndiaMarket } from './nse';

export const dynamic = 'force-dynamic';

const price = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const change = new Intl.NumberFormat('en-IN', { signDisplay: 'exceptZero', minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Movement({ points, percent }: { points: number; percent: number }) {
  return <span className={points < 0 ? 'text-[var(--sw-down)]' : 'text-[var(--sw-up)]'}>
    {change.format(points)} ({change.format(percent)}%)
  </span>;
}

export default async function IndiaStocks({ searchParams }: { searchParams: Promise<{ symbol?: string | string[] }> }) {
  if (process.env.NODE_ENV !== 'development' || process.env.NSE_LOCAL_RESEARCH !== '1') notFound();
  const host = (await headers()).get('host') ?? '';
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) notFound();

  const { symbol: input = 'RELIANCE' } = await searchParams;
  const symbol = typeof input === 'string' ? input.trim().toUpperCase() : '';
  const valid = /^[A-Z0-9][A-Z0-9&.-]{0,19}$/.test(symbol);
  const market = valid ? await getIndiaMarket(symbol) : null;
  const { stock, nifty, days = [] } = market ?? {};
  const closes = days.map(row => row.close);
  const low = Math.min(...closes);
  const range = Math.max(...closes) - low;
  return (
    <main className="min-h-dvh bg-[var(--sw-bg)] text-[var(--sw-ink)]">
      <div className="mx-auto max-w-3xl space-y-5 px-5 pt-8 pb-32 tabular-nums">
        <Link href="/stock" className="text-sm">← Stocks</Link>
        <h1 className="text-3xl font-semibold tracking-tight">Indian stocks</h1>
        <p className="text-sm text-[var(--sw-dim)]">NSE · Local learning only · Quotes delayed 1–3 minutes. Check the timestamp before interpreting a price.</p>
        <form className="flex gap-2">
          <input name="symbol" aria-label="NSE symbol" defaultValue={valid ? symbol : ''} required maxLength={20}
            className="min-w-0 flex-1 rounded-full bg-[var(--sw-panel)] px-4 uppercase" placeholder="NSE symbol" />
          <button className="rounded-full bg-[var(--sw-ink)] px-5 py-3 font-medium text-[var(--sw-bg)]">Look up</button>
        </form>
        <nav className="flex flex-wrap gap-4 text-sm">
          {['RELIANCE', 'TCS', 'INFY', 'HDFCBANK'].map(s => <Link href={'?symbol=' + s} key={s} className="underline underline-offset-4">{s}</Link>)}
        </nav>
        {!valid ? <p role="alert">Enter a valid NSE equity symbol.</p> : <>
          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-2xl bg-[var(--sw-panel)] p-5">
              <h2 className="break-all font-semibold">{symbol}</h2>
              {stock ? <>
                <p className="my-2 text-3xl font-semibold tracking-tight">{price.format(stock.lastTradedPrice)}</p>
                <Movement points={stock.change} percent={stock.perChange} />
                <p className="mt-3 text-xs">{stock.latestTimestamp} IST</p>
              </> : <p>Quote unavailable. Check the symbol or try again later.</p>}
            </section>
            <section className="rounded-2xl border border-[var(--sw-border)] p-5">
              <h2 className="font-semibold">Nifty 50</h2>
              {nifty ? <>
                <p className="my-2 text-3xl font-semibold tracking-tight">{nifty.last.toLocaleString('en-IN')}</p>
                <Movement points={nifty.change} percent={nifty.percChange} />
                <p className="mt-3 text-xs">{nifty.timeVal} IST</p>
              </> : <p>Index unavailable.</p>}
            </section>
          </div>
          <h2 className="text-xl font-semibold">Daily closes · 1 month</h2>
          {days.length > 1 ? <>
            <svg className="w-full" viewBox="0 0 600 150" role="img" aria-label={symbol + ' unadjusted daily closes in rupees'}>
              <polyline fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"
                points={closes.map((v,i) => `${3 + 594*i/(days.length-1)},${range ? 142-134*(v-low)/range : 75}`).join(' ')} />
            </svg>
            <div className="flex justify-between text-sm">
              <span>{days[0].date}<br/>{price.format(closes[0])}</span>
              <span className="text-right">{days.at(-1)?.date}<br/>{price.format(closes[closes.length-1])}</span>
            </div>
            <details><summary className="cursor-pointer">All {days.length} sessions</summary>
              {days.slice().reverse().map(row => <p key={row.date} className="flex justify-between border-b border-[var(--sw-border)] py-2">{row.date}<span>{price.format(row.close)}</span></p>)}
            </details>
          </> : <p>Daily history unavailable.</p>}
        </>}
        <p className="text-sm text-[var(--sw-dim)]">Source: <a href="https://www.nseindia.in/nse-mcp" className="underline">NSE MCP</a>. Prices are unadjusted for splits and bonuses. For non-commercial education only.</p>
      </div>
    </main>
  );
}
