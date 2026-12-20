import { getMarketSnapshot } from './market-cache';
import { getAllMetros, getZipRow } from './real-estate-market/seed';

const aliases: Record<string, string> = {
  apple: 'AAPL',
  microsoft: 'MSFT',
  nvidia: 'NVDA',
  tesla: 'TSLA',
  amazon: 'AMZN',
  alphabet: 'GOOGL',
  google: 'GOOGL',
  meta: 'META',
  netflix: 'NFLX',
  amd: 'AMD',
  's&p 500': 'SPY',
  's and p 500': 'SPY',
  'nasdaq 100': 'QQQ',
  'dow jones': 'DIA',
};

// Only send compact, server-sourced snapshots to the free text models.
export async function voiceContext(questions: string[]) {
  const symbols = new Set<string>();
  const question = questions.join(' ');
  for (const phrase of questions) {
    const normalizedPhrase =
      ' ' +
      phrase
        .toLowerCase()
        .replace(/[^a-z0-9&]+/g, ' ')
        .trim() +
      ' ';
    for (const [name, symbol] of Object.entries(aliases)) {
      if (
        normalizedPhrase.includes(' ' + name + ' ') ||
        normalizedPhrase.includes(' ' + symbol.toLowerCase() + ' ')
      )
        symbols.add(symbol);
    }
    for (const match of phrase.matchAll(/(?:\$|\bticker\s+)([a-z]{1,5})\b/gi))
      symbols.add(match[1].toUpperCase());
  }

  const normalized =
    ' ' +
    question
      .toLowerCase()
      .replace(/[^a-z0-9&]+/g, ' ')
      .trim() +
    ' ';
  const quotes = await Promise.all(
    [...symbols].slice(0, 3).map(async (ticker) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const { price, currency, changePct, source, asOf } = await Promise.race(
          [
            getMarketSnapshot(ticker),
            new Promise<never>((_, reject) => {
              timer = setTimeout(
                () => reject(new Error('Quote timeout')),
                2200,
              );
            }),
          ],
        );
        return { ticker, price, currency, changePct, source, asOf };
      } catch {
        return { ticker, unavailable: true };
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  const zips = [...question.matchAll(/\b(\d{5})\b/g)]
    .slice(0, 3)
    .map((m) => getZipRow(m[1]))
    .filter(Boolean);
  const metros = getAllMetros()
    .filter((m) =>
      normalized.includes(' ' + m.name.split(',')[0].toLowerCase() + ' '),
    )
    .slice(0, 2)
    .map(({ name, medianSalePrice, medianRent, medianDom, priceYoy, zips }) => {
      const dates = zips.map((z) => z.periodEnd).sort();
      return {
        name,
        averageZipPrice: medianSalePrice,
        estimatedMonthlyRent: medianRent,
        averageDays: medianDom,
        priceYoy,
        periods: [dates[0], dates.at(-1)],
      };
    });
  return JSON.stringify({ quotes, zips, metros });
}
