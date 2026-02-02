import { atom } from '@reatom/core';
import { reatomDnd, mouseSensor, snapToGridModifier, offsetModifier, restrictToContainerModifier } from 'reatom-dnd';

export const GRID_SIZE = 40;

export const positionAtom = atom({ x: 0, y: 0 }, 'snapGrid.position');
export const containerNodeAtom = atom<HTMLElement | null>(null, 'snapGrid.containerNode');

export const containerModifier = restrictToContainerModifier({ node: containerNodeAtom });

export const dnd = reatomDnd<void, void>({
  name: 'snapGrid',
  sensors: [mouseSensor()],
  modifiers: [
    offsetModifier({ x: 'center', y: 'center' }),
    snapToGridModifier({ size: GRID_SIZE }),
    containerModifier,
  ],
  onDragEnd: () => {
    const overlayPos = dnd.overlay.position();
    const container = containerNodeAtom();

    if (container) {
      const containerRect = container.getBoundingClientRect();
      positionAtom.set({
        x: overlayPos.x - containerRect.left,
        y: overlayPos.y - containerRect.top,
      });
    }
  },
});
