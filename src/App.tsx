import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Clock,
  Filter,
  Link2,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Phase5NotesSection } from '@/components/Phase5NotesSection';
import { PortalCardGrid } from '@/components/PortalCardGrid';
import { TabIcon } from '@/components/TabIcon';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import rawData from '@/data/data.json';
import { createPortalCatalog } from '@/lib/portal-catalog';
import {
  buildPortalHash,
  buildShareableUrl,
  parsePortalHash,
} from '@/lib/portal-url';
import {
  createScrollSpyController,
  resolveActiveSectionId,
} from '@/lib/scroll-spy';
import { useClipboardCopy } from '@/lib/use-clipboard';
import { cn } from '@/lib/utils';

const catalog = createPortalCatalog(rawData);

export function App() {
  const sortedTabs = catalog.tabs;
  const initialTarget = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parsePortalHash(window.location.hash, catalog)
        : null,
    [],
  );

  const defaultTabId = initialTarget?.tabId ?? sortedTabs[0]?.id ?? 'home';
  const [activeTabId, setActiveTabId] = useState<string>(defaultTabId);
  const [activeSectionId, setActiveSectionId] = useState<string>(
    () => initialTarget?.sectionId ?? catalog.getFirstSectionId(defaultTabId),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showAllTags, setShowAllTags] = useState(false);
  const [mobileQuickBarOpen, setMobileQuickBarOpen] = useState(false);
  const [copiedSectionId, setCopiedSectionId] = useState<string | null>(null);
  const [openSectionsByTab, setOpenSectionsByTab] = useState<Record<string, string[]>>(() => {
    const initial: Record<string, string[]> = {};
    for (const tab of sortedTabs) {
      const defaults = catalog.getDefaultOpenSections(tab.id);
      if (
        initialTarget?.isExplicitSection &&
        initialTarget.tabId === tab.id &&
        !defaults.includes(initialTarget.sectionId)
      ) {
        initial[tab.id] = [...defaults, initialTarget.sectionId];
      } else {
        initial[tab.id] = defaults;
      }
    }
    return initial;
  });

  const searchInputRef = useRef<HTMLInputElement>(null);
  const scrollSpyRef = useRef(createScrollSpyController({ lockDurationMs: 750 }));
  const { copied: isLinkCopied, copy: copyLinkText } = useClipboardCopy(1800);

  useEffect(() => {
    document.title = catalog.site.title;
  }, []);

  // 初始載入若帶有明確區塊深連結（如 #workflow/step-4），自動定位捲動
  useEffect(() => {
    if (!initialTarget?.isExplicitSection) return;
    const targetId = initialTarget.sectionId;
    scrollSpyRef.current.lockTo(targetId);
    let innerRaf = 0;
    const outerRaf = window.requestAnimationFrame(() => {
      innerRaf = window.requestAnimationFrame(() => {
        const el = document.getElementById(`section-${targetId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
    return () => {
      window.cancelAnimationFrame(outerRaf);
      if (innerRaf) window.cancelAnimationFrame(innerRaf);
    };
  }, [initialTarget]);

  // 支援瀏覽器上一頁／下一頁或點擊外部錨點連結
  useEffect(() => {
    function onHashChange() {
      const target = parsePortalHash(window.location.hash, catalog);
      if (!target) return;
      setSearchQuery('');
      setSelectedTags([]);
      setShowAllTags(false);
      setActiveTabId(target.tabId);
      setActiveSectionId(target.sectionId);
      if (target.isExplicitSection) {
        scrollSpyRef.current.lockTo(target.sectionId);
        setOpenSectionsByTab((prev) => {
          const existing = prev[target.tabId] ?? [];
          if (existing.includes(target.sectionId)) return prev;
          return { ...prev, [target.tabId]: [...existing, target.sectionId] };
        });
        window.requestAnimationFrame(() => {
          const el = document.getElementById(`section-${target.sectionId}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      } else {
        scrollSpyRef.current.releaseLock();
      }
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // 快捷鍵 Cmd/Ctrl + K 快速聚焦全域搜尋
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isGlobalSearching =
    searchQuery.trim().length > 0 || selectedTags.length > 0;
  const activeTab = catalog.getTab(activeTabId) ?? sortedTabs[0];

  const groupedTags = catalog.groupedTags;

  const hasAnyTags =
    groupedTags.regions.length > 0 ||
    groupedTags.phases.length > 0 ||
    groupedTags.others.length > 0;

  // 一般瀏覽模式：目前分頁的所有次分類與卡片
  const tabSections = catalog.getTabSections(activeTabId);

  // 全域搜尋／跨分頁標籤篩選模式：跨 5 分頁即時結果（含 copyVariants，自動去重）
  const globalResults = useMemo(
    () =>
      isGlobalSearching
        ? catalog.search(searchQuery, selectedTags)
        : { groups: [], totalCount: 0 },
    [isGlobalSearching, searchQuery, selectedTags],
  );

  // 捲動時自動同步桌機左側 TOC 高亮（採全區塊座標判定＋跳轉鎖定，避免平滑捲動期間閃跳）
  useEffect(() => {
    if (isGlobalSearching || tabSections.length === 0) return;

    let rafId: number | null = null;
    const sectionIds = tabSections.map(({ section }) => section.id);

    function syncActiveSection() {
      rafId = null;
      if (scrollSpyRef.current.isLocked()) return;

      const positions = sectionIds
        .map((id) => {
          const el = document.getElementById(`section-${id}`);
          return el ? { id, top: el.getBoundingClientRect().top } : null;
        })
        .filter((item): item is { id: string; top: number } => item !== null);

      const candidate = resolveActiveSectionId(positions, {
        offsetTop: 156,
        scrollY: window.scrollY,
        viewportHeight: window.innerHeight,
        docHeight: document.documentElement.scrollHeight,
      });

      const next = scrollSpyRef.current.resolve(candidate);
      if (next) {
        setActiveSectionId((prev) => (prev === next ? prev : next));
      }
    }

    function onScroll() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncActiveSection);
    }

    function onUserInteract() {
      scrollSpyRef.current.releaseLock();
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onUserInteract, { passive: true });
    window.addEventListener('touchstart', onUserInteract, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onUserInteract);
      window.removeEventListener('touchstart', onUserInteract);
    };
  }, [activeTabId, isGlobalSearching, tabSections]);

  const currentOpenSections = openSectionsByTab[activeTabId] ?? [];
  const allSectionIds = tabSections.map((s) => s.section.id);
  const isAllExpanded =
    allSectionIds.length > 0 &&
    allSectionIds.every((id) => currentOpenSections.includes(id));

  function handleToggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  }

  function handleTabChange(tabId: string) {
    scrollSpyRef.current.releaseLock();
    setActiveTabId(tabId);
    setActiveSectionId(catalog.getFirstSectionId(tabId));
    setSelectedTags([]);
    setShowAllTags(false);
    if (isGlobalSearching) {
      setSearchQuery('');
    }
    window.history.replaceState(null, '', buildPortalHash(tabId));
  }

  function handleToggleExpandAll() {
    setOpenSectionsByTab((prev) => ({
      ...prev,
      [activeTabId]: isAllExpanded ? [] : allSectionIds,
    }));
  }

  function handleJumpToSection(sectionId: string) {
    scrollSpyRef.current.lockTo(sectionId);
    setActiveSectionId(sectionId);
    setOpenSectionsByTab((prev) => {
      const existing = prev[activeTabId] ?? [];
      if (existing.includes(sectionId)) return prev;
      return { ...prev, [activeTabId]: [...existing, sectionId] };
    });
    window.history.replaceState(null, '', buildPortalHash(activeTabId, sectionId));
    window.requestAnimationFrame(() => {
      const el = document.getElementById(`section-${sectionId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  async function handleCopySectionLink(sectionId: string) {
    const url = buildShareableUrl(window.location.href, activeTabId, sectionId);
    window.history.replaceState(null, '', buildPortalHash(activeTabId, sectionId));
    const ok = await copyLinkText(url);
    if (ok) {
      setCopiedSectionId(sectionId);
    }
  }

  const quickBarItems = catalog.site.quickBar ?? [];

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3.5 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-md"
      >
        跳至主要內容
      </a>
      {/* 第 1 層：全站頂部常駐資訊條（總部固定行政與簽約時地） */}
      {quickBarItems.length > 0 && (
        <div className="bg-slate-900 text-slate-100">
          <div className="mx-auto max-w-6xl px-4 py-2 sm:px-6">
            {/* 手機版精簡開合列 */}
            <button
              type="button"
              aria-expanded={mobileQuickBarOpen}
              onClick={() => setMobileQuickBarOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-2 text-left text-xs font-medium text-slate-100 md:hidden cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>總部行政時間・五股簽約時間地點與禁停提醒</span>
              </span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 shrink-0 text-slate-300 transition-transform',
                  mobileQuickBarOpen && 'rotate-180',
                )}
              />
            </button>

            {/* 桌機常駐並排 / 手機展開顯示 */}
            <div
              className={cn(
                'flex-col gap-1.5 pt-2 md:flex md:flex-row md:flex-wrap md:items-center md:gap-x-5 md:gap-y-1 md:pt-0',
                mobileQuickBarOpen ? 'flex' : 'hidden',
              )}
            >
              {quickBarItems.map((entry) => (
                <div
                  key={entry.label}
                  className={cn(
                    'flex items-start gap-1.5 text-xs leading-snug',
                    entry.highlight ? 'text-amber-300 font-medium' : 'text-slate-200',
                  )}
                >
                  {entry.icon === 'clock' && (
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
                  )}
                  {entry.icon === 'mapPin' && (
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                  )}
                  {entry.icon === 'alert' && (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  )}
                  <span>
                    <strong className="font-semibold text-white">
                      {entry.label}：
                    </strong>
                    {entry.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 頂部常駐導覽與全域搜尋列 */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                  {catalog.site.title}
                </h1>
                <Badge variant="outline" className="hidden sm:inline-flex">
                  更新 {catalog.site.lastUpdated}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground sm:text-sm">
                {catalog.site.subtitle}
              </p>
            </div>

            {/* 跨 5 分頁全域即時搜尋 */}
            <div className="relative w-full md:w-96">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="跨分頁搜尋表單、切結書、300億、台中... (⌘K)"
                aria-label="跨分頁全域搜尋"
                className="pl-9 pr-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="清除搜尋文字"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* 第一層：5 個主分頁 Top Tabs */}
          <nav
            aria-label="主分頁導覽"
            className="subtle-scroll -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0"
          >
            {sortedTabs.map((tab) => {
              const isActive = !isGlobalSearching && tab.id === activeTabId;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleTabChange(tab.id)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-all active:scale-[0.985] cursor-pointer',
                    isActive
                      ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                      : 'border-transparent bg-muted/60 text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  <TabIcon icon={tab.icon} className="h-4 w-4 shrink-0" />
                  <span className="hidden lg:inline">{tab.label}</span>
                  <span className="lg:hidden">{tab.shortLabel ?? tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* 主內容容器 */}
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-5 sm:px-6"
      >
        {/* 動態標籤篩選列（分組：縣市、期別／方案、其他主題） */}
        {hasAnyTags && (
          <section
            aria-label="標籤快速篩選"
            className="flex flex-col gap-2.5 rounded-xl border border-border bg-card px-4 py-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {groupedTags.regions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                      <Filter className="h-3 w-3" />
                      縣市
                    </span>
                    {groupedTags.regions.map(({ tag, count }) => {
                      const active = selectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleToggleTag(tag)}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition-all active:scale-[0.97] cursor-pointer',
                            active
                              ? 'bg-primary/15 font-medium text-primary ring-1 ring-primary/30'
                              : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground',
                          )}
                        >
                          <span>{tag}</span>
                          <span className="tabular-nums text-[10px] opacity-75">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {groupedTags.phases.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-muted-foreground">
                      期別／方案
                    </span>
                    {groupedTags.phases.map(({ tag, count }) => {
                      const active = selectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleToggleTag(tag)}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition-all active:scale-[0.97] cursor-pointer',
                            active
                              ? 'bg-primary/15 font-medium text-primary ring-1 ring-primary/30'
                              : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground',
                          )}
                        >
                          <span>{tag}</span>
                          <span className="tabular-nums text-[10px] opacity-75">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3">
                {groupedTags.others.length > 0 && (
                  <button
                    type="button"
                    aria-expanded={showAllTags}
                    onClick={() => setShowAllTags((v) => !v)}
                    className="text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    {showAllTags
                      ? '收合常用主題'
                      : `常用主題 (${groupedTags.others.length})`}
                  </button>
                )}

                {selectedTags.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedTags([])}
                    className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    清除篩選
                  </button>
                )}
              </div>
            </div>

            {showAllTags && groupedTags.others.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2.5">
                <span className="text-xs font-semibold text-muted-foreground">
                  常用主題
                </span>
                {groupedTags.others.map(({ tag, count }) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleToggleTag(tag)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition-all active:scale-[0.97] cursor-pointer',
                        active
                          ? 'bg-primary/15 font-medium text-primary ring-1 ring-primary/30'
                          : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground',
                      )}
                    >
                      <span>{tag}</span>
                      <span className="tabular-nums text-[10px] opacity-75">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* 模式一：跨 5 分頁全域即時搜尋／標籤篩選結果 */}
        {isGlobalSearching ? (
          <section className="flex flex-col gap-4">
            <div
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/[0.04] px-4 py-3"
            >
              <div className="text-sm text-foreground">
                跨全站篩選
                {searchQuery.trim() && (
                  <>
                    {' '}關鍵字 <strong className="font-semibold">「{searchQuery}」</strong>
                  </>
                )}
                {selectedTags.length > 0 && (
                  <>
                    {searchQuery.trim() ? '，且' : ' '}標籤{' '}
                    <strong className="font-semibold">
                      {selectedTags.join('、')}
                    </strong>
                  </>
                )}
                ：共找到{' '}
                <strong className="text-primary">{globalResults.totalCount}</strong> 筆項目
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedTags([]);
                }}
              >
                返回分頁檢視
              </Button>
            </div>

            {globalResults.groups.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card py-14 text-center">
                <p className="text-base font-medium text-foreground">
                  找不到符合目前條件的項目
                </p>
                <p className="text-sm text-muted-foreground">
                  試試縮短關鍵字或取消部分標籤篩選。
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {globalResults.groups.map((group) => (
                  <div
                    key={`${group.tab.id}-${group.section.id}`}
                    className="overflow-hidden rounded-xl border border-border bg-card shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/40 px-4 py-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        <Badge variant="default">{group.tab.shortLabel ?? group.tab.label}</Badge>
                        <span>{group.section.title}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {group.items.length} 筆
                      </span>
                    </div>
                    <div className="p-4">
                      <PortalCardGrid
                        items={group.items}
                        selectedTags={selectedTags}
                        onToggleTag={handleToggleTag}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          /* 模式二：一般分頁瀏覽（桌機左側快速跳轉目錄 + 右側摺疊面板） */
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
            {/* 桌機左側快速跳轉目錄 (TOC) */}
            <aside className="hidden lg:block">
              <div className="sticky top-36 flex flex-col gap-2 rounded-xl border border-border bg-card p-3.5">
                <div className="flex items-center gap-2 border-b border-border/70 pb-2 text-xs font-semibold text-muted-foreground">
                  <TabIcon icon={activeTab.icon} className="h-3.5 w-3.5" />
                  <span>本頁快速跳轉</span>
                </div>
                <nav className="flex flex-col gap-1" aria-label="次分類快速跳轉">
                  {tabSections.map(({ section, items }) => {
                    const isCurrent = activeSectionId === section.id;
                    return (
                      <button
                        key={section.id}
                        type="button"
                        aria-current={isCurrent ? 'location' : undefined}
                        onClick={() => handleJumpToSection(section.id)}
                        className={cn(
                          'flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer',
                          isCurrent
                            ? 'bg-primary/12 font-semibold text-primary'
                            : 'font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                        )}
                      >
                        <span className="line-clamp-2 leading-snug">{section.title}</span>
                        <span
                          className={cn(
                            'shrink-0 rounded-full px-1.5 py-0.5 tabular-nums text-[11px]',
                            isCurrent
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-background text-muted-foreground',
                          )}
                        >
                          {items.length}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            </aside>

            {/* 右側主內容區 */}
            <section className="flex min-w-0 flex-col gap-4">
              {/* 分頁標題與全部展開/收合控制 */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <h2 className="text-lg font-bold text-foreground">{activeTab.label}</h2>
                  <p className="text-sm text-muted-foreground">{activeTab.description}</p>
                </div>

                {allSectionIds.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleToggleExpandAll}
                  >
                    {isAllExpanded ? (
                      <>
                        <ChevronsDownUp className="h-3.5 w-3.5" />
                        <span>全部收合</span>
                      </>
                    ) : (
                      <>
                        <ChevronsUpDown className="h-3.5 w-3.5" />
                        <span>全部展開</span>
                      </>
                    )}
                  </Button>
                )}
              </div>

              {/* 行動端／平板快速跳轉橫列（補足桌機左側 TOC 在小螢幕隱藏的缺口） */}
              {tabSections.length > 1 && (
                <nav
                  aria-label="行動版次分類快速跳轉"
                  className="subtle-scroll -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1 lg:hidden"
                >
                  {tabSections.map(({ section, items }) => {
                    const isCurrent = activeSectionId === section.id;
                    return (
                      <button
                        key={section.id}
                        type="button"
                        aria-current={isCurrent ? 'location' : undefined}
                        onClick={() => handleJumpToSection(section.id)}
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          isCurrent
                            ? 'border-primary bg-primary text-primary-foreground shadow-2xs'
                            : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
                        )}
                      >
                        <span className="whitespace-nowrap">{section.title}</span>
                        <span
                          className={cn(
                            'tabular-nums text-[10px]',
                            isCurrent
                              ? 'text-primary-foreground/80'
                              : 'text-muted-foreground/80',
                          )}
                        >
                          {items.length}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              )}

              {/* 第二層：摺疊面板 (Accordion) */}
              <Accordion
                type="multiple"
                value={currentOpenSections}
                onValueChange={(next) =>
                  setOpenSectionsByTab((prev) => ({ ...prev, [activeTabId]: next }))
                }
                className="flex flex-col gap-3.5"
              >
                {tabSections.map(({ section, items }) => {
                  const isThisCopied = isLinkCopied && copiedSectionId === section.id;
                  return (
                    <AccordionItem
                      key={section.id}
                      value={section.id}
                      id={`section-${section.id}`}
                      className="scroll-mt-36"
                    >
                      <AccordionTrigger
                        action={
                          <button
                            type="button"
                            onClick={() => handleCopySectionLink(section.id)}
                            aria-label={
                              isThisCopied
                                ? `已複製「${section.title}」分享連結`
                                : `複製「${section.title}」分享連結`
                            }
                            title={
                              isThisCopied
                                ? '已複製區塊連結'
                                : '複製此區塊直達連結'
                            }
                            className={cn(
                              'inline-flex h-7 w-7 items-center justify-center rounded-md border transition-all active:scale-[0.95] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              isThisCopied
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                : 'border-border/80 bg-background text-muted-foreground hover:border-primary/40 hover:text-primary',
                            )}
                          >
                            {isThisCopied ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Link2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        }
                      >
                        <div className="flex flex-col gap-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-semibold text-foreground">
                              {section.title}
                            </span>
                            <Badge variant="outline">{items.length} 項</Badge>
                          </div>
                          {section.subtitle && (
                            <span className="text-xs font-normal text-muted-foreground">
                              {section.subtitle}
                            </span>
                          )}
                        </div>
                      </AccordionTrigger>
                      <AccordionContent>
                        {items.length === 0 ? (
                          <p className="py-4 text-center text-sm text-muted-foreground">
                            此區塊目前尚無啟用項目。
                          </p>
                        ) : section.id === 'phase5-notes' ? (
                          <Phase5NotesSection
                            items={items}
                            selectedTags={selectedTags}
                            onToggleTag={handleToggleTag}
                          />
                        ) : (
                          <PortalCardGrid
                            items={items}
                            selectedTags={selectedTags}
                            onToggleTag={handleToggleTag}
                          />
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </section>
          </div>
        )}
      </main>

      <footer className="mt-8 border-t border-border bg-card/70 py-4 text-center text-xs text-muted-foreground">
        {catalog.site.title}・內部業務作業專用・最後更新：{catalog.site.lastUpdated}
      </footer>
    </div>
  );
}

export default App;
