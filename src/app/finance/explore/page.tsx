'use client';


import { useRouter } from 'next/navigation';
import { Suspense } from 'react';
import { FinanceExplore } from '@/components/finance/finance-explore';
import { WorkspacePageHeader } from '@/components/workspace/workspace-page-header';
import { useSweepTheme } from '@/hooks/use-sweep-theme';

function FinanceExplorePageContent() {
  const router = useRouter();
  const { theme, toggleTheme } = useSweepTheme();

  return (
    <div className="finance-shell sw-catalog">
      <WorkspacePageHeader theme={theme} onToggleTheme={toggleTheme} />

      <main className="finance-main">
        <section className="finance-report-panel finance-scroll">
              <FinanceExplore
                onSelectTicker={(ticker) => {
                  router.push(`/stock?ticker=${encodeURIComponent(ticker)}`);
                }}
              />
              </section>
      </main>
    </div>
  );
}

export default function FinanceExplorePage() {
  return (
    <Suspense fallback={<div className="finance-shell min-h-dvh bg-[var(--v-bg)]" />}>
      <FinanceExplorePageContent />
    </Suspense>
  );
}

