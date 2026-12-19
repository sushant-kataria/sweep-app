'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { Eye, Bookmark, RotateCcw } from 'lucide-react';
import { ProGate } from '@/components/auth/pro-gate';
import { WorkspacePageHeader } from '@/components/workspace/workspace-page-header';
import { useFeatureAccess } from '@/hooks/use-subscription';
import { useSweepTheme } from '@/hooks/use-sweep-theme';
import { analyzeDeal } from '@/lib/real-estate-market/deal';
import { formatUsd, formatYield } from '@/lib/real-estate-market/format';
import type { DealAnalyzerResult } from '@/lib/real-estate-market/types';

const SAMPLE_INPUT = {
  purchasePrice: 250_000,
  downPaymentPct: 20,
  interestRate: 6.5,
  loanTermYears: 30,
  monthlyRent: 1_800,
  monthlyExpenses: 400,
};

function DealResultGrid({ result }: { result: DealAnalyzerResult }) {
  return (
    <div className="sw-stats grid gap-3 sm:grid-cols-2">
      {[
        ['Monthly cash flow', formatUsd(result.monthlyCashFlow)],
        ['Annual cash flow', formatUsd(result.annualCashFlow)],
        ['Monthly mortgage', formatUsd(result.monthlyMortgage)],
        ['Gross yield', formatYield(result.grossYield)],
        ['Cap rate (net)', formatYield(result.capRate)],
        ['Cash-on-cash', formatYield(result.cashOnCash)],
        ['Break-even rent', formatUsd(result.breakEvenRent)],
        ['Deal score', String(result.dealScore)],
      ].map(([label, value]) => (
        <div key={label} className="rounded-xl border border-[var(--v-border)] bg-[var(--v-surface)] p-4">
          <p className="text-[11px] uppercase tracking-wide text-[var(--v-fg-5)]">{label}</p>
          <p className="mt-1 text-lg font-semibold text-[var(--v-fg)]">{value}</p>
        </div>
      ))}
    </div>
  );
}

function SampleDealPreview() {
  const sample = useMemo(
    () => analyzeDeal(SAMPLE_INPUT, 'Sample, $250k purchase, 20% down, 6.5% rate, $1,800/mo rent'),
    [],
  );

  return (
    <div className="mb-6 free-sample-banner" role="status">
      <div className="free-sample-banner-head">
        <Eye className="free-sample-banner-icon h-4 w-4" aria-hidden />
        <div>
          <p className="free-sample-banner-kicker">Free tier sample</p>
          <p className="free-sample-banner-title">Example deal analysis (read-only)</p>
        </div>
      </div>
      <p className="free-sample-banner-desc">
        This is real math on a fixed example property, not your data. It shows what the deal analyzer outputs so you
        can evaluate Sweep before upgrading. Pro lets you plug in any purchase price, rent, and expenses.
      </p>
      <p className="free-sample-banner-desc !mt-2 text-[0.6875rem]">
        Sample inputs: $250,000 purchase · 20% down · 6.5% mortgage · $1,800/mo rent · $400/mo expenses
      </p>
      <div className="mt-4">
        <DealResultGrid result={sample} />
      </div>
    </div>
  );
}

