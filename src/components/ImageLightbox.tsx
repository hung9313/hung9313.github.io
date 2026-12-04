import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { stepLightboxIndex } from '@/lib/card-model';

export interface LightboxImage {
  src: string;
  caption: string;
}

interface ImageLightboxProps {
  images: LightboxImage[];
  activeIndex: number | null;
  onChangeIndex: (next: number | null) => void;
}

/**
 * 全螢幕圖片燈箱互動轉接器：
 * 封裝背景捲動鎖定、焦點導向、Escape 關閉與左右鍵循環切換。
 */
export function ImageLightbox({
  images,
  activeIndex,
  onChangeIndex,
}: ImageLightboxProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onChangeIndex(null);
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        onChangeIndex(stepLightboxIndex(activeIndex!, 1, images.length));
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        onChangeIndex(stepLightboxIndex(activeIndex!, -1, images.length));
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeIndex, images.length, onChangeIndex]);

  if (activeIndex === null || !images[activeIndex]) {
    return null;
  }

  const current = images[activeIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.caption}
      onClick={() => onChangeIndex(null)}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[90vh] w-full max-w-5xl flex-col items-center gap-3"
      >
        <div className="flex w-full items-center justify-between gap-4 text-white">
          <span className="text-sm font-medium">
            {current.caption}
            {images.length > 1 && ` (${activeIndex + 1} / ${images.length})`}
          </span>
          <button
            ref={closeRef}
            type="button"
            onClick={() => onChangeIndex(null)}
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
                onChangeIndex(stepLightboxIndex(activeIndex, -1, images.length))
              }
              aria-label="上一張"
              className="absolute left-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}

          <img
            src={current.src}
            alt={current.caption}
            className="max-h-[80vh] max-w-full rounded-lg object-contain shadow-2xl"
          />

          {images.length > 1 && (
            <button
              type="button"
              onClick={() =>
                onChangeIndex(stepLightboxIndex(activeIndex, 1, images.length))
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
  );
}
