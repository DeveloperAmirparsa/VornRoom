import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MoreHorizontal, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { handleLinearNavKeyDown } from '../lib/useSpatialNav.ts';

export interface ScrollMenuItem {
  id: string;
  label: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  groupId: string;
  badge?: number | string;
  accent?: 'plum' | 'rose' | 'peach' | 'emerald' | 'amber';
}

export interface ScrollMenuGroup {
  id: string;
  label: string;
  accentColor?: string;
}

interface PaletteScrollMenuProps {
  items: ScrollMenuItem[];
  groups: ScrollMenuGroup[];
  activeId: string;
  onSelect: (id: string) => void;
  locale: 'fa' | 'en';
  layoutIdPrefix: string;
  title?: string;
  subtitle?: string;
  headerSlot?: React.ReactNode;
  footerSlot?: React.ReactNode;
  searchable?: boolean;
  collapsed?: boolean;
  mobilePrimaryIds?: string[];
  className?: string;
}

const ACCENT_MAP: Record<NonNullable<ScrollMenuItem['accent']>, string> = {
  plum: 'from-[#502D55] to-[#74407A]',
  rose: 'from-[#935073] to-[#B66A91]',
  peach: 'from-[#C8845B] to-[#E7B798]',
  emerald: 'from-emerald-600 to-teal-500',
  amber: 'from-amber-600 to-orange-500',
};

/**
 * PaletteScrollMenu: Violet Dusk sidebar. Desktop: a single glass panel with a quiet header,
 * flat group labels, rows with an icon tile, a tinted active row and a sliding accent bar,
 * and edge fades for scrolling. Mobile: a horizontal ribbon, a bottom thumb-zone bar and a sheet.
 */
