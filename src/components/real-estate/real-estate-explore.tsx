'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Calculator, ChevronRight, Search } from 'lucide-react';
import { formatDom, formatPct, formatUsd, formatYield } from '@/lib/real-estate-market/format';
import { searchRealEstateScreens } from '@/lib/real-estate-market/screens';
import { publicPreview } from '@/lib/public-preview';
import { FREE_SAMPLE_ROWS } from '@/lib/free-tier';
import type { MapCityEntry, MapMetroLite } from '@/lib/real-estate-market/map-data';
import type { MetroSummary } from '@/lib/real-estate-market/types';
import { RealEstateMapEmbed } from '@/components/real-estate/real-estate-map-embed';
import { RealEstateToolsGuide } from '@/components/real-estate/real-estate-tools-guide';

type Props = {
  metros: MetroSummary[];
  mapMetrosLite: MapMetroLite[];
  cityIndex: MapCityEntry[];
  generatedAt: string;
  source: string;
};

function MetroCard({ metro }: { metro: MetroSummary }) {
  return (
    <Link href={`/real-estate/markets/${metro.slug}`} className="finance-explore-card finance-explore-card-link">
      <div className="finance-explore-card-head finance-explore-card-head--link">
        <div>
          <h3 className="finance-explore-card-title">{metro.name}</h3>
          <p className="finance-explore-card-desc">
            {metro.zipCount} ZIPs · {formatDom(metro.medianDom)} on market
          </p>
        </div>
        <span className="finance-explore-card-count">{formatUsd(metro.medianSalePrice,true)}</span>
        <ChevronRight className="finance-explore-card-chevron" aria-hidden />
      </div>
    </Link>
  );
}

function ScreenCard({ screen }: { screen: ReturnType<typeof searchRealEstateScreens>[number] }) {
  return (
    <Link href={`/real-estate/screens/${screen.id}`} className="finance-explore-card finance-explore-card-link">
      <div className="finance-explore-card-head finance-explore-card-head--link">
        <div>
          <h3 className="finance-explore-card-title">{screen.title}</h3>
          <p className="finance-explore-card-desc">{screen.description}</p>
          <p className="finance-explore-formula">
            <span className="finance-explore-formula-label">Formula</span> {screen.formula}
          </p>
        </div>
        <span className="finance-explore-card-count">{screen.category}</span>
        <ChevronRight className="finance-explore-card-chevron" aria-hidden />
      </div>
    </Link>
  );
}

export function RealEstateExplore({ metros, mapMetrosLite, cityIndex, generatedAt, source }: Props) {
  const [query, setQuery] = useState('');

  const filteredMetros = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return metros;
    return metros.filter(
      (m) => m.name.toLowerCase().includes(q) || m.stateCode.toLowerCase().includes(q) || m.slug.includes(q),
    );
  }, [metros, query]);

  const filteredScreens = useMemo(() => searchRealEstateScreens(query), [query]);

  const [view,setView]=useState('Markets');
  const [order,setOrder]=useState('name');
  const sorted=[...filteredMetros].sort((a,b)=>{
    if(order==='name')return a.name.localeCompare(b.name);
    if(a.medianSalePrice==null)return b.medianSalePrice==null?0:1;
    if(b.medianSalePrice==null)return -1;
    return (a.medianSalePrice-b.medianSalePrice)*(order==='low'?1:-1);
  });
  const count=view==='Markets'?sorted.length:filteredScreens.length;
  return <div className="sw-space sw-property">
    <h1>Real estate</h1>
    <p className="sw-sub">{metros.length} US metros · Redfin data updated {new Date(generatedAt).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})}</p>
    <Link href="/real-estate/deal-analyzer" className="sw-action">
      <Calculator size={23}/><span>Deal analyzer<small>Explore mortgage payments and cash flow</small></span><ChevronRight size={19}/>
    </Link>
    <div className="sw-segments" role="group" aria-label="Property views">
      {['Markets','Screens','Map'].map(v=><button key={v} aria-pressed={v===view} onClick={()=>{setView(v);setQuery('')}}>{v}</button>)}
    </div>
    {view==='Map'?<RealEstateMapEmbed metros={mapMetrosLite} cityIndex={cityIndex} layout="inline" />:<>
      <div className="sw-tools">
        <label className="sw-find"><Search size={18}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)}
          placeholder={view==='Markets'?'Metro or state':'Search screens'} aria-label="Search property"/></label>
        {view==='Markets'&&<select className="sw-filter" aria-label="Sort markets" value={order} onChange={e=>setOrder(e.target.value)}>
          <option value="name">A to Z</option><option value="low">Lowest price</option><option value="high">Highest price</option>
        </select>}
      </div>
      <h2>{view==='Markets'?'Metro areas':'Investor screens'} <small>{count}</small></h2>
      <p className="sw-sub">{view==='Markets'?'Prices are averages of ZIP-level medians.':((publicPreview?'':'Preview up to '+FREE_SAMPLE_ROWS+' rows free. ')+'Rent assumes 0.7% of price per month. Yields are illustrative.')}</p>
      {!count&&<div className="sw-empty">No matches. <button onClick={()=>setQuery('')}>Clear search</button></div>}
      <div className={view==='Markets'?'sw-list sw-metros':'sw-list'}>{view==='Markets'?sorted.map(m=><MetroCard metro={m} key={m.slug}/>):filteredScreens.map(screen=><ScreenCard key={screen.id} screen={screen}/>)}</div>
    </>}
    <details className="sw-guide"><summary>Data and coverage</summary>
      <p>Rent is estimated at 0.7% of sale price per month. Verify rents independently. <a href={source} target="_blank" rel="noopener noreferrer">Redfin source</a></p>
      {!publicPreview && <RealEstateToolsGuide />}
    </details>
  </div>;
}

