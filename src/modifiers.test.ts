import { atom } from '@reatom/core';
import { describe, expect, it } from 'vitest';

import { snapToGridModifier } from './modifiers';

describe('snapToGridModifier', () => {
  it('snaps to the global grid when node is not provided', () => {
    const modifier = snapToGridModifier({ size: 40 });

    expect(
      modifier({
        position: { x: 66, y: 93 },
        draggingRect: null,
        droppingRect: null,
        overlayRect: null,
      }),
    ).toEqual({ x: 80, y: 80 });
  });

  it('adds offset to the global grid origin when node is not provided', () => {
    const modifier = snapToGridModifier({
      size: 40,
      offset: { x: 10, y: 20 },
    });

    expect(
      modifier({
        position: { x: 66, y: 93 },
        draggingRect: null,
        droppingRect: null,
        overlayRect: null,
      }),
    ).toEqual({ x: 50, y: 100 });
  });

  it('uses node atom position plus offset as the grid origin', () => {
    const node = atom<HTMLElement | null>(
      {
        getBoundingClientRect: () => ({
          left: 294,
          top: 12,
        }),
      } as HTMLElement,
      'snapGrid.testNode',
    );
    const modifier = snapToGridModifier({
      size: 40,
      node,
      offset: { x: 10, y: 20 },
    });

    expect(
      modifier({
        position: { x: 360, y: 105 },
        draggingRect: null,
        droppingRect: null,
        overlayRect: null,
      }),
    ).toEqual({ x: 344, y: 112 });
  });

  it('falls back to global origin plus offset when node atom is empty', () => {
    const node = atom<HTMLElement | null>(null, 'snapGrid.emptyTestNode');
    const modifier = snapToGridModifier({
      size: { x: 40, y: 20 },
      node,
      offset: { x: 10, y: 5 },
    });

    expect(
      modifier({
        position: { x: 66, y: 33 },
        draggingRect: null,
        droppingRect: null,
        overlayRect: null,
      }),
    ).toEqual({ x: 50, y: 25 });
  });
});
