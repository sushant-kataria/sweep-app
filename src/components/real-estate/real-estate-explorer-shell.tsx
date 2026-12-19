'use client';

import { useEffect } from 'react';
import { RealEstateExplore } from '@/components/real-estate/real-estate-explore';
import { WorkspacePageHeader } from '@/components/workspace/workspace-page-header';
import { useSweepTheme } from '@/hooks/use-sweep-theme';
import type { MapCityEntry, MapMetroLite } from '@/lib/real-estate-market/map-data';
import { prefetchRealEstateMapChunk } from '@/lib/real-estate-market/map-prefetch';
import type { MetroSummary } from '@/lib/real-estate-market/types';

type Props = {
  metros: MetroSummary[];
  mapMetrosLite: MapMetroLite[];
  cityIndex: MapCityEntry[];
  generatedAt: string;
  source: string;
};

export function RealEstateExplorerShell({
  metros,
  mapMetrosLite,
  cityIndex,
  generatedAt,
  source,
}: Props) {
  const { theme, toggleTheme } = useSweepTheme();

  useEffect(() => {
    prefetchRealEstateMapChunk();
  }, []);

  return (
    <div className="finance-shell sw-catalog">
      <WorkspacePageHeader theme={theme} onToggleTheme={toggleTheme} />
      <main className="finance-main">
        <section className="finance-report-panel finance-scroll">
              <RealEstateExplore
                metros={metros}
                mapMetrosLite={mapMetrosLite}
                cityIndex={cityIndex}
                generatedAt={generatedAt}
                source={source}
              />
            </section>
      </main>
    </div>
  );
}

