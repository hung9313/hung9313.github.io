import { describe, expect, it } from 'vitest';
import rawData from '@/data/data.json';
import {
  extractAvailableTags,
  getTabSections,
  searchAcrossAllTabs,
} from '@/lib/portal-data';
import { validatePortalData } from '@/lib/schema';

describe('portal-data & schema validation', () => {
  const { data } = validatePortalData(rawData);

  it('passes schema and referential integrity validation on data.json', () => {
    expect(data.tabs).toHaveLength(5);
    expect(data.items.length).toBeGreaterThan(20);
  });

  it('excludes items with active=false from sections and global search', () => {
    const sections = getTabSections(data, 'contracts', []);
    const allIds = sections.flatMap((s) => s.items.map((i) => i.id));
    expect(allIds).not.toContain('example-archived-item');

    const search = searchAcrossAllTabs(data, '封存範例', []);
    expect(search.totalCount).toBe(0);
  });

  it('mounts items across multiple tabs via alsoIn while deduplicating global search', () => {
    // 提前終止／解約切結書 主歸屬在 workflow/step-5，alsoIn 掛載在 contracts/forms-auth
    const wfSections = getTabSections(data, 'workflow', []);
    const step5Ids =
      wfSections.find((s) => s.section.id === 'step-5')?.items.map((i) => i.id) ?? [];
    expect(step5Ids).toContain('wf-early-termination');

    const contractSections = getTabSections(data, 'contracts', []);
    const formsAuthIds =
      contractSections
        .find((s) => s.section.id === 'forms-auth')
        ?.items.map((i) => i.id) ?? [];
    expect(formsAuthIds).toContain('wf-early-termination');

    // 全域搜尋只出現一次（自動去重）
    const global = searchAcrossAllTabs(data, '提前終止', []);
    const matchedIds = global.groups.flatMap((g) => g.items.map((i) => i.id));
    expect(matchedIds.filter((id) => id === 'wf-early-termination')).toHaveLength(1);
  });

  it('dynamically extracts tags from active items only', () => {
    const tags = extractAvailableTags(data);
    const tagNames = tags.map((t) => t.tag);
    expect(tagNames).toContain('五期');
    expect(tagNames).toContain('台中');
    expect(tagNames).not.toContain('封存範例');
  });

  it('supports multi-keyword global search across title, tags, and notes', () => {
    const res = searchAcrossAllTabs(data, '起租日 25', []);
    const matchedIds = res.groups.flatMap((g) => g.items.map((i) => i.id));
    expect(res.totalCount).toBeGreaterThanOrEqual(1);
    expect(matchedIds).toContain('wf-lease-start-rent-rule');
  });
});
