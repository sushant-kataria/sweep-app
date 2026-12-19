import { chartBars } from '@/lib/market-yahoo';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const ticker = params.get('ticker')?.trim().toUpperCase() ?? '';
  const range = params.get('range') ?? '1y';
  if (!/^[A-Z0-9.-]{1,15}$/.test(ticker) || !/^(1d|5d|1mo|3mo|6mo|ytd|1y|5y|max)$/.test(range))
    return Response.json({ error: 'Invalid chart request' }, { status: 400 });
  try {
    return Response.json(await chartBars(ticker, range), {
      headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=60' },
    });
  } catch {
    return Response.json({ error: 'Chart unavailable for this symbol or period.' }, { status: 502 });
  }
}
