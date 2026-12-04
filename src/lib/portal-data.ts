import { stripRichMarkers } from './rich-text';
import type { PortalData, PortalItem, Section, Tab } from './schema';

export interface ResolvedSection {
  section: Section;
  items: PortalItem[];
}

export interface GlobalSearchGroup {
  tab: Tab;
  section: Section;
  items: PortalItem[];
}

export interface TagCount {
  tag: string;
  count: number;
}

export interface GroupedTags {
  regions: TagCount[];
  phases: TagCount[];
  others: TagCount[];
}

const REGION_ORDER = [
  '台北',
  '新北',
  '桃園',
  '新竹',
  '苗栗',
  '台中',
  '彰化',
  '台南',
  '高雄',
  '基隆',
  '宜蘭',
  '嘉義',
  '屏東',
];

const PHASE_ORDER = ['五期', '4.1期', '四期', '包租', '代租', '必看', '必辦'];

/**
 * 將全站標籤自動分組為：縣市、期別／方案、常用主題（預設只推薦出現 >= minOtherCount 次的高頻標籤）
 */
export function groupAvailableTags(
  tags: TagCount[],
  minOtherCount = 3,
): GroupedTags {
  const regions: TagCount[] = [];
  const phases: TagCount[] = [];
  const others: TagCount[] = [];

  for (const entry of tags) {
    if (REGION_ORDER.includes(entry.tag)) {
      regions.push(entry);
    } else if (PHASE_ORDER.includes(entry.tag)) {
      phases.push(entry);
    } else if (entry.count >= minOtherCount) {
      others.push(entry);
    }
  }

  regions.sort(
    (a, b) => REGION_ORDER.indexOf(a.tag) - REGION_ORDER.indexOf(b.tag),
  );
  phases.sort(
    (a, b) => PHASE_ORDER.indexOf(a.tag) - PHASE_ORDER.indexOf(b.tag),
  );

  return { regions, phases, others };
}

function getSearchableText(item: PortalItem, tabLabel: string, sectionTitle: string): string {
  const parts: string[] = [
    item.title,
    item.description ?? '',
    item.note ?? '',
    item.tags.join(' '),
    tabLabel,
    sectionTitle,
  ];
  if (item.type === 'notice') {
    if (item.content) parts.push(item.content);
    if (item.blocks) {
      for (const b of item.blocks) {
        parts.push(b.heading, b.badge ?? '', b.lines.join(' '));
      }
    }
  } else if (item.type === 'copy') {
    parts.push(item.copyText);
  } else if (item.type === 'link') {
    parts.push(item.links.map((l) => l.label).join(' '));
  }
  return stripRichMarkers(parts.join(' ')).toLowerCase();
}

export function matchesFilters(
  item: PortalItem,
  query: string,
  selectedTags: string[],
  tabLabel: string,
  sectionTitle: string,
): boolean {
  if (!item.active) return false;

  if (selectedTags.length > 0) {
    const hasAllTags = selectedTags.every((tag) => item.tags.includes(tag));
    if (!hasAllTags) return false;
  }

  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  const keywords = normalizedQuery.split(/\s+/).filter(Boolean);
  const haystack = getSearchableText(item, tabLabel, sectionTitle);
  return keywords.every((kw) => haystack.includes(kw));
}

/**
 * 取得所有啟用項目動態彙整的標籤清單（依出現次數由高到低排序）
 */
export function extractAvailableTags(data: PortalData, tabId?: string): TagCount[] {
  const counts = new Map<string, number>();

  for (const item of data.items) {
    if (!item.active) continue;
    if (tabId) {
      const inTab =
        item.tabId === tabId || (item.alsoIn?.some((p) => p.tabId === tabId) ?? false);
      if (!inTab) continue;
    }
    for (const tag of item.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-Hant'));
}

/**
 * 取得特定主分頁底下所有次分類與對應卡片（含 alsoIn 跨頁掛載，並依 order 排序）
 */
export function getTabSections(
  data: PortalData,
  tabId: string,
  selectedTags: string[],
): ResolvedSection[] {
  const tab = data.tabs.find((t) => t.id === tabId);
  if (!tab) return [];

  const sortedSections = [...tab.sections].sort((a, b) => a.order - b.order);

  return sortedSections.map((section) => {
    const bucket: Array<{ item: PortalItem; sortOrder: number }> = [];
    const seenIds = new Set<string>();

    for (const item of data.items) {
      if (!item.active) continue;
      if (selectedTags.length > 0 && !selectedTags.every((t) => item.tags.includes(t))) {
        continue;
      }

      if (item.tabId === tabId && item.sectionId === section.id) {
        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          bucket.push({ item, sortOrder: item.order });
        }
        continue;
      }

      const extraMatch = item.alsoIn?.find(
        (p) => p.tabId === tabId && p.sectionId === section.id,
      );
      if (extraMatch && !seenIds.has(item.id)) {
        seenIds.add(item.id);
        bucket.push({ item, sortOrder: extraMatch.order ?? item.order });
      }
    }

    bucket.sort((a, b) => {
      const aPinned =
        a.item.type === 'notice' && (a.item.pinned || a.item.fullWidth) ? 0 : 1;
      const bPinned =
        b.item.type === 'notice' && (b.item.pinned || b.item.fullWidth) ? 0 : 1;
      if (aPinned !== bPinned) return aPinned - bPinned;
      return a.sortOrder - b.sortOrder;
    });

    return {
      section,
      items: bucket.map((entry) => entry.item),
    };
  });
}

/**
 * 跨 6 分頁全域即時搜尋（依主歸屬位置分組，單一項目自動去重不重複出現）
 */
export function searchAcrossAllTabs(
  data: PortalData,
  query: string,
  selectedTags: string[],
): { groups: GlobalSearchGroup[]; totalCount: number } {
  const tabMap = new Map(data.tabs.map((t) => [t.id, t]));
  const grouped = new Map<string, GlobalSearchGroup>();
  let totalCount = 0;

  const sortedTabs = [...data.tabs].sort((a, b) => a.order - b.order);
  const tabOrderMap = new Map(sortedTabs.map((t, idx) => [t.id, idx]));

  for (const item of data.items) {
    const tab = tabMap.get(item.tabId);
    if (!tab) continue;
    const section = tab.sections.find((s) => s.id === item.sectionId);
    if (!section) continue;

    if (!matchesFilters(item, query, selectedTags, tab.label, section.title)) {
      continue;
    }

    const key = `${tab.id}::${section.id}`;
    let group = grouped.get(key);
    if (!group) {
      group = { tab, section, items: [] };
      grouped.set(key, group);
    }
    group.items.push(item);
    totalCount += 1;
  }

  const groups = Array.from(grouped.values()).sort((a, b) => {
    const tabDiff = (tabOrderMap.get(a.tab.id) ?? 99) - (tabOrderMap.get(b.tab.id) ?? 99);
    if (tabDiff !== 0) return tabDiff;
    return a.section.order - b.section.order;
  });

  for (const g of groups) {
    g.items.sort((a, b) => a.order - b.order);
  }

  return { groups, totalCount };
}
