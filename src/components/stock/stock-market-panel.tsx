'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMarketSnapshot } from '@/hooks/use-market-snapshot';
import type { MarketSnapshot } from '@/lib/market-types';
import './quote.css';

type Bar = { t: number; o: number; h: number; l: number; c: number; v: number };
type Props = {
  ticker: string;
  companyName: string;
  liveProfile?: boolean;
  onSnapshot?: (snapshot: MarketSnapshot | null) => void;
};
const periods = { '1d':'1D', '5d':'5D', '1mo':'1M', '3mo':'3M', '6mo':'6M', ytd:'YTD', '1y':'1Y', '5y':'5Y', max:'Max' };
type Period = keyof typeof periods;
const signed = (n: number) => (n > 0 ? '+' : '') + n.toFixed(2);
const volume = new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1});
const fmt = (n: number) => n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const pct = (n: number, base: number) => 100 * (n / base - 1);
const green = 'var(--up)', red = 'var(--down)';
function useBars(ticker: string, period: Period, retry: number) {
  const [data, setData] = useState<{key:string; bars:Bar[]; error?:string}>();
  const key = ticker + ':' + period + ':' + retry;
  useEffect(() => {
    if (!ticker) return;
    const controller = new AbortController();
    fetch('/api/market/bars?ticker=' + encodeURIComponent(ticker) + '&range=' + period,{signal:controller.signal})
      .then(async response => {
        const body = await response.json();
        if(!response.ok || !body.bars?.length) throw new Error();
        if(!controller.signal.aborted) setData({key,bars:body.bars});
      }).catch(() => {
        if(!controller.signal.aborted) setData({key,bars:[],error:'No chart available for ' + ticker + ' in this range.'});
      });
    return () => controller.abort();
  }, [key, ticker, period]);
  return data?.key === key ? data : undefined;
}

