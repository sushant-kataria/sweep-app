'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { House, ChartNoAxesCombined, SlidersHorizontal, Building2, FileText } from 'lucide-react';

const sections = [
  ['/', 'Home', House],
  ['/stock', 'Stocks', ChartNoAxesCombined],
  ['/finance/explore','Screens',SlidersHorizontal],
  ['/finance','Reports',FileText],
  ['/real-estate','Property',Building2],
] as const;

export function MarketDock(){
  const path=usePathname();
  if(!path || path==='/stock') return null;
  const current=path.startsWith('/finance/')?'/finance/explore':path.startsWith('/real-estate')?'/real-estate':path;
  return <nav className="sw-dock" aria-label="Main navigation">
    {sections.map(([href,label,Icon])=><Link href={href} key={href} aria-current={current===href?'page':undefined}>
      <Icon size={21} aria-hidden="true"/>{label}
    </Link>)}
  </nav>;
}
