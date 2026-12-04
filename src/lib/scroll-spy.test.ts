import { describe, expect, it } from 'vitest';
import { createScrollSpyController, resolveActiveSectionId } from './scroll-spy';

describe('scroll-spy & jump-to-section controller', () => {
  const sections = [
    { id: 'step-1', top: 100 },
    { id: 'step-2', top: 600 },
    { id: 'step-3', top: 1200 },
    { id: 'step-4', top: 2000 },
    { id: 'step-5', top: 2400 },
  ];

  it('picks the last section whose top has crossed the sticky header offset', () => {
    expect(
      resolveActiveSectionId(sections, {
        offsetTop: 150,
        scrollY: 0,
        viewportHeight: 900,
        docHeight: 2800,
      }),
    ).toBe('step-1');

    // step-1 at -500, step-2 at 0, step-3 at 600 -> step-2 crossed 150
    const shifted = sections.map((s) => ({ id: s.id, top: s.top - 600 }));
    expect(
      resolveActiveSectionId(shifted, {
        offsetTop: 150,
        scrollY: 600,
        viewportHeight: 900,
        docHeight: 2800,
      }),
    ).toBe('step-2');
  });

  it('highlights the last section when scrolled to the bottom of the page even if short', () => {
    // At bottom of page: scrollY (1900) + viewportHeight (900) >= docHeight (2800) - 2
    // step-5 top is 500 (> offsetTop 150), yet user is at the bottom
    const shifted = sections.map((s) => ({ id: s.id, top: s.top - 1900 }));
    expect(
      resolveActiveSectionId(shifted, {
        offsetTop: 150,
        scrollY: 1900,
        viewportHeight: 900,
        docHeight: 2800,
      }),
    ).toBe('step-5');
  });

  it('locks active section during programmatic smooth scroll so TOC never flickers through intermediate steps', () => {
    const spy = createScrollSpyController({ lockDurationMs: 700 });
    spy.lockTo('step-4', 1000);

    // Mid-scroll at t=1150 passing step-2: must STAY on step-4
    expect(spy.resolve('step-2', 1150)).toBe('step-4');
    // Mid-scroll at t=1400 passing step-3: must STAY on step-4
    expect(spy.resolve('step-3', 1400)).toBe('step-4');
    // After lock expires at t=1750: tracks natural scroll position again
    expect(spy.resolve('step-4', 1750)).toBe('step-4');
    expect(spy.resolve('step-5', 1800)).toBe('step-5');
  });

  it('releases the jump lock immediately when the user manually scrolls (wheel/touch)', () => {
    const spy = createScrollSpyController({ lockDurationMs: 700 });
    spy.lockTo('step-4', 1000);
    expect(spy.resolve('step-2', 1100)).toBe('step-4');

    spy.releaseLock();
    expect(spy.resolve('step-2', 1120)).toBe('step-2');
  });
});
