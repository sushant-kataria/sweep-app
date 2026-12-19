'use client';

import { useWorkspace } from './market-dock';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { AudioLines, Bookmark, Library, Plus, Trash2, X, House, ChartNoAxesCombined, SlidersHorizontal, FileText, Building2, Calculator, MapPinned, Info, Mail, CreditCard, ChevronRight } from 'lucide-react';

const groups = [
  ['Workspace', [
    ['Home','/',House],['Sweep AI','/#ask',AudioLines],['Watchlist','/#watchlist',Bookmark],['Library','/#library',Library],['Stocks','/stock',ChartNoAxesCombined],['Screens','/finance/explore',SlidersHorizontal],
    ['Reports','/finance',FileText],['Property','/real-estate',Building2],
  ]],
  ['Property tools', [['Deal analyzer','/real-estate/deal-analyzer',Calculator],['Market map','/real-estate/map',MapPinned]]],
  ['Sweep', [['Plans & pricing','/pricing',CreditCard],['About','/about',Info],['Contact','/contact',Mail]]],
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
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = dialog.current;
    if (open && panel && !panel.open) panel.showModal();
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
        <div className="sw-drawer-body finance-scroll">
          {groups.map(([title,items])=><nav aria-label={title} key={title}>
            <h2>{title}</h2>
            {items.map(([label,href,Icon])=><a key={href} href={href} onClick={onClose} aria-current={current===href?'page':undefined}>
              <Icon size={21}/><span>{label}</span><ChevronRight size={16}/>
            </a>)}
          </nav>)}
          {includeChat && (
            <div className="mt-6 border-t border-[var(--v-border)] pt-4">
              <p className="mb-2 px-1 text-[10px] font-medium uppercase tracking-wider text-[var(--v-fg-5)]">
                Chats
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNewConv?.();
                }}
                className="mb-3 flex w-full items-center gap-2 rounded-xl border border-[var(--v-border)] bg-[var(--v-surface)] px-3 py-2.5 text-sm font-medium text-[var(--v-fg)] transition-colors hover:bg-[var(--v-border)]"
              >
                <Plus className="h-4 w-4 text-[var(--v-fg-3)]" />
                New chat
              </button>

              <div className="space-y-1">
                {convs.length === 0 && (
                  <p className="py-6 text-center text-xs text-[var(--v-fg-4)]">No conversations yet</p>
                )}
                {convs.map((c) => (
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
            </div>
          )}
        </div>

        {includeChat && (
          <p className="shrink-0 border-t border-[var(--v-border)] px-4 py-3 text-center text-[10px] text-[var(--v-fg-5)]">
            Chats saved in this browser for 5 minutes
          </p>
        )}
      </div>
    </dialog>
  );
}
