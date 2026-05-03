/**
 * Built-in position modifiers for transforming overlay position during drag.
 * @module modifiers
 */

import type { Atom } from '@reatom/core';

import type { PositionModifier } from './types.ts';

/**
 * Value for offset configuration.
 *
 * Can be:
 * - A `number` - absolute offset in pixels
 * - `'start'` - no offset (0px)
 * - `'center'` - center the overlay (-size/2)
 * - `'end'` - align to end (-size)
 *
 * @example
 * ```ts
 * // Offset by 10 pixels
 * const offset: OffsetValue = 10;
 *
 * // Center the overlay
 * const centered: OffsetValue = 'center';
 * ```
 *
 * @category Modifiers
 */
export type OffsetValue = number | 'start' | 'center' | 'end';

/**
 * Configuration options for the offset modifier.
 *
 * @category Modifiers
 */
export type OffsetModifierOptions = {
  /**
   * Horizontal offset value.
   * @defaultValue `0`
   */
  x?: OffsetValue;
  /**
   * Vertical offset value.
   * @defaultValue `0`
   */
  y?: OffsetValue;
};

/**
 * Resolves an offset value to pixels based on element size.
 * @internal
 */
const resolveOffset = (value: OffsetValue, size: number): number => {
  if (typeof value === 'number') {
    return value;
  }
  switch (value) {
    case 'start':
      return 0;
    case 'center':
      return -size / 2;
    case 'end':
      return -size;
  }
};

/**
 * Creates a position modifier that offsets the overlay position.
 *
 * This modifier adjusts where the overlay appears relative to the pointer.
 * Useful for centering the overlay under the cursor or adding fixed offsets.
 *
 * @param options - Offset configuration for X and Y axes
 * @returns A position modifier function
 *
 * @example Center overlay under cursor
 * ```ts
 * import { reatomDnd, offsetModifier } from 'reatom-dnd';
 *
 * const dnd = reatomDnd({
 *   name: 'centered-drag',
 *   modifiers: [offsetModifier({ x: 'center', y: 'center' })],
 * });
 * ```
 *
 * @example Fixed pixel offset
 * ```ts
 * // Offset overlay 20px right and 10px down from cursor
 * const dnd = reatomDnd({
 *   name: 'offset-drag',
 *   modifiers: [offsetModifier({ x: 20, y: 10 })],
 * });
 * ```
 *
 * @example Align to bottom-right of cursor
 * ```ts
 * const dnd = reatomDnd({
 *   name: 'tooltip-drag',
 *   modifiers: [offsetModifier({ x: 'start', y: 'start' })],
 * });
 * ```
 *
 * @category Modifiers
 */
export const offsetModifier = (
  options: OffsetModifierOptions,
): PositionModifier => {
  const { x = 0, y = 0 } = options;

  return ({ position, overlayRect }) => {
    const width = overlayRect?.width ?? 0;
    const height = overlayRect?.height ?? 0;

    return {
      x: position.x + resolveOffset(x, width),
      y: position.y + resolveOffset(y, height),
    };
  };
};

/**
 * Configuration options for the snap-to-grid modifier.
 *
 * @category Modifiers
 */
export type SnapToGridModifierOptions = {
  /**
   * Size of grid cells in pixels.
   *
   * Can be:
   * - A `number` - same size for both axes
   * - An object `{ x, y }` - different sizes for each axis
   *
   * @example
   * ```ts
   * // 20px grid for both axes
   * { size: 20 }
   *
   * // Different sizes: 50px horizontal, 25px vertical
   * { size: { x: 50, y: 25 } }
   * ```
   */
  size: number | { x: number; y: number };
  /**
   * Atom containing the grid container node.
   *
   * When provided, the grid origin is based on the container's viewport
   * position. This keeps snapping aligned with a CSS grid rendered inside
   * that container while the drag overlay is positioned with `fixed`.
   *
   * If the atom returns `null`, the modifier falls back to the global
   * viewport origin.
   */
  node?: Atom<HTMLElement | null>;
  /**
   * Offset added to the grid origin.
   *
   * When `node` is provided, the offset is added to the container origin.
   * Otherwise, it is added to the global viewport origin.
   *
   * @defaultValue `{ x: 0, y: 0 }`
   *
   * @example
   * ```ts
   * // Global grid starts at (10, 10) instead of (0, 0)
   * { size: 20, offset: { x: 10, y: 10 } }
   * ```
   */
  offset?: { x?: number; y?: number };
};

