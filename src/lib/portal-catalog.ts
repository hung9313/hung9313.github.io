import {
  type GlobalSearchGroup,
  type GroupedTags,
  type ResolvedSection,
  extractAvailableTags,
  getTabSections as resolveTabSections,
  groupAvailableTags,
} from './portal-data';
import { stripRichMarkers } from './rich-text';
import {
  type PortalData,
  type PortalItem,
  type Section,
  type SiteConfig,
  type Tab,
  validatePortalData,
} from './schema';

export const PRIMARY_CITIES = ['台北', '新北', '桃園', '台中', '台南', '高雄'] as const;
export type PrimaryCity = (typeof PRIMARY_CITIES)[number];

interface IndexedItem {
  item: PortalItem;
  tab: Tab;
  section: Section;
  tabOrder: number;
  haystack: string;
}

export interface PortalCatalog {
  readonly site: SiteConfig;
  readonly tabs: Tab[];
  readonly totalItems: number;
  readonly activeItems: number;
  readonly warnings: string[];
  readonly groupedTags: GroupedTags;
  getTab(tabId: string): Tab | undefined;
  getFirstSectionId(tabId: string): string;
  getDefaultOpenSections(tabId: string): string[];
  getTabSections(tabId: string): ResolvedSection[];
  search(
    query: string,
    selectedTags: string[],
  ): { groups: GlobalSearchGroup[]; totalCount: number };
}

function buildSearchHaystack(
  item: PortalItem,
  tabLabel: string,
  sectionTitle: string,
): string {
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
    if (item.copyVariants) {
      for (const v of item.copyVariants) {
        parts.push(v.label, v.text, v.note ?? '');
      }
    }
  } else if (item.type === 'link') {
    parts.push(item.links.map((l) => l.label).join(' '));
  }
  return stripRichMarkers(parts.join(' ')).toLowerCase();
}

/**
 * 深層入口知識庫模組：
 * 一次性完成結構與參照完整性驗證、分頁與次分類預排序、標籤分組、以及含 copyVariants 之全文檢索索引。
 * Web 執行期、CLI 驗證腳本與測試皆共用此單一接縫。
 */
export function createPortalCatalog(raw: unknown): PortalCatalog {
  const { data, warnings } = validatePortalData(raw);

  const sortedTabs: Tab[] = [...data.tabs]
    .sort((a, b) => a.order - b.order)
    .map((tab) => ({
      ...tab,
      sections: [...tab.sections].sort((a, b) => a.order - b.order),
    }));

  const normalizedData: PortalData = {
    ...data,
    tabs: sortedTabs,
  };

  const tabMap = new Map<string, Tab>(sortedTabs.map((t) => [t.id, t]));
  const tabOrderMap = new Map<string, number>(
    sortedTabs.map((t, idx) => [t.id, idx]),
  );

  const sectionsByTab = new Map<string, ResolvedSection[]>();
  const defaultOpenByTab = new Map<string, string[]>();

  for (const tab of sortedTabs) {
    sectionsByTab.set(tab.id, resolveTabSections(normalizedData, tab.id, []));

    const explicit = tab.sections
      .filter((s) => s.defaultOpen)
      .map((s) => s.id);
    if (explicit.length > 0) {
      defaultOpenByTab.set(tab.id, explicit);
    } else if (tab.sections.length <= 2) {
      defaultOpenByTab.set(
        tab.id,
        tab.sections.map((s) => s.id),
      );
    } else {
      defaultOpenByTab.set(
        tab.id,
        tab.sections[0] ? [tab.sections[0].id] : [],
      );
    }
  }

  const indexedActiveItems: IndexedItem[] = [];
  for (const item of normalizedData.items) {
    if (!item.active) continue;
    const tab = tabMap.get(item.tabId);
    if (!tab) continue;
    const section = tab.sections.find((s) => s.id === item.sectionId);
    if (!section) continue;
    indexedActiveItems.push({
      item,
      tab,
      section,
      tabOrder: tabOrderMap.get(tab.id) ?? 99,
      haystack: buildSearchHaystack(item, tab.label, section.title),
    });
  }

  const groupedTags = groupAvailableTags(extractAvailableTags(normalizedData));

  return {
    site: normalizedData.site,
    tabs: sortedTabs,
    totalItems: normalizedData.items.length,
    activeItems: indexedActiveItems.length,
    warnings,
    groupedTags,

    getTab(tabId: string) {
      return tabMap.get(tabId);
    },

    getFirstSectionId(tabId: string) {
      return tabMap.get(tabId)?.sections[0]?.id ?? '';
    },

    getDefaultOpenSections(tabId: string) {
      return defaultOpenByTab.get(tabId) ?? [];
    },

    getTabSections(tabId: string) {
      return sectionsByTab.get(tabId) ?? [];
    },

    search(query: string, selectedTags: string[]) {
      const normalizedQuery = query.trim().toLowerCase();
      const keywords = normalizedQuery
        ? normalizedQuery.split(/\s+/).filter(Boolean)
        : [];

      const grouped = new Map<string, GlobalSearchGroup>();
      let totalCount = 0;

      for (const entry of indexedActiveItems) {
        if (
          selectedTags.length > 0 &&
          !selectedTags.every((t) => entry.item.tags.includes(t))
        ) {
          continue;
        }
        if (
          keywords.length > 0 &&
          !keywords.every((kw) => entry.haystack.includes(kw))
        ) {
          continue;
        }

        const key = `${entry.tab.id}::${entry.section.id}`;
        let group = grouped.get(key);
        if (!group) {
          group = { tab: entry.tab, section: entry.section, items: [] };
          grouped.set(key, group);
        }
        group.items.push(entry.item);
        totalCount += 1;
      }

      const groups = Array.from(grouped.values()).sort((a, b) => {
        const tabDiff =
          (tabOrderMap.get(a.tab.id) ?? 99) - (tabOrderMap.get(b.tab.id) ?? 99);
        if (tabDiff !== 0) return tabDiff;
        return a.section.order - b.section.order;
      });

      for (const g of groups) {
        g.items.sort((a, b) => a.order - b.order);
      }

      return { groups, totalCount };
    },
  };
}