function Graph({bars,peer,name,other,period,candles,average}:{
  bars:Bar[]; peer?:Bar[]; name:string; other:string; period:Period; candles:boolean; average:boolean;
}) {
  const [cursor,setCursor] = useState<number>();
  const byTime = new Map(peer?.map(b => [b.t,b.c]));
  const rows = peer ? bars.filter(b => byTime.has(b.t)) : bars;
  if (rows.length < 2) return <p className="sq-empty">Too few shared observations. Try a longer period.</p>;
  const last = rows.length - 1;
  const idx = Math.min(cursor ?? last,last);
  const item = rows[idx];
  const first = rows[0].c;
  const prices = rows.map(b => peer ? pct(b.c,first) : b.c);
  const comparison = peer ? rows.map(b => pct(byTime.get(b.t)!,byTime.get(rows[0].t)!)) : [];
  const ext = candles ? rows.flatMap(b=>[b.h,b.l]) : prices.concat(comparison);
  const min = Math.min(...ext), max = Math.max(...ext);
  const pad = (max-min)*0.08 || 1;
  const top = max+pad, bottom = min-pad;
  const peak = Math.max(1,...rows.map(b=>b.v));
  const x = (i:number) => 4+i*992/last;
  const y = (n:number) => 8+235*(top-n)/(top-bottom);
  const line = (values:number[],offset=0) => values.map((n,i)=>(i?'L':'M')+x(i+offset).toFixed(2)+' '+y(n).toFixed(2)).join(' ');
  const color = prices[last] >= prices[0] ? green : red;
  const width = Math.min(22,700/rows.length);
  const date = (i:number,full=false) => new Date(rows[i].t*1000).toLocaleString('en-US',{
    timeZone:'America/New_York',
    ...(period==='1d' && !full ? {} : {month:'short',day:'numeric'}),
    ...(period==='1d'||period==='5d' ? {hour:'numeric',minute:'2-digit'} : {year:'2-digit'}),
  });
  const sma = average && !peer ? rows.slice(19).map((_,i)=>rows.slice(i,i+20).reduce((s,b)=>s+b.c,0)/20) : [];
  const movement = pct(item.c,first);
  const low = Math.min(...rows.map(row=>row.l));
  const high = Math.max(...rows.map(row=>row.h));
  const pos = high===low ? 50 : Math.min(100,Math.max(0,(item.c-low)*100/(high-low)));
  return <>
    <div className={'sq-read'+(cursor!=null || peer || candles || average ? ' sq-inspect' : '')}>
      <b>{date(idx,true)} ET</b>
      <span style={{color}}>{name} {fmt(item.c)} · {signed(movement)}%</span>
      {peer && <span className="sq-blue">{other} {signed(comparison[idx])}%</span>}
      {candles && <span>O {fmt(item.o)} · H {fmt(item.h)} · L {fmt(item.l)}</span>}
      {average && !peer && <span className="sq-gold">SMA 20 {idx>=19 ? fmt(sma[idx-19]) : '· needs 20 bars'}</span>}
      <span>Vol {volume.format(item.v)}</span>
    </div>
    <div className={'sq-plot'+(peer || average || candles?' advanced':'')} tabIndex={0} role="slider" aria-label="Inspect chart by date"
      aria-valuemin={0} aria-valuemax={last} aria-valuenow={idx} aria-valuetext={date(idx,true)+' '+fmt(item.c)}
      onKeyDown={e=>{
        if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
          e.preventDefault();
          setCursor(e.key==='Home'?0:e.key==='End'?last:Math.max(0,Math.min(last,idx+(e.key==='ArrowLeft'?-1:1))));
        }
      }}
      onPointerDown={e=>{if(e.pointerType==='touch')setCursor(Math.max(0,Math.min(last,Math.round((e.clientX-e.currentTarget.getBoundingClientRect().left)/e.currentTarget.clientWidth*last))))}} onPointerMove={e=>{
        const rect=e.currentTarget.getBoundingClientRect();
        setCursor(Math.max(0,Math.min(last,Math.round(((e.clientX-rect.left)/rect.width*1000-4)*last/992))));
      }} onPointerCancel={()=>setCursor(undefined)} onPointerLeave={()=>setCursor(undefined)} onBlur={()=>setCursor(undefined)}>
      {[0,1,2,3,4].map(i=><span className="sq-tick" key={i} style={{top:((8+i*235/4)/3)+'%'}}>
        {(top-(top-bottom)*i/4).toFixed(2)}{peer?'%':''}
      </span>)}
      <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="sweep-fill" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".24"/><stop offset="100%" stopColor={color} stopOpacity="0"/>
        </linearGradient></defs>
        {[0,1,2,3,4].map(i=><path key={i} d={'M0 '+(8+i*235/4)+'H1000'} stroke="currentColor" opacity=".12"/>)}
        <path d={'M0 '+y(prices[0])+'H1000'} stroke="currentColor" opacity=".38" strokeDasharray="4 5"/>
        {!candles && <>
          {!peer && <path d={line(prices)+' L996 248 L4 248Z'} fill="url(#sweep-fill)"/>}
          <path d={line(prices)} stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" fill="none"/>
        </>}
        {peer && <path d={line(comparison)} stroke="var(--blue)" strokeWidth="2" vectorEffect="non-scaling-stroke" fill="none"/>}
        {sma.length>1 && <path d={line(sma,19)} stroke="var(--gold)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" fill="none"/>}
        {rows.map((b,i)=><g key={b.t} fill={b.c>=b.o?green:red}>
          <rect x={x(i)-width/2} y={300-47*b.v/peak} height={47*b.v/peak} width={width} opacity=".38"/>
          {candles && <>
            <path d={'M'+x(i)+' '+y(b.h)+'V'+y(b.l)} stroke={b.c>=b.o?green:red} vectorEffect="non-scaling-stroke"/>
            <rect x={x(i)-width/2} width={width} y={y(Math.max(b.o,b.c))} height={Math.max(1,Math.abs(y(b.o)-y(b.c)))}/>
          </>}
        </g>)}
        {cursor!=null && <path d={'M'+x(idx)+' 0V300'} stroke="currentColor" opacity=".55" strokeDasharray="3 3"/>}
      </svg>
      <i style={{left:x(idx)/10+'%',top:y(prices[idx])/3+'%',background:color}}/>
      {peer && <i style={{left:x(idx)/10+'%',top:y(comparison[idx])/3+'%',background:'var(--blue)'}}/>}
    </div>
    <div className="sq-axis">{[0,.25,.5,.75,1].map(v=><span key={v}>{date(Math.round(last*v))}</span>)}</div>
    <section className="range-story" aria-label="Selected price range">
      <div className="range-story-top"><span>{periods[period]} range · {name}</span>
        <strong style={{color:movement>=0?green:red}}>{signed(movement)}%</strong></div>
      <div className="range-rail" aria-hidden><i style={{left:pos+'%'}}/></div>
      <div className="range-extremes"><span>Low <b>{fmt(low)}</b></span><span>High <b>{fmt(high)}</b></span></div>
      <p>{cursor==null?'Last close':date(idx,true)} · {fmt(item.c)} · Change from first close</p>
    </section>
    <div className="sq-caption sq-source">{peer?'Relative price change from first shared bar':'From first close'} · {name} volume · ET</div>
  </>;
}

