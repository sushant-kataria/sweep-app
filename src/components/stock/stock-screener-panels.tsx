'use client';

import {useState,useRef,useEffect} from 'react';
import {ChartNoAxesColumn, ShieldCheck, CircleAlert} from 'lucide-react';
import type { FinancialTable, StockKeyMetric, StockProsCons, StockDocumentLink, GrowthStat } from '@/lib/stock-screener-types';

function formatCell(value: number | null, unit: string): string {
  if (value == null || !Number.isFinite(value)) return 'N/A';
  if (unit.includes('%') || unit.includes('Ratio')) {
    return value.toFixed(2);
  }
  const sign = value < 0 ? '-' : '';
  return `${sign}${Math.abs(value).toLocaleString('en-US')}`;
}

export function StockKeyMetricsGrid({ metrics }: { metrics: StockKeyMetric[] }) {
  return (
    <div className="stock-key-metrics">
      {metrics.map((m) => (
        <div key={m.label} className="stock-key-metric">
          <span className="stock-key-metric-label">{m.label}</span>
          <span className="stock-key-metric-value">{m.value === '\u2014' ? 'N/A' : m.value}</span>
        </div>
      ))}
    </div>
  );
}

function AnnualStory({table}:{table:FinancialTable}){
  const [selected,pick]=useState(0);
  const [cursor,inspect]=useState<number>();
  const options=table.rows.filter(row=>row.values.some(v=>v!=null && Number.isFinite(v)));
  const row=options[selected]??options[0];
  if(!row)return null;
  const values=table.periods.map((p,i)=>({date:p.end,value:row.values[i]}))
    .filter((v):v is {date:string;value:number}=>Boolean(v.date)&&v.value!=null&&Number.isFinite(v.value))
    .sort((a,b)=>a.date.localeCompare(b.date)).slice(-6);
  if(values.length<2)return null;
  const last=values.length-1;
  const index=Math.min(cursor??last,last);
  const current=values[index];
  const max=Math.max(0,...values.map(v=>v.value));
  const min=Math.min(0,...values.map(v=>v.value));
  const scale=max-min||1;
  const zero=-min/scale*100;
  const label=(date:string)=>new Date(date+'T00:00:00Z').toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});
  return <section className="annual-story" aria-label="Annual performance">
    <div className="annual-copy">
      <h3><ChartNoAxesColumn size={19}/>Annual trends</h3>
      <select aria-label="Financial metric" value={selected} onChange={e=>{pick(+e.target.value);inspect(undefined)}}>
        {options.map((r,i)=><option key={r.label} value={i}>{r.label}</option>)}
      </select>
      <div aria-live="polite"><strong>{formatCell(current.value,table.unit)}</strong>
        <span>{table.unit} · {label(current.date)}</span></div>
    </div>
    <div className="annual-bars">
      {values.map((v,i)=><button key={v.date+'-'+i} aria-pressed={i===index}
        aria-label={label(v.date)+', '+row.label+' '+formatCell(v.value,table.unit)}
        onClick={()=>inspect(i)}>
        <span><i style={{bottom:(v.value<0?zero+v.value/scale*100:zero)+'%',height:Math.abs(v.value)/scale*100+'%',background:v.value<0?'var(--sw-down)':'var(--sw-up)'}}/></span>
        <small>{v.date.slice(0,4)}</small>
      </button>)}
    </div>
  </section>
}

