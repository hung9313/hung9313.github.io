import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Info,
  Megaphone,
  Pin,
  X,
  ZoomIn,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { RichText } from '@/components/RichText';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { PortalItem } from '@/lib/schema';
import { cn } from '@/lib/utils';

interface PortalCardProps {
  item: PortalItem;
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
}

export function PortalCard({ item, selectedTags, onToggleTag }: PortalCardProps) {
  const [copied, setCopied] = useState(false);
  const [activeVariantIndex, setActiveVariantIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const lightboxCloseRef = useRef<HTMLButtonElement | null>(null);

  const images = item.images ?? [];
  const copyVariants =
    item.type === 'copy' && item.copyVariants && item.copyVariants.length > 0
      ? item.copyVariants
      : null;
  const activeCopyVariant = copyVariants
    ? (copyVariants[activeVariantIndex] ?? copyVariants[0])
    : null;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    lightboxCloseRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % images.length,
        );
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + images.length) % images.length,
        );
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIndex, images.length]);

  async function handleCopy(text: string) {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      ok = document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    if (!ok) return;
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 2000);
  }

  const isPinnedNotice = item.type === 'notice' && Boolean(item.pinned);
  const isFullWidthBanner =
    (item.type === 'notice' || item.type === 'copy') && Boolean(item.fullWidth);
  const displayedNote = activeCopyVariant?.note ?? item.note;

  return (
    <article
      className={cn(
        'card-surface flex flex-col gap-3 rounded-xl border p-4',
        isFullWidthBanner && 'md:col-span-2',
        isPinnedNotice
          ? 'border-primary/35 border-t-2 border-t-primary bg-primary/[0.03]'
          : 'border-border bg-card hover:border-primary/25',
      )}
    >
      {/* 標題與標籤列 */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {item.type === 'notice' && (
              <span
                className={cn(
                  'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md',
                  isPinnedNotice
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                {isPinnedNotice ? (
                  <Pin className="h-3.5 w-3.5" />
                ) : (
                  <Megaphone className="h-3.5 w-3.5" />
                )}
              </span>
            )}
            <h4 className="text-balance text-base font-semibold leading-snug tracking-[-0.015em] text-foreground">
              {item.title}
            </h4>
            {item.type === 'notice' && (
              <span
                className={cn(
                  'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-none',
                  isPinnedNotice
                    ? 'border-primary/25 bg-primary/10 text-primary'
                    : 'border-border/80 bg-muted/70 text-muted-foreground',
                )}
              >
                {isPinnedNotice ? '置頂' : '規範速查'}
              </span>
            )}
          </div>

          {item.updatedAt && (
            <span className="shrink-0 text-xs text-muted-foreground">
              更新 {item.updatedAt}
            </span>
          )}
        </div>

        {item.description && (
          <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
            <RichText text={item.description} />
          </p>
        )}
      </div>

      {/* 卡片主體區：依類型呈現 */}
      {item.type === 'notice' && item.blocks && item.blocks.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {item.blocks.map((block, bIdx) => (
            <div
              key={`${block.heading}-${bIdx}`}
              className="flex flex-col gap-1.5 rounded-lg border border-border/80 bg-card p-3 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border/60 pb-1.5">
                <span className="text-sm font-bold text-primary">
                  {block.heading}
                </span>
                {block.badge && (
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {block.badge}
                  </span>
                )}
              </div>
              <ul className="flex flex-col gap-1 text-xs leading-relaxed text-foreground">
                {block.lines.map((line, lIdx) => (
                  <li key={`${bIdx}-${lIdx}`} className="flex items-start gap-1.5">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary/60" />
                    <span>
                      <RichText text={line} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {item.type === 'notice' && item.content && (
        <div className="rounded-lg border border-border/70 bg-muted/40 px-3.5 py-3 text-sm leading-relaxed whitespace-pre-line text-foreground">
          <RichText text={item.content} />
        </div>
      )}

      {item.type === 'link' && (
        <div className="flex flex-wrap gap-2 pt-0.5">
          {item.links.map((link) => {
            const btnVariant =
              link.variant === 'download'
                ? 'download'
                : link.variant === 'secondary'
                  ? 'secondary'
                  : 'default';
            const isLocalFile = link.url.startsWith('./');
            const isPlaceholder = link.url.startsWith('https://example.com');
            return (
              <Button
                key={`${link.label}-${link.url}`}
                variant={btnVariant}
                size="sm"
                asChild
              >
                <a
                  href={link.url}
                  {...(isLocalFile
                    ? { download: link.downloadName ?? true }
                    : { target: '_blank', rel: 'noopener noreferrer' })}
                  title={
                    isPlaceholder
                      ? '範例佔位連結（請於 src/data/data.json 替換為正式網址）'
                      : link.downloadName
                        ? `下載 ${link.downloadName}`
                        : link.url
                  }
                >
                  {link.variant === 'download' || isLocalFile ? (
                    <Download className="h-3.5 w-3.5" />
                  ) : (
                    <ExternalLink className="h-3.5 w-3.5" />
                  )}
                  <span>{link.label}</span>
                </a>
              </Button>
            );
          })}
        </div>
      )}

      {item.type === 'copy' && (
        <div className="flex flex-col gap-2.5">
          {copyVariants && (
            <div
              role="tablist"
              aria-label="選擇縣市版本"
              className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border/80 bg-muted/40 p-1.5"
            >
              {copyVariants.map((variant, idx) => {
                const isSelected = idx === activeVariantIndex;
                return (
                  <button
                    key={variant.label}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setActiveVariantIndex(idx);
                      setCopied(false);
                    }}
                    className={cn(
                      'cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isSelected
                        ? 'bg-primary text-primary-foreground shadow-2xs'
                        : 'text-muted-foreground hover:bg-background hover:text-foreground',
                    )}
                  >
                    {variant.label}
                  </button>
                );
              })}
            </div>
          )}
          <pre className="subtle-scroll max-h-60 overflow-y-auto rounded-lg border border-border bg-muted/45 p-3 font-sans text-xs leading-relaxed whitespace-pre-wrap text-foreground">
            {activeCopyVariant ? activeCopyVariant.text : item.copyText}
          </pre>
          <div className="flex items-center gap-2" aria-live="polite">
            <Button
              type="button"
              size="sm"
              variant={copied ? 'download' : 'default'}
              onClick={() =>
                handleCopy(activeCopyVariant ? activeCopyVariant.text : item.copyText)
              }
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {activeCopyVariant
                      ? `已複製（${activeCopyVariant.label}）`
                      : '已複製到剪貼簿'}
                  </span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>
                    {activeCopyVariant
                      ? `一鍵複製（${activeCopyVariant.label}）`
                      : (item.copyLabel ?? '一鍵複製文案')}
                  </span>
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* 內嵌範例圖片縮圖（點擊全螢幕放大） */}
      {images.length > 0 && (
        <div
          className={cn(
            'grid gap-2.5',
            images.length === 1 ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3',
          )}
        >
          {images.map((img, idx) => (
            <button
              key={`${img.src}-${idx}`}
              type="button"
              onClick={() => setLightboxIndex(idx)}
              className="group relative flex flex-col overflow-hidden rounded-lg border border-border bg-muted/30 text-left transition-all hover:border-primary/50 hover:shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted/50">
                <img
                  src={img.src}
                  alt={img.caption}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
                <span className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white opacity-80 transition-opacity group-hover:opacity-100">
                  <ZoomIn className="h-3.5 w-3.5" />
                </span>
              </div>
              <span className="px-2 py-2 text-[11px] font-medium leading-snug text-foreground">
                {img.caption}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* 防呆備註框（一般提醒 vs 致命紅框警示） */}
      {displayedNote && (
        <div
          role="note"
          className={cn(
            'flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-xs leading-relaxed',
            item.noteLevel === 'danger'
              ? 'border-red-300 bg-red-50/90 text-red-900'
              : 'border-amber-200/90 bg-amber-50/70 text-amber-950',
          )}
        >
          {item.noteLevel === 'danger' ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          )}
          <span className="whitespace-pre-line font-medium">
            <RichText
              text={displayedNote}
              tone={item.noteLevel === 'danger' ? 'danger' : 'amber'}
            />
          </span>
        </div>
      )}

      {/* 底部極輕量標籤列（全寬置頂公告不顯示，保持畫面乾淨） */}
      {!(item.type === 'notice' && isFullWidthBanner) && item.tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-2.5">
          {item.tags.map((tag) => {
            const active = selectedTags.includes(tag);
            const isMustRead = tag === '必看' || tag === '必辦';
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleTag(tag)}
                className="cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                title={active ? `取消篩選「${tag}」` : `依標籤「${tag}」篩選`}
              >
                <Badge
                  variant={
                    active
                      ? 'default'
                      : isMustRead
                        ? 'amber'
                        : 'secondary'
                  }
                >
                  {tag}
                </Badge>
              </button>
            );
          })}
        </div>
      )}

      {/* 圖片全螢幕放大燈箱 */}
      {lightboxIndex !== null && images[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={images[lightboxIndex].caption}
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-5xl flex-col items-center gap-3"
          >
            <div className="flex w-full items-center justify-between gap-4 text-white">
              <span className="text-sm font-medium">
                {images[lightboxIndex].caption}
                {images.length > 1 &&
                  ` (${lightboxIndex + 1} / ${images.length})`}
              </span>
              <button
                ref={lightboxCloseRef}
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="關閉預覽"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex max-h-[80vh] w-full items-center justify-center">
              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex - 1 + images.length) % images.length,
                    )
                  }
                  aria-label="上一張"
                  className="absolute left-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              <img
                src={images[lightboxIndex].src}
                alt={images[lightboxIndex].caption}
                className="max-h-[80vh] max-w-full rounded-lg object-contain shadow-2xl"
              />

              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((lightboxIndex + 1) % images.length)
                  }
                  aria-label="下一張"
                  className="absolute right-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