export function StockMarketPanel({ticker,companyName,onSnapshot}:Props){
  const [period,setPeriod]=useState<Period>('1d');
  const [other,setOther]=useState('');
  const [candles,setCandles]=useState(false);
  const [average,setAverage]=useState(false);
  const [retry,setRetry]=useState(0);
  const [saved,setSaved]=useState<string[]>([]);
  const [warning,setWarning]=useState('');
  const {displaySnapshot:q,error,loading}=useMarketSnapshot(ticker,'1y');
  const chart=useBars(ticker,period,retry);
  const peer=useBars(other,period,retry);
  useEffect(()=>{onSnapshot?.(q)},[q,onSnapshot]);
  useEffect(()=>{
    try{
      const list=JSON.parse(localStorage.getItem('sweep-watch-v1')||'[]');
      if(Array.isArray(list)) setSaved(list.filter(s=>typeof s==='string'));
    }catch{setWarning('Watchlist storage unavailable.')}
  },[]);
  const followed=saved.includes(ticker);
  const failure=chart?.error || peer?.error;
  return <section className="sq" aria-label={companyName+' market overview'}>
    <div className="sq-top">
      <div>
        {q ? <>
          <div className="sq-price"><strong>{q.currency==='USD'?'$':''}{fmt(q.price)}</strong>
            <b style={{color:q.change>=0?green:red}}>{signed(q.changePct)}% ({signed(q.change)}) today</b>
          </div>
          <div className="sq-caption">{new Date(q.asOf).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/New_York'})} ET · {q.currency} · {q.source==='yahoo'?'Yahoo Finance':'Finnhub'} · May be delayed</div>
        </> : <span role="status">{loading?'Loading quote…':error||'Quote unavailable'}</span>}
      </div>
      <button aria-label={followed?'Remove from saved stocks':'Save stock'} aria-pressed={followed} onClick={()=>{
        const list=followed?saved.filter(s=>s!==ticker):[...saved,ticker];
        try{localStorage.setItem('sweep-watch-v1',JSON.stringify(list));setSaved(list)}
        catch{setWarning('Unable to save in this browser.')}
      }}><span>{followed?'✓ Following':'+ Follow'}</span>
        <svg className="sq-bookmark" width="21" height="21" viewBox="0 0 24 24" fill={followed?'currentColor':'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z"/>
        </svg></button>
    </div>
    {warning && <p role="alert">{warning}</p>}
    {saved.length>0 && <div className="sq-watch">On this device {saved.map(s=><Link key={s} href={'/stock?ticker='+encodeURIComponent(s)}>{s}</Link>)}</div>}
    <div className="sq-tools">
      <div className="sq-range" aria-label="Chart range">{(Object.keys(periods) as Period[]).map(p=>
        <button key={p} aria-pressed={period===p} onClick={()=>setPeriod(p)}>{periods[p]}</button>)}</div>
      <div className="sq-options">
        <select aria-label="Chart type" disabled={!!other} value={candles?'candles':'area'} onChange={e=>setCandles(e.target.value==='candles')}>
          <option value="area">{other?'Lines':'Area'}</option><option value="candles">Candles</option>
        </select>
        <select aria-label="Compare stock" value={other} onChange={e=>{setOther(e.target.value);setCandles(false)}}>
          <option value="">Compare</option>
          {['SPY','QQQ','MSFT','AAPL','NVDA','GOOGL','AMZN','TSLA','META'].filter(s=>s!==ticker).map(s=><option key={s} value={s}>{s}</option>)}
        </select>
        {other?<button onClick={()=>setOther('')}>Clear ×</button>:<button title="20-bar simple moving average" aria-pressed={average} onClick={()=>setAverage(!average)}>SMA 20</button>}
      </div>
    </div>
    {failure ? <div className="sq-empty" role="alert">{failure} <button onClick={()=>setRetry(retry+1)}>Retry</button></div>
    : !chart || (other && !peer) ? <div className="sq-empty" role="status"><div className="sq-chart-pulse" aria-hidden />Loading {periods[period]} chart…</div>
    : <Graph key={period+other} bars={chart.bars} name={ticker} peer={peer?.bars} other={other} period={period} average={average} candles={candles}/>}
    {q && <h2 className="sq-heading">Key statistics</h2>}
    {q && <div className="sq-facts">
      {[['Previous close',fmt(q.previousClose)],['52-week low',q.fiftyTwoWeekLow==null?'N/A':fmt(q.fiftyTwoWeekLow)],['52-week high',q.fiftyTwoWeekHigh==null?'N/A':fmt(q.fiftyTwoWeekHigh)],['Volume',q.volume==null?'N/A':volume.format(q.volume)]].map(([k,v])=><div key={k}>{k}<strong>{v}</strong></div>)}
    </div>}
    <Link className="sq-blue" href={'/finance?generate=1&ticker='+encodeURIComponent(ticker)}>View SEC financials</Link>
  </section>
}
