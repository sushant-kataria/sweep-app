'use client';

import Link from 'next/link';
import { useMemo, useState, useEffect } from 'react';
import { Bookmark, Search, Activity, Layers } from 'lucide-react';
import { StockLogo } from '@/components/stock/stock-logo';
import { MarketSpotlight } from './market-spotlight';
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

function CompanyMarks({symbols}:{symbols:string[]}){
 return <div className="sc-logos">{symbols.slice(0,4).map(t=><StockLogo key={t} ticker={t} size="lg"/>)}<span>{symbols.length} tracked</span></div>
}

function ScreenLinkCard({screen,saved,toggle}:{screen:FinanceScreen;saved:boolean;toggle:()=>void}){
 return <article className="sc-card" data-mode={screen.mode}>
   <div className="sc-top"><span>{screen.mode==='live'?<><Activity size={16}/>Live scan</>:<><Layers size={16}/>Curated</>}</span>
     <button aria-pressed={saved} aria-label={(saved?'Unsave ':'Save ')+screen.title} onClick={toggle}><Bookmark size={19} fill={saved?'currentColor':'none'}/></button>
   </div>
   <Link href={'/finance/screens/'+screen.id}><h3>{screen.title}</h3><p>{screen.description}</p>
   <CompanyMarks symbols={screen.tickers}/></Link>
   {screen.formula&&<details><summary>Screen formula</summary><p>{screen.formula}</p></details>}
 </article>
}

function SectorLinkCard({sector}:{sector:FinanceSector}){
 return <article className="sc-card"><Link href={'/finance/sectors/'+sector.id}><h3>{sector.label}</h3>
  <p>{sector.description}</p><CompanyMarks symbols={sector.tickers}/></Link></article>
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
  const [saved,setSaved]=useState<string[]>([]);
  const [filter,choose]=useState('All');
  useEffect(()=>{try{const a=JSON.parse(localStorage.getItem('sweep.screens')||'[]');if(Array.isArray(a))setSaved(a)}catch{}},[]);
  function toggle(id:string){
    const next=saved.includes(id)?saved.filter(v=>v!==id):[...saved,id];
    setSaved(next);try{localStorage.setItem('sweep.screens',JSON.stringify(next))}catch{}
  }
  const sections=FINANCE_SCREEN_CATEGORIES.filter(c=>category==='all'||category===c.id)
    .map(c=>({...c,items:filteredScreens.filter(screen=>screen.category===c.id && (filter==="All" || (filter==="Saved"?saved.includes(screen.id):screen.mode===filter.toLowerCase())))})).filter(c=>c.items.length);
  const count=view==='Sectors'?filteredSectors.length:sections.reduce((n,c)=>n+c.items.length,0);
  return (
    <div className="sw-space screens-hub">
      <h1>Stock screens</h1>
      <p className="sw-sub">Compare stocks, save strategies and explore sectors.</p>
      {view==='Strategies'&&!screenQuery&&category==='all'&&filter==='All'&&<MarketSpotlight/>}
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
        {view==='Strategies'&&<div className="sc-filter">{['All','Live','Curated','Saved'].map(v=><button key={v} aria-pressed={filter===v} onClick={()=>choose(v)}>{v}{v==='Saved'?' · '+saved.length:''}</button>)}</div>}
        {!publicPreview&&view==='Strategies'&&<p className="sw-sub">Preview up to {FREE_SAMPLE_ROWS} rows free. Curated lists are starting points for research.</p>}
        {!count&&<div className="sw-empty">{filter==="Saved"&&!saved.length&&view==="Strategies"?"Bookmark a strategy to save it here.":"No matches."} <button onClick={()=>{choose("All");setCategory('all');setScreenQuery('')}}>Clear filters</button></div>}
        {view==='Sectors'?<><h2>Industries <small>{count}</small></h2><div className="sc-grid">
          {filteredSectors.map(sector=><SectorLinkCard key={sector.id} sector={sector}/>)}</div></>
          :sections.map(c=><section key={c.id}><h2>{c.label} <small>{c.items.length}</small></h2>
            <div className="sc-grid">{c.items.map(screen=><ScreenLinkCard key={screen.id} screen={screen} saved={saved.includes(screen.id)} toggle={()=>toggle(screen.id)}/>)}</div></section>)}
      </>}
      {!publicPreview && <details className="sw-guide"><summary>What’s included for free?</summary><FreeTierExplainer /></details>}
    </div>
  );
}

