import { describe, expect, it } from 'vitest';
import rawData from '@/data/data.json';
import {
  ALL_CITIES_OPTION,
  INITIAL_PHASE5_FILTER,
  filterPhase5Notes,
  selectPhase5Category,
} from '@/lib/phase5-filter';
import { createPortalCatalog } from '@/lib/portal-catalog';

const catalog = createPortalCatalog(rawData);
const phase5Section = catalog
  .getTabSections('contracts')
  .find((sec) => sec.section.id === 'phase5-notes');
const phase5Items = phase5Section?.items ?? [];

describe('phase5-filter', () => {
  it('separates pinned notices and computes accurate counts across all 20 files', () => {
    const result = filterPhase5Notes(phase5Items, INITIAL_PHASE5_FILTER);

    expect(result.notices).toHaveLength(2);
    expect(result.totalFiles).toBe(20);
    expect(result.files).toHaveLength(20);
    expect(result.categoryCounts).toEqual({
      all: 20,
      'guide-guarantor': 3,
      parking: 2,
      proxy: 3,
      sublease: 12,
    });
    expect(result.showCityRow).toBe(true);
    expect(result.isFiltered).toBe(false);
  });

  it('filters sublease notes strictly by selected city while keeping notices intact', () => {
    const result = filterPhase5Notes(phase5Items, {
      category: 'sublease',
      city: '台中',
    });

    expect(result.notices).toHaveLength(2);
    expect(result.files).toHaveLength(2);
    expect(result.files.every((item) => item.tags.includes('台中'))).toBe(true);
    expect(result.isFiltered).toBe(true);
  });

  it('applies New Taipei parking rule (shows both universal and 新北; other cities show universal only)', () => {
    const ntpc = filterPhase5Notes(phase5Items, {
      category: 'parking',
      city: '新北',
    });
    expect(ntpc.files).toHaveLength(2);

    const taichung = filterPhase5Notes(phase5Items, {
      category: 'parking',
      city: '台中',
    });
    expect(taichung.files).toHaveLength(1);
    expect(taichung.files[0].tags).not.toContain('新北');
  });

  it('hides city row and resets city when switching to proxy or guide-guarantor', () => {
    const withCity = { category: 'sublease' as const, city: '高雄' as const };

    const proxyState = selectPhase5Category(withCity, 'proxy');
    expect(proxyState).toEqual({
      category: 'proxy',
      city: ALL_CITIES_OPTION,
    });

    const proxyResult = filterPhase5Notes(phase5Items, proxyState);
    expect(proxyResult.showCityRow).toBe(false);
    expect(proxyResult.files).toHaveLength(3);

    const guideState = selectPhase5Category(withCity, 'guide-guarantor');
    expect(guideState.city).toBe(ALL_CITIES_OPTION);
    expect(filterPhase5Notes(phase5Items, guideState).showCityRow).toBe(false);
  });
});
