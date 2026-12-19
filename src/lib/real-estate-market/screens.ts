import type { RealEstateScreen } from './types';

export const REAL_ESTATE_SCREENS: RealEstateScreen[] = [
  {
    id: 'high-yield',
    title: 'High yield ZIPs',
    description: 'ZIP codes with gross rental yield above their metro median.',
    formula: 'Gross yield > metro median yield',
    category: 'Income',
  },
  {
    id: 'price-dip',
    title: 'Price dip markets',
    description: 'ZIP codes where the median sale price fell year over year.',
    formula: 'Price YoY < 0%',
    category: 'Value',
  },
  {
    id: 'fast-movers',
    title: 'Fast movers',
    description: 'ZIP codes where homes spend fewer days on the market.',
    formula: 'Median DOM < 30 days',
    category: 'Momentum',
  },
  {
    id: 'rising-inventory',
    title: 'Rising inventory',
    description: 'Areas where rising inventory may give buyers more negotiating power.',
    formula: 'Inventory YoY > 10%',
    category: 'Supply',
  },
  {
    id: 'top-deals',
    title: 'Top deal scores',
    description: 'Highest composite deal scores across all tracked metros.',
    formula: 'Deal score ≥ 60 (top tier)',
    category: 'Composite',
  },
  {
    id: 'affordable-entry',
    title: 'Affordable entry',
    description: 'ZIP codes with a median sale price under $400,000.',
    formula: 'Median price < $400,000',
    category: 'Value',
  },
];

export function getRealEstateScreenById(id: string): RealEstateScreen | null {
  return REAL_ESTATE_SCREENS.find((s) => s.id === id) ?? null;
}

export function searchRealEstateScreens(query: string): RealEstateScreen[] {
  const q = query.trim().toLowerCase();
  if (!q) return REAL_ESTATE_SCREENS;
  return REAL_ESTATE_SCREENS.filter(
    (s) =>
      s.title.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.formula.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q),
  );
}
