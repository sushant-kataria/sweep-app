'use client';

import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Suspense, useRef, useCallback, useEffect, useState } from 'react';
import { Loader2, ChevronLeft, Moon, Sun, Search, Bookmark, ChartNoAxesCombined, Sparkles, BookOpen, X } from 'lucide-react';
import { ComparisonTable } from '@/components/dashboard/comparison-table';
import { CompanySearch } from '@/components/finance/company-search';
import { FinanceSplitView } from '@/components/finance/finance-split-view';
import { StockAnalysisPanel } from '@/components/stock/stock-analysis-panel';
import { StockBuilder } from '@/components/stock/stock-builder';
import { StockChat } from '@/components/stock/stock-chat';
import { StockMarketPanel } from '@/components/stock/stock-market-panel';
import {
  StockDocumentsList,
  StockFinancialTable,
  StockGrowthGrid,
  StockKeyMetricsGrid,
  StockProsConsPanel,
  StockSectionNav,
} from '@/components/stock/stock-screener-panels';
import { StockDataFreshness } from '@/components/stock/stock-data-freshness';
import { StockLogo } from '@/components/stock/stock-logo';
import { StockSecFilerBadge } from '@/components/stock/stock-sec-filer-badge';
import { WorkspacePageHeader } from '@/components/workspace/workspace-page-header';
import { useSweepTheme } from '@/hooks/use-sweep-theme';
import { toCompanySearchResult } from '@/lib/company-search-utils';
import { loadStockSessionByTicker } from '@/lib/stock-client';
import { DEFAULT_STOCK_TICKER } from '@/lib/stock-data';
import { buildStockSession } from '@/lib/stock-session';
import { clearStockSession, loadStockSession, saveStockSession } from '@/lib/stock-storage';
import type { MarketSnapshot } from '@/lib/market-types';
import type { StockScreenerData } from '@/lib/stock-screener-types';
import type { StockSession } from '@/lib/stock-types';