export function StockFinancialTable({ table }: { table: FinancialTable }) {
  const section = sectionId(table.title);
  const box = useRef<HTMLDivElement>(null);
  const [size,setSize] = useState(2);
  const [offset,move] = useState(0);
  const total = table.periods.length;
  useEffect(()=>{
    if (!box.current) return;
    const obs=new ResizeObserver(([entry])=>{
      const width=entry.contentRect.width;
      setSize(Math.max(2,Math.floor((width-155)/103)));
    });
    obs.observe(box.current);
    return ()=>obs.disconnect();
  },[total]);
  const end=total-Math.min(Math.floor(offset/size)*size,Math.max(0,Math.floor((total-1)/size)*size));
  const start=Math.max(0,end-size);
  const periods=table.periods.slice(start,end);
  if (!table.periods.length) {
    return (
      <section className="stock-financial-section" id={section}>
        <h2 className="stock-section-title">{table.title}</h2>
        <p className="text-sm text-[var(--v-fg-4)]">
          No SEC XBRL data for this section. Some foreign issuers file 20-F/6-K instead of 10-K/10-Q, if you
          expected data here, the filing may use tags we do not parse yet.
        </p>
      </section>
    );
  }

  return (
    <section className="stock-financial-section" id={sectionId(table.title)}>
      <div className="stock-section-header">
        <h2 className="stock-section-title">{table.title}</h2>
        {table.subtitle && <p className="stock-section-subtitle">{table.subtitle}</p>}
      </div>
      {section==='profit-loss'&&<AnnualStory table={table}/>}
      <div className="period-view" ref={box}>
        {total>size && <div className="period-controls">
          <button disabled={!start} onClick={()=>move(total-start)}>Earlier</button>
          <span aria-live="polite">{start+1} to {end} of {total}</span>
          <button disabled={end===total} onClick={()=>move(Math.max(0,total-end-size))}>Later</button>
        </div>}
        <table className="stock-table">
          <thead>
            <tr>
              <th className="stock-table-sticky">Period ending</th>
              {periods.map((p) => (
                <th key={p.key} scope="col">
                  {/^\d{4}-\d{2}-\d{2}$/.test(p.end)
                    ? new Date(p.end+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'2-digit',timeZone:'UTC'})
                    : p.label}
                  {table.periods.some(other=>other.end===p.end && other.key!==p.key) &&
                    <small className="block mt-1 font-normal">{p.frame || (p.fp ? 'Fiscal '+p.fp : p.form)}</small>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row.label} className={row.highlight ? 'stock-table-row--highlight' : ''}>
                <td className="stock-table-sticky">{row.label}</td>
                {periods.map((period, i) => (
                  <td key={`${row.label}-${period.key ?? i}`}>{formatCell(row.values[start+i] ?? null, table.unit)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function StockGrowthGrid({ stats }: { stats: GrowthStat[] }) {
  return (
    <div className="stock-growth-grid">
      {stats.map((s) => (
        <div key={s.label} className="stock-growth-card">
          <span className="stock-growth-label">{s.label}</span>
          <span className="stock-growth-value">{s.value}</span>
        </div>
      ))}
    </div>
  );
}

export function StockProsConsPanel({ prosCons }: { prosCons: StockProsCons }) {
  return (
    <div className="stock-pros-cons">
      <div className="stock-pros-cons-col stock-pros-cons-col--pro">
        <h3 className="stock-pros-cons-title"><ShieldCheck size={18}/>Strengths</h3>
        <ul>
          {prosCons.pros.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
      <div className="stock-pros-cons-col stock-pros-cons-col--con">
        <h3 className="stock-pros-cons-title"><CircleAlert size={18}/>Risks</h3>
        <ul>
          {prosCons.cons.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function StockDocumentsList({ documents }: { documents: StockDocumentLink[] }) {
  if (!documents.length) {
    return (
      <section className="stock-financial-section" id="documents">
        <h2 className="stock-section-title">Documents</h2>
        <p className="text-sm text-[var(--v-fg-4)]">
          No recent 10-K, 10-Q, 20-F, or 6-K links found. Check SEC EDGAR directly for this filer.
        </p>
      </section>
    );
  }
  return (
    <section className="stock-financial-section" id="documents">
      <h2 className="stock-section-title">Documents</h2>
      <ul className="stock-documents">
        {documents.map((doc) => (
          <li key={doc.url}>
            <a href={doc.url} target="_blank" rel="noopener noreferrer" className="stock-document-link">
              {doc.label}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export const STOCK_SECTIONS = [
  { id: 'chart', label: 'Chart' },
  { id: 'summary', label: 'Summary' },
  { id: 'peers', label: 'Peers' },
  { id: 'quarterly-results', label: 'Quarters' },
  { id: 'profit-loss', label: 'Profit & Loss' },
  { id: 'balance-sheet', label: 'Balance Sheet' },
  { id: 'cash-flow', label: 'Cash Flow' },
  { id: 'ratios', label: 'Ratios' },
  { id: 'documents', label: 'Documents' },
  { id: 'analysis', label: 'Research' },
] as const;

function sectionId(title: string): string {
  const map: Record<string, string> = {
    'Quarterly results': 'quarterly-results',
    'Profit & Loss': 'profit-loss',
    'Balance sheet': 'balance-sheet',
    'Cash flows': 'cash-flow',
    Ratios: 'ratios',
  };
  return (
    map[title] ??
    title
      .toLowerCase()
      .replace(/&/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  );
}

export function StockSectionNav({ active }: { active?: string }) {
  return (
    <nav className="stock-section-nav" aria-label="Stock page sections">
      {STOCK_SECTIONS.map((s) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          className={`stock-section-nav-link ${active === s.id ? 'stock-section-nav-link--active' : ''}`}
        >
          {s.label}
        </a>
      ))}
    </nav>
  );
}