function DealAnalyzerForm(){
  const params=useSearchParams();
  const price=params.get('price'),rent=params.get('rent');
  const initial={price:price||'250000',rent:rent||'1800',down:'20',rate:'6.5',expenses:'400',closing:'2',years:'30'};
  const [fields,set]=useState(initial);
  const [saved,save]=useState<typeof initial|null>(null);
  const [reference,ref]=useState<{rate:number;source:string}>();
  useEffect(()=>{fetch('/api/real-estate/mortgage-rate').then(r=>r.json()).then(d=>{
    if(Number(d.rate)>0)ref({rate:Number(d.rate),source:d.source??'Reference rate'});
  }).catch(()=>{})},[]);
  function update(key:keyof typeof fields,v:string){set(prev=>({...prev,[key]:v}))}
  function compute(f:typeof fields){
    if(Object.values(f).some(v=>!/^\d+(\.\d*)?$/.test(v.trim())||!Number.isFinite(+v)||+v>1e12)||
       +f.price<=0||+f.down>100||+f.rate>100||+f.closing>100)return null;
    return analyzeDeal({purchasePrice:+f.price,downPaymentPct:+f.down,interestRate:+f.rate,
      monthlyRent:+f.rent,monthlyExpenses:+f.expenses,closingCostsPct:+f.closing,loanTermYears:+f.years},'Scenario');
  }
  const result=compute(fields),base=saved&&compute(saved);
  const total=result?Math.max(1,result.monthlyRent,result.breakEvenRent):1;
  const spent=result?result.downPayment+result.purchasePrice*Number(fields.closing)/100:0;
  const input=(key:keyof typeof fields,label:string,unit='$',max=0,step=1)=><div className="da-input">
    <label><span>{label}</span><div><b>{unit}</b><input aria-label={label} inputMode="decimal" value={fields[key]} onChange={ev=>update(key,ev.target.value.replaceAll(',',''))}/></div></label>
    {max>0&&<input type="range" aria-label={label+' slider'} min="0" max={max} step={step} value={Number(fields[key])||0} onChange={ev=>update(key,ev.target.value)}/>}
  </div>;
  return <div className="da">
    <header><Link href="/real-estate" className="estate-back">All markets</Link>
      <h1>Deal analyzer</h1><p>{price||rent?'Market estimates loaded. Adjust the financing and expenses.':'Start with a sample rental or enter your own numbers.'}</p></header>
    <div className="da-layout">
      <section className="da-form">
        <div className="estate-line"><h2>Property inputs</h2><button onClick={()=>set(initial)}><RotateCcw size={15}/>Reset</button></div>
        <div className="da-fields">
          {input('price','Purchase price')}{input('rent','Monthly rent')}
          {input('down','Down payment','%',100)}{input('rate','Interest rate','%',15,.05)}
        </div>
        {reference&&<button className="da-rate" onClick={()=>update('rate',String(reference.rate))}>Use {reference.rate}% · {reference.source}</button>}
        <div className="da-fields">{input('expenses','Monthly expenses')}{input('closing','Closing costs','%')}</div>
        <small>Include taxes, insurance, maintenance and any vacancy allowance in expenses.</small>
        <div className="da-terms"><span>Loan term</span>{['15','20','30'].map(v=><button key={v} aria-pressed={fields.years===v} onClick={()=>update('years',v)}>{v} yr</button>)}</div>
      </section>
      {result?<section className="da-summary">
        <div className="da-hero"><div><span>Monthly cash flow</span>
          <strong aria-live="polite" style={{color:result.monthlyCashFlow<0?'var(--sw-down)':'var(--sw-up)'}}>{formatUsd(result.monthlyCashFlow)}</strong>
          <small>{formatUsd(result.annualCashFlow)} annually</small></div>
          <div className="da-ring" style={{background:'conic-gradient(var(--sw-up) '+result.dealScore+'%, var(--sw-border) 0)'}}><div><b>{result.dealScore}</b>Score / 100</div></div>
        </div>
        <div className="da-bars">
          {([['Rent',result.monthlyRent],['Mortgage',result.monthlyMortgage],['Expenses',result.monthlyExpenses]] as const).map(([name,amount])=>
            <div key={name}><label>{name}</label><span><i style={{width:amount/total*100+'%'}}/></span><b>{formatUsd(amount)}</b></div>)}
        </div>
        <p>Break-even rent <b>{formatUsd(result.breakEvenRent)}/mo</b></p>
        <div className="da-metrics">{[['Cash needed',formatUsd(spent)],['Mortgage loan',formatUsd(result.loanAmount)],['Gross yield',formatYield(result.grossYield)],['Cap rate',formatYield(result.capRate)],['Cash-on-cash',spent?formatYield(result.cashOnCash):'N/A'],['Down payment',formatUsd(result.downPayment)]].map(([k,v])=><div key={k}>{k}<strong>{v}</strong></div>)}</div>
        <button className="estate-cta" onClick={()=>save(fields)}><Bookmark size={17}/>{saved?'Update comparison':'Pin this scenario'}</button>
        {base&&saved?<div className="da-compare"><strong>{formatUsd(result.monthlyCashFlow-base.monthlyCashFlow)}/mo difference</strong>
          <p>Pinned cash flow {formatUsd(base.monthlyCashFlow)}/mo · {formatUsd(base.purchasePrice)} purchase</p>
          <button onClick={()=>set(saved)}>Restore</button><button onClick={()=>save(null)}>Remove</button></div>:<small>Pin a scenario, then change an input to compare cash flow.</small>}
      </section>:<p role="alert" className="da-summary">Enter a purchase price above zero and nonnegative amounts in every field. Percentages must be between 0 and 100.</p>}
    </div>
    <details className="sw-guide"><summary>How the estimates work</summary>
      <p>Monthly cash flow is rent less mortgage principal, interest and expenses. Cash needed includes the down payment and closing costs. The Sweep score uses cash flow, cash-on-cash return and gross yield. It is an illustration based on your inputs. Actual rates and costs vary.</p>
    </details>
  </div>
}

function DealAnalyzerPageContent() {
  const { theme, toggleTheme } = useSweepTheme();
  const { pro, loading } = useFeatureAccess();

  return (
    <div className="finance-shell">
      <WorkspacePageHeader theme={theme} onToggleTheme={toggleTheme} backHref="/real-estate" />
      <main className="finance-main">
        <section className="finance-report-panel finance-scroll mx-auto max-w-6xl p-4">
          {!loading && !pro && <SampleDealPreview />}
          <ProGate feature="The interactive deal analyzer">
            <DealAnalyzerForm />
          </ProGate>
        </section>
      </main>
    </div>
  );
}

export function DealAnalyzerPage() {
  return (
    <Suspense fallback={<div className="finance-shell min-h-dvh bg-[var(--v-bg)]" />}>
      <DealAnalyzerPageContent />
    </Suspense>
  );
}