function StockPageContent() {
  const [showAI, setShowAI] = useState(false);
  const [sheet, setSheet] = useState<'Search' | 'Saved' | 'Research' | null>(null);
  const [watch, setWatch] = useState<string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!sheet) return;
    if (sheet === 'Saved') {
      try {
        const items = JSON.parse(localStorage.getItem('sweep-watch-v1') || '[]');
        setWatch(Array.isArray(items) ? items.filter(x => typeof x === 'string') : []);
      } catch { setWatch([]); }
    }
    dialog.current?.showModal();
    if (sheet === 'Search') dialog.current?.querySelector('input')?.focus();
  }, [sheet]);
  const searchParams = useSearchParams();
  const { theme, toggleTheme } = useSweepTheme();
  const [session, setSession] = useState<StockSession | null>(null);
  const [screener, setScreener] = useState<StockScreenerData | null>(null);
  const [error, setError] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [screenerLoading, setScreenerLoading] = useState(false);
  const [screenerError, setScreenerError] = useState('');
  const [market, setMarket] = useState<MarketSnapshot | null>(null);
  const [isSecFiler, setIsSecFiler] = useState<boolean | null>(null);

  const handleMarketSnapshot = useCallback((snapshot: MarketSnapshot | null) => {
    setMarket(snapshot);
  }, []);

  const checkSecFiler = async (ticker: string) => {
    setIsSecFiler(null);
    try {
      const res = await fetch(`/api/companies/${encodeURIComponent(ticker)}`);
      setIsSecFiler(res.ok);
    } catch {
      setIsSecFiler(false);
    }
  };

  const loadScreener = async (ticker: string) => {
    setScreenerLoading(true);
    setScreenerError('');
    try {
      const res = await fetch(`/api/stock/${encodeURIComponent(ticker)}/screener`);
      const data = (await res.json()) as StockScreenerData & { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Could not load financials.');
      setScreener(data);
    } catch (e) {
      console.warn('[stock] screener load failed', e);
      setScreener(null);
      setScreenerError(e instanceof Error ? e.message : 'Could not load SEC financials.');
    } finally {
      setScreenerLoading(false);
    }
  };

  const handleSession = (next: StockSession) => {
    setShowAI(false);
    scroll.current?.scrollTo(0,0);
    setSession(next);
    saveStockSession(next);
    setError('');
    setMarket(null);
    setScreener(null);
    setScreenerError('');
    setIsSecFiler(null);
    void checkSecFiler(next.ticker);
    void loadScreener(next.ticker);
  };

  const loadTicker = async (symbol: string) => {
    setLoading(true);
    setError('');
    try {
      const preloaded = buildStockSession(symbol);
      if (preloaded) {
        handleSession(preloaded);
        return;
      }
      const loaded = await loadStockSessionByTicker(symbol);
      handleSession(loaded);
    } catch (e) {
      setError(e instanceof Error ? e.message : `No equity profile for ${symbol}.`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const paramTicker = searchParams.get('ticker')?.toUpperCase();
    const saved = loadStockSession();

    if (paramTicker) {
      void loadTicker(paramTicker);
    } else if (saved) {
      setSession(saved);
      void checkSecFiler(saved.ticker);
      void loadScreener(saved.ticker);
    } else {
      const built = buildStockSession(DEFAULT_STOCK_TICKER);
      if (built) handleSession(built);
    }

    setHydrated(true);
  }, [searchParams]);

  const resetView = () => {
    setSession(null);
    setScreener(null);
    setScreenerError('');
    clearStockSession();
    setError('');
    setIsSecFiler(null);
  };

  if (!hydrated) {
    return <div className="finance-shell min-h-dvh bg-[var(--v-bg)]" />;
  }

  const chatPrice = market?.price ?? session?.lastPrice ?? 0;
  const chatHistory = market?.history ?? session?.priceHistory ?? [];

  return (
    <div className={session ? 'finance-shell stock-app' : 'finance-shell'}>
      {session && <header className="phone-top">
        <Link aria-label="Sweep home" href="/"><ChevronLeft /></Link>
        <strong>{session.ticker}</strong>
        <button type="button" aria-label={theme === 'dark' ? 'Use light mode' : 'Use dark mode'} onClick={toggleTheme}>
          {theme === 'dark' ? <Sun /> : <Moon />}
        </button>
      </header>}
      <WorkspacePageHeader theme={theme} onToggleTheme={toggleTheme} />

      <main className={showAI ? "finance-main sweep-terminal" : "finance-main sweep-terminal sweep-focus"}>
        <FinanceSplitView
          start={
            <section ref={scroll} className="finance-report-panel finance-scroll">
              {loading && !session ? (
                <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-sm text-[var(--v-fg-3)]">
                  <Loader2 className="h-8 w-8 animate-spin" aria-hidden />
                  Loading equity profile…
                </div>
              ) : !session ? (
                <>
                  {error && <p className="mb-3 text-center text-sm text-red-500">{error}</p>}
                  <StockBuilder onSession={handleSession} onError={setError} />
                </>
              ) : (
                <>
                  {error && <p className="mb-3 text-center text-sm text-red-500">{error}</p>}
                  <div className={`finance-report-view stock-screener-view space-y-4 ${loading ? 'finance-report-view--loading' : ''}`}>
                    {loading && (
                      <div className="finance-report-loading-overlay" aria-live="polite">
                        <Loader2 className="h-7 w-7 animate-spin" aria-hidden />
                        Loading equity profile…
                      </div>
                    )}

                    <div className="finance-report-header">
                      <div className="stock-report-identity">
                        <StockLogo
                          ticker={session.ticker}
                          companyName={session.companyName}
                          size="xl"
                          className="stock-report-logo"
                        />
                        <div className="stock-report-meta">
                          <h1 className="stock-report-title text-lg font-semibold text-[var(--v-fg)]">
                            <span>
                              {session.companyName} <span className="desktop-symbol">({session.ticker})</span>
                            </span>
                            <span className="desktop-symbol"><StockSecFilerBadge
                              isSecFiler={isSecFiler ?? (screener?.cik ? true : null)}
                              loading={isSecFiler === null && (loading || screenerLoading)}
                            /></span>
                          </h1>
                          <p className="text-xs text-[var(--v-fg-4)]">
                            {session.sector}<span className="desktop-symbol">
                            {isSecFiler || screener?.cik ? (
                              <> · CIK {screener?.cik ?? 'N/A'} · SEC EDGAR + live market</>
                            ) : isSecFiler === false ? (
                              <> · Market data only · Yahoo Finance</>
                            ) : (
                              <> · Loading coverage…</>
                            )}</span>
                          </p>
                        </div>
                      </div>
                      <div className="finance-report-header-actions">
                        <CompanySearch
                          compact
                          value={toCompanySearchResult(session.ticker, session.companyName, screener?.cik)}
                          onChange={() => {}}
                          onSelect={(company) => {
                            if (company.ticker !== session.ticker) void loadTicker(company.ticker);
                          }}
                          disabled={loading}
                          placeholder="Search another company…"
                        />
                        <button type="button" aria-expanded={showAI} onClick={() => setShowAI(!showAI)} className="finance-secondary-btn rn-ask"><Sparkles size={16}/>{showAI ? 'Hide AI' : 'Ask Sweep AI'}</button>
                        <button type="button" onClick={resetView} className="finance-secondary-btn">
                          Change stock
                        </button>
                      </div>
                    </div>

                    <StockSectionNav />



                    <section id="chart">
                      <StockMarketPanel key={session.ticker}
                        ticker={session.ticker}
                        companyName={session.companyName}
                        liveProfile={session.liveData}
                        onSnapshot={handleMarketSnapshot}
                      />
                    </section>

                    <StockDataFreshness screener={screener} market={market} />
                    <section id="summary" className="stock-summary space-y-4">
                      {screenerLoading && !screener ? (
                        <p className="text-sm text-[var(--v-fg-4)]">Loading SEC financials…</p>
                      ) : screener ? (
                        <>
                          {screener.about && (
                            <div className="stock-about">
                              <h2 className="stock-section-title">About</h2>
                              <p className="text-sm text-[var(--v-fg-3)]">{screener.about}</p>
                            </div>
                          )}
                          <StockKeyMetricsGrid metrics={screener.keyMetrics} />
                          <StockGrowthGrid stats={screener.growthStats} />
                          <StockProsConsPanel prosCons={screener.prosCons} />
                          <p className="text-[11px] text-[var(--v-fg-4)]">
                            <Link href={screener.financeReportUrl} className="underline-offset-2 hover:underline">
                              View balance sheet
                            </Link>
                          </p>
                        </>
                      ) : screenerError ? (
                        <p className="text-sm text-red-500">{screenerError}</p>
                      ) : (
                        <p className="text-sm text-[var(--v-fg-4)]">
                          SEC financials could not be loaded. The price chart above may still work from market data.
                        </p>
                      )}
                    </section>

                    <section id="peers" className="stock-financial-section">
                      <h2 className="stock-section-title">Peer comparison</h2>
                      {session.peers.length > 1 ? (
                        <ComparisonTable title={`${session.ticker} vs peers`} items={session.peers} />
                      ) : (
                        <p className="text-sm text-[var(--v-fg-4)]">
                          Peer comps available for mega-cap watchlist tickers. Search a sector peer or use the finance workspace for broader comparison.
                        </p>
                      )}
                    </section>

                    {screener ? (
                      <>
                        <StockFinancialTable table={screener.quarterlyResults} />
                        <StockFinancialTable table={screener.profitAndLoss} />
                        <StockFinancialTable table={screener.balanceSheet} />
                        <StockFinancialTable table={screener.cashFlow} />
                        <StockFinancialTable table={screener.ratios} />
                        <StockDocumentsList documents={screener.documents} />
                      </>
                    ) : !screenerLoading ? (
                      <>
                        <section id="quarterly-results" className="stock-financial-section">
                          <h2 className="stock-section-title">Quarterly results</h2>
                          <p className="text-sm text-[var(--v-fg-4)]">
                            {screenerError || 'Financial tables load after SEC XBRL is fetched for this ticker.'}
                          </p>
                        </section>
                        <section id="documents" className="stock-financial-section">
                          <h2 className="stock-section-title">Documents</h2>
                          <p className="text-sm text-[var(--v-fg-4)]">No SEC filing links loaded yet.</p>
                        </section>
                      </>
                    ) : null}

                    <section id="analysis" className="stock-financial-section">
                      <h2 className="stock-section-title">Research note</h2>
                      <StockAnalysisPanel key={session.ticker} analysis={session.analysis} onAsk={()=>{
                        setShowAI(true);
                        requestAnimationFrame(()=>document.querySelector<HTMLElement>('.stock-app .finance-chat-composer .grok-composer-input')?.focus());
                      }} />
                    </section>
                  </div>
                </>
              )}
            </section>
          }
          end={
            <section className="finance-chat-panel" hidden={!showAI}>
              {session ? (
                <StockChat key={session.ticker}
                  context={{
                    ticker: session.ticker,
                    companyName: session.companyName,
                    sector: session.sector,
                    lastPrice: chatPrice,
                    currency: session.currency,
                    priceHistory: chatHistory,
                    fundamentals: session.fundamentals,
                    peers: session.peers,
                    analysis: session.analysis,
                  }}
                />
              ) : (
                <div className="finance-chat-placeholder">
                  <p className="text-sm text-[var(--v-fg-3)]">Load an equity profile to unlock sell-side style Q&A.</p>
                  <ul className="mt-4 space-y-2 text-xs text-[var(--v-fg-4)]">
                    <li>· Screener-style summary, chart, and SEC financials</li>
                    <li>· Quarterly results, P&L, balance sheet, cash flow</li>
                    <li>· Ask grounded questions on thesis and risks</li>
                  </ul>
                </div>
              )}
            </section>
          }
        />
      </main>
      {session && <>
        <nav className="phone-dock" aria-label="Stock tools">
          <button aria-pressed={!showAI && !sheet} onClick={() => {setShowAI(false);scroll.current?.scrollTo(0,0)}}><ChartNoAxesCombined />Quote</button>
          <button onClick={() => setSheet('Search')}><Search />Search</button>
          <button onClick={() => setSheet('Saved')}><Bookmark />Saved</button>
          <button onClick={() => setSheet('Research')}><BookOpen />Research</button>
          <button aria-pressed={showAI} onClick={() => setShowAI(!showAI)}><Sparkles />Ask AI</button>
        </nav>
        <dialog className="phone-sheet" aria-label={sheet || 'Stock tools'} ref={dialog}
          onClick={event => {if(event.target === dialog.current) dialog.current.close()}}
          onClose={() => setSheet(null)}>
          <div>
            <header><h2>{sheet}</h2><button aria-label="Close" onClick={()=>dialog.current?.close()}><X /></button></header>
            {sheet === 'Search' && <CompanySearch compact value={null} onChange={()=>{}} placeholder="Company or ticker"
              onSelect={company => {dialog.current?.close(); void loadTicker(company.ticker)}} />}
            {sheet === 'Saved' && <>
              <p>{watch.length ? 'Saved on this device' : 'Tap the bookmark beside a price to save a stock here.'}</p>
              {watch.map(symbol => <button key={symbol} onClick={()=>{dialog.current?.close();void loadTicker(symbol)}}>{symbol}</button>)}
            </>}
            {sheet === 'Research' && <>
              {[['summary','Overview'],['peers','Peer comparison'],['quarterly-results','Quarterly results'],['profit-loss','Profit & loss'],['balance-sheet','Balance sheet'],['cash-flow','Cash flow'],['ratios','Ratios'],['documents','SEC documents'],['analysis','Research note']].map(([id,label]) =>
                <button key={id} disabled={id!=='summary' && id!=='analysis' && !screener}
                  onClick={() => {
                    setShowAI(false);
                    dialog.current?.close();
                    requestAnimationFrame(()=> (document.getElementById(id) || document.getElementById('summary'))?.scrollIntoView());
                  }}>{label}</button>)}
              <Link href="/finance/explore">Stock screens</Link>
            </>}
          </div>
        </dialog>
      </>}

    </div>
  );
}

export default function StockPage() {
  return (
    <Suspense fallback={<div className="finance-shell min-h-dvh bg-[var(--v-bg)]" />}>
      <StockPageContent />
    </Suspense>
  );
}

