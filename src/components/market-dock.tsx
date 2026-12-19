'use client';
import { useEffect,useState } from 'react';
import { usePathname } from 'next/navigation';
import { House,Compass,AudioLines,Bookmark,Library } from 'lucide-react';
const links=[['/','Home',House],['/finance/explore','Explore',Compass],['/#ask','Sweep AI',AudioLines],['/#watchlist','Watchlist',Bookmark],['/#library','Library',Library]] as const;
export function useWorkspace(){
 const path=usePathname();
 const [hash,setHash]=useState('');
 useEffect(()=>{
  const sync=()=>setHash(window.location.hash);
  sync();window.addEventListener('hashchange',sync);
  return ()=>window.removeEventListener('hashchange',sync);
 },[path]);
 return path==='/' && ['#ask','#watchlist','#library'].includes(hash)?hash:'';
}
export function MarketDock({desktop=false}:{desktop?:boolean}={}){
 const path=usePathname(),hash=useWorkspace();
 if(!path||(!desktop&&path==='/stock'))return null;
 const current=path==='/'?'/'+hash:path.startsWith('/finance/')?'/finance/explore':path==='/finance'?'/#library':path;
 return <nav className={desktop?'sw-topnav':'sw-dock'} aria-label="Main navigation">
 {links.map(([href,label,Icon])=><a href={href} key={label} aria-current={current===href?'page':undefined}>
 {!desktop&&<Icon size={20} aria-hidden="true"/>}{label}</a>)}
 </nav>
}
