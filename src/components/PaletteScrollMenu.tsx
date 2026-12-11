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

/** Badges can be counts or short strings; a badge shows whenever it carries information. */
function hasBadge(badge: ScrollMenuItem['badge']): boolean {
  if (badge === undefined || badge === null) return false;
  if (typeof badge === 'number') return Number.isFinite(badge) && badge > 0;
  return String(badge).trim().length > 0;
}

/**
 * PaletteScrollMenu: Violet Dusk sidebar.
 *
 * Desktop (>= lg): one glass panel — header with search and group chips, grouped rows with an
 * icon tile, a spring sliding accent bar on the active row and edge fades where the list
 * continues. Collapsed, it becomes an icon rail with hover tooltips and badge dots.
 *
 * Compact (< lg): tablets (sm–lg) get a horizontal ribbon that ends in a "More" button;
 * phones (< sm) get a fixed thumb-zone bar with the primary sections. Both open the same
 * bottom sheet, which closes on Escape, backdrop tap or selecting an item.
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
  const ribbonMoreRef = useRef<HTMLButtonElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const moreTriggerRef = useRef<HTMLButtonElement | null>(null);
  const initialScrollDoneRef = useRef(false);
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
    window.addEventListener('resize', syncScrollIndicators);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', syncScrollIndicators);
    };
  }, [syncScrollIndicators, groupedSections.length, collapsed]);

  // Keep the active row visible; skip the smooth animation on the first paint.
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const activeBtn = el.querySelector<HTMLElement>(`[data-menu-id="${activeId}"]`);
    if (activeBtn) {
      activeBtn.scrollIntoView({
        block: 'nearest',
        behavior: initialScrollDoneRef.current ? 'smooth' : 'auto',
      });
    }
    initialScrollDoneRef.current = true;
  }, [activeId, groupedSections.length]);

  // Keep the active chip visible on the tablet ribbon.
  useEffect(() => {
    const el = mobileRibbonRef.current;
    if (!el) return;
    const activeChip = el.querySelector<HTMLElement>(`[data-menu-id="${activeId}"]`);
    activeChip?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [activeId, groupedSections.length]);

  // "/" focuses the menu search, unless the user is typing somewhere else.
  useEffect(() => {
    if (!searchable || collapsed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchable, collapsed]);

  const closeSheet = useCallback(() => {
    setMobileSheetOpen(false);
    // Return focus to whichever "More" button is visible (ribbon on tablets, bar on phones).
    const trigger = [ribbonMoreRef.current, moreTriggerRef.current].find(
      (el) => el && el.offsetParent !== null,
    );
    trigger?.focus();
  }, []);

  // Sheet: Escape closes, background scroll locks, focus moves into the sheet.
  useEffect(() => {
    if (!mobileSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeSheet();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    sheetRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileSheetOpen, closeSheet]);

  const jumpToGroup = (groupId: string) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-group-anchor="${groupId}"]`);
    if (target) {
      target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  };

  // Always fill the bottom bar: the preferred sections first, then the earliest others.
  const mobilePrimary = useMemo(() => {
    const preferred = (mobilePrimaryIds ?? [])
      .map((id) => items.find((item) => item.id === id))
      .filter((item): item is ScrollMenuItem => Boolean(item));
    const picked: ScrollMenuItem[] = [];
    for (const item of [...preferred, ...items]) {
      if (picked.length >= 4) break;
      if (!picked.some((p) => p.id === item.id)) picked.push(item);
    }
    return picked;
  }, [items, mobilePrimaryIds]);

  const activeInMore = !mobilePrimary.some((p) => p.id === activeId);

  const selectAndCloseSheet = (id: string) => {
    onSelect(id);
    closeSheet();
  };

  return (
    <>
      {/* DESKTOP & TABLET SIDEBAR (>= lg) */}
      <div
        className={`relative hidden lg:flex flex-col h-full min-h-0 rounded-[22px] fv-glass ${className}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-24 rounded-t-[22px] bg-gradient-to-b from-[#935073]/12 to-transparent dark:from-[#935073]/20"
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
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isFa ? 'جستجو در منو...' : 'Search menu...'}
                  className="w-full h-9 ps-9 pe-8 rounded-[12px] vd-surface-input text-xs focus:ring-2 focus:ring-[#935073]/40"
                />
                <kbd
                  aria-hidden="true"
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center justify-center h-5 min-w-5 px-1 rounded-[6px] fv-solid-panel text-[10px] font-mono-tabular text-[var(--fv-muted)] pointer-events-none"
                >
                  /
                </kbd>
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
        <div className="relative flex-1 min-h-0">
          <nav
            ref={scrollContainerRef}
            onScroll={syncScrollIndicators}
            onKeyDown={(e) => handleLinearNavKeyDown(e, scrollContainerRef, { orientation: 'vertical', rtl: isFa })}
            aria-label={title || (isFa ? 'منوی ناوبری' : 'Navigation Menu')}
            className="h-full overflow-y-auto fv-palette-scroll px-2.5 py-2 space-y-3"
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
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-gradient-to-b from-[#502D55] to-[#935073] dark:from-[#F6DBC0] dark:to-[#D49AB8] shrink-0"
                      />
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
                        aria-label={collapsed ? item.label : undefined}
                        onClick={() => onSelect(item.id)}
                        className={`group relative w-full min-h-[44px] rounded-[14px] flex items-center text-start cursor-pointer transition-colors duration-200 ${
                          collapsed ? 'justify-center px-0 py-1.5' : 'justify-between gap-3 ps-3 pe-2.5 py-1.5'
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
                            className={`relative w-8 h-8 rounded-[10px] shrink-0 flex items-center justify-center transition-all duration-200 group-hover:scale-105 ${
                              active
                                ? `bg-gradient-to-br ${grad} text-[#F8F4E9] shadow-[0_8px_18px_-8px_rgba(147,80,115,0.8)]`
                                : 'bg-[#502D55]/9 dark:bg-[#F6DBC0]/12 text-[#502D55] dark:text-[#F6DBC0]'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                            {collapsed && hasBadge(item.badge) && (
                              <span
                                aria-hidden="true"
                                className="absolute -top-1 -end-1 w-2.5 h-2.5 rounded-full bg-[#935073] dark:bg-[#F6DBC0] ring-2 ring-[var(--fv-canvas)]"
                              />
                            )}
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

                        {!collapsed && hasBadge(item.badge) && (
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

                        {/* Collapsed rail: a real tooltip, not a clipped native title */}
                        {collapsed && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 -translate-y-1/2 ms-2 [inset-inline-end:100%] z-50 whitespace-nowrap rounded-[10px] fv-solid-panel px-2.5 py-1.5 text-xs font-semibold opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
                          >
                            {item.label}
                            {hasBadge(item.badge) && (
                              <span className="ms-1.5 font-mono-tabular text-[#935073] dark:text-[#F6DBC0]">
                                {item.badge}
                              </span>
                            )}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </nav>

          {/* Edge fades show where the list continues (overlays, so nothing gets clipped) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-[var(--fv-glass)] to-transparent transition-opacity duration-200 ${
              canScrollUp ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[var(--fv-glass)] to-transparent transition-opacity duration-200 ${
              canScrollDown ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>

        {/* Footer */}
        {footerSlot && (
          <div className="relative z-10 p-3 border-t border-[var(--fv-border)] shrink-0">
            {footerSlot}
          </div>
        )}
      </div>

      {/* COMPACT NAVIGATION (< lg): ribbon on tablets, bottom bar on phones, one shared sheet */}
      <div className="lg:hidden">
        {/* Horizontal Touch Ribbon for tablets (sm – lg) */}
        <div
          ref={mobileRibbonRef}
          onKeyDown={(e) => handleLinearNavKeyDown(e, mobileRibbonRef, { orientation: 'horizontal', rtl: isFa })}
          className="hidden sm:flex items-center gap-1.5 overflow-x-auto fv-palette-scroll pb-2 pt-1"
        >
          {items.map((item) => {
            const Icon = item.icon;
            const active = activeId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-nav-item="true"
                data-menu-id={item.id}
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelect(item.id)}
                className={`relative min-h-[40px] px-3 py-1.5 rounded-[12px] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#502D55] to-[#935073] text-[#F8F4E9] shadow-sm ring-1 ring-[#F6DBC0]/40'
                    : 'fv-glass-blue text-[var(--fv-ink)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {hasBadge(item.badge) && (
                  <span className="font-mono-tabular text-[10px] opacity-85">({item.badge})</span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            data-nav-item="true"
            ref={ribbonMoreRef}
            onClick={() => setMobileSheetOpen(true)}
            className="min-h-[40px] px-3 py-1.5 rounded-[12px] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer fv-glass-blue text-[var(--fv-ink)]"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
            <span>{isFa ? 'بیشتر' : 'More'}</span>
          </button>
        </div>

        {/* Mobile Bottom Thumb-Zone Navigation Bar (phones only) */}
        <nav
          aria-label={isFa ? 'ناوبری سریع موبایل' : 'Mobile quick navigation'}
          className="fixed bottom-0 inset-x-0 z-40 sm:hidden fv-glass border-t border-[var(--fv-border)] pb-safe px-2 pt-1 shadow-[0_-12px_32px_-12px_rgba(80,45,85,0.35)]"
        >
          <div
            className="grid items-center gap-1"
            style={{ gridTemplateColumns: `repeat(${mobilePrimary.length + 1}, minmax(0, 1fr))` }}
          >
            {mobilePrimary.map((item) => {
              const Icon = item.icon;
              const active = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-nav-item="true"
                  data-menu-id={item.id}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onSelect(item.id)}
                  className={`min-h-[48px] py-1 px-1 rounded-[12px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#502D55]/14 dark:bg-[#935073]/35 text-[#502D55] dark:text-[#F6DBC0] font-bold'
                      : 'text-[var(--fv-muted)]'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-4 h-4 shrink-0" />
                    {hasBadge(item.badge) && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-1 -end-1 w-2 h-2 rounded-full bg-[#935073] dark:bg-[#F6DBC0] ring-2 ring-[var(--fv-canvas)]"
                      />
                    )}
                  </span>
                  <span className="text-[10px] leading-tight truncate max-w-full">{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              data-nav-item="true"
              ref={moreTriggerRef}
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

        {/* Bottom Sheet Drawer for All Scroll Menu Groups on Compact Screens */}
        <AnimatePresence>
          {mobileSheetOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeSheet}
              className="fixed inset-0 z-50 bg-[#160A1A]/65 backdrop-blur-sm flex items-end lg:hidden"
            >
              <motion.div
                ref={sheetRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={title || (isFa ? 'منوی بخش‌ها' : 'All Sections')}
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-h-[82dvh] rounded-t-[28px] fv-glass border-t border-[#F6DBC0]/30 flex flex-col pb-safe outline-none"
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
                    onClick={closeSheet}
                    aria-label={isFa ? 'بستن منو' : 'Close menu'}
                    className="h-10 w-10 rounded-[12px] fv-glass-blue inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto fv-palette-scroll p-4 space-y-4">
                  {groupedSections.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[var(--fv-muted)]">
                      {isFa ? 'موردی یافت نشد.' : 'No matching items.'}
                    </div>
                  ) : (
                    groupedSections.map((sec) => (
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
                                onClick={() => selectAndCloseSheet(item.id)}
                                aria-current={active ? 'page' : undefined}
                                className={`min-h-[48px] px-3 py-2 rounded-[14px] text-xs font-semibold flex items-center gap-2 text-start cursor-pointer transition-all ${
                                  active
                                    ? 'vd-btn-primary shadow-sm'
                                    : 'fv-glass-blue text-[var(--fv-ink)]'
                                }`}
                              >
                                <Icon className="w-4 h-4 shrink-0" />
                                <span className="truncate">{item.label}</span>
                                {hasBadge(item.badge) && (
                                  <span className="font-mono-tabular text-[10px] opacity-85 ms-auto">
                                    {item.badge}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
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