/**
 * Creates a position modifier that snaps the overlay position to a grid.
 *
 * This modifier rounds the position to the nearest grid point, creating
 * a "snap" effect during drag operations. Useful for grid-based layouts,
 * diagram editors, or any UI that requires precise alignment.
 *
 * @param options - Grid configuration for size, optional container node, and offset
 * @returns A position modifier function
 *
 * @example Basic grid snap (20x20 pixels)
 * ```ts
 * import { reatomDnd, snapToGridModifier } from 'reatom-dnd';
 *
 * const dnd = reatomDnd({
 *   name: 'grid-snap',
 *   modifiers: [snapToGridModifier({ size: 20 })],
 * });
 * ```
 *
 * @example Different grid sizes per axis
 * ```ts
 * // Snap to 50px horizontally, 25px vertically
 * const dnd = reatomDnd({
 *   name: 'asymmetric-grid',
 *   modifiers: [snapToGridModifier({ size: { x: 50, y: 25 } })],
 * });
 * ```
 *
 * @example Grid with offset origin
 * ```ts
 * // Global grid starts at (10, 10) instead of (0, 0)
 * const dnd = reatomDnd({
 *   name: 'offset-grid',
 *   modifiers: [snapToGridModifier({ size: 20, offset: { x: 10, y: 10 } })],
 * });
 * ```
 *
 * @example Grid aligned to a container
 * ```tsx
 * import { atom } from '@reatom/core';
 * import { reatomDnd, snapToGridModifier } from 'reatom-dnd';
 *
 * const containerNodeAtom = atom<HTMLElement | null>(null, 'grid.containerNode');
 *
 * const dnd = reatomDnd({
 *   name: 'container-grid',
 *   modifiers: [snapToGridModifier({ size: 20, node: containerNodeAtom })],
 * });
 *
 * // In your component
 * <div ref={node => containerNodeAtom.set(node)} />
 * ```
 *
 * @example Container grid with offset
 * ```ts
 * // Offset is added after the container's viewport position is used as origin
 * snapToGridModifier({
 *   size: 20,
 *   node: containerNodeAtom,
 *   offset: { x: 10, y: 10 },
 * });
 * ```
 *
 * @example Combined with offset modifier
 * ```ts
 * // Center overlay under cursor, then snap to grid
 * const dnd = reatomDnd({
 *   name: 'centered-grid',
 *   modifiers: [
 *     offsetModifier({ x: 'center', y: 'center' }),
 *     snapToGridModifier({ size: 20 }),
 *   ],
 * });
 * ```
 *
 * @category Modifiers
 */
export const snapToGridModifier = (
  options: SnapToGridModifierOptions,
): PositionModifier => {
  const gridX = typeof options.size === 'number' ? options.size : options.size.x;
  const gridY = typeof options.size === 'number' ? options.size : options.size.y;

  return ({ position }) => {
    const nodeRect = options.node?.()?.getBoundingClientRect();
    const offsetX = (nodeRect?.left ?? 0) + (options.offset?.x ?? 0);
    const offsetY = (nodeRect?.top ?? 0) + (options.offset?.y ?? 0);

    return {
      x: Math.round((position.x - offsetX) / gridX) * gridX + offsetX,
      y: Math.round((position.y - offsetY) / gridY) * gridY + offsetY,
    };
  };
};

