import { describe, expect, it } from 'vitest';
import {
  isFullWidthItem,
  isMustReadTag,
  resolveActionLink,
  resolveCardModel,
  stepLightboxIndex,
} from './card-model';
import type { CopyItem, NoticeItem } from './schema';

describe('Card Domain Model', () => {
  it('resolves fullWidth and pinned notice flags consistently', () => {
    const pinned: NoticeItem = {
      id: 'n1',
      tabId: 'home',
      sectionId: 's1',
      order: 1,
      type: 'notice',
      title: 'Pinned',
      content: 'body',
      tags: ['必看'],
      noteLevel: 'danger',
      active: true,
      pinned: true,
      fullWidth: true,
    };
    const model = resolveCardModel(pinned);
    expect(isFullWidthItem(pinned)).toBe(true);
    expect(model.isPinnedNotice).toBe(true);
    expect(model.showBottomTags).toBe(false);
    expect(isMustReadTag('必看')).toBe(true);
    expect(isMustReadTag('一般')).toBe(false);
  });

  it('resolves multi-variant copy card payload, note override, and button labels', () => {
    const copyCard: CopyItem = {
      id: 'c1',
      tabId: 'marketing',
      sectionId: 'copywriting-591',
      order: 1,
      type: 'copy',
      title: '591',
      tags: ['591'],
      note: 'default note',
      noteLevel: 'info',
      active: true,
      fullWidth: true,
      copyText: 'default text',
      copyVariants: [
        { label: '新北', text: 'ntpc text', note: 'ntpc note' },
        { label: '台中', text: 'tc text', note: 'tc note' },
      ],
    };

    const m0 = resolveCardModel(copyCard, 0);
    expect(m0.copyPayload).toBe('ntpc text');
    expect(m0.displayedNote).toBe('ntpc note');
    expect(m0.copyButtonIdleLabel).toBe('一鍵複製（新北）');
    expect(m0.showBottomTags).toBe(true);

    const m1 = resolveCardModel(copyCard, 1);
    expect(m1.copyPayload).toBe('tc text');
    expect(m1.displayedNote).toBe('tc note');
    expect(m1.copyButtonDoneLabel).toBe('已複製（台中）');
  });

  it('resolves local download links vs placeholder links', () => {
    const local = resolveActionLink({
      label: 'PDF',
      url: './files/a.pdf',
      variant: 'primary',
      downloadName: '檔名.pdf',
    });
    expect(local.isLocalFile).toBe(true);
    expect(local.isDownloadIcon).toBe(true);
    expect(local.tooltip).toBe('下載 檔名.pdf');

    const placeholder = resolveActionLink({
      label: 'Demo',
      url: 'https://example.com/test',
      variant: 'secondary',
    });
    expect(placeholder.isPlaceholder).toBe(true);
    expect(placeholder.tooltip).toContain('範例佔位連結');
  });

  it('wraps lightbox indices cleanly in both directions', () => {
    expect(stepLightboxIndex(0, -1, 3)).toBe(2);
    expect(stepLightboxIndex(2, 1, 3)).toBe(0);
    expect(stepLightboxIndex(0, 1, 1)).toBe(0);
  });
});
