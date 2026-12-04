import { z } from 'zod';

export const ActionLinkSchema = z.object({
  label: z.string().min(1, '按鈕名稱不可為空'),
  url: z.string().min(1, '連結網址不可為空'),
  variant: z.enum(['primary', 'secondary', 'download']).default('primary'),
  downloadName: z.string().optional(),
});

export const PlacementSchema = z.object({
  tabId: z.string().min(1),
  sectionId: z.string().min(1),
  order: z.number().int().optional(),
});

export const GalleryImageSchema = z.object({
  src: z.string().min(1, '圖片路徑不可為空'),
  caption: z.string().min(1, '圖片說明不可為空'),
});

const BaseItemSchema = z.object({
  id: z.string().min(1, '項目 id 不可為空'),
  tabId: z.string().min(1, 'tabId 不可為空'),
  sectionId: z.string().min(1, 'sectionId 不可為空'),
  order: z.number().int().default(100),
  title: z.string().min(1, '標題不可為空'),
  description: z.string().optional(),
  tags: z.array(z.string().min(1)).default([]),
  images: z.array(GalleryImageSchema).optional(),
  note: z.string().optional(),
  noteLevel: z.enum(['info', 'danger']).default('info'),
  active: z.boolean().default(true),
  alsoIn: z.array(PlacementSchema).optional(),
  updatedAt: z.string().optional(),
});

export const LinkItemSchema = BaseItemSchema.extend({
  type: z.literal('link'),
  links: z.array(ActionLinkSchema).min(1, 'link 卡片至少需包含一個連結'),
});

export const NoticeBlockSchema = z.object({
  heading: z.string().min(1),
  badge: z.string().optional(),
  lines: z.array(z.string().min(1)).min(1),
});

export const NoticeItemSchema = BaseItemSchema.extend({
  type: z.literal('notice'),
  content: z.string().optional(),
  blocks: z.array(NoticeBlockSchema).optional(),
  pinned: z.boolean().optional(),
  fullWidth: z.boolean().optional(),
});

export const CopyVariantSchema = z.object({
  label: z.string().min(1),
  text: z.string().min(1),
  note: z.string().optional(),
});

export const CopyItemSchema = BaseItemSchema.extend({
  type: z.literal('copy'),
  copyText: z.string().min(1, 'copy 卡片需填寫可複製文案'),
  copyLabel: z.string().optional(),
  copyVariants: z.array(CopyVariantSchema).optional(),
  fullWidth: z.boolean().optional(),
});

export const PortalItemSchema = z.discriminatedUnion('type', [
  LinkItemSchema,
  NoticeItemSchema,
  CopyItemSchema,
]);

export const SectionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().optional(),
  order: z.number().int().default(100),
  defaultOpen: z.boolean().optional(),
});

export const TabSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  shortLabel: z.string().optional(),
  icon: z.enum(['home', 'workflow', 'contracts', 'transition', 'guide', 'marketing']),
  description: z.string().min(1),
  order: z.number().int().default(100),
  sections: z.array(SectionSchema).min(1),
});

export const QuickBarEntrySchema = z.object({
  icon: z.enum(['clock', 'mapPin', 'alert']),
  label: z.string().min(1),
  value: z.string().min(1),
  highlight: z.boolean().optional(),
});

export const SiteConfigSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().min(1),
  lastUpdated: z.string().min(1),
  quickBar: z.array(QuickBarEntrySchema).optional(),
});

export const PortalDataSchema = z.object({
  site: SiteConfigSchema,
  tabs: z.array(TabSchema).min(1),
  items: z.array(PortalItemSchema),
});

export type ActionLink = z.infer<typeof ActionLinkSchema>;
export type Placement = z.infer<typeof PlacementSchema>;
export type LinkItem = z.infer<typeof LinkItemSchema>;
export type NoticeItem = z.infer<typeof NoticeItemSchema>;
export type CopyItem = z.infer<typeof CopyItemSchema>;
export type PortalItem = z.infer<typeof PortalItemSchema>;
export type Section = z.infer<typeof SectionSchema>;
export type Tab = z.infer<typeof TabSchema>;
export type SiteConfig = z.infer<typeof SiteConfigSchema>;
export type PortalData = z.infer<typeof PortalDataSchema>;

/**
 * 執行完整資料一致性檢查（含 id 唯一性、tabId/sectionId 參照檢查）
 */
export function validatePortalData(raw: unknown): {
  data: PortalData;
  warnings: string[];
} {
  const data = PortalDataSchema.parse(raw);
  const warnings: string[] = [];

  const tabMap = new Map<string, Set<string>>();
  for (const tab of data.tabs) {
    if (tabMap.has(tab.id)) {
      throw new Error(`重複的 tabId: "${tab.id}"`);
    }
    const sectionSet = new Set<string>();
    for (const sec of tab.sections) {
      if (sectionSet.has(sec.id)) {
        throw new Error(`分頁 "${tab.id}" 內有重複的 sectionId: "${sec.id}"`);
      }
      sectionSet.add(sec.id);
    }
    tabMap.set(tab.id, sectionSet);
  }

  const itemIds = new Set<string>();
  for (const item of data.items) {
    if (itemIds.has(item.id)) {
      throw new Error(`重複的項目 id: "${item.id}"`);
    }
    itemIds.add(item.id);

    const primarySections = tabMap.get(item.tabId);
    if (!primarySections || !primarySections.has(item.sectionId)) {
      throw new Error(
        `項目 "${item.id}" 的主位置 (${item.tabId}/${item.sectionId}) 不存在於 tabs 定義中`,
      );
    }

    if (item.alsoIn) {
      for (const extra of item.alsoIn) {
        const extraSections = tabMap.get(extra.tabId);
        if (!extraSections || !extraSections.has(extra.sectionId)) {
          throw new Error(
            `項目 "${item.id}" 的 alsoIn 位置 (${extra.tabId}/${extra.sectionId}) 不存在於 tabs 定義中`,
          );
        }
      }
    }

    if (item.type === 'link') {
      for (const link of item.links) {
        if (link.url.startsWith('https://example.com')) {
          warnings.push(`項目 "${item.title}" (${item.id}) 仍使用範例佔位網址: ${link.url}`);
        }
      }
    }
  }

  return { data, warnings };
}