export const PaletteScrollMenu: React.FC<PaletteScrollMenuProps> = ({
  items,
  groups,
  activeId,
  onSelect,
  locale,
  layoutIdPrefix,
  title,
  subtitle,
  headerSlot,
  footerSlot,
  searchable = false,
  collapsed = false,
  mobilePrimaryIds,
  className = '',
}) => {
  const isFa = locale === 'fa';
  const scrollContainerRef = useRef<HTMLElement | null>(null);
  const mobileRibbonRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState('');
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(q)),
    );
  }, [items, query]);

  const groupedSections = useMemo(() => {
    return groups
      .map((g) => ({
        group: g,
        items: filteredItems.filter((item) => item.groupId === g.id),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [groups, filteredItems]);

  const syncScrollIndicators = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 4) {
      setCanScrollUp(false);
      setCanScrollDown(false);
      return;
    }
    setCanScrollUp(el.scrollTop > 12);
    setCanScrollDown(el.scrollTop < maxScroll - 12);
  }, []);

  useEffect(() => {
    syncScrollIndicators();
    const timer = window.setTimeout(syncScrollIndicators, 120);
    return () => window.clearTimeout(timer);
  }, [syncScrollIndicators, groupedSections.length, collapsed]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const activeBtn = el.querySelector<HTMLElement>(`[data-menu-id="${activeId}"]`);
    if (activeBtn) {
      activeBtn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [activeId]);

  const jumpToGroup = (groupId: string) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-group-anchor="${groupId}"]`);
    if (target) {
      target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  };

  const mobilePrimary = useMemo(() => {
    if (mobilePrimaryIds && mobilePrimaryIds.length > 0) {
      const picked = mobilePrimaryIds
        .map((id) => items.find((i) => i.id === id))
        .filter((x): x is ScrollMenuItem => Boolean(x));
      if (picked.length > 0) return picked.slice(0, 4);
    }
    return items.slice(0, 4);
  }, [items, mobilePrimaryIds]);

  const activeInMore = !mobilePrimary.some((p) => p.id === activeId);

  // Edge fades show where the list continues, instead of nudge buttons.
  const topStop = canScrollUp ? 'transparent 0px, #000 24px' : '#000 0px';
  const bottomStop = canScrollDown ? '#000 calc(100% - 24px), transparent 100%' : '#000 100%';
  const fadeMask =
    canScrollUp || canScrollDown ? `linear-gradient(to bottom, ${topStop}, ${bottomStop})` : undefined;

  return (
    <>
      {/* DESKTOP & TABLET SIDEBAR */}
      <div
        className={`relative hidden lg:flex flex-col h-full min-h-0 rounded-[22px] fv-glass overflow-hidden ${className}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#935073]/12 to-transparent dark:from-[#935073]/20"
        />

        {/* Header */}
        {(title || headerSlot || searchable) && (
          <div className="relative z-10 p-3 space-y-3 border-b border-[var(--fv-border)] shrink-0">
            {headerSlot}
            {!collapsed && (title || subtitle) && (
              <div className="px-1">
                {title && (
                  <div className="text-xs font-extrabold tracking-tight text-[#502D55] dark:text-[#F6DBC0] truncate">
                    {title}
                  </div>
                )}
                {subtitle && (
                  <div className="text-[11px] text-[var(--fv-muted)] truncate mt-0.5">{subtitle}</div>
                )}
              </div>
            )}

            {searchable && !collapsed && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#935073] dark:text-[#F6DBC0]/70 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isFa ? 'جستجو در منو...' : 'Search menu...'}
                  className="w-full h-9 ps-9 pe-3 rounded-[12px] vd-surface-input text-xs focus:ring-2 focus:ring-[#935073]/40"
                />
              </div>
            )}

            {/* Quick-jump chips when there are several groups */}
            {!collapsed && groupedSections.length > 1 && !query && (
              <div className="flex items-center gap-1.5 overflow-x-auto fv-palette-scroll-hide">
                {groupedSections.map((sec) => (
                  <button
                    key={sec.group.id}
                    type="button"
                    onClick={() => jumpToGroup(sec.group.id)}
                    className="px-2.5 py-1 rounded-full text-[10.5px] font-semibold whitespace-nowrap shrink-0 bg-[#502D55]/8 hover:bg-[#502D55]/14 dark:bg-[#F6DBC0]/8 dark:hover:bg-[#F6DBC0]/16 text-[#502D55] dark:text-[#F6DBC0] transition-colors cursor-pointer"
                  >
                    {sec.group.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Items */}
        <nav
          ref={scrollContainerRef}
          onScroll={syncScrollIndicators}
          onKeyDown={(e) => handleLinearNavKeyDown(e, scrollContainerRef, { orientation: 'vertical', rtl: isFa })}
          aria-label={title || (isFa ? 'منوی ناوبری' : 'Navigation Menu')}
          style={fadeMask ? { maskImage: fadeMask, WebkitMaskImage: fadeMask } : undefined}
          className="flex-1 min-h-0 overflow-y-auto fv-palette-scroll px-2.5 py-2 space-y-3"
        >
          {groupedSections.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--fv-muted)]">
              {isFa ? 'موردی یافت نشد.' : 'No matching items.'}
            </div>
          ) : (
            groupedSections.map((section) => (
              <div key={section.group.id} data-group-anchor={section.group.id} className="space-y-0.5">
                {!collapsed ? (
                  <div className="flex items-center gap-2 px-2.5 pt-1 pb-1">
                    <span className="text-[10.5px] font-bold tracking-wide text-[var(--fv-muted)] truncate">
                      {section.group.label}
                    </span>
                    <span className="flex-1 h-px bg-[var(--fv-border)]" />
                  </div>
                ) : (
                  <span className="block h-px mx-3 my-1 bg-[var(--fv-border)]" aria-hidden="true" />
                )}

                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeId === item.id;
                  const grad = ACCENT_MAP[item.accent || 'plum'];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-nav-item="true"
                      data-menu-id={item.id}
                      aria-current={active ? 'page' : undefined}
                      title={collapsed ? item.label : undefined}
                      onClick={() => onSelect(item.id)}
                      className={`group relative w-full min-h-[44px] rounded-[14px] py-1.5 flex items-center gap-3 text-start cursor-pointer transition-colors duration-200 ${
                        collapsed ? 'justify-center px-0' : 'justify-between ps-3 pe-2.5'
                      } ${
                        active
                          ? 'bg-[#935073]/12 dark:bg-[#935073]/22'
                          : 'hover:bg-[#502D55]/6 dark:hover:bg-[#F6DBC0]/8'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId={`${layoutIdPrefix}-indicator`}
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                          aria-hidden="true"
                          className="absolute start-0 top-2 bottom-2 w-[3px] rounded-full bg-gradient-to-b from-[#502D55] via-[#935073] to-[#C88A5B] dark:from-[#F6DBC0] dark:via-[#D49AB8] dark:to-[#935073]"
                        />
                      )}

                      <span className="relative z-10 flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-[10px] shrink-0 flex items-center justify-center transition-all duration-200 group-hover:scale-105 ${
                            active
                              ? `bg-gradient-to-br ${grad} text-[#F8F4E9] shadow-[0_8px_18px_-8px_rgba(147,80,115,0.8)]`
                              : 'bg-[#502D55]/9 dark:bg-[#F6DBC0]/12 text-[#502D55] dark:text-[#F6DBC0]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>

                        {!collapsed && (
                          <span className="min-w-0 flex-1">
                            <span
                              className={`block text-[13px] truncate text-[var(--fv-ink)] ${
                                active ? 'font-bold' : 'font-semibold'
                              }`}
                            >
                              {item.label}
                            </span>
                            {item.subtitle && (
                              <span
                                className={`block text-[10.5px] truncate ${
                                  active ? 'text-[#935073] dark:text-[#F6DBC0]' : 'text-[var(--fv-muted)]'
                                }`}
                              >
                                {item.subtitle}
                              </span>
                            )}
                          </span>
                        )}
                      </span>

                      {!collapsed && item.badge !== undefined && Number(item.badge) > 0 && (
                        <span
                          className={`relative z-10 text-[11px] font-mono-tabular font-bold min-w-[22px] h-5 px-1.5 rounded-full inline-flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[#935073] text-[#F8F4E9]'
                              : 'bg-[#502D55]/10 text-[#502D55] dark:bg-[#F6DBC0]/14 dark:text-[#F6DBC0]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </nav>

        {/* Footer */}
        {footerSlot && (
          <div className="relative z-10 p-3 border-t border-[var(--fv-border)] shrink-0">
            {footerSlot}
          </div>
        )}
      </div>

      {/* MOBILE / COMPACT HORIZONTAL SCROLL RIBBON + FIXED BOTTOM NAV BAR (< lg) */}
      <div className="lg:hidden">
        {/* Horizontal Touch Ribbon for quick view */}
        <div
          ref={mobileRibbonRef}
          onKeyDown={(e) => handleLinearNavKeyDown(e, mobileRibbonRef, { orientation: 'horizontal', rtl: isFa })}
          className="flex items-center gap-1.5 overflow-x-auto fv-palette-scroll pb-2 pt-1"
        >
          {items.map((item) => {
            const Icon = item.icon;
            const active = activeId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-nav-item="true"
                onClick={() => onSelect(item.id)}
                className={`relative min-h-[40px] px-3 py-1.5 rounded-[12px] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#502D55] to-[#935073] text-[#F8F4E9] shadow-sm ring-1 ring-[#F6DBC0]/40'
                    : 'fv-glass-blue text-[var(--fv-ink)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.badge !== undefined && Number(item.badge) > 0 && (
                  <span className="font-mono-tabular text-[10px] opacity-85">({item.badge})</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Mobile Bottom Thumb-Zone Navigation Bar */}
        <nav
          aria-label={isFa ? 'ناوبری سریع موبایل' : 'Mobile quick navigation'}
          className="fixed bottom-0 inset-x-0 z-40 sm:hidden fv-glass border-t border-[var(--fv-border)] pb-safe px-2 pt-1 shadow-[0_-12px_32px_-12px_rgba(80,45,85,0.35)]"
        >
          <div className="grid grid-cols-5 items-center gap-1">
            {mobilePrimary.map((item) => {
              const Icon = item.icon;
              const active = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={`min-h-[48px] py-1 px-1 rounded-[12px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#502D55]/14 dark:bg-[#935073]/35 text-[#502D55] dark:text-[#F6DBC0] font-bold'
                      : 'text-[var(--fv-muted)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] leading-tight truncate max-w-full">{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className={`min-h-[48px] py-1 px-1 rounded-[12px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                activeInMore
                  ? 'bg-[#502D55]/14 dark:bg-[#935073]/35 text-[#502D55] dark:text-[#F6DBC0] font-bold'
                  : 'text-[var(--fv-muted)]'
              }`}
            >
              <MoreHorizontal className="w-4 h-4 shrink-0" />
              <span className="text-[10px] leading-tight">{isFa ? 'بیشتر' : 'More'}</span>
            </button>
          </div>
        </nav>

        {/* Bottom Sheet Drawer for All Scroll Menu Groups on Mobile */}
        <AnimatePresence>
          {mobileSheetOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSheetOpen(false)}
              className="fixed inset-0 z-50 bg-[#160A1A]/65 backdrop-blur-sm flex items-end sm:hidden"
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-h-[82dvh] rounded-t-[28px] fv-glass border-t border-[#F6DBC0]/30 flex flex-col pb-safe"
              >
                <div className="w-10 h-1.5 rounded-full bg-[#935073]/40 mx-auto my-2.5 shrink-0" />
                <div className="px-4 pb-3 border-b border-[var(--fv-border)] flex items-center justify-between gap-3 shrink-0">
                  <div>
                    <div className="text-sm font-bold text-[#502D55] dark:text-[#F6DBC0]">
                      {title || (isFa ? 'منوی بخش‌ها' : 'All Sections')}
                    </div>
                    {subtitle && <div className="text-[11px] text-[var(--fv-muted)]">{subtitle}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileSheetOpen(false)}
                    className="h-10 w-10 rounded-[12px] fv-glass-blue inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto fv-palette-scroll p-4 space-y-4">
                  {groupedSections.map((sec) => (
                    <div key={sec.group.id} className="space-y-2">
                      <div className="text-[11px] font-bold text-[#935073] dark:text-[#F6DBC0] flex items-center gap-2">
                        <span className="w-1.5 h-3.5 rounded-full bg-gradient-to-b from-[#502D55] to-[#F6DBC0]" />
                        <span>{sec.group.label}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {sec.items.map((item) => {
                          const Icon = item.icon;
                          const active = activeId === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                onSelect(item.id);
                                setMobileSheetOpen(false);
                              }}
                              className={`min-h-[48px] px-3 py-2 rounded-[14px] text-xs font-semibold flex items-center gap-2 text-start cursor-pointer transition-all ${
                                active
                                  ? 'vd-btn-primary shadow-sm'
                                  : 'fv-glass-blue text-[var(--fv-ink)]'
                              }`}
                            >
                              <Icon className="w-4 h-4 shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  {footerSlot && <div className="pt-2 border-t border-[var(--fv-border)]">{footerSlot}</div>}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
};
