import { PRIMARY_CITIES, type PrimaryCity } from './portal-catalog';
import type { PortalItem } from './schema';

export type Phase5Category =
  | 'all'
  | 'guide-guarantor'
  | 'parking'
  | 'proxy'
  | 'sublease';

export const PHASE5_CATEGORY_OPTIONS: readonly {
  id: Phase5Category;
  label: string;
}[] = [
  { id: 'all', label: '全部檔案' },
  { id: 'guide-guarantor', label: '說明・保證人' },
  { id: 'parking', label: '車位協議書' },
  { id: 'proxy', label: '代租附註書' },
  { id: 'sublease', label: '包租附註書' },
];

export const ALL_CITIES_OPTION = '全部縣市' as const;
export type Phase5CityOption = typeof ALL_CITIES_OPTION | PrimaryCity;

export const PHASE5_CITY_OPTIONS: readonly Phase5CityOption[] = [
  ALL_CITIES_OPTION,
  ...PRIMARY_CITIES,
];

const PRIMARY_CITY_SET = new Set<string>(PRIMARY_CITIES);

export interface Phase5FilterState {
  category: Phase5Category;
  city: Phase5CityOption;
}

export const INITIAL_PHASE5_FILTER: Phase5FilterState = {
  category: 'all',
  city: ALL_CITIES_OPTION,
};

export function classifyPhase5Item(
  item: PortalItem,
): Exclude<Phase5Category, 'all'> {
  if (item.tags.includes('包租')) return 'sublease';
  if (item.tags.includes('代租')) return 'proxy';
  if (item.tags.includes('車位')) return 'parking';
  return 'guide-guarantor';
}

export function shouldShowCityRow(category: Phase5Category): boolean {
  return category === 'all' || category === 'sublease' || category === 'parking';
}

/**
 * 切換五期方案類別：
 * 切至「說明・保證人」或「代租附註書」（無縣市細分）時自動重設縣市為「全部縣市」。
 */
export function selectPhase5Category(
  state: Phase5FilterState,
  nextCategory: Phase5Category,
): Phase5FilterState {
  return {
    category: nextCategory,
    city: shouldShowCityRow(nextCategory) ? state.city : ALL_CITIES_OPTION,
  };
}

export interface Phase5FilterResult {
  notices: PortalItem[];
  files: PortalItem[];
  totalFiles: number;
  categoryCounts: Record<Phase5Category, number>;
  showCityRow: boolean;
  isFiltered: boolean;
}

/**
 * 五期附註書方案 × 縣市篩選領域模組：
 * - 置頂公告（type === 'notice'）永遠分離保留，不受篩選影響
 * - 包租附註書依縣市嚴格比對
 * - 車位協議書：選「新北」同時顯示通用版與新北專屬版；其他縣市顯示通用版
 */
export function filterPhase5Notes(
  items: PortalItem[],
  state: Phase5FilterState,
): Phase5FilterResult {
  const notices: PortalItem[] = [];
  const allFiles: PortalItem[] = [];

  for (const item of items) {
    if (item.type === 'notice') {
      notices.push(item);
    } else {
      allFiles.push(item);
    }
  }

  const categoryCounts: Record<Phase5Category, number> = {
    all: allFiles.length,
    'guide-guarantor': 0,
    parking: 0,
    proxy: 0,
    sublease: 0,
  };

  for (const item of allFiles) {
    categoryCounts[classifyPhase5Item(item)] += 1;
  }

  const showCityRow = shouldShowCityRow(state.category);

  const files = allFiles.filter((item) => {
    const cat = classifyPhase5Item(item);
    if (state.category !== 'all' && cat !== state.category) return false;

    if (showCityRow && state.city !== ALL_CITIES_OPTION) {
      const itemCities = item.tags.filter((tag) => PRIMARY_CITY_SET.has(tag));
      if (cat === 'sublease') {
        return itemCities.includes(state.city);
      }
      if (cat === 'parking') {
        if (state.city === '新北') return true;
        return itemCities.length === 0;
      }
      return itemCities.length === 0 || itemCities.includes(state.city);
    }

    return true;
  });

  const isFiltered =
    state.category !== 'all' ||
    (showCityRow && state.city !== ALL_CITIES_OPTION);

  return {
    notices,
    files,
    totalFiles: allFiles.length,
    categoryCounts,
    showCityRow,
    isFiltered,
  };
}
