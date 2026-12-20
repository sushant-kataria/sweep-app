'use client';

import { flowDesign, SweepField } from '@/components/sweep-field';
import { ArrowUpRight, AudioLines } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback,useEffect, useState } from 'react';
import { Building2, FileText, SlidersHorizontal, Search, ChevronRight } from 'lucide-react';
import { CompanySearch } from '@/components/finance/company-search';
import { StockLogo } from '@/components/stock/stock-logo';

const companies: Record<string,string> = {AAPL:'Apple',NVDA:'NVIDIA',MSFT:'Microsoft',GOOGL:'Alphabet',AMZN:'Amazon'};
const funds = [['SPY','S&P 500'],['QQQ','Nasdaq 100'],['DIA','Dow Jones']];
const tools = [
  {url:'/finance/explore',label:'Stock screens',description:'Filter companies by sector and financial metrics',Icon:SlidersHorizontal},
  {url:'/finance?ticker=AAPL&generate=1',label:'Financial reports',description:'Explore Apple’s balance sheet and SEC filings',Icon:FileText},
  {url:'/real-estate',label:'Real estate',description:'Compare US markets and analyze rental deals',Icon:Building2},
];

function Quote({symbol,name,fund=false,tile=false,onMove}:{symbol:string;name:string;fund?:boolean;tile?:boolean;onMove?:(ticker:string,value:number|null)=>void}) {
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
  useEffect(()=>{onMove?.(symbol,valid?delta:null)},[symbol,valid,delta,onMove]);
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
  if(tile)return <div><Link href={'/stock?ticker='+symbol} className={'sw-tile '+(valid&&delta!==0?(delta>0?'positive':'negative'):'')} style={{'--power':Math.min(0.5,.11+Math.abs(delta)*.021)} as React.CSSProperties}><strong>{symbol}</strong>{valid?(delta>0?'+':'')+delta.toFixed(2)+'%':series?'Unavailable':'…'}</Link>{series&&!valid&&<button className="sw-retry" onClick={()=>setRetry(retry+1)}>Retry</button>}</div>;
  return <div className="sw-item">{fund ? <div className={cls}>{body}</div> : <Link className={cls} href={'/stock?ticker='+encodeURIComponent(symbol)}>{body}</Link>}
    {series&&!valid&&<button className="sw-retry" onClick={()=>setRetry(retry+1)}>Retry {symbol}</button>}</div>;
}

