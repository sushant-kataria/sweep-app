'use client';

import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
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
    <div className="finance-shell">
      <WorkspacePageHeader theme={theme} onToggleTheme={toggleTheme} />

      <main className={showAI ? "finance-main sweep-terminal" : "finance-main sweep-terminal sweep-focus"}>
        <FinanceSplitView
          start={
            <section className="finance-report-panel finance-scroll">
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
                              {session.companyName} ({session.ticker})
                            </span>
                            <StockSecFilerBadge
                              isSecFiler={isSecFiler ?? (screener?.cik ? true : null)}
                              loading={isSecFiler === null && (loading || screenerLoading)}
                            />
                          </h1>
                          <p className="text-xs text-[var(--v-fg-4)]">
                            {session.sector}
                            {isSecFiler || screener?.cik ? (
                              <> · CIK {screener?.cik ?? '—'} · SEC EDGAR + live market</>
                            ) : isSecFiler === false ? (
                              <> · Market data only · Yahoo Finance</>
                            ) : (
                              <> · Loading coverage…</>
                            )}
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
                        <button type="button" aria-expanded={showAI} onClick={() => setShowAI(!showAI)} className="finance-secondary-btn">{showAI ? 'Hide AI' : '✦ Ask Sweep'}</button>
                        <button type="button" onClick={resetView} className="finance-secondary-btn">
                          New screen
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
                              Open full balance sheet analysis →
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
                      <StockAnalysisPanel analysis={session.analysis} />
                    </section>
                  </div>
                </>
              )}
            </section>
          }
          end={
            <section className="finance-chat-panel" hidden={!showAI}>
              {session && showAI ? (
                <StockChat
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

