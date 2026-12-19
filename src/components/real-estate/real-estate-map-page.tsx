'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type ComponentType } from 'react';
import { MetroMapPreview } from '@/components/real-estate/metro-map-preview';
import { WorkspacePageHeader } from '@/components/workspace/workspace-page-header';
import { useSweepTheme } from '@/hooks/use-sweep-theme';
import type { MapMetroPoint } from '@/lib/real-estate-market/map-data';
import { prefetchRealEstateMapChunk } from '@/lib/real-estate-market/map-prefetch';

type FullMapProps = {
  metros: MapMetroPoint[];
  theme: 'light' | 'dark';
  variant: 'full';
  initialMetroSlug: string | null;
};

type Props = {
  metros: MapMetroPoint[];
};

function RealEstateMapPageInner({ metros }: Props) {
  const { theme, toggleTheme } = useSweepTheme();
  const searchParams = useSearchParams();
  const initialMetroSlug = searchParams.get('metro');
  const previewMetros = metros.map(({ zips: _zips, ...lite }) => lite);
  const [MapComponent, setMapComponent] = useState<ComponentType<FullMapProps> | null>(null);

  useEffect(() => {
    prefetchRealEstateMapChunk();
    let cancelled = false;
    void import('@/components/real-estate/real-estate-leaflet-map').then((mod) => {
      if (!cancelled) setMapComponent(() => mod.RealEstateLeafletMap);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="finance-shell re-map-page">
      <WorkspacePageHeader theme={theme} onToggleTheme={toggleTheme} backHref="/real-estate" />
      <main className="finance-main re-map-main">
        <section className="re-map-panel finance-scroll">
          <header className="re-map-header">
            <h1 className="text-xl font-semibold text-[var(--v-fg)]">Market map</h1>
            <p>Explore {metros.length} US metros. Choose a market to see its ZIP codes.</p>
            <Link href="/real-estate" className="estate-back">All markets</Link>
          </header>
          {MapComponent ? (
            <MapComponent metros={metros} theme={theme} variant="full" initialMetroSlug={initialMetroSlug} />
          ) : (
            <MetroMapPreview metros={previewMetros} theme={theme} />
          )}
        </section>
      </main>
    </div>
  );
}

export function RealEstateMapPage({ metros }: Props) {
  return (
    <Suspense fallback={<div className="finance-shell min-h-dvh bg-[var(--v-bg)]" />}>
      <RealEstateMapPageInner metros={metros} />
    </Suspense>
  );
}
