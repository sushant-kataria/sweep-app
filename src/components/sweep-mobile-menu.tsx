'use client';

import { useWorkspace } from './market-dock';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AudioLines, Bookmark, Library, Plus, Trash2, X, House, ChartNoAxesCombined, SlidersHorizontal, FileText, Building2, Calculator, MapPinned, Info, Mail, CreditCard, History } from 'lucide-react';

const groups = [
  ['Workspace', [
    ['Home','/',House],['Sweep AI','/#ask',AudioLines],['Watchlist','/#watchlist',Bookmark],['Library','/#library',Library],['Stocks','/stock',ChartNoAxesCombined],['Screens','/finance/explore',SlidersHorizontal],
    ['Reports','/finance',FileText],['Real estate','/real-estate',Building2],
  ]],
  ['Property tools', [['Deal analyzer','/real-estate/deal-analyzer',Calculator],['Market map','/real-estate/map',MapPinned]]],
  ['Sweep', [['Pricing','/pricing',CreditCard],['About','/about',Info],['Contact','/contact',Mail]]],
] as const;

type ConvItem = {
  id: string;
  title: string;
  updatedAt: number;
};

type Props = {
  open: boolean;
  onClose: () => void;
  includeChat?: boolean;
  convs?: ConvItem[];
  currentConvId?: string;
  onSelectConv?: (id: string) => void;
  onNewConv?: () => void;
  onDeleteConv?: (id: string) => void;
};

export function SweepMobileMenu({
  open,
  onClose,
  includeChat = false,
  convs = [],
  currentConvId,
  onSelectConv,
  onNewConv,
  onDeleteConv,
}: Props) {
  const pathname = usePathname()+useWorkspace();
  const [historyPage,setHistoryPage] = useState<number|null>(null);
  const lastPage = Math.max(0, Math.ceil(convs.length/4)-1);
  const page = Math.min(historyPage ?? 0,lastPage);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = dialog.current;
    if (open && panel && !panel.open) { setHistoryPage(null); panel.showModal(); panel.querySelector<HTMLButtonElement>("header button")?.focus(); }
    return () => panel?.close();
  }, [open]);
  if (!open) return null;
  const current = pathname.startsWith('/finance/') ? '/finance/explore'
    : /^\/real-estate\/(zip|markets|screens)\//.test(pathname) ? '/real-estate' : pathname;
  return (
    <dialog ref={dialog} className="sw-drawer" aria-label="Sweep menu"
      onCancel={onClose} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
      <div className="sw-drawer-inner">
        <header><a href="/" onClick={onClose}>Sweep</a>
          <button type="button" onClick={onClose} aria-label="Close menu"><X size={21}/></button>
        </header>
        <div className="sw-drawer-body">
          {historyPage===null && groups.map(([title,items])=><nav aria-label={title} key={title}>
            <h2>{title}</h2>
            {items.map(([label,href,Icon])=><a key={href} href={href} onClick={onClose} aria-current={current===href?'page':undefined}>
              <Icon size={21}/><span>{label}</span>
            </a>)}
          </nav>)}
          {includeChat && historyPage===null && <div className="sw-menu-actions">
            <button type="button" onClick={()=>{onClose();onNewConv?.()}}><Plus size={18}/>New chat</button>
            <button type="button" onClick={()=>setHistoryPage(0)}><History size={18}/>History</button>
          </div>}
          {includeChat && historyPage!==null && <section className="sw-menu-history">
            <button type="button" onClick={()=>setHistoryPage(null)}>All sections</button>
            <h2>Recent chats</h2>
            <div className="space-y-1">
              {!convs.length && <p>No conversations yet</p>}
              {convs.slice(page*4,page*4+4).map((c) => (
                  <div
                    key={c.id}
                    className={`group relative flex items-center rounded-lg transition-colors ${
                      c.id === currentConvId
                        ? 'border border-[var(--v-border)] bg-[var(--v-surface)]'
                        : 'hover:bg-[var(--v-surface)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConv?.(c.id);
                        onClose();
                      }}
                      className="min-w-0 flex-1 px-3 py-2.5 text-left"
                    >
                      <p className="truncate text-sm text-[var(--v-fg)]">{c.title}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--v-fg-4)]">
                        {new Date(c.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConv?.(c.id);
                      }}
                      className="mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded text-[var(--v-fg-5)] opacity-100 transition-all hover:text-[var(--v-fg-3)]"
                      aria-label="Delete conversation"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
              ))}
            </div>
            {lastPage>0 && <div className="sw-menu-actions">
              <button disabled={!page} onClick={()=>setHistoryPage(page-1)}>Previous</button>
              <button disabled={page>=lastPage} onClick={()=>setHistoryPage(page+1)}>Next</button>
            </div>}
            <p>Chats are saved in this browser for 5 minutes.</p>
          </section>}
        </div>
      </div>
    </dialog>
  );
}