export function MetroDetailView({ metro }: { metro: MetroSummary }) {
  return (
    <div className="finance-explore">
      <div className="finance-explore-hero">
        <h1 className="text-xl font-semibold text-[var(--v-fg)]">{metro.name}</h1>
        <p className="mt-1 text-sm text-[var(--v-fg-3)]">
          {metro.zipCount} ZIPs · Average price {formatUsd(metro.medianSalePrice)} · Est. rent {formatUsd(metro.medianRent)}/mo ·
          Yield {formatYield(metro.medianYield)} · DOM {formatDom(metro.medianDom)} · YoY {formatPct(metro.priceYoy == null ? null : metro.priceYoy * 100)}
        </p>
      </div>

      <p className="sw-sub">Select a ZIP for details. Monthly rent assumes 0.7% of sale price.</p><div className="sw-metro rounded-xl border border-[var(--v-border)]">
        <table className="finance-screen-table w-full min-w-[720px] text-sm">
          <thead>
            <tr>
              <th className="text-left">ZIP</th>
              <th className="text-left">City</th>
              <th className="text-right">Median price</th>
              <th className="text-right">Est. rent</th>
              <th className="text-right">Yield</th>
              <th className="text-right">DOM</th>
              <th className="text-right">Price YoY</th>
              <th className="text-right">Deal score</th>
            </tr>
          </thead>
          <tbody>
            {metro.zips.map((z) => (
              <tr key={z.zip}>
                <td>
                  <Link href={`/real-estate/zip/${z.zip}`} className="font-medium underline-offset-2 hover:underline">
                    {z.zip}
                  </Link>
                </td>
                <td data-label="City">{z.city ?? 'N/A'}</td>
                <td data-label="Median price" className="text-right">{formatUsd(z.medianSalePrice, true)}</td>
                <td data-label="Est. rent" className="text-right">{formatUsd(z.estMonthlyRent)}</td>
                <td data-label="Yield" className="text-right">{formatYield(z.grossYield)}</td>
                <td data-label="Days listed" className="text-right">{formatDom(z.medianDom)}</td>
                <td data-label="Price YoY" className="text-right">{formatPct(z.priceYoy != null ? z.priceYoy * 100 : null)}</td>
                <td data-label="Deal score" className="text-right">{z.dealScore}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ZipDetailView({ zip }: { zip: import('@/lib/real-estate-market/types').ZipMarketRow }) {
  return (
    <div className="finance-explore">
      <div className="finance-explore-hero">
        <h1 className="text-xl font-semibold text-[var(--v-fg)]">
          {zip.city ? `${zip.city}, ${zip.stateCode}` : `ZIP ${zip.zip}`}
        </h1>
        <p className="mt-1 text-sm text-[var(--v-fg-3)]">
          ZIP {zip.zip} · {zip.metro} · Period ending {zip.periodEnd}. Monthly rent assumes 0.7% of price.
        </p>
      </div>

      <div className="sw-stats grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ['Median sale price', formatUsd(zip.medianSalePrice)],
          ['Est. monthly rent', formatUsd(zip.estMonthlyRent)],
          ['Gross yield', formatYield(zip.grossYield)],
          ['Days on market', formatDom(zip.medianDom)],
          ['Price YoY', formatPct(zip.priceYoy != null ? zip.priceYoy * 100 : null)],
          ['Deal score', String(zip.dealScore)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-[var(--v-border)] bg-[var(--v-surface)] p-4">
            <p className="text-[11px] uppercase tracking-wide text-[var(--v-fg-5)]">{label}</p>
            <p className="mt-1 text-lg font-semibold text-[var(--v-fg)]">{value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/real-estate/markets/${zip.metroSlug}`} className="finance-secondary-btn text-sm">
          Back to {zip.metro}
        </Link>
        <Link
          href={`/real-estate/deal-analyzer?price=${zip.medianSalePrice ?? ''}&rent=${zip.estMonthlyRent ?? ''}`}
          className="finance-primary-btn text-sm"
        >
          Analyze this ZIP
        </Link>
      </div>
    </div>
  );
}

