'use client';

import {useEffect,useState} from 'react';
import Link from 'next/link';
import {StockLogo} from '@/components/stock/stock-logo';

type Bar = {t:number;c:number};
const names:Record<string,string>={AAPL:'Apple',NVDA:'NVIDIA',MSFT:'Microsoft',AMZN:'Amazon',GOOGL:'Alphabet'};
const ranges=['5d','1mo','3mo','1y'];
const fmt=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'America/New_York'});
export function MarketSpotlight(){
 const [symbol,pick]=useState('NVDA');
 const [period,change]=useState('1mo');
 const [retry,refresh]=useState(0);
 return <section className="mi" aria-label="Stock spotlight">
   <div className="mi-tabs">{Object.keys(names).map(t=><button key={t} type="button" aria-pressed={symbol===t} onClick={()=>pick(t)}>
    <StockLogo ticker={t} size="lg"/>{t}</button>)}</div>
   <Series key={symbol+period+retry} {...{symbol,period,change}} retry={()=>refresh(n=>n+1)}/>
 </section>
}
function Series({symbol,period,change,retry}:{symbol:string;period:string;change:(v:string)=>void;retry:()=>void}){
 const [bars,set]=useState<Bar[]>();
 const [index,focus]=useState<number>();
 useEffect(()=>{
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),12000);
   fetch('/api/market/bars?ticker='+symbol+'&range='+period,{signal:controller.signal})
    .then(async r=>{if(!r.ok)throw Error();const data=await r.json();
      set(data.bars.filter((b:Bar)=>Number.isFinite(b.t)&&Number.isFinite(b.c)&&b.c>0))})
    .catch(()=>set([])).finally(()=>clearTimeout(timer));
   return ()=>{controller.abort();clearTimeout(timer)}
 },[symbol,period]);
 const points=bars||[], n=points.length, i=index??n-1;
 const price=points[i]?.c, delta=n>1?(price/points[0].c-1)*100:0;
 const closes=points.map(b=>b.c),low=Math.min(...closes),high=Math.max(...closes);
 const x=(j:number)=>j*600/Math.max(n-1,1);
 const y=(v:number)=>high===low?60:112-104*(v-low)/(high-low);
 const line=points.map((b,j)=>(j?'L':'M')+x(j).toFixed(1)+' '+y(b.c).toFixed(1)).join(' ');
 return <div className="mi-body">
   <div className="mi-info"><Link href={'/stock?ticker='+symbol}>{names[symbol]} · {symbol}</Link>
   {n>1&&<><strong>${price.toFixed(2)}</strong><b style={{color:delta<0?'var(--sw-down)':'var(--sw-up)'}}>{delta>0?'+':''}{delta.toFixed(2)}% <small>since {fmt.format(points[0].t*1000)}</small></b>
   <small>{fmt.format(points[i].t*1000)} · Yahoo Finance · Delayed</small></>}
   </div>
   <div className="mi-plot" style={{color:delta<0?'var(--sw-down)':'var(--sw-up)'}}>
   {n>1?<><svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden>
    <defs><linearGradient id="mi-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".23"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
    <path d={line+' L600 120 L0 120Z'} fill="url(#mi-fill)"/>
    <path d={line} stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round" fill="none" vectorEffect="non-scaling-stroke"/>
    <path d={'M'+x(i)+' 0v120'} stroke="currentColor" strokeDasharray="3 4" opacity=".6"/>
    </svg><span style={{left:x(i)/6+'%',top:y(price)/1.2+'%'}}/>
    <input type="range" aria-label={symbol+' closing prices in US dollars'} aria-valuetext={fmt.format(points[i].t*1000)+' $'+price.toFixed(2)}
    min={0} max={n-1} value={i} onChange={e=>focus(+e.target.value)} onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();focus(Math.max(0,Math.min(n-1,Math.round((e.clientX-r.left)/r.width*(n-1)))))}} onPointerLeave={()=>focus(undefined)} onBlur={()=>focus(undefined)}/>
    </>:bars?<button onClick={retry}>Price history unavailable. Retry</button>:<small role="status">Loading prices…</small>}
   </div>
   <div className="mi-period">{ranges.map(v=><button key={v} aria-pressed={v===period} onClick={()=>change(v)}>{v.toUpperCase().replace('MO','M')}</button>)}</div>
 </div>
}
