import { describe, expect, it } from 'vitest';
import rawData from '../data/data.json';
import { createPortalCatalog } from './portal-catalog';

describe('Portal Catalog deep module', () => {
  it('loads and validates production data.json with pre-sorted tabs and sections', () => {
    const catalog = createPortalCatalog(rawData);
    expect(catalog.tabs.length).toBe(5);
    expect(catalog.activeItems).toBeGreaterThan(90);
    expect(catalog.getFirstSectionId(catalog.tabs[0].id)).toBe(
      catalog.tabs[0].sections[0].id,
    );
  });

  it('indexes copyVariants text and notes so searching any city standard finds the 591 card', () => {
    const catalog = createPortalCatalog(rawData);
    // 57,509 only exists inside the Taichung variant of copyVariants (not in default copyText)
    const result = catalog.search('57,509 台中', []);
    expect(result.totalCount).toBeGreaterThanOrEqual(1);
    const ids = result.groups.flatMap((g) => g.items.map((i) => i.id));
    expect(ids).toContain('mk-591-post-sample');
  });

  it('strips rich-text highlight markers when searching', () => {
    const catalog = createPortalCatalog(rawData);
    const result = catalog.search('雙面列印', []);
    const ids = result.groups.flatMap((g) => g.items.map((i) => i.id));
    expect(ids).toContain('ct-phase5-print-guarantor-rules');
  });

  it('enforces referential integrity on load (rejects orphan tabId/sectionId)', () => {
    const broken = {
      site: { title: 't', subtitle: 's', lastUpdated: '2026-01-01' },
      tabs: [
        {
          id: 'home',
          label: '首頁',
          icon: 'home',
          description: 'd',
          order: 1,
          sections: [{ id: 's1', title: 'S1', order: 1 }],
        },
      ],
      items: [
        {
          id: 'bad-item',
          tabId: 'home',
          sectionId: 'missing-section',
          type: 'notice',
          title: 'Bad',
          content: 'x',
        },
      ],
    };
    expect(() => createPortalCatalog(broken)).toThrow(/missing-section/);
  });
});
