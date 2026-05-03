import { reatomComponent } from '@reatom/react';
import { useDraggable, useOverlay } from 'reatom-dnd/react';
import { Move } from 'lucide-react';

import { cn } from '@/lib/utils';
import { dnd, positionAtom, containerNodeAtom, GRID_SIZE } from './model';

const DraggableBox = reatomComponent(() => {
  const { setNodeRef, isActive } = useDraggable(dnd, {
    id: 'snap-box',
    context: undefined,
  });

  const position = positionAtom();
  const active = isActive();

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'absolute flex h-20 w-20 cursor-grab select-none items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-lg',
        'transition-opacity duration-200',
        active && 'opacity-30',
      )}
      style={{
        transform: `translate(${position.x}px, ${position.y}px)`,
      }}
    >
      <Move size={24} />
    </div>
  );
}, 'DraggableBox');

const DragOverlayContent = reatomComponent(() => {
  const { setNodeRef, position } = useOverlay(dnd);

  return (
    <div
      ref={setNodeRef}
      className="pointer-events-none fixed left-0 top-0 z-50 flex h-20 w-20 cursor-grabbing items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xl ring-2 ring-ring"
      style={{
        transform: `translate(${position().x}px, ${position().y}px)`,
      }}
    >
      <Move size={24} />
    </div>
  );
}, 'DragOverlayContent');

const DragOverlay = reatomComponent(() => {
  const model = dnd.dragging();

  if (!model) return null;

  return <DragOverlayContent key={model.id} />;
}, 'DragOverlay');

export const SnapGridDemo = reatomComponent(() => {
  return (
    <div
      ref={(node) => void containerNodeAtom.set(node)}
      className="relative h-screen w-full overflow-hidden bg-gray-50"
    >
      {/* Grid background */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            linear-gradient(to right, #e5e7eb 1px, transparent 1px),
            linear-gradient(to bottom, #e5e7eb 1px, transparent 1px)
          `,
          backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
        }}
      />

      {/* Info panel */}
      <div className="absolute right-4 top-4 rounded-lg bg-white/90 p-4 shadow-md backdrop-blur-sm">
        <h3 className="mb-2 font-semibold text-gray-900">Snap to Grid Demo</h3>
        <p className="text-sm text-gray-600">
          Grid size: {GRID_SIZE}px
        </p>
        <p className="mt-1 text-sm text-gray-600">
          Drag the box to snap it to the grid
        </p>
      </div>

      {/* Draggable element */}
      <DraggableBox />

      {/* Drag overlay */}
      <DragOverlay />
    </div>
  );
}, 'SnapGridDemo');
