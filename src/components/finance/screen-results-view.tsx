'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Loader2, Zap } from 'lucide-react';
import { FreeSampleBadge, FreeSampleBanner } from '@/components/auth/free-sample-banner';
import { StockLogo } from '@/components/stock/stock-logo';
import { WorkspacePageHeader } from '@/components/workspace/workspace-page-header';
import { useSweepTheme } from '@/hooks/use-sweep-theme';
import { formatVolume } from '@/lib/market-enrich';
import type { ScreenColumnDef, ScreenResultRow, ScreenResultsPayload } from '@/lib/screen-result-types';

type Props = {
  screenId: string;
  kind?: 'screen' | 'sector';
  backHref?: string;
};

const PAGE_SIZE_OPTIONS = [10, 25, 50];

function formatPrice(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return 'N/A';
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatPe(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return 'N/A';
  return value.toFixed(2);
}

function formatMarketCap(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return 'N/A';
  const billions = value / 1e9;
  return billions.toLocaleString('en-US',{minimumFractionDigits:2, maximumFractionDigits:5});
}

function formatPct(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return 'N/A';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

function formatScore(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return 'N/A';
  return value.toFixed(2);
}

function cellValue(row: ScreenResultRow, col: ScreenColumnDef): string {
  switch (col.id) {
    case 'price':
      return formatPrice(row.price);
    case 'pe':
      return formatPe(row.pe);
    case 'marketCap':
      return formatMarketCap(row.marketCap);
    case 'volume':
      return formatVolume(row.volume);
    case 'changePct':
      return formatPct(row.changePct);
    case 'score':
      return formatScore(row.score);
    case 'rsi':
      return formatScore(row.rsi);
    case 'signal':
      return row.signal ?? 'N/A';
    default:
      return 'N/A';
  }
}

function exportCsv(payload: ScreenResultsPayload) {
  const headers = ['S.No.', 'Ticker', 'Name', ...payload.columns.map((c) => c.altLabel ?? c.label)];
  const lines = [headers.join(',')];

  payload.rows.forEach((row, index) => {
    const serial = (payload.page - 1) * payload.limit + index + 1;
    const values = [
      serial,
      row.ticker,
      `"${row.companyName.replace(/"/g, '""')}"`,
      ...payload.columns.map((col) => {
        const raw = cellValue(row, col);
        return raw.includes(',') ? `"${raw}"` : raw;
      }),
    ];
    lines.push(values.join(','));
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${payload.id}-page-${payload.page}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

const groups = ['All','Gainers','Decliners','Flat','No data'] as const;
function movement(row:ScreenResultRow){
  const n=row.changePct;
  return n==null || !Number.isFinite(n)?'No data':n>0?'Gainers':n<0?'Decliners':'Flat';
}
function ResultBoard({payload}:{payload:ScreenResultsPayload}){
  const [filter,select]=useState<string>('All');
  const [sort,order]=useState('original');
  const [term,find]=useState('');
  const rows=payload.rows;
  const counts=groups.map(group=>group==='All'?rows.length:rows.filter(r=>movement(r)===group).length);
  const metrics=payload.columns.filter(c=>!['price','changePct','signal'].includes(c.id));
  const signal=payload.columns.find(c=>c.id==='signal');
  const peak=Math.max(.01,...rows.map(r=>Math.abs(r.changePct||0)));
  const result=rows.filter(r=>(filter==='All'||movement(r)===filter) &&
    (r.ticker+' '+r.companyName).toLowerCase().includes(term.trim().toLowerCase()));
  if(sort!=='original') result.sort((a,b)=>{
    if(sort==='ticker')return a.ticker.localeCompare(b.ticker);
    const key=sort==='price'?'price':sort==='volume'?'volume':'changePct';
    const x=a[key],y=b[key];
    if(x==null)return y==null?0:1;
    if(y==null)return -1;
    return sort==='low'?x-y:y-x;
  });
  if(!rows.length)return <p className="sw-empty">No matching stocks. Try a broader query.</p>;
  return <>
    <section className="br-panel" aria-label="Price changes on this page">
      <div className="br-label"><strong>Price moves</strong><span>On this page</span></div>
      <div className="br-track" aria-hidden>{groups.map((g,i)=>i>0&&counts[i]>0?<span key={g} data-move={g} style={{flex:counts[i]}}/>:null)}</div>
      <div className="br-chips">{groups.map((g,i)=>counts[i]>0?<button key={g} data-move={g} aria-pressed={g===filter} onClick={()=>select(filter===g?'All':g)}>
        {i>0&&<i/>}{g} <b>{counts[i]}</b></button>:null)}</div>
    </section>
    <div className="br-options">
      <input type="search" aria-label="Search this page by name or ticker" placeholder="Find on this page" value={term} onChange={event=>find(event.target.value)}/>
      <select aria-label="Sort stocks on this page" value={sort} onChange={event=>order(event.target.value)}>
        <option value="original">Screen order</option><option value="high">Biggest gain</option><option value="low">Biggest drop</option>
        <option value="volume">Highest volume</option><option value="price">Highest price</option><option value="ticker">Ticker A to Z</option>
      </select>
    </div>
    <div className="br-grid">
      {result.map(row=>{
        const change=row.changePct;
        return <Link className="br-card" key={row.ticker} href={'/stock?ticker='+encodeURIComponent(row.ticker)} data-move={movement(row)}>
          <div className="br-head"><StockLogo ticker={row.ticker} companyName={row.companyName} size="xl"/>
            <div><h2>{row.ticker}</h2><span>{row.companyName}</span></div>
            <small>#{(payload.page-1)*payload.limit+rows.indexOf(row)+1}</small>
          </div>
          <div className="br-price"><strong>{row.price==null?'N/A':'$'+formatPrice(row.price)}</strong><b>{formatPct(change)}</b></div>
          <div className="br-meter" aria-hidden><i style={{width:Math.abs(change||0)/peak*50+'%',left:(change||0)<0?'auto':'50%',right:(change||0)<0?'50%':'auto'}}/></div>
          <dl>{metrics.map(col=><div key={col.id}>
            <dt>{col.id==='marketCap'?'Market cap':col.altLabel??col.label}</dt>
            <dd>{col.id==='marketCap'&&row.marketCap!=null?'$'+Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(row.marketCap):cellValue(row,col).replaceAll('\u2014','N/A')}</dd>
          </div>)}</dl>
          {signal&&row.signal&&<p><strong>{signal.altLabel??signal.label}</strong> {row.signal.replace(/\s*\u2014\s*/g,', ')}</p>}
        </Link>
      })}
    </div>
    {!result.length&&<div className="sw-empty">No stocks match these filters. <button onClick={()=>{select('All');find('')}}>Clear filters</button></div>}
    <p className="br-foot" aria-live="polite">{result.length} of {rows.length} shown on this page. Bars compare percentage moves with the largest move on this page. N/A means unavailable.</p>
  </>;
}

function ScreenResultsContent({ screenId, kind = 'screen', backHref = '/finance/explore' }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme, toggleTheme } = useSweepTheme();

  const initialPage = Number(searchParams.get('page') ?? '1');
  const initialLimit = Number(searchParams.get('limit') ?? '25');
  const initialQuery = searchParams.get('query') ?? '';

  const [payload, setPayload] = useState<ScreenResultsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(PAGE_SIZE_OPTIONS.includes(initialLimit) ? initialLimit : 25);
  const [queryText, setQueryText] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);

  const apiBase = kind === 'sector' ? '/api/finance/sectors' : '/api/finance/screens';

  const fetchResults = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (activeQuery.trim()) params.set('query', activeQuery.trim());

      const res = await fetch(`${apiBase}/${encodeURIComponent(screenId)}?${params.toString()}`);
      const data = (await res.json()) as ScreenResultsPayload & { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Failed to load screen results.');
      setPayload(data);
      document.querySelector('.br-page')?.scrollTo({top:0});
      if (!activeQuery && data.query) setQueryText(data.query);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load screen results.');
    } finally {
      setLoading(false);
    }
  }, [activeQuery, apiBase, limit, page, screenId]);

  useEffect(() => {
    void fetchResults();
  }, [fetchResults]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (page > 1) params.set('page', String(page));
    if (limit !== 25) params.set('limit', String(limit));
    if (activeQuery.trim()) params.set('query', activeQuery.trim());
    const qs = params.toString();
    const base = kind === 'sector' ? `/finance/sectors/${screenId}` : `/finance/screens/${screenId}`;
    router.replace(qs ? `${base}?${qs}` : base, { scroll: false });
  }, [activeQuery, kind, limit, page, router, screenId]);

  const pageNumbers = useMemo(() => {
    if (!payload) return [];
    const { totalPages } = payload;
    const current = payload.page;
    const pages: number[] = [];
    const start = Math.max(1, current - 2);
    const end = Math.min(totalPages, start + 4);
    for (let i = start; i <= end; i += 1) pages.push(i);
    return pages;
  }, [payload]);

  const runQuery = () => {
    setPage(1);
    setActiveQuery(queryText.trim());
  };

  return (
    <div className="finance-shell">
      <WorkspacePageHeader theme={theme} onToggleTheme={toggleTheme} backHref={backHref} />

      <main className="finance-main screen-results-main">
        <section className="screen-results-panel finance-scroll br-page">
          {loading && !payload && (
            <div className="screen-results-loading">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
              Running screen…
            </div>
          )}

          {error && <p className="mb-4 text-sm text-red-500">{error}</p>}

          {payload && (
            <>
              <header className="screen-results-header"><Link className="br-back" href={backHref}>All stock screens</Link>
                <div>
                  <div className="screen-results-title-row">
                    <h1 className="screen-results-title">{payload.title}</h1>
                    {payload.live && !payload.fallback && (
                      <span className="finance-explore-live-badge">
                        <Zap className="h-3 w-3" aria-hidden />
                        Live
                      </span>
                    )}
                    {payload.preview && payload.samplePreview && (
                      <FreeSampleBadge shown={payload.samplePreview.shown} total={payload.samplePreview.total} />
                    )}
                    {payload.fallback && (
                      <span className="screen-results-fallback-badge">Starter list</span>
                    )}
                  </div>
                  <p className="screen-results-desc">{payload.description}</p>
                  {payload.formula && (
                    <p className="screen-results-formula">
                      <span className="finance-explore-formula-label">Formula</span> {payload.formula}
                    </p>
                  )}
                  {payload.preview && payload.samplePreview ? (
                    <FreeSampleBanner preview={payload.samplePreview} />
                  ) : (
                    payload.scanNote && <p className="screen-results-scan-note">{payload.scanNote}</p>
                  )}
                </div>
              </header>

              <div className="screen-results-toolbar">
                {payload.preview && payload.samplePreview ? (
                  <FreeSampleBadge
                    shown={payload.samplePreview.shown}
                    total={payload.samplePreview.total}
                  />
                ) : (
                  <p className="screen-results-count">
                    {`${payload.total.toLocaleString()} results · Page ${payload.page} of ${payload.totalPages}`}
                  </p>
                )}
                <div className="screen-results-toolbar-actions">
                  {!payload.preview && (
                  <button
                    type="button"
                    className="finance-secondary-btn screen-results-export-btn"
                    onClick={() => exportCsv(payload)}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden />
                    Export page
                  </button>
                  )}
                </div>
              </div>

              <div className="br-results" aria-busy={loading}>
                {loading&&<p role="status">Updating results…</p>}
                <ResultBoard key={JSON.stringify([payload.id,payload.page,payload.limit,payload.query])} payload={payload}/>
              </div>

              {!payload.preview && (
                <>
                  <div className="screen-results-pagination">
                    <button
                      type="button"
                      className="finance-secondary-btn"
                      disabled={payload.page <= 1 || loading}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </button>
                    <div className="screen-results-page-list">
                      {pageNumbers.map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={`screen-results-page-btn ${n === payload.page ? 'screen-results-page-btn--active' : ''}`}
                          disabled={loading}
                          onClick={() => setPage(n)}
                        >
                          {n}
                        </button>
                      ))}
                      {payload.totalPages > pageNumbers[pageNumbers.length - 1] && (
                        <>
                          <span className="screen-results-page-ellipsis">…</span>
                          <button
                            type="button"
                            className="screen-results-page-btn"
                            disabled={loading}
                            onClick={() => setPage(payload.totalPages)}
                          >
                            {payload.totalPages}
                          </button>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      className="finance-secondary-btn"
                      disabled={payload.page >= payload.totalPages || loading}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </button>
                    <label className="screen-results-page-size">
                      Results per page
                      <select
                        value={limit}
                        disabled={loading}
                        onChange={(e) => {
                          setLimit(Number(e.target.value));
                          setPage(1);
                        }}
                      >
                        {PAGE_SIZE_OPTIONS.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <section className="screen-results-query">
                    <h2 className="screen-results-query-title">Search query</h2>
                    <p className="screen-results-query-help">Filter the full screen using financial metrics.</p>
                    <label className="finance-field">
                      <span>Query</span>
                      <textarea
                        value={queryText}
                        onChange={(e) => setQueryText(e.target.value)}
                        rows={4}
                        className="finance-input screen-results-query-input"
                        placeholder={'Market cap > 10 AND\nP/E < 25'}
                      />
                    </label>
                    <p className="screen-results-query-example">
                      Example{' '}
                      <code>Market cap &gt; 10 AND P/E &lt; 15 AND RSI &lt; 30</code>
                    </p>
                    <p className="screen-results-query-note">
                      Market cap is in billions (USD). Use AND to combine conditions. Fundamental columns like ROCE require
                      the{' '}
                      <Link href="/stock" className="underline-offset-2 hover:underline">
                        stock terminal
                      </Link>{' '}
                      for full XBRL data.
                    </p>
                    <button type="button" className="finance-primary-btn screen-results-run-btn" disabled={loading} onClick={runQuery}>
                      Run query
                    </button>
                  </section>
                </>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}

export function ScreenResultsView(props: Props) {
  return (
    <Suspense fallback={<div className="finance-shell min-h-dvh bg-[var(--v-bg)]" />}>
      <ScreenResultsContent {...props} />
    </Suspense>
  );
}

