export type RichToken =
  | { kind: 'text'; value: string }
  | { kind: 'bold'; value: string }
  | { kind: 'highlight'; value: string }
  | { kind: 'danger'; value: string };

const TOKEN_RE = /(\*\*[^*\n]+?\*\*|==[^=\n]+?==|!![^!\n]+?!!)/g;

/**
 * 將輕量行內強調語法（**粗體**、==螢光高亮==、!!紅字強調!!）拆為安全 token，
 * 不使用 dangerouslySetInnerHTML，完全避免 XSS 風險。
 */
export function parseRichText(input: string): RichToken[] {
  if (!input) return [];
  const tokens: RichToken[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(TOKEN_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push({ kind: 'text', value: input.slice(lastIndex, idx) });
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ kind: 'bold', value: raw.slice(2, -2) });
    } else if (raw.startsWith('==') && raw.endsWith('==')) {
      tokens.push({ kind: 'highlight', value: raw.slice(2, -2) });
    } else if (raw.startsWith('!!') && raw.endsWith('!!')) {
      tokens.push({ kind: 'danger', value: raw.slice(2, -2) });
    }
    lastIndex = idx + raw.length;
  }

  if (lastIndex < input.length) {
    tokens.push({ kind: 'text', value: input.slice(lastIndex) });
  }
  return tokens;
}

/** 供全文檢索使用：移除 ** / == / !! 標記符號，保留純文字 */
export function stripRichMarkers(input: string): string {
  return input.replace(TOKEN_RE, (raw) => raw.slice(2, -2));
}
