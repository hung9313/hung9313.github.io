import type { PortalCatalog } from './portal-catalog';

export interface ResolvedPortalTarget {
  tabId: string;
  sectionId: string;
  /** true 表示網址明確指定了次分類區塊（載入後應自動展開並捲動定位） */
  isExplicitSection: boolean;
}

/**
 * 解析網址 Hash（支援 `#tabId`、`#tabId/sectionId`、以及簡寫 `#sectionId`）。
 * 若格式無效或目標不存在於知識庫中，安全回傳 null。
 */
export function parsePortalHash(
  rawHash: string,
  catalog: PortalCatalog,
): ResolvedPortalTarget | null {
  const cleaned = decodeURIComponent(rawHash).replace(/^#\/?/, '').trim();
  if (!cleaned) return null;

  const segments = cleaned.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  const [first, second] = segments;

  // 1) #tabId 或 #tabId/sectionId
  const matchedTab = catalog.getTab(first);
  if (matchedTab) {
    if (second) {
      const hasSection = matchedTab.sections.some((sec) => sec.id === second);
      if (hasSection) {
        return {
          tabId: matchedTab.id,
          sectionId: second,
          isExplicitSection: true,
        };
      }
    }
    return {
      tabId: matchedTab.id,
      sectionId: catalog.getFirstSectionId(matchedTab.id),
      isExplicitSection: false,
    };
  }

  // 2) 簡寫 #sectionId：自動反查所屬分頁
  if (segments.length === 1) {
    for (const tab of catalog.tabs) {
      if (tab.sections.some((sec) => sec.id === first)) {
        return {
          tabId: tab.id,
          sectionId: first,
          isExplicitSection: true,
        };
      }
    }
  }

  return null;
}

/** 組合乾淨的深連結 Hash（例：`#workflow/step-4` 或 `#home`） */
export function buildPortalHash(tabId: string, sectionId?: string): string {
  return sectionId ? `#${tabId}/${sectionId}` : `#${tabId}`;
}

/** 組合可貼到 LINE 群組的完整分享網址 */
export function buildShareableUrl(
  baseHref: string,
  tabId: string,
  sectionId?: string,
): string {
  const cleanBase = baseHref.split('#')[0].split('?')[0];
  return `${cleanBase}${buildPortalHash(tabId, sectionId)}`;
}
