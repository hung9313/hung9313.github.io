import { describe, expect, it } from 'vitest';
import { parseRichText, stripRichMarkers } from './rich-text';

describe('rich-text inline highlight parser', () => {
  it('parses bold, highlight, and danger markers safely', () => {
    const tokens = parseRichText(
      '請於 ==10 號前== 送件，**不可塗改**，!!否則退件!!。',
    );
    expect(tokens).toEqual([
      { kind: 'text', value: '請於 ' },
      { kind: 'highlight', value: '10 號前' },
      { kind: 'text', value: ' 送件，' },
      { kind: 'bold', value: '不可塗改' },
      { kind: 'text', value: '，' },
      { kind: 'danger', value: '否則退件' },
      { kind: 'text', value: '。' },
    ]);
  });

  it('strips markers cleanly for full-text search', () => {
    expect(
      stripRichMarkers('==雙面列印 3 份==｜**代租 4 份**｜!!不可塗改!!'),
    ).toBe('雙面列印 3 份｜代租 4 份｜不可塗改');
  });
});
