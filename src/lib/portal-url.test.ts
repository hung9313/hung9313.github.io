import { describe, expect, it } from 'vitest';
import rawData from '@/data/data.json';
import { createPortalCatalog } from '@/lib/portal-catalog';
import {
  buildPortalHash,
  buildShareableUrl,
  parsePortalHash,
} from '@/lib/portal-url';

const catalog = createPortalCatalog(rawData);

describe('portal-url', () => {
  it('parses #tabId/sectionId into explicit section target', () => {
    expect(parsePortalHash('#workflow/step-4', catalog)).toEqual({
      tabId: 'workflow',
      sectionId: 'step-4',
      isExplicitSection: true,
    });
  });

  it('parses #tabId into default first section of that tab', () => {
    expect(parsePortalHash('#contracts', catalog)).toEqual({
      tabId: 'contracts',
      sectionId: 'phase5-contracts',
      isExplicitSection: false,
    });
  });

  it('resolves shorthand #sectionId by looking up its owning tab', () => {
    expect(parsePortalHash('#phase5-notes', catalog)).toEqual({
      tabId: 'contracts',
      sectionId: 'phase5-notes',
      isExplicitSection: true,
    });
  });

  it('falls back safely on unknown section or invalid hash', () => {
    expect(parsePortalHash('#workflow/non-existent', catalog)).toEqual({
      tabId: 'workflow',
      sectionId: 'step-1',
      isExplicitSection: false,
    });
    expect(parsePortalHash('#unknown-tab', catalog)).toBeNull();
    expect(parsePortalHash('', catalog)).toBeNull();
  });

  it('builds clean hash and shareable URLs without duplicate hashes', () => {
    expect(buildPortalHash('workflow', 'step-4')).toBe('#workflow/step-4');
    expect(buildPortalHash('home')).toBe('#home');
    expect(
      buildShareableUrl(
        'https://hung9313.github.io/#old-hash',
        'contracts',
        'phase5-notes',
      ),
    ).toBe('https://hung9313.github.io/#contracts/phase5-notes');
  });
});
