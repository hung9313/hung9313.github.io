import { RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PortalCard } from '@/components/PortalCard';
import type { PortalItem } from '@/lib/schema';
import { cn } from '@/lib/utils';

type Phase5Category = 'all' | 'guide-guarantor' | 'parking' | 'proxy' | 'sublease';

const CATEGORY_OPTIONS: { id: Phase5Category; label: string }[] = [
  { id: 'all', label: '全部檔案' },
  { id: 'guide-guarantor', label: '說明・保證人' },
  { id: 'parking', label: '車位協議書' },
  { id: 'proxy', label: '代租附註書' },
  { id: 'sublease', label: '包租附註書' },
];

const CITY_OPTIONS = ['全部縣市', '台北', '新北', '桃園', '台中', '台南', '高雄'] as const;
type CityOption = (typeof CITY_OPTIONS)[number];

const CITY_TAGS = ['台北', '新北', '桃園', '台中', '台南', '高雄'];

function classifyPhase5Item(item: PortalItem): Exclude<Phase5Category, 'all'> {
  if (item.tags.includes('包租')) return 'sublease';
  if (item.tags.includes('代租')) return 'proxy';
  if (item.tags.includes('車位')) return 'parking';
  return 'guide-guarantor';
}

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
  const [category, setCategory] = useState<Phase5Category>('all');
  const [city, setCity] = useState<CityOption>('全部縣市');

  const noticeItems = useMemo(
    () => items.filter((item) => item.type === 'notice'),
    [items],
  );
  const fileItems = useMemo(
    () => items.filter((item) => item.type !== 'notice'),
    [items],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<Phase5Category, number> = {
      all: fileItems.length,
      'guide-guarantor': 0,
      parking: 0,
      proxy: 0,
      sublease: 0,
    };
    for (const item of fileItems) {
      counts[classifyPhase5Item(item)] += 1;
    }
    return counts;
  }, [fileItems]);

  const showCityRow = category === 'all' || category === 'sublease' || category === 'parking';

  const filteredFiles = useMemo(() => {
    return fileItems.filter((item) => {
      const cat = classifyPhase5Item(item);
      if (category !== 'all' && cat !== category) return false;

      if (showCityRow && city !== '全部縣市') {
        const itemCities = item.tags.filter((t) => CITY_TAGS.includes(t));
        if (cat === 'sublease') {
          return itemCities.includes(city);
        }
        if (cat === 'parking') {
          if (city === '新北') return true;
          return itemCities.length === 0;
        }
        return itemCities.length === 0 || itemCities.includes(city);
      }

      return true;
    });
  }, [fileItems, category, city, showCityRow]);

  const isFiltered = category !== 'all' || (showCityRow && city !== '全部縣市');

  function handleSelectCategory(next: Phase5Category) {
    setCategory(next);
    if (next === 'guide-guarantor' || next === 'proxy') {
      setCity('全部縣市');
    }
  }

  return (
    <div className="flex flex-col gap-3.5">
      {/* 置頂公告（列印份數／保證人規定／弱勢戶更新）永遠可見 */}
      {noticeItems.length > 0 && (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {noticeItems.map((item) => (
            <PortalCard
              key={item.id}
              item={item}
              selectedTags={selectedTags}
              onToggleTag={onToggleTag}
            />
          ))}
        </div>
      )}

      {/* 方案 × 縣市 快速篩選列 */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-border/90 bg-muted/35 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="依方案篩選五期附註書">
            <span className="mr-1 text-xs font-semibold text-muted-foreground">方案：</span>
            {CATEGORY_OPTIONS.map((opt) => {
              const active = category === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectCategory(opt.id)}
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
                      active ? 'text-primary-foreground/80' : 'text-muted-foreground',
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
              顯示 <strong className="font-semibold text-foreground">{filteredFiles.length}</strong> / {fileItems.length} 份
            </span>
            {isFiltered && (
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setCity('全部縣市');
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <RotateCcw className="h-3 w-3" />
                <span>重設</span>
              </button>
            )}
          </div>
        </div>

        {showCityRow && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2" role="group" aria-label="依縣市篩選五期附註書">
            <span className="mr-1 text-xs font-semibold text-muted-foreground">縣市：</span>
            {CITY_OPTIONS.map((opt) => {
              const active = city === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCity(opt)}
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
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {filteredFiles.map((item) => (
          <PortalCard
            key={item.id}
            item={item}
            selectedTags={selectedTags}
            onToggleTag={onToggleTag}
          />
        ))}
      </div>
    </div>
  );
}
