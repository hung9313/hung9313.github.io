import { Fragment } from 'react';
import { parseRichText } from '@/lib/rich-text';
import { cn } from '@/lib/utils';

interface RichTextProps {
  text: string;
  /** 在紅底警語框中使用時，粗體改用繼承色避免對比不協調 */
  tone?: 'default' | 'danger' | 'amber';
}

export function RichText({ text, tone = 'default' }: RichTextProps) {
  const tokens = parseRichText(text);
  return (
    <>
      {tokens.map((token, idx) => {
        if (token.kind === 'text') {
          return <Fragment key={idx}>{token.value}</Fragment>;
        }
        if (token.kind === 'bold') {
          return (
            <strong
              key={idx}
              className={cn(
                'font-semibold',
                tone === 'default' ? 'text-foreground' : 'font-bold',
              )}
            >
              {token.value}
            </strong>
          );
        }
        if (token.kind === 'highlight') {
          return (
            <mark
              key={idx}
              className={cn(
                'rounded px-1 py-0.5 font-semibold',
                tone === 'danger'
                  ? 'bg-red-200/75 text-red-950'
                  : 'bg-amber-200/75 text-amber-950',
              )}
            >
              {token.value}
            </mark>
          );
        }
        return (
          <span
            key={idx}
            className={cn(
              'font-bold',
              tone === 'danger' ? 'text-red-800 underline decoration-red-400/80 underline-offset-2' : 'text-red-700',
            )}
          >
            {token.value}
          </span>
        );
      })}
    </>
  );
}
