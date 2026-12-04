import { RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PortalCardGrid } from '@/components/PortalCardGrid';
import {
  INITIAL_PHASE5_FILTER,
  PHASE5_CATEGORY_OPTIONS,
  PHASE5_CITY_OPTIONS,
  type Phase5FilterState,
  filterPhase5Notes,
  selectPhase5Category,
} from '@/lib/phase5-filter';
import type { PortalItem } from '@/lib/schema';
import { cn } from '@/lib/utils';

interface Phase5NotesSectionProps {
  items: PortalItem[];
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
}

export function Phase5NotesSection({
  items,
  selectedTags,
  onToggleTag,
}: Phase5NotesSectionProps) {
  const [filter, setFilter] = useState<Phase5FilterState>(INITIAL_PHASE5_FILTER);

  const {
    notices,
    files,
    totalFiles,
    categoryCounts,
    showCityRow,
    isFiltered,
  } = useMemo(() => filterPhase5Notes(items, filter), [items, filter]);

  return (
    <div className="flex flex-col gap-3.5">
      {/* 置頂公告（列印份數／保證人規定／弱勢戶更新）永遠可見 */}
      {notices.length > 0 && (
        <PortalCardGrid
          items={notices}
          selectedTags={selectedTags}
          onToggleTag={onToggleTag}
        />
      )}

      {/* 方案 × 縣市 快速篩選列 */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-border/90 bg-muted/35 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="依方案篩選五期附註書"
          >
            <span className="mr-1 text-xs font-semibold text-muted-foreground">
              方案：
            </span>
            {PHASE5_CATEGORY_OPTIONS.map((opt) => {
              const active = filter.category === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setFilter((prev) => selectPhase5Category(prev, opt.id))
                  }
                  className={cn(
                    'cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'border-primary bg-primary text-primary-foreground shadow-2xs'
                      : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-muted/60',
                  )}
                >
                  {opt.label}
                  <span
                    className={cn(
                      'ml-1 tabular-nums text-[11px]',
                      active
                        ? 'text-primary-foreground/80'
                        : 'text-muted-foreground',
                    )}
                  >
                    {categoryCounts[opt.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
            <span>
              顯示{' '}
              <strong className="font-semibold text-foreground">
                {files.length}
              </strong>{' '}
              / {totalFiles} 份
            </span>
            {isFiltered && (
              <button
                type="button"
                onClick={() => setFilter(INITIAL_PHASE5_FILTER)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <RotateCcw className="h-3 w-3" />
                <span>重設</span>
              </button>
            )}
          </div>
        </div>

        {showCityRow && (
          <div
            className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2"
            role="group"
            aria-label="依縣市篩選五期附註書"
          >
            <span className="mr-1 text-xs font-semibold text-muted-foreground">
              縣市：
            </span>
            {PHASE5_CITY_OPTIONS.map((opt) => {
              const active = filter.city === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter((prev) => ({ ...prev, city: opt }))}
                  className={cn(
                    'cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
                  )}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 篩選後的獨立檔案卡片 */}
      <PortalCardGrid
        items={files}
        selectedTags={selectedTags}
        onToggleTag={onToggleTag}
      />
    </div>
  );
}