/**
 * A position modifier with methods for setting and getting the container element.
 *
 * @category Modifiers
 */
export type RestrictToContainerModifier = PositionModifier & {
  /**
   * Sets the container element that bounds the overlay position.
   * @param node - The container HTML element or null to clear
   */
  setNode: (node: HTMLElement | null) => void;
  /**
   * Gets the current container element.
   * @returns The container HTML element or null if not set
   */
  getNode: () => HTMLElement | null;
};

/**
 * Configuration options for the restrict-to-container modifier.
 *
 * @category Modifiers
 */
export type RestrictToContainerModifierOptions = {
  /**
   * An atom containing the container node.
   * If provided, the modifier will use this atom instead of internal state.
   * The atom should have a callable interface that returns `HTMLElement | null`.
   */
  node?: () => HTMLElement | null;
};

/**
 * Creates a position modifier that restricts the overlay within a container's boundaries.
 *
 * This modifier ensures the overlay cannot be dragged outside the specified container element.
 * The container can be set via:
 * - The `setNode` method (for use with React refs)
 * - An external atom passed in options (for integration with existing state)
 *
 * @param options - Optional configuration with an external node atom
 * @returns A position modifier with `setNode` and `getNode` methods
 *
 * @example Basic usage with setNode
 * ```tsx
 * import { reatomDnd, restrictToContainerModifier } from 'reatom-dnd';
 *
 * const containerModifier = restrictToContainerModifier();
 *
 * const dnd = reatomDnd({
 *   name: 'bounded-drag',
 *   modifiers: [containerModifier],
 * });
 *
 * // In your component
 * <div ref={node => containerModifier.setNode(node)}>
 *   <DraggableItem />
 * </div>
 * ```
 *
 * @example Using an external atom
 * ```tsx
 * import { atom } from '@reatom/core';
 * import { reatomDnd, restrictToContainerModifier } from 'reatom-dnd';
 *
 * const containerNodeAtom = atom<HTMLElement | null>(null);
 *
 * const containerModifier = restrictToContainerModifier({ node: containerNodeAtom });
 *
 * const dnd = reatomDnd({
 *   name: 'bounded-drag',
 *   modifiers: [containerModifier],
 * });
 *
 * // In your component
 * <div ref={node => containerNodeAtom.set(node)}>
 *   <DraggableItem />
 * </div>
 * ```
 *
 * @example Combined with other modifiers
 * ```tsx
 * const containerModifier = restrictToContainerModifier();
 *
 * const dnd = reatomDnd({
 *   name: 'grid-bounded',
 *   modifiers: [
 *     offsetModifier({ x: 'center', y: 'center' }),
 *     snapToGridModifier({ size: 20 }),
 *     containerModifier,
 *   ],
 * });
 * ```
 *
 * @category Modifiers
 */
export const restrictToContainerModifier = (
  options?: RestrictToContainerModifierOptions,
): RestrictToContainerModifier => {
  let internalNode: HTMLElement | null = null;

  const getNode = (): HTMLElement | null => {
    return options?.node ? options.node() : internalNode;
  };

  const modifier: RestrictToContainerModifier = ({ position, overlayRect }) => {
    const containerNode = getNode();

    if (!containerNode) {
      return position;
    }

    const containerRect = containerNode.getBoundingClientRect();
    const overlayWidth = overlayRect?.width ?? 0;
    const overlayHeight = overlayRect?.height ?? 0;

    const minX = containerRect.left;
    const maxX = containerRect.right - overlayWidth;
    const minY = containerRect.top;
    const maxY = containerRect.bottom - overlayHeight;

    return {
      x: Math.min(Math.max(position.x, minX), maxX),
      y: Math.min(Math.max(position.y, minY), maxY),
    };
  };

  modifier.setNode = (node: HTMLElement | null) => {
    internalNode = node;
  };

  modifier.getNode = getNode;

  return modifier;
};
