'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Building2, FileText, SlidersHorizontal, Search, ChevronRight } from 'lucide-react';
import { CompanySearch } from '@/components/finance/company-search';
import { StockLogo } from '@/components/stock/stock-logo';

const companies: Record<string,string> = {AAPL:'Apple',NVDA:'NVIDIA',MSFT:'Microsoft',GOOGL:'Alphabet',AMZN:'Amazon'};
const funds = [['SPY','S&P 500'],['QQQ','Nasdaq 100'],['DIA','Dow Jones']];
const tools = [
  {url:'/finance/explore',label:'Stock screens',description:'Filter companies by sector and financial metrics',Icon:SlidersHorizontal},
  {url:'/finance?ticker=AAPL&generate=1',label:'Financial reports',description:'Explore Apple’s balance sheet and SEC filings',Icon:FileText},
  {url:'/real-estate',label:'Real estate',description:'Compare US markets and analyze rental deals',Icon:Building2},
];

function Quote({symbol,name,fund=false}:{symbol:string;name:string;fund?:boolean}) {
  const [series,setSeries]=useState<number[]>();
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),15000);
    let active=true;
    setSeries(undefined);
    fetch('/api/market/bars?ticker='+encodeURIComponent(symbol)+'&range=1mo',{signal:controller.signal})
      .then(async r=>{
        if(!r.ok) throw Error();
        const {bars}=await r.json();
        if(active) setSeries(bars.map((bar:{c:number})=>bar.c).filter(Number.isFinite));
      }).catch(()=>{if(active)setSeries([])}).finally(()=>clearTimeout(timeout));
    return ()=>{active=false;clearTimeout(timeout);controller.abort()};
  },[symbol,retry]);
  const prices=series||[];
  const last=prices[prices.length-1];
  const valid=prices.length>1 && prices[0]>0;
  const delta=valid?100*(last/prices[0]-1):0;
  const low=Math.min(...prices), span=Math.max(...prices)-low;
  const title=<div className="sw-label"><strong>{fund?name:symbol}</strong><small>{fund?symbol+' ETF':name}</small></div>;
  const line=valid?<svg viewBox="0 0 144 44" preserveAspectRatio="none" aria-hidden="true" className="sw-line">
    <polyline points={prices.map((n,i)=>[2+140*i/(prices.length-1),span?40-(n-low)*36/span:22].join(',')).join(' ')}
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
  </svg>:null;
  const body=<>
    {!fund && <StockLogo size="lg" ticker={symbol} companyName={name}/>}
    {title}{line}
    {valid?<div className="sw-value"><strong>${last.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}</strong>
      <small>{delta>0?'+':''}{delta.toFixed(2)}%</small></div>:<small>{series?'Unavailable':'Loading…'}</small>}
  </>;
  const cls=(fund?'sw-fund':'sw-row')+(delta<0?' sw-loss':'');
  return <div className="sw-item">{fund ? <div className={cls}>{body}</div> : <Link className={cls} href={'/stock?ticker='+encodeURIComponent(symbol)}>{body}</Link>}
    {series&&!valid&&<button className="sw-retry" onClick={()=>setRetry(retry+1)}>Retry {symbol}</button>}</div>;
}

export function HomeLanding(){
  const router=useRouter();
  const [saved,setSaved]=useState<string[]>([]);
  const [zipMode,setZipMode]=useState(false);
  const [zip,setZip]=useState('');
  const [message,setMessage]=useState('');
  const [all,setAll]=useState(false);
  useEffect(()=>{
    const sync=()=>{
      try{
        const data=JSON.parse(localStorage.getItem('sweep-watch-v1')||'[]');
        if(Array.isArray(data)) setSaved(data.filter(s=>typeof s==='string'&&/^[A-Z0-9.-]{1,15}$/.test(s)));
      }catch{setSaved([])}
    };
    sync(); window.addEventListener('pageshow',sync);window.addEventListener('storage',sync);
    return ()=>{window.removeEventListener('pageshow',sync);window.removeEventListener('storage',sync)};
  },[]);
  const list=saved.length?saved:Object.keys(companies);
  return <div className="sw-home">
    <div className="sw-intro">
      <h1>Markets</h1>
      <div className="sw-search">
        {zipMode?<form onSubmit={async e=>{
          e.preventDefault();
          if(!/^\d{5}$/.test(zip)){setMessage('Enter a five-digit US ZIP code.');return}
          setMessage('Checking coverage…');
          try{
            const res=await fetch('/api/real-estate/zip/'+zip);
            if(res.ok)router.push('/real-estate/zip/'+zip);
            else setMessage(res.status===404?'ZIP outside coverage. Try 78701 for Austin.':'Search unavailable. Please retry.');
          }catch{setMessage('Search unavailable. Please retry.')}
        }}>
          <input type="text" inputMode="numeric" aria-label="US ZIP code" placeholder="US ZIP code" value={zip} maxLength={5} onChange={e=>{setZip(e.target.value);setMessage('')}}/>
          <button aria-label="Search ZIP"><Search size={19}/></button>
        </form>:<CompanySearch compact value={null} onChange={()=>{}} onSelect={c=>router.push('/stock?ticker='+encodeURIComponent(c.ticker))} placeholder="Company or ticker"/>}
        <button className="sw-switch" onClick={()=>{setZipMode(!zipMode);setMessage('')}}>{zipMode?'Stocks':'ZIP code'}</button>
      </div>
    </div>
    {message&&<p role="status">{message}</p>}
    <div className="sw-heading"><h2>US markets</h2><small>1 month · USD</small></div>
    <div className="sw-funds">{funds.map(([symbol,name])=><Quote key={symbol} symbol={symbol} name={name} fund/>)}</div>
    <p className="sw-note">ETF prices and one-month changes · Yahoo Finance · May be delayed</p>
    <div className="sw-columns">
      <section>
        <div className="sw-heading"><h2>{saved.length?'Your watchlist':'Stocks to explore'}</h2><small>1 month</small></div>
        {list.slice(0,all?list.length:5).map(symbol=><Quote key={symbol} symbol={symbol} name={companies[symbol]||'Saved stock'}/>)}
        {list.length>5&&<button className="sw-switch" onClick={()=>setAll(!all)}>{all?'Show less':'Show all '+list.length}</button>}
        <p className="sw-note">{saved.length?'Saved on this device':'Bookmark a stock to build your watchlist here.'}</p>
      </section>
      <section>
        <div className="sw-heading"><h2>Research tools</h2></div>
        {tools.map(({url,label,description,Icon})=><Link key={url} href={url} className="sw-tool"><Icon size={22}/><span><strong>{label}</strong><small>{description}</small></span><ChevronRight size={17}/></Link>)}
        <Link href="/real-estate/deal-analyzer" className="sw-pill">Analyze a property <ArrowUpRight size={18}/></Link>
      </section>
    </div>
    <footer>{[['/about','About'],['/pricing','Pricing'],['/contact','Contact']].map(([url,label])=><Link href={url} key={url}>{label}</Link>)}</footer>
  </div>;
}
