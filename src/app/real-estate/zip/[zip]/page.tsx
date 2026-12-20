import { MarketHeader } from '@/components/workspace/workspace-page-header';
import { notFound } from 'next/navigation';

import { MarketDetail } from '@/components/real-estate/market-detail';
import { getMetroBySlug, getZipRow } from '@/lib/real-estate-market/seed';

type Props = {
  params: Promise<{ zip: string }>;
};

export default async function RealEstateZipPage({ params }: Props) {
  const { zip } = await params;
  const row = getZipRow(zip);
  if (!row) notFound();

  return (
    <div className="finance-shell min-h-dvh bg-[var(--v-bg)]">
      <MarketHeader />
      <main className="finance-main">
        <section className="finance-report-panel finance-scroll mx-auto max-w-6xl p-4">
          <MarketDetail metro={getMetroBySlug(row.metroSlug)!} zip={row} />
        </section>
      </main>
    </div>
  );
}

