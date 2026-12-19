'use client';

import {useState} from 'react';
import {AudioLines, Check, Eye, ShieldAlert} from 'lucide-react';
import type { StockAnalysis } from '@/lib/stock-types';

const clean=(s:string)=>s?.replace(/\s*\u2014\s*/g,', ');
export function StockAnalysisPanel({analysis,onAsk}:{analysis:StockAnalysis;onAsk?:()=>void}){
 const [tab,setTab]=useState('Overview');
 const list=(items:string[])=><ul>{items.map((v,i)=><li key={i}>{clean(v)}</li>)}</ul>;
 return <div className="rn">
   <div className="rn-bar">
    <div className="rn-tabs">{['Overview','Valuation','Risks'].map(v=><button key={v} aria-pressed={v===tab} onClick={()=>setTab(v)}>{v}</button>)}</div>
    {onAsk&&<button className="rn-ask" onClick={onAsk}><AudioLines size={18}/> Ask Sweep AI</button>}
   </div>
   {tab==='Overview'?<>
    <article className="rn-lead"><h3>Executive summary</h3><p>{clean(analysis.executiveSummary)}</p></article>
    <div className="rn-pair"><article><h3><Check size={18}/>Key highlights</h3>{list(analysis.keyHighlights)}</article>
    <article><h3><Eye size={18}/>What to watch</h3>{list(analysis.watchItems)}</article></div>
   </>:tab==='Valuation'?<div className="rn-pair">
     <article><h3>Valuation</h3><p>{clean(analysis.valuationAssessment)}</p></article>
     <article><h3>Momentum</h3><p>{clean(analysis.momentumAssessment)}</p></article>
   </div>:<div className="rn-pair">
    <article><h3><Check size={18}/>Strengths</h3>{list(analysis.strengths)}</article>
    <article><h3><ShieldAlert size={18}/>Risk factors</h3>{list(analysis.riskFactors)}</article>
   </div>}
 </div>
}
