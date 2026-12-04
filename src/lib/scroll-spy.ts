export interface SectionPosition {
  id: string;
  /** 元件目前相對於 viewport 頂部的距離（getBoundingClientRect().top） */
  top: number;
}

export interface ViewportMetrics {
  /** Sticky header 高度 + 緩衝像素 */
  offsetTop: number;
  scrollY: number;
  viewportHeight: number;
  docHeight: number;
}

/**
 * 依據所有區塊在 viewport 中的實際位置決定目前所在區塊：
 * 1. 若已捲動至頁面底部（容差 4px），直接高亮最後一個區塊（避免短區塊無法觸及頂線）
 * 2. 否則取「最後一個 top <= offsetTop」的區塊；若皆在下方則回傳第一個區塊
 */
export function resolveActiveSectionId(
  sections: SectionPosition[],
  metrics: ViewportMetrics,
): string | null {
  if (sections.length === 0) return null;

  const isAtBottom =
    metrics.docHeight > metrics.viewportHeight &&
    metrics.scrollY + metrics.viewportHeight >= metrics.docHeight - 4;
  if (isAtBottom) {
    return sections[sections.length - 1].id;
  }

  let active = sections[0].id;
  for (const sec of sections) {
    if (sec.top <= metrics.offsetTop) {
      active = sec.id;
    } else {
      break;
    }
  }
  return active;
}

/**
 * 程式跳轉鎖定控制器：
 * 點擊左側快速跳轉時鎖定目標高亮，避免平滑捲動經過中間區塊時造成 TOC 連續閃跳；
 * 使用者手動滾輪／觸控或捲動結束／逾時後立即解除鎖定。
 */
export function createScrollSpyController(options?: { lockDurationMs?: number }) {
  const lockDurationMs = options?.lockDurationMs ?? 750;
  let lockedId: string | null = null;
  let lockedUntil = 0;

  return {
    lockTo(sectionId: string, now = Date.now()) {
      lockedId = sectionId;
      lockedUntil = now + lockDurationMs;
    },
    releaseLock() {
      lockedId = null;
      lockedUntil = 0;
    },
    isLocked(now = Date.now()): boolean {
      if (lockedId !== null && now < lockedUntil) {
        return true;
      }
      lockedId = null;
      return false;
    },
    resolve(candidateId: string | null, now = Date.now()): string | null {
      if (lockedId !== null && now < lockedUntil) {
        return lockedId;
      }
      lockedId = null;
      return candidateId;
    },
  };
}
