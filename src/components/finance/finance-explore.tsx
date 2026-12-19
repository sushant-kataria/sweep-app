'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ChevronRight, Search, Zap } from 'lucide-react';
import { CompanySearch } from '@/components/finance/company-search';
import type { CompanySearchResult } from '@/lib/company-types';
import {
  FINANCE_SCREEN_CATEGORIES,
  FINANCE_SECTORS,
  searchFinanceScreens,
  searchFinanceSectors,
  type FinanceScreen,
  type FinanceSector,
} from '@/lib/finance-screens';
import { FreeTierExplainer } from '@/components/auth/free-tier-explainer';
import { publicPreview } from '@/lib/public-preview';
import { FREE_SAMPLE_ROWS } from '@/lib/free-tier';

type Props = {
  onSelectTicker: (ticker: string) => void;
  onSelectCompany?: (company: CompanySearchResult) => void;
};

function ScreenLinkCard({ screen }: { screen: FinanceScreen }) {
  return (
    <Link href={`/finance/screens/${screen.id}`} className="finance-explore-card finance-explore-card-link">
      <div className="finance-explore-card-head finance-explore-card-head--link">
        <div>
          <div className="finance-explore-card-title-row">
            <h3 className="finance-explore-card-title">{screen.title}</h3>
            {screen.mode === 'curated' ? <span className="sw-badge">Curated</span> : (
              <span className="finance-explore-live-badge" title="Live formula scan">
                <Zap className="h-3 w-3" aria-hidden />
                Live
              </span>
            )}
          </div>
          <p className="finance-explore-card-desc">{screen.description}</p>
          {screen.formula && (
            <p className="finance-explore-formula">
              <span className="finance-explore-formula-label">Formula</span> {screen.formula}
            </p>
          )}
        </div>
        <span className="finance-explore-card-count">{screen.tickers.length} tracked</span>
        <ChevronRight className="finance-explore-card-chevron" aria-hidden />
      </div>
    </Link>
  );
}

function SectorLinkCard({ sector }: { sector: FinanceSector }) {
  return (
    <Link href={`/finance/sectors/${sector.id}`} className="finance-explore-sector finance-explore-card-link">
      <div className="finance-explore-sector-head finance-explore-card-head--link">
        <div>
          <h3 className="finance-explore-sector-title">{sector.label}</h3>
          <p className="finance-explore-sector-desc">{sector.description}</p>
        </div>
        <span className="finance-explore-card-count">{sector.tickers.length}</span>
        <ChevronRight className="finance-explore-card-chevron" aria-hidden />
      </div>
    </Link>
  );
}

export function FinanceExplore({ onSelectTicker, onSelectCompany }: Props) {
  const [screenQuery, setScreenQuery] = useState('');
  const [selectedCompany, setSelectedCompany] = useState<CompanySearchResult | null>(null);

  const filteredScreens = useMemo(() => searchFinanceScreens(screenQuery), [screenQuery]);
  const filteredSectors = useMemo(() => searchFinanceSectors(screenQuery), [screenQuery]);

  const handleCompanyPick = (company: CompanySearchResult) => {
    setSelectedCompany(company);
    onSelectCompany?.(company);
    onSelectTicker(company.ticker);
  };

  const [view,setView]=useState('Strategies');
  const [category,setCategory]=useState('all');
  const sections=FINANCE_SCREEN_CATEGORIES.filter(c=>category==='all'||category===c.id)
    .map(c=>({...c,items:filteredScreens.filter(screen=>screen.category===c.id)})).filter(c=>c.items.length);
  const count=view==='Sectors'?filteredSectors.length:sections.reduce((n,c)=>n+c.items.length,0);
  return (
    <div className="sw-space">
      <h1>Stock screens</h1>
      <p className="sw-sub">Explore investment strategies, browse sectors or find a company.</p>
      <div className="sw-segments" role="group" aria-label="Browse by">
        {['Strategies','Sectors','Company'].map(v=><button type="button" key={v} aria-pressed={view===v}
          onClick={()=>{setView(v);setScreenQuery('');setCategory('all')}}>{v}</button>)}
      </div>
      {view==='Company'?<div className="sw-company">
        <CompanySearch compact value={selectedCompany} onChange={setSelectedCompany} onSelect={handleCompanyPick} placeholder="Company or ticker"/>
        <p className="sw-sub">Select a result to open the company.</p>
      </div>:<>
        <div className="sw-tools">
          <label className="sw-find"><Search size={18}/><input type="search" value={screenQuery}
            aria-label={'Filter '+view} placeholder={view==='Sectors'?'Find sectors':'Find screens'} onChange={e=>setScreenQuery(e.target.value)}/></label>
          {view==='Strategies'&&<select className="sw-filter" value={category} aria-label="Category" onChange={e=>setCategory(e.target.value)}>
            <option value="all">All groups</option>{FINANCE_SCREEN_CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}
          </select>}
        </div>
        {!publicPreview&&view==='Strategies'&&<p className="sw-sub">Preview up to {FREE_SAMPLE_ROWS} rows free. Curated lists are starting points for research.</p>}
        {!count&&<div className="sw-empty">No matches. <button onClick={()=>{setCategory('all');setScreenQuery('')}}>Clear filters</button></div>}
        {view==='Sectors'?<><h2>Industries <small>{count}</small></h2><div className="sw-list">
          {filteredSectors.map(sector=><SectorLinkCard key={sector.id} sector={sector}/>)}</div></>
          :sections.map(c=><section key={c.id}><h2>{c.label} <small>{c.items.length}</small></h2>
            <div className="sw-list">{c.items.map(screen=><ScreenLinkCard key={screen.id} screen={screen}/>)}</div></section>)}
      </>}
      {!publicPreview && <details className="sw-guide"><summary>What’s included for free?</summary><FreeTierExplainer /></details>}
    </div>
  );
}

