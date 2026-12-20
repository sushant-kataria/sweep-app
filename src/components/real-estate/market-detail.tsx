'use client';
import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  MapPinned,
  ArrowUpRight,
  Search,
  ChartNoAxesColumn,
  Clock,
  KeyRound,
  Percent,
  House,
} from 'lucide-react';
import {
  formatUsd as usd,
  formatDom,
  formatPct,
  formatYield,
} from '@/lib/real-estate-market/format';
import type {
  MetroSummary,
  ZipMarketRow as Row,
} from '@/lib/real-estate-market/types';
import './market-detail.css';
const growth = (n: number | null) => formatPct(n == null ? null : n * 100);
const metrics = [
  { label: 'Sale price', key: 'medianSalePrice', format: usd, icon: House },
  {
    label: 'Est. monthly rent',
    key: 'estMonthlyRent',
    format: usd,
    icon: KeyRound,
  },
  { label: 'Market time', key: 'medianDom', format: formatDom, icon: Clock },
  { label: 'Price YoY', key: 'priceYoy', format: growth, icon: Percent },
] as const;

function Comparison({ rows, zip }: { rows: Row[]; zip?: Row }) {
  const [index, setIndex] = useState(0);
  const [selection, select] = useState('');
  const { key, format, label } = metrics[index];
  const sorted = rows
    .flatMap((row) => {
      const value = row[key];
      return value == null ? [] : [{ row, value }];
    })
    .sort((a, b) => a.value - b.value);
  if (!sorted.length) return null;
  const focusZip =
    selection || zip?.zip || sorted[Math.floor(sorted.length / 2)].row.zip;
  const active = Math.max(
    0,
    sorted.findIndex((d) => d.row.zip === focusZip),
  );
  const { row, value } = sorted[active];
  const low = Math.min(0, sorted[0].value);
  const high = Math.max(0, sorted[sorted.length - 1].value);
  const span = high - low || 1;
  const avg = sorted.reduce((sum, d) => sum + d.value, 0) / sorted.length;
  const delta = value - avg;
  const gap =
    key === 'priceYoy'
      ? Math.abs(delta * 100).toFixed(1) + ' pp'
      : format(Math.abs(delta));
  return (
    <section className="md-chart">
      <div className="md-line">
        <h2>
          <ChartNoAxesColumn size={20} /> ZIP comparison
        </h2>
        <small>
          {sorted.length === 1
            ? 'One reporting ZIP'
            : sorted.length + ' ZIPs · Low to high'}
        </small>
      </div>
      <div className="md-tabs">
        {metrics.map((m, i) => (
          <button
            key={m.key}
            disabled={
              zip ? zip[m.key] == null : !rows.some((r) => r[m.key] != null)
            }
            aria-pressed={index === i}
            onClick={() => {
              setIndex(i);
              select('');
            }}
          >
            {i === 1 ? 'Monthly rent' : m.label}
          </button>
        ))}
      </div>
      <div className="md-line">
        <div aria-live="polite">
          <small>
            {label} · {row.zip}
          </small>
          <strong>{format(value)}</strong>
        </div>
        <div className="text-right">
          <small>ZIP average</small>
          <b className="block">{format(avg)}</b>
        </div>
      </div>
      <div className="md-plot">
        {sorted.map((d, i) => (
          <span
            key={d.row.zip}
            className={
              i === active ? 'picked' : d.row.zip === zip?.zip ? 'home' : ''
            }
            style={{
              height: Math.max(1, (Math.abs(d.value) / span) * 100) + '%',
              bottom: ((Math.min(0, d.value) - low) / span) * 100 + '%',
            }}
          />
        ))}
        <i style={{ bottom: ((avg - low) / span) * 100 + '%' }} />
        <input
          type="range"
          min={0}
          max={sorted.length - 1}
          value={active}
          aria-label="Explore ZIPs by rank"
          aria-valuetext={row.zip + ' ' + format(value)}
          onChange={(e) => select(sorted[+e.target.value].row.zip)}
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse') {
              const rect = e.currentTarget.getBoundingClientRect();
              const rank = Math.floor(
                ((e.clientX - rect.left) / rect.width) * sorted.length,
              );
              select(
                sorted[Math.max(0, Math.min(sorted.length - 1, rank))].row.zip,
              );
            }
          }}
        />
      </div>
      <div className="md-line">
        <small>{format(sorted[0].value)}</small>
        {sorted.length > 1 && <small>Drag to explore</small>}
        <small>{format(sorted.at(-1)!.value)}</small>
      </div>
      <div className="md-readout">
        <Link href={'/real-estate/zip/' + row.zip}>
          {row.zip} · {row.city || row.state}
          <ArrowUpRight size={16} />
        </Link>
        <span>
          {Math.abs(delta) < 0.00001
            ? 'At average'
            : gap + ' ' + (delta > 0 ? 'above' : 'below') + ' average'}{' '}
          · {row.periodEnd}
        </span>
        {zip && zip.zip !== row.zip && (
          <button onClick={() => select('')}>Reset</button>
        )}
      </div>
    </section>
  );
}
function Directory({ rows }: { rows: Row[] }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('score');
  const filtered = rows.filter((r) =>
    (r.zip + ' ' + (r.city || ''))
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  if (sort === 'price')
    filtered.sort(
      (a, b) =>
        (a.medianSalePrice ?? Infinity) - (b.medianSalePrice ?? Infinity),
    );
  if (sort === 'growth')
    filtered.sort(
      (a, b) => (b.priceYoy ?? -Infinity) - (a.priceYoy ?? -Infinity),
    );
  return (
    <section>
      <div className="md-line">
        <h2>Explore ZIPs ({filtered.length})</h2>
        <select
          aria-label="Sort ZIPs"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="score">Highest score</option>
          <option value="price">Lowest price</option>
          <option value="growth">Highest growth</option>
        </select>
      </div>
      <label className="md-search">
        <Search size={18} />
        <input
          type="search"
          placeholder="Search by city or ZIP"
          aria-label="Search by city or ZIP"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {!filtered.length && <p>No matching ZIPs. Try another city or ZIP.</p>}
      <div className="md-list">
        {filtered.map((r) => (
          <Link key={r.zip} href={'/real-estate/zip/' + r.zip}>
            <div className="md-line">
              <b>
                {r.zip} · {r.city || r.state}
              </b>
              <ArrowUpRight size={18} />
            </div>
            <div className="md-fields">
              {[
                ...metrics.map((m) => [m.label, m.format(r[m.key])]),
                ['Gross yield', formatYield(r.grossYield)],
                ['Deal score', r.dealScore],
              ].map(([name, value]) => (
                <div key={name}>
                  <small>{name}</small>
                  {value}
                </div>
              ))}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
export function MarketDetail({
  metro,
  zip,
}: {
  metro: MetroSummary;
  zip?: Row;
}) {
  const rows = zip
    ? metro.zips.filter((z) => z.periodEnd === zip.periodEnd)
    : metro.zips;
  const dates = rows.map((r) => r.periodEnd).sort();
  const values = zip
    ? metrics.map((m) => zip[m.key])
    : [
        metro.medianSalePrice,
        metro.medianRent,
        metro.medianDom,
        metro.priceYoy,
      ];
  const [price, rent] = values;
  const changes = rows.filter((z) => z.priceYoy != null);
  const cheaper = rows.filter(
    (z) =>
      z.medianSalePrice != null && price != null && z.medianSalePrice < price,
  ).length;
  return (
    <div className="md-view">
      <Link
        className="md-back"
        href={zip ? '/real-estate/markets/' + metro.slug : '/real-estate'}
      >
        <ArrowLeft size={17} />
        {zip ? 'Back to ' + metro.name : 'Real estate'}
      </Link>
      <div className="md-line">
        <div>
          <h1>
            {zip
              ? [zip.city, zip.state].filter(Boolean).join(', ') +
                ' · ' +
                zip.zip
              : metro.name}
          </h1>
          <small>
            {zip
              ? 'ZIP snapshot'
              : rows.length + ' ZIPs · Average of ZIP metrics'}{' '}
            · {dates[0]}
            {dates[0] !== dates.at(-1) && ' – ' + dates.at(-1)}
          </small>
        </div>
        <div className="md-actions">
          <Link href={'/real-estate/map?metro=' + metro.slug}>
            <MapPinned size={17} />
            Metro map
          </Link>
          <Link
            href={
              '/real-estate/deal-analyzer?price=' +
              (price == null ? '' : Math.round(price)) +
              '&rent=' +
              (rent == null ? '' : Math.round(rent))
            }
          >
            <Calculator size={17} />
            {zip ? 'Analyze this ZIP' : 'Analyze a deal'}
          </Link>
        </div>
      </div>
      <div className="md-stats">
        {metrics.map(({ icon: Icon, label, format }, i) => (
          <div key={label}>
            <small>
              <Icon size={16} />
              {label}
            </small>
            <strong>{format(values[i])}</strong>
          </div>
        ))}
      </div>
      <div className="md-grid">
        <Comparison rows={rows} zip={zip} />
        <aside>
          <h2>Market insights</h2>
          {zip && (
            <>
              <small>Deal score</small>
              <strong>{zip.dealScore} / 100</strong>
              <div className="md-meter">
                <div style={{ width: zip.dealScore + '%' }} />
              </div>
            </>
          )}
          <p>
            {zip
              ? cheaper +
                ' of ' +
                rows.length +
                ' ZIPs had a lower median sale price in this period.'
              : cheaper +
                ' of ' +
                rows.length +
                ' ZIPs were priced below the metro average.'}
          </p>
          {!!changes.length && (
            <p>
              {changes.filter((r) => r.priceYoy! > 0).length} of{' '}
              {changes.length} reporting ZIPs saw prices rise year over year.
            </p>
          )}
          {zip &&
            [
              ['Median list price', usd(zip.medianListPrice)],
              ['Homes sold', zip.homesSold],
              ['Inventory', zip.inventory],
              ['Inventory YoY', growth(zip.inventoryYoy)],
            ].map(([name, value]) => (
              <div className="md-line" key={name}>
                <small>{name}</small>
                {value ?? 'N/A'}
              </div>
            ))}
          <div className="md-line">
            <small>Est. gross yield</small>
            {formatYield(zip ? zip.grossYield : metro.medianYield)}
          </div>
          <small>
            Rent assumes 0.7% of sale price per month. Yield excludes expenses.
          </small>
        </aside>
      </div>
      {!zip && <Directory rows={rows} />}
    </div>
  );
}