function Ribbon(){
 return <svg className="sw-ribbon" viewBox="0 0 600 220" preserveAspectRatio="none" aria-hidden="true">
 {Array.from({length:43},(_,i)=><path key={i} d={`M-20 ${155+i*2} C140 ${235-i*3} 165 ${-100+i*7} 330 ${75+i*2} S490 ${200-i*6} 650 ${-70+i*4}`} fill="none" stroke="currentColor" strokeWidth="1.2" opacity={.38+i*.013}/>)}
 </svg>
}
export function HomeLanding({view='',conversations=[],onSelect}:{view?:string;conversations?:{id:string;title:string;updatedAt:number}[];onSelect?:(id:string)=>void}){
  const [tiles,setTiles]=useState(false);
  const [now,setNow]=useState<Date>();
  const [query,setQuery]=useState('');
  const [moves,setMoves]=useState<Record<string,number|null>>({});
  const onMove=useCallback((symbol:string,n:number|null)=>setMoves(old=>({...old,[symbol]:n})),[]);
  useEffect(()=>{setNow(new Date())},[]);
  const watch=view==='#watchlist';
  const ranked=funds.filter(([s])=>moves[s]!=null).sort(([a],[b])=>Number(moves[b])-Number(moves[a]));
  const leader=ranked[0];
  const recent=conversations.filter(c=>c.title.toLowerCase().includes(query.trim().toLowerCase()));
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
  const list=saved.length||watch?saved:Object.keys(companies);
  if(view==='#library')return <div className="sw-home">
    <h1>Library</h1>
    <a href="/finance" className="sw-banner"><Ribbon/><strong>Financial reports</strong><span>Open report builder</span></a>
    <div className="sw-heading"><h2>Recent conversations</h2><small>On this device</small></div>
    {!!conversations.length&&<input className="sw-history-filter" aria-label="Search conversations" placeholder="Search conversations" value={query} onChange={e=>setQuery(e.target.value)}/>}
    {recent.map(c=><button className="sw-history" key={c.id} onClick={()=>onSelect?.(c.id)}><strong>{c.title}</strong><small>{new Date(c.updatedAt).toLocaleDateString()}</small></button>)}
    {!recent.length&&<p className="sw-note">{query?'No matching conversations.':'Your recent chats will appear here. '}<a href="/#ask">Open Sweep AI</a></p>}
    </div>;
  return <div className="sw-home">
    <div className="sw-intro">
      <div>{!watch&&now&&<small>{now.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})}</small>}<h1>{watch?'Watchlist':!now?'Markets':now.getHours()<12?'Good morning':now.getHours()<18?'Good afternoon':'Good evening'}</h1></div>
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
    {!watch&&<>
    {flowDesign ? (
      <a href="/#ask" className="sw-banner flow-hero">
        <SweepField activity={ranked.length === 3 ? Math.abs(Number(moves[leader[0]]) - Number(moves[ranked[2][0]])) : 0} />
        <div><AudioLines size={18}/> Sweep AI</div>
        <strong>The world’s markets.<br/>One conversation.</strong>
        <span>Ask Sweep <ArrowUpRight size={17}/></span>
      </a>
    ) : <a href="/#ask" className="sw-banner"><Ribbon/><strong>Ask Sweep AI</strong><span>Start a conversation</span></a>}
    <div className="sw-heading"><h2>US markets</h2><small>1 month · USD</small></div>
    <div className="sw-funds">{funds.map(([symbol,name])=><Quote key={symbol} symbol={symbol} name={name} onMove={onMove} fund/>)}</div>
    {ranked.length===3&&<p className="sw-brief">{ranked.filter(([s])=>Number(moves[s])>0).length} of 3 funds gained over the past month.{moves[leader[0]]!==moves[ranked[2][0]]&&' '+leader[0]+' led at '+(Number(moves[leader[0]])>0?'+':'')+Number(moves[leader[0]]).toFixed(2)+'%.'}</p>}
    <p className="sw-note">ETF prices and one-month changes · Yahoo Finance · May be delayed</p>
    </>}
    <div className="sw-columns">
      <section>
        <div className="sw-heading"><h2>{watch?'Saved stocks':saved.length?'Your watchlist':'Stocks to explore'}</h2>{!!list.length&&<button className='sw-map-toggle' aria-pressed={tiles} onClick={()=>setTiles(!tiles)}>{tiles?'List':'Heatmap'}</button>}</div>
        {!!list.length&&<small>1 month · USD</small>}
        <div className={tiles?'sw-tiles':''}>{list.slice(0,all?list.length:5).map(symbol=><Quote key={symbol} symbol={symbol} tile={tiles} name={companies[symbol]||'Saved stock'}/>)}</div>
        {list.length>5&&<button className="sw-switch" onClick={()=>setAll(!all)}>{all?'Show less':'Show all '+list.length}</button>}
        <p className="sw-note">{saved.length?'Saved on this device':'Open a stock and tap the bookmark to save it here.'}</p>
      </section>
      <section>
        <div className="sw-heading"><h2>Research tools</h2></div>
        <a href="/stock" className="sw-tool"><Search size={22}/><span><strong>Stocks</strong><small>Explore prices and company filings</small></span><ChevronRight size={17}/></a>
        {tools.map(({url,label,description,Icon})=><Link key={url} href={url} className="sw-tool"><Icon size={22}/><span><strong>{label}</strong><small>{description}</small></span><ChevronRight size={17}/></Link>)}
        <Link href="/real-estate/deal-analyzer" className="sw-pill">Analyze a property</Link>
      </section>
    </div>
    <footer>{[['/about','About'],['/pricing','Pricing'],['/contact','Contact']].map(([url,label])=><Link href={url} key={url}>{label}</Link>)}</footer>
  </div>;
}
