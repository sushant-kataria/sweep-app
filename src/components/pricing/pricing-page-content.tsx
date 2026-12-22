'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { useSubscription } from '@/hooks/use-subscription';
import { PRICING_FEATURES, STRIPE_PRO_PAYMENT_LINK } from '@/lib/pricing';

function FeatureCell({ enabled }: { enabled: boolean }) {
  return enabled ? (
    <Check className="pricing-feature-icon pricing-feature-icon--yes" aria-label="Included" />
  ) : (
    <X className="pricing-feature-icon pricing-feature-icon--no" aria-label="Not included" />
  );
}

async function startCheckout(returnPath: string): Promise<string | null> {
  const res = await fetch(`/api/stripe/checkout?returnPath=${encodeURIComponent(returnPath)}`, {
    method: 'POST',
  });
  const data = await res.json();
  if (data.url) return data.url;
  if (res.status === 401) return null;
  throw new Error(data.error ?? 'Checkout failed.');
}

async function openBillingPortal(): Promise<string | null> {
  const res = await fetch('/api/stripe/portal', { method: 'POST' });
  const data = await res.json();
  if (data.url) return data.url;
  throw new Error(data.error ?? 'Could not open billing portal.');
}

function PricingPageInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { loading, signedIn, pro, subscriptionStatus, refresh } = useSubscription();
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (searchParams.get('success') === '1') {
      void refresh();
    }
  }, [refresh, searchParams]);

  const handleUpgrade = async () => {
    setActionError('');
    setCheckoutLoading(true);
    try {
      const url = await startCheckout(pathname || '/pricing');
      if (url) {
        window.location.href = url;
        return;
      }
      window.location.href = `/login?returnPathname=${encodeURIComponent(pathname || '/pricing')}`;
    } catch (e) {
      if (STRIPE_PRO_PAYMENT_LINK) {
        window.open(STRIPE_PRO_PAYMENT_LINK, '_blank', 'noopener,noreferrer');
        return;
      }
      setActionError(e instanceof Error ? e.message : 'Checkout failed.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleManageBilling = async () => {
    setActionError('');
    setPortalLoading(true);
    try {
      const url = await openBillingPortal();
      if (url) window.location.href = url;
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Could not open billing portal.');
    } finally {
      setPortalLoading(false);
    }
  };

  const showSuccess = searchParams.get('success') === '1';
  const showCanceled = searchParams.get('canceled') === '1';

  return (
    <div className="pricing-page">
      <div className="pricing-hero">
        <h1>Choose your plan</h1>
        <p className="mt-2 text-[var(--sw-dim)]">
          Explore markets for free or upgrade for AI research and exports.
        </p>
        {showSuccess && (
          <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">
            Payment received — Pro access activates once Stripe confirms your subscription (usually within a minute).
          </p>
        )}
        {showCanceled && (
          <p className="mt-3 rounded-lg border border-[var(--v-border)] bg-[var(--v-surface)] px-3 py-2 text-sm text-[var(--v-fg-3)]">
            Checkout canceled. You can upgrade anytime.
          </p>
        )}
        {actionError && <p className="mt-3 text-sm text-red-500">{actionError}</p>}
      </div>

      <div className="pricing-cards">
        <article className="pricing-card">
          <h2>Free</h2>
          <p className="pricing-card-price">
            <strong>$0</strong> forever
          </p>
          <p className="pricing-card-desc">Explore without an account.</p>
          <ul className="pricing-card-features">
            <li>Stock terminal and live charts</li>
            <li>Real estate by metro and ZIP code</li>
            <li>SEC balance sheet demos for 25 filers</li>
            <li>Five-row previews of investor screens</li>
          </ul>
          <Link href="/stock" className="pricing-action">
            Start free
          </Link>
        </article>

        <article className="pricing-card pricing-card--highlight">
          <h2>Pro {pro && <span className="pricing-card-badge">Active</span>}</h2>
          <p className="pricing-card-price">
            <strong>$19</strong> per month
          </p>
          <p className="pricing-card-desc">Everything in Free, plus</p>
          <ul className="pricing-card-features">
            <li>AI chat for stocks and real estate</li>
            <li>PDF uploads and 10-K analysis</li>
            <li>Full screens and interactive deal analysis</li>
            <li>Custom reports and CSV or PDF exports</li>
          </ul>
          {loading ? (
            <button type="button" disabled aria-label="Loading subscription" className="pricing-action">
              <Loader2 className="mx-auto h-4 w-4 animate-spin" />
            </button>
          ) : pro ? (
            <>
              <p className="mt-3 text-xs text-[var(--v-fg-4)]">
                Status: {subscriptionStatus ?? 'active'}
              </p>
              <button
                type="button"
                onClick={() => void handleManageBilling()}
                disabled={portalLoading}
                className="pricing-action"
              >
                {portalLoading ? 'Opening portal…' : 'Manage billing'}
              </button>
            </>
          ) : signedIn ? (
            <button
              type="button"
              onClick={() => void handleUpgrade()}
              disabled={checkoutLoading}
              className="pricing-action"
            >
              {checkoutLoading ? 'Redirecting…' : 'Upgrade to Pro'}
            </button>
          ) : (
            <Link
              href={`/login?returnPathname=${encodeURIComponent('/pricing')}`}
              className="pricing-action"
            >
              Sign in to upgrade
            </Link>
          )}
        </article>
      </div>

      <section className="pricing-compare">
        <h2>Feature comparison</h2>
        <div className="pricing-table-wrap">
          <table className="pricing-table">
            <thead>
              <tr>
                <th>Feature</th>
                <th>Free</th>
                <th>Pro</th>
              </tr>
            </thead>
            <tbody>
              {PRICING_FEATURES.map((row) => (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  <td>
                    <FeatureCell enabled={row.free} />
                  </td>
                  <td>
                    <FeatureCell enabled={row.pro} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="pricing-stripe-note">
        <h2>Billing via Stripe</h2>
        <p className="text-sm leading-relaxed text-[var(--v-fg-3)]">
          Stripe handles monthly payments. Once you subscribe, select Manage billing to open the Stripe customer portal.
        </p>
      </section>
    </div>
  );
}

export function PricingPageContent() {
  return (
    <Suspense fallback={<div className="pricing-page min-h-[40vh]" />}>
      <PricingPageInner />
    </Suspense>
  );
}
