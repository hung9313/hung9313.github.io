import type { ActionLink, CopyItem, PortalItem } from './schema';

export const PLACEHOLDER_URL_PREFIX = 'https://example.com';
const MUST_READ_TAGS = new Set(['必看', '必辦']);

export function isPinnedNoticeItem(item: PortalItem): boolean {
  return item.type === 'notice' && Boolean(item.pinned);
}

export function isFullWidthItem(item: PortalItem): boolean {
  return (item.type === 'notice' || item.type === 'copy') && Boolean(item.fullWidth);
}

export function isMustReadTag(tag: string): boolean {
  return MUST_READ_TAGS.has(tag);
}

export interface ResolvedActionLink {
  label: string;
  url: string;
  downloadName?: string;
  isLocalFile: boolean;
  isPlaceholder: boolean;
  isDownloadIcon: boolean;
  btnVariant: 'default' | 'secondary' | 'download';
  tooltip: string;
}

export function resolveActionLink(link: ActionLink): ResolvedActionLink {
  const isLocalFile = link.url.startsWith('./');
  const isPlaceholder = link.url.startsWith(PLACEHOLDER_URL_PREFIX);
  const btnVariant =
    link.variant === 'download'
      ? 'download'
      : link.variant === 'secondary'
        ? 'secondary'
        : 'default';

  const tooltip = isPlaceholder
    ? '範例佔位連結（請於 src/data/data.json 替換為正式網址）'
    : link.downloadName
      ? `下載 ${link.downloadName}`
      : link.url;

  return {
    label: link.label,
    url: link.url,
    downloadName: link.downloadName,
    isLocalFile,
    isPlaceholder,
    isDownloadIcon: link.variant === 'download' || isLocalFile,
    btnVariant,
    tooltip,
  };
}

export type CopyVariant = NonNullable<CopyItem['copyVariants']>[number];

export interface ResolvedCardModel {
  isPinnedNotice: boolean;
  isFullWidth: boolean;
  showBottomTags: boolean;
  copyVariants: CopyVariant[] | null;
  activeCopyVariant: CopyVariant | null;
  copyPayload: string;
  copyButtonIdleLabel: string;
  copyButtonDoneLabel: string;
  displayedNote: string | undefined;
}

/**
 * 卡片領域解析模組：
 * 統一計算置頂、全寬、變體文案與備註覆寫、複製按鈕文案，供 PortalCard 與 PortalCardGrid 共用。
 */
export function resolveCardModel(
  item: PortalItem,
  activeVariantIndex = 0,
): ResolvedCardModel {
  const isPinnedNotice = isPinnedNoticeItem(item);
  const isFullWidth = isFullWidthItem(item);
  const showBottomTags =
    !(item.type === 'notice' && isFullWidth) && item.tags.length > 0;

  const copyVariants =
    item.type === 'copy' && item.copyVariants && item.copyVariants.length > 0
      ? item.copyVariants
      : null;

  const activeCopyVariant = copyVariants
    ? (copyVariants[activeVariantIndex] ?? copyVariants[0])
    : null;

  const copyPayload =
    item.type === 'copy'
      ? (activeCopyVariant ? activeCopyVariant.text : item.copyText)
      : '';

  const copyButtonIdleLabel =
    item.type === 'copy'
      ? activeCopyVariant
        ? `一鍵複製（${activeCopyVariant.label}）`
        : (item.copyLabel ?? '一鍵複製文案')
      : '';

  const copyButtonDoneLabel = activeCopyVariant
    ? `已複製（${activeCopyVariant.label}）`
    : '已複製到剪貼簿';

  const displayedNote = activeCopyVariant?.note ?? item.note;

  return {
    isPinnedNotice,
    isFullWidth,
    showBottomTags,
    copyVariants,
    activeCopyVariant,
    copyPayload,
    copyButtonIdleLabel,
    copyButtonDoneLabel,
    displayedNote,
  };
}

/** 燈箱圖片索引循環運算 */
export function stepLightboxIndex(
  current: number,
  delta: 1 | -1,
  total: number,
): number {
  if (total <= 1) return 0;
  return (current + delta + total) % total;
}
