import { getSweepUser, canUseProFeatures } from '@/lib/sweep-auth';
import { isGeneratedReportRequest } from '@/lib/finance-auth';

export { isGeneratedReportRequest };

export async function requireFinanceProApi() {
  return canUseProFeatures();
}

export async function requireFinanceReportAuth() {
  return getSweepUser();
}
