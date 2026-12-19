'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import {
  Polygon, useMapEvents, CircleMarker,
  MapContainer,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import type { LatLngBoundsExpression, LatLngExpression } from 'leaflet';
import {
  buildCitySearchIndex,
  dealScoreColor,
  enrichApiZipsForMap,
  getMapBounds,
  getMetroBySlugFromMap,
  getZipsForCity,
  searchMapLocations,
  type MapCityEntry,
  type MapMetroLite,
  type MapMetroPoint,
  type MapZipPoint,
} from '@/lib/real-estate-market/map-data';
import { formatDom, formatPct, formatUsd, formatYield } from '@/lib/real-estate-market/format';

type Theme = 'light' | 'dark';
type MapVariant = 'full' | 'embed';

type EmbedDrill = {
  entry: MapCityEntry;
  zips: MapZipPoint[];
  loading: boolean;
};

type MapMetroMarker = MapMetroLite | MapMetroPoint;

function hasZips(metro: MapMetroMarker): metro is MapMetroPoint {
  return 'zips' in metro && Array.isArray(metro.zips);
}

type Props = {
  metros: MapMetroMarker[];
  theme: Theme;
  variant?: MapVariant;
  /** Pre-select a metro on load (full map). */
  initialMetroSlug?: string | null;
  /** Pre-built search index (embed / hub — avoids shipping all ZIP rows). */
  cityIndex?: MapCityEntry[];
};



import { outlines } from '@/lib/real-estate-market/state-outlines';

function MapBase(){
  const map=useMap();
  const [zoom,setZoom]=useState(map.getZoom());
  useMapEvents({zoomend:()=>setZoom(map.getZoom())});
  if(zoom>=6)return <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxNativeZoom={19} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'/>;
  return <>{outlines.map((ring,i)=><Polygon key={i} positions={ring} interactive={false}
    className="estate-state" weight={1} fillOpacity={1}
    eventHandlers={{add:event=>event.target.bringToBack()}} />)}</>;
}

function PlaceNames({places}:{places:MapMetroMarker[]|MapZipPoint[]}){
  const [,refresh]=useState(0);
  const map=useMapEvents({moveend:()=>refresh(n=>n+1),resize:()=>refresh(n=>n+1)});
  const size=map.getSize();
  const points=places.map(p=>({p,pt:map.latLngToContainerPoint([p.lat,p.lng]),name:'name' in p?p.name.split(',')[0]:p.city}));
  const labels:{x:number;y:number;name:string}[]=[];
  return <>{points.map(({p,pt,name})=>{
    if(!name||name.length>17)return null;
    const x=pt.x,y=pt.y+23,w=name.length*3.6+10;
    if(x<w||x>size.x-w||y<22||y>size.y-28||(x<88&&y<108)||(x>size.x-126&&y<70))return null;
    if(labels.some(l=>l.name===name||(Math.abs(x-l.x)<w+l.name.length*3.6+13&&Math.abs(y-l.y)<30)))return null;
    if(points.some(q=>Math.abs(x-q.pt.x)<w+6&&Math.abs(y-q.pt.y)<19))return null;
    labels.push({x,y,name});
    return <CircleMarker key={name+p.lat+p.lng} center={[p.lat,p.lng]} radius={0} stroke={false} fill={false} interactive={false}><Tooltip permanent direction="bottom" offset={[0,12]} className="atlas-place">{name}</Tooltip></CircleMarker>
  })}</>
}

function MapInvalidateSize() {
  const map = useMap();

  useEffect(() => {
    const run = () => map.invalidateSize({ animate: false });
    run();
    const t1 = window.setTimeout(run, 50);
    const t2 = window.setTimeout(run, 200);

    const el = map.getContainer().parentElement;
    const ro = el ? new ResizeObserver(() => run()) : null;
    ro?.observe(el);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro?.disconnect();
    };
  }, [map]);

  return null;
}

