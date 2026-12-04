import { PortalCard } from '@/components/PortalCard';
import type { PortalItem } from '@/lib/schema';

interface PortalCardGridProps {
  items: PortalItem[];
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
}

function isFullWidthItem(item: PortalItem): boolean {
  return (item.type === 'notice' || item.type === 'copy') && Boolean(item.fullWidth);
}

/**
 * 將項目切分為「全寬橫幅」與「雙欄瀑布流」群組：
 * - 行動端維持單欄原始順序
 * - 桌機端（md+）每個非全寬群組拆成左右兩條獨立縱欄，
 *   徹底消除高矮卡片並排時產生的內部大留白與行間空洞，同時保留左→右閱讀順序。
 */
export function PortalCardGrid({
  items,
  selectedTags,
  onToggleTag,
}: PortalCardGridProps) {
  const chunks: Array<
    | { kind: 'full'; item: PortalItem }
    | { kind: 'grid'; items: PortalItem[] }
  > = [];

  for (const item of items) {
    if (isFullWidthItem(item)) {
      chunks.push({ kind: 'full', item });
    } else {
      const last = chunks[chunks.length - 1];
      if (last && last.kind === 'grid') {
        last.items.push(item);
      } else {
        chunks.push({ kind: 'grid', items: [item] });
      }
    }
  }

  return (
    <div className="flex flex-col gap-3.5">
      {chunks.map((chunk, cIdx) => {
        if (chunk.kind === 'full') {
          return (
            <PortalCard
              key={chunk.item.id}
              item={chunk.item}
              selectedTags={selectedTags}
              onToggleTag={onToggleTag}
            />
          );
        }

        if (chunk.items.length === 1) {
          return (
            <div key={`grid-${cIdx}`} className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <PortalCard
                item={chunk.items[0]}
                selectedTags={selectedTags}
                onToggleTag={onToggleTag}
              />
            </div>
          );
        }

        const leftItems = chunk.items.filter((_, idx) => idx % 2 === 0);
        const rightItems = chunk.items.filter((_, idx) => idx % 2 === 1);

        return (
          <div key={`grid-${cIdx}`}>
            {/* 手機端：單欄依原始順序 */}
            <div className="flex flex-col gap-3.5 md:hidden">
              {chunk.items.map((item) => (
                <PortalCard
                  key={item.id}
                  item={item}
                  selectedTags={selectedTags}
                  onToggleTag={onToggleTag}
                />
              ))}
            </div>

            {/* 桌機端：雙欄獨立瀑布流，緊貼內容零大留白 */}
            <div className="hidden md:grid md:grid-cols-2 md:items-start md:gap-3.5">
              <div className="flex flex-col gap-3.5">
                {leftItems.map((item) => (
                  <PortalCard
                    key={item.id}
                    item={item}
                    selectedTags={selectedTags}
                    onToggleTag={onToggleTag}
                  />
                ))}
              </div>
              <div className="flex flex-col gap-3.5">
                {rightItems.map((item) => (
                  <PortalCard
                    key={item.id}
                    item={item}
                    selectedTags={selectedTags}
                    onToggleTag={onToggleTag}
                  />
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