function FlyTo({
  center,
  zoom,
  bounds,
}: {
  center?: LatLngExpression;
  zoom?: number;
  bounds?: LatLngBoundsExpression;
}) {
  const map = useMap();
  useEffect(() => {
    const el=map.getContainer();
    const fit=()=>{
      if(el.clientWidth<64 || el.clientHeight<64)return;
      map.invalidateSize({animate:false});
      if(bounds)map.fitBounds(bounds,{padding:[20,20],animate:false,maxZoom:13});
      else if(center)map.setView(center,zoom??10,{animate:false});
    };
    fit();
    const observer=new ResizeObserver(fit);
    observer.observe(el);
    return ()=>observer.disconnect();
  }, [bounds, center, map, zoom]);

  return null;
}

function Score({value}:{value:number|null|undefined}){
  return <b className="atlas-score" style={{backgroundImage:'conic-gradient(var(--sw-up) '+(value??0)*3.6+'deg,var(--sw-border) 0deg)'}}><span>{value??'N/A'}</span></b>
}

function ZipCard({zip:z,close}:{zip:MapZipPoint;close:()=>void}){
  return <section className="atlas-card estate-focus" aria-live="polite">
    <header><Score value={z.dealScore}/><div><strong>{z.city || z.metro}</strong><small>ZIP {z.zip} · Deal score {z.dealScore}</small></div>
    <button aria-label="Close ZIP details" onClick={close}><X size={17}/></button></header>
    <div className="atlas-stats"><div>Sale price<b>{formatUsd(z.medianSalePrice)}</b></div><div>Est. rent/mo<b>{formatUsd(z.estMonthlyRent)}</b></div><div>On market<b>{formatDom(z.medianDom)}</b></div></div>
    <footer><Link href={'/real-estate/zip/'+z.zip}>ZIP details</Link><Link href={'/real-estate/deal-analyzer?price='+(z.medianSalePrice??'')+'&rent='+(z.estMonthlyRent??'')}>Analyze deal</Link></footer>
  </section>
}

function MetroSidebar({
  metro,
  cityFilter,
  onClose,
  onSelectZip,active,
}: {
  metro: MapMetroPoint;
  cityFilter: string | null;
  onClose: () => void;
  active?: string;
  onSelectZip: (zip: MapZipPoint) => void;
}) {
  const [sort,setSort]=useState("Score");
  const zips = useMemo(() => {
    const list=cityFilter?getZipsForCity(metro,cityFilter):metro.zips;
    return [...list].sort((a,b)=>sort==='Price'?(a.medianSalePrice??Infinity)-(b.medianSalePrice??Infinity):sort==='Days'?(a.medianDom??Infinity)-(b.medianDom??Infinity):(b.dealScore??0)-(a.dealScore??0));
  }, [cityFilter, metro,sort]);

  return (
    <aside className="re-map-sidebar">
      <div className="re-map-sidebar-head">
        <div>
          <h2 className="re-map-sidebar-title">{cityFilter ?? metro.name}</h2>
          <p className="re-map-sidebar-sub">
            {zips.length} ZIP{zips.length === 1 ? '' : 's'}
            {cityFilter ? ` in ${metro.name}` : ''}
          </p>
        </div>
        <button type="button" className="re-map-sidebar-close" onClick={onClose} aria-label="Close panel">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="atlas-sort">{['Score','Price','Days'].map(s=><button key={s} aria-pressed={s===sort} onClick={()=>setSort(s)}>{s}</button>)}</div>
      <ul className="re-map-sidebar-list">
        {zips.map((z) => (
          <li key={z.zip}>
            <button type="button" className="re-map-sidebar-item atlas-row" aria-pressed={active===z.zip} onClick={() => onSelectZip(z)}>
              <Score value={z.dealScore}/><span><strong>{z.city || z.zip}</strong><small>{z.zip} · {formatDom(z.medianDom)}</small></span>
              <span><strong>{formatUsd(z.medianSalePrice,true)}</strong><small>Est. {formatUsd(z.estMonthlyRent)}/mo</small></span>
            </button>
          </li>
        ))}
      </ul>
      <Link href={`/real-estate/markets/${metro.slug}`} className="finance-secondary-btn re-map-sidebar-link">
        Browse all ZIPs
      </Link>
    </aside>
  );
}

export function RealEstateLeafletMap({
  metros,
  theme,
  variant = 'full',
  initialMetroSlug = null,
  cityIndex: cityIndexProp,
}: Props) {
  const isEmbed = variant === 'embed';
  const cityIndex = useMemo(
    () => cityIndexProp ?? buildCitySearchIndex(metros.filter(hasZips)),
    [cityIndexProp, metros],
  );
  const defaultBounds = useMemo(() => getMapBounds(metros), [metros]);

  const [layer,setLayer]=useState<'price'|'score'>('price');
  const color=(price:number|null,score:number|null)=>layer==='score'?
    (score==null?'#928e87':dealScoreColor(score)):price==null?'#928e87':price<300000?'#129774':price<600000?'#4278ca':'#9954c9';
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<MapCityEntry[]>([]);
  const [selectedMetro, setSelectedMetro] = useState<MapMetroPoint | null>(null);
  const [cityFilter, setCityFilter] = useState<string | null>(null);
  const [flyTarget, setFlyTarget] = useState<{
    center?: LatLngExpression;
    zoom?: number;
    bounds?: LatLngBoundsExpression;
  }>({ bounds: defaultBounds });
  const [focusedZip, setFocusedZip] = useState<MapZipPoint | null>(null);
  const [initialApplied, setInitialApplied] = useState(false);
  const [embedDrill, setEmbedDrill] = useState<EmbedDrill | null>(null);
  const embedFetchRef = useRef(0);



  const visibleZips = useMemo(() => {
    if (isEmbed) return embedDrill?.zips ?? [];
    if (!selectedMetro || !hasZips(selectedMetro)) return [];
    if (cityFilter) return getZipsForCity(selectedMetro, cityFilter);
    return selectedMetro.zips;
  }, [cityFilter, embedDrill, isEmbed, selectedMetro]);

  const showMetroMarkers = isEmbed ? !embedDrill?.zips.length : !selectedMetro;

  useEffect(() => {
    if (initialApplied || !initialMetroSlug) return;
    const metro = getMetroBySlugFromMap(metros, initialMetroSlug);
    if (!metro) return;
    if (hasZips(metro)) setSelectedMetro(metro);
    setQuery(metro.name);
    setFlyTarget({ center: [metro.lat, metro.lng], zoom: 9 });
    setInitialApplied(true);
  }, [initialApplied, initialMetroSlug, metros]);

  const handleSearchChange = useCallback(
    (value: string) => {
      setQuery(value);
      setSuggestions(value.trim() ? searchMapLocations(value, cityIndex) : []);
    },
    [cityIndex],
  );

  const loadEmbedDrill = useCallback(
    async (entry: MapCityEntry) => {
      const metro = getMetroBySlugFromMap(metros, entry.metroSlug);
      if (!metro) return;

      const fetchId = embedFetchRef.current + 1;
      embedFetchRef.current = fetchId;

      setEmbedDrill({ entry, zips: [], loading: true });
      setFlyTarget({ center: [entry.lat, entry.lng], zoom: entry.kind === 'metro' ? 9 : 11 });



      try {
        const res = await fetch(`/api/real-estate/markets/${encodeURIComponent(entry.metroSlug)}`);
        const data = (await res.json()) as {
          zips?: Array<{
            zip: string;
            city: string | null;
            medianSalePrice: number | null;
            estMonthlyRent: number | null;
            grossYield: number | null;
            medianDom: number | null;
            priceYoy: number | null;
            dealScore: number;
          }>;
        };
        if (!res.ok || !data.zips || embedFetchRef.current !== fetchId) return;

        const cityName = entry.label.split(',')[0]?.trim().toLowerCase();
        const zips = enrichApiZipsForMap(data.zips, metro).filter(
          (z) => entry.kind==='metro'||z.city?.toLowerCase() === cityName,
        );
        if (embedFetchRef.current !== fetchId) return;

        setEmbedDrill({ entry, zips, loading: false });

        if (zips.length > 0) {
          const lats = zips.map((z) => z.lat);
          const lngs = zips.map((z) => z.lng);
          setFlyTarget({
            bounds: [
              [Math.min(...lats) - 0.08, Math.min(...lngs) - 0.08],
              [Math.max(...lats) + 0.08, Math.max(...lngs) + 0.08],
            ],
          });
        }
      } catch {
        if (embedFetchRef.current === fetchId) {
          setEmbedDrill({ entry, zips: [], loading: false });
        }
      }
    },
    [metros],
  );

  const selectLocation = useCallback(
    (entry: MapCityEntry) => {
      const metro = getMetroBySlugFromMap(metros, entry.metroSlug);
      if (!metro) return;

      setQuery(entry.label);
      setSuggestions([]);
      setFocusedZip(null);

      if (isEmbed) {
        void loadEmbedDrill(entry);
        return;
      }

      if (hasZips(metro)) {
        setSelectedMetro(metro);
        setCityFilter(entry.kind === 'city' ? entry.label : null);
      }

      if (entry.kind === 'city' && hasZips(metro)) {
        const zips = getZipsForCity(metro, entry.label);
        if (zips.length > 0) {
          const lats = zips.map((z) => z.lat);
          const lngs = zips.map((z) => z.lng);
          setFlyTarget({
            bounds: [
              [Math.min(...lats) - 0.08, Math.min(...lngs) - 0.08],
              [Math.max(...lats) + 0.08, Math.max(...lngs) + 0.08],
            ],
          });
          return;
        }
      }

      setFlyTarget({ center: [entry.lat, entry.lng], zoom: entry.kind === 'metro' ? 9 : 11 });
    },
    [isEmbed, loadEmbedDrill, metros],
  );

  const selectMetro = useCallback(
    (metro: MapMetroMarker) => {
      if (isEmbed) {
        setQuery(metro.name);
        setSuggestions([]);
        setFocusedZip(null);
        void loadEmbedDrill({kind:'metro',metroSlug:metro.slug,label:metro.name,key:metro.slug,lat:metro.lat,lng:metro.lng,zipCount:metro.zipCount});
        return;
      }
      if (hasZips(metro)) {
        setSelectedMetro(metro);
      }
      setCityFilter(null);
      setQuery(metro.name);
      setSuggestions([]);
      setFocusedZip(null);
      setFlyTarget({ center: [metro.lat, metro.lng], zoom: 9 });
    },
    [isEmbed,loadEmbedDrill],
  );

  const canvas=useRef<HTMLDivElement>(null);
  const selectZip = useCallback((zip: MapZipPoint) => {
    setFocusedZip(zip);
    if(window.innerWidth<960)canvas.current?.scrollIntoView({block:'center'});
    setFlyTarget({ center: [zip.lat, zip.lng], zoom: 10 });
  }, []);

  const clearSelection = useCallback(() => {
    embedFetchRef.current += 1;
    setEmbedDrill(null);
    setSelectedMetro(null);
    setCityFilter(null);
    setFocusedZip(null);
    setQuery('');
    setSuggestions([]);
    setFlyTarget({ bounds: defaultBounds });
  }, [defaultBounds]);

  return (
    <div className={`re-map-shell re-map-shell--${theme}${isEmbed ? ' re-map-shell--embed' : ''}`}>
      <div className="re-map-search-wrap">
        <div className="re-map-search">
          <Search className="re-map-search-icon" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => handleSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && suggestions[0]) selectLocation(suggestions[0]);
            }}
            placeholder="Find a city or metro"
            className="finance-input re-map-search-input"
            aria-label="Search city or metro"
          />
          {(query || selectedMetro || embedDrill) && (
            <button type="button" className="re-map-search-clear" onClick={clearSelection} aria-label="Clear search">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {suggestions.length > 0 && (
          <ul className="re-map-suggestions" role="listbox">
            {suggestions.map((s) => (
              <li key={s.key}>
                <button type="button" className="re-map-suggestion" onClick={() => selectLocation(s)}>
                  <MapPin className="h-3.5 w-3.5 shrink-0 opacity-60" />
                  <span>
                    <strong>{s.label}</strong>
                    <span className="re-map-suggestion-meta">
                      {s.kind === 'metro' ? `${s.zipCount} ZIPs · metro` : `${s.zipCount} ZIPs`}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="estate-layers">
          <div role="group" aria-label="Map layer">{(['price','score'] as const).map(l=><button key={l} aria-pressed={layer===l} onClick={()=>setLayer(l)}>{l==='price'?'Sale price':'Deal score'}</button>)}</div>
          <select aria-label="Choose metro" value={selectedMetro?.slug??embedDrill?.entry.metroSlug??''} onChange={ev=>{const m=metros.find(item=>item.slug===ev.target.value);if(m)selectMetro(m);else clearSelection()}}>
            <option value="">All metros</option>{metros.map(m=><option key={m.slug} value={m.slug}>{m.name}</option>)}
          </select>
        </div>
        <div className="estate-key">
        {(layer==='price'?[['Under $300K','#129774'],['$300K to <$600K','#4278ca'],['$600K+','#9954c9']]:[['75+','#22c55e'],['55 to 74','#eab308'],['35 to 54','#f97316'],['Under 35','#ef4444']]).map(([label,c])=><span key={label}><i style={{background:c}}/>{label}</span>)}
        </div>
        <small className="estate-caption">{showMetroMarkers?(layer==='price'?'Average of ZIP median prices':'Highest ZIP score in each metro'):'Individual ZIP codes'} · Zoom in for streets</small>
        <div className="re-map-layout">
        <div ref={canvas} className="re-map-canvas-wrap">
          <MapContainer
            center={[39.5, -98.35]}
            zoom={4} minZoom={1} maxZoom={19} zoomSnap={0.1} zoomDelta={1}
            className="re-map-canvas"
            scrollWheelZoom={!isEmbed}
            zoomControl
            attributionControl
          >
            <MapBase/><PlaceNames places={showMetroMarkers?metros:visibleZips}/>
            <MapInvalidateSize />
            <FlyTo center={flyTarget.center} zoom={flyTarget.zoom} bounds={flyTarget.bounds} />

            {showMetroMarkers &&
              metros.map((metro) => (
                <CircleMarker
                  key={metro.slug}
                  center={[metro.lat, metro.lng]}
                  radius={isEmbed ? 6 : 7}
                  pathOptions={{
                    color: '#fff',
                    fillColor: color(metro.medianSalePrice,metro.dealScoreTop),
                    fillOpacity: 1,
                    weight: 1.7,
                  }}
                  eventHandlers={{ click: () => selectMetro(metro) }}
                >
                  {!isEmbed && (
                    <Tooltip direction="top" offset={[0, -8]} opacity={0.95}>
                      <span className="re-map-tooltip">{metro.name}</span>
                    </Tooltip>
                  )}
                  
                </CircleMarker>
              ))}

            {isEmbed && embedDrill?.loading && embedDrill.entry.kind === 'city' && (
              <CircleMarker
                center={[embedDrill.entry.lat, embedDrill.entry.lng]}
                radius={10}
                pathOptions={{
                  color: theme === 'dark' ? '#fff' : '#0a0a0a',
                  fillColor: '#3b82f6',
                  fillOpacity: 0.9,
                  weight: 2,
                }}
              />
            )}

            {visibleZips.map((zip) => (
              <CircleMarker
                key={zip.zip}
                center={[zip.lat, zip.lng]}
                radius={focusedZip?.zip === zip.zip ? 11 : 6}
                pathOptions={{
                  color: '#fff',
                  fillColor: color(zip.medianSalePrice,zip.dealScore),
                  fillOpacity: 0.9,
                  weight: focusedZip?.zip === zip.zip ? 3 : 1.5,
                }}
                eventHandlers={{ click: () => selectZip(zip) }}
              >
                
              </CircleMarker>
            ))}
          </MapContainer>
          {focusedZip && <ZipCard zip={focusedZip} close={()=>setFocusedZip(null)}/>}
          {!focusedZip && (selectedMetro||embedDrill) && <button className="atlas-reset" onClick={clearSelection}>All metros</button>}


        </div>

        {!isEmbed && selectedMetro && (
          <MetroSidebar
            metro={selectedMetro}
            cityFilter={cityFilter}
            onClose={clearSelection}
            active={focusedZip?.zip} onSelectZip={selectZip}
          />
        )}
      </div>
      {isEmbed&&embedDrill&&<Link className="estate-back" href={'/real-estate/map?metro='+embedDrill.entry.metroSlug}>{embedDrill.loading?'Loading ZIP codes…':'Explore '+embedDrill.entry.label+' on the full map'}</Link>}
    </div>
  );
}

