# Rect Store Design

Date: 2026-05-04

## Goal

`snapToGridModifier` and `restrictToContainerModifier` currently read layout with `getBoundingClientRect()` from their hot modifier path. `reatomDnd` already avoids repeated layout reads for core drag and drop rects by storing rect atoms, applying scroll deltas, and reacting to resize events. This design does not only extract reusable behavior; it introduces an internal layout layer that owns rect tracking lifecycle, a future layout-queue contract, and a place for cross-cutting optimizations.

The first iteration should stay simple. It should remove hot-path DOM reads, preserve the existing model-facing `rect: RectState` API, and define the synchronous vs queued measurement contract without implementing a real queue now. `makeRectStore` and `makeScrollTracker` are not public exports in this iteration.

## API Shape

The layout helpers are composable:

```ts
const scrollTracker = makeScrollTracker()

const rectStore = makeRectStore({
  name: 'dnd',
  scrollTracker,
  // Future:
  // layoutQueue: makeLayoutQueue(),
})
```

`makeScrollTracker` owns scroll parent discovery, scroll event listening, requestAnimationFrame batching, and targeted scroll delta callbacks.

`makeRectStore` owns logical node-to-rect entries, ResizeObserver integration, one-shot measurement, tracking sessions, shared physical node tracking, and future layout queue integration.

The helpers are internal implementation details. Public DnD models continue exposing only `rect: RectState`, and public modifier usage stays factory-based.

## Rect Store

```ts
type RectStore = {
  createEntry(
    node: AtomLike<HTMLElement | null>,
    options?: {
      id?: string
      name?: string
      trackWhen?: AtomLike<boolean>
    },
  ): RectStoreEntry

  startTracking(): void
  stopTracking(): void
  dispose(): void
}

type RectStoreEntry = {
  id: string
  name: string
  rect: RectState
  refreshSync(): void
  requestRefresh(): void
  dispose(): void
}
```

`createEntry` creates a new owned rect entry. It is intentionally not idempotent and does not cache returned entries by `nodeAtom`. This repeats the current library shape: each owner creates its own rect state once during setup, then disposes it with that owner.

The store may still deduplicate physical tracking for the same resolved DOM node. If several logical entries point at the same `HTMLElement`, the store should share the underlying ResizeObserver and scroll registration with a refcounted node record, then fan out size, scroll, and refresh updates to the logical entries. Logical entries keep their own `id`, `name`, `trackWhen`, and `rect` ownership, so option conflicts do not leak between owners.

`id` and `name` are separate:

- `id` is behavioral data stored in `RectWithId.id` and used by collision and lookup code.
- `name` is for Reatom tracing and names the rect atom and entry actions.

For draggable and droppable entries, `id` stays equal to the public model id. For modifier-owned entries, `id` can be a stable internal label while `name` should be unique enough for tracing, usually with Reatom `named(...)`.

Entries are created in setup code, not in hot modifier calls. Typical owners are draggable models, droppable models, the overlay model, and modifier or transformer instances.

`createEntry` does not perform a DOM read while the store is not tracking. If it creates an entry while the store is already tracking, that entry immediately joins the tracking session when `trackWhen` is true and the node exists.

`makeRectStore` owns an internal named `tracking` boolean atom. `startTracking()` and `stopTracking()` are named Reatom actions that set this atom. Entry-level effects read `tracking()`, `node()`, and `trackWhen?.()` to connect or disconnect ResizeObserver and scroll subscriptions with normal Reatom cleanup.

`startTracking()` begins a live tracking session for all known entries whose `trackWhen` is true. `stopTracking()` removes live ResizeObserver and scroll subscriptions while preserving the latest rect atom values.

`trackWhen` controls whether a specific entry participates in an active tracking session. It replaces a vague `enabled` flag and keeps the concepts separate:

- `startTracking` / `stopTracking`: global live layout phase.
- `trackWhen`: per-entry participation in that phase.

## Measurement Rules

The hot path must not call `getBoundingClientRect()`.

`entry.refreshSync()` is a named Reatom action. It performs a one-shot `getBoundingClientRect()` and updates the full viewport rect. It works whether or not the store is currently tracking. It is the only sync measurement primitive and should be reserved for drag-start and explicit immediate repair paths.

`entry.requestRefresh()` is the queued measurement seam. In v1 it may call `refreshSync()` directly, but call sites that are not latency-critical should use `requestRefresh()` so a future `makeLayoutQueue` can batch layout reads without changing modifier APIs.

`startTracking()` calls `refreshSync()` for participating entries as they enter tracking. If an entry's node changes while tracking is active, the entry calls `refreshSync()` and reconnects to resize and scroll tracking.

`ResizeObserver` does not call `getBoundingClientRect()`. It uses `entry.contentRect` only as a size signal:

```ts
rect.updateSize(entry.contentRect.width, entry.contentRect.height)
```

`updateSize` preserves the current viewport `left/top/x/y`, updates `width/height`, and recalculates `right/bottom`.

This means `contentRect` handles size invalidation, not position invalidation. Position changes are covered by:

- initial `refreshSync()` when tracking starts,
- scroll deltas from `makeScrollTracker`,
- explicit `entry.requestRefresh()` or `entry.refreshSync()` for known layout shifts.

There is intentionally no global `rectStore.refresh()` in v1. Global refresh semantics are too broad for large boards and do not have a concrete caller yet.

The future layout queue contract is split from the start:

- `refreshSync()` means "measure now" and remains synchronous.
- `requestRefresh()` means "make this entry fresh soon" and may become async or rAF-batched later.

DOM callbacks that mutate rect atoms or call rect actions must preserve Reatom context. Prefer `onEvent` for DOM events and `wrap(...)` for ResizeObserver and requestAnimationFrame callbacks that touch rect atoms/actions.

## Scroll Tracker

```ts
type ScrollDelta = {
  deltaX: number
  deltaY: number
  container: HTMLElement | Document
  isDocument: boolean
}

type ScrollTracker = {
  register(
    node: HTMLElement,
    callback: (delta: ScrollDelta) => void,
  ): () => void

  dispose(): void
}
```

`register` computes `[document, ...getScrollableParents(node)]`, stores the callback under each affected container, and returns an unregister function.

`register` also captures the current scroll baseline for every registered container. The first scroll after `startTracking()` must produce a correct delta instead of being swallowed as initialization.

The tracker lazily attaches one document-level scroll listener using `{ passive: true, capture: true }`. The listener should be created through `onEvent` or otherwise call a `wrap(...)` callback before touching Reatom state. It computes per-container deltas, batches them with `requestAnimationFrame`, and invokes callbacks only for entries affected by the scrolled container. The rAF flush callback must also preserve Reatom context with `wrap(...)` before it calls entry callbacks.

`makeRectStore` registers active entries with the scroll tracker and applies scroll deltas with `rect.updateWithOffset(deltaX, deltaY)`. The first iteration keeps write-time scroll composition because public consumers still read materialized `RectState` values. A read-time scroll-offset model may be faster for very large containers, but it is a separate contract change and stays in the improvement backlog.

## Modifiers And Transformers

User-facing modifier usage remains familiar:

```ts
const dnd = reatomDnd({
  name: 'board',
  modifiers: [
    snapToGridModifier({ size: 20, node: containerNode }),
    restrictToContainerModifier({ node: containerNode }),
  ],
})
```

Internally, modifiers are factories that create modifier instances once during DnD setup:

```ts
type PositionModifierFactory = (
  env: PositionModifierEnv,
) => PositionModifierInstance

type PositionModifierEnv = {
  name: string
  rectStore: RectStore
}

type PositionModifierInstance = {
  apply(args: PositionModifierArgs): Position
  dispose?: () => void
}

type PositionModifierArgs = {
  position: Position
  draggingRect: Rect | null
  droppingRect: Rect | null
  overlayRect: Rect | null
}
```

`dispose` is optional. Modifiers without owned resources do not need to expose it. Modifiers that create rect entries dispose those entries from their instance `dispose`.

Example `snapToGridModifier` shape:

```ts
import { named } from '@reatom/core'

export const snapToGridModifier = (
  options: SnapToGridModifierOptions,
): PositionModifierFactory => {
  const gridX =
    typeof options.size === 'number' ? options.size : options.size.x
  const gridY =
    typeof options.size === 'number' ? options.size : options.size.y

  return ({ name, rectStore }) => {
    const entry = options.node
      ? rectStore.createEntry(options.node, {
          id: 'snap-to-grid',
          name: named(`${name}.modifier.snapToGrid`),
        })
      : null

    return {
      apply({ position }) {
        const rect = entry?.rect()
        const offsetX = (rect?.left ?? 0) + (options.offset?.x ?? 0)
        const offsetY = (rect?.top ?? 0) + (options.offset?.y ?? 0)

        return {
          x: Math.round((position.x - offsetX) / gridX) * gridX + offsetX,
          y: Math.round((position.y - offsetY) / gridY) * gridY + offsetY,
        }
      },

      dispose: entry
        ? () => {
            entry.dispose()
          }
        : undefined,
    }
  }
}
```

`restrictToContainerModifier` follows the same pattern and reads the container rect from its owned entry. It requires `options.node`; the previous internal `setNode` / `getNode` imperative node storage is intentionally removed.

Transformers should use the same factory and instance pattern when they need optimized node rects.

This repeats the current performance profile: setup may allocate state, but hot-path modifier application only reads existing atoms and computes positions.

## reatomDnd Integration

`reatomDnd` creates one scroll tracker and one rect store:

```ts
const scrollTracker = makeScrollTracker()
const rectStore = makeRectStore({ name, scrollTracker })
const modifier = makeModifiers(modifiers, { name, rectStore })
```

`makeModifiers` creates instances once:

```ts
const instances = modifiers.map((modifier) => modifier({ name, rectStore }))
```

The composed modifier calls only `instance.apply(...)` on the hot path and exposes a single cleanup that calls every optional `instance.dispose`.

Model construction should create atoms first, then the rect entry, then the model object.

Draggable shape:

```ts
const elementNode = atom(cache?.elementNode() ?? null, `${name}.draggable.${id}.elementNode`)
const activatorNode = atom(cache?.activatorNode() ?? null, `${name}.draggable.${id}.activatorNode`)
const node = computed(
  () => activatorNode() ?? elementNode() ?? null,
  `${name}.draggable.${id}.node`,
)
const disabled = reatomBoolean(false, `${name}.draggable.${id}.disabled`)

const rectEntry = rectStore.createEntry(elementNode, {
  id,
  name: `${name}.draggable.${id}.rect`,
  trackWhen: computed(() => !disabled(), `${name}.draggable.${id}.rect.trackWhen`),
})

const model = {
  id,
  node,
  elementNode,
  activatorNode,
  disabled,
  rect: rectEntry.rect,
}
```

Droppable shape:

```ts
const node = atom(cache?.node() ?? null, `${name}.droppable.${id}.node`)
const disabled = reatomBoolean(false, `${name}.droppable.${id}.disabled`)

const rectEntry = rectStore.createEntry(node, {
  id,
  name: `${name}.droppable.${id}.rect`,
  trackWhen: computed(() => !disabled(), `${name}.droppable.${id}.rect.trackWhen`),
})

const model = {
  id,
  node,
  disabled,
  rect: rectEntry.rect,
}
```

Overlay shape:

```ts
const node = atom<HTMLElement | null>(null, `${name}.overlay.node`)
const position = makePosition(`${name}.overlay.position`)
const rectEntry = rectStore.createEntry(node, {
  id: 'overlay',
  name: `${name}.overlay.rect`,
})

const overlay = {
  node,
  position,
  rect: rectEntry.rect,
}
```

Drag lifecycle:

```ts
pointer.set(event.position)
rectStore.startTracking()
updatePosition(model.rect(), null)
dragging.set(model)
```

Drag end and cancel call `rectStore.stopTracking()`.

Model dispose calls `rectEntry.dispose()`. `ReatomDnd` gets a public `dispose()` method. DnD teardown calls modifier cleanup, model entry cleanup for currently owned entries, `rectStore.dispose()`, and `scrollTracker.dispose()`.

The existing public model field `rect: RectState` is preserved for drag, drop, and overlay models.

## Expected Behavior

Container modifiers:

- Modifier instances are created once during DnD setup.
- Before drag, modifier container nodes are not measured.
- On tracking start, modifier-owned entries participate if their node exists.
- Modifier `apply` reads already-created rect atoms and never creates entries.
- On DnD teardown, modifier cleanup disposes modifier-owned entries.

Shared nodes:

- Two logical entries for the same node remain separate owners with separate `id`, `name`, `trackWhen`, and `dispose`.
- The resolved node should share one physical ResizeObserver subscription and one scroll registration while at least one logical entry needs tracking.
- Shared physical tracking is internal only. Callers do not get idempotent entry lookup or shared public handles.

Disabled droppables:

- If `trackWhen` is false when tracking starts, the entry does not subscribe.
- If a droppable becomes disabled during drag, the entry leaves live tracking.
- If it becomes enabled again during the same drag, the entry calls `refreshSync()` and rejoins tracking.
- Collision code still filters disabled models.

Resize:

- Resize updates only size via `contentRect`.
- It preserves position and recalculates `right/bottom`.
- Layout shifts without scroll require explicit `requestRefresh()` or `refreshSync()`.

Teardown:

- `dnd.dispose()` is idempotent.
- It disposes modifier instances, rect store tracking, scroll tracker listeners, and owned rect entries.
- Model-level `dispose()` remains valid for individual draggable and droppable owners.

## Trade-Offs And Future Risks

Creating separate logical entries repeats current ownership semantics and avoids option conflicts. The store still shares physical tracking by resolved node in v1, but it does not expose shared entries as a public or internal lookup API.

`startTracking()` is O(N) over known entries and performs one-shot measurement for participating nodes. This is acceptable for the first iteration but may become visible for hundreds or thousands of droppables. Future `makeLayoutQueue` should batch and prioritize measurements.

`ResizeObserver.contentRect` is not a viewport bounding rect. The first iteration uses it only for size updates. Elements with padding, border, transforms, or layout shifts may need explicit refresh requests or future box-model options.

Layout shifts during active dragging are a documented limitation in v1. The store does not use `MutationObserver`, slow rAF polling, or `IntersectionObserver` to detect position-only changes automatically.

Idempotent lookup is intentionally not exposed in this version. Creating entries belongs to setup code, not modifier hot paths.

## Implementation Notes

- Add `updateSize(width, height)` to `RectState`.
- Move local `makeResizeEffect` responsibility into `makeRectStore`.
- Replace the drag-start loop that calls `dropNode.getBoundingClientRect()` with `rectStore.startTracking()`.
- Implement `refreshSync()` and `requestRefresh()` separately even if v1 `requestRefresh()` delegates to `refreshSync()`.
- Do not add `rectStore.refresh()` until there is a concrete caller and scoped semantics.
- Add a refcounted physical node tracker inside `makeRectStore` so identical resolved nodes share ResizeObserver and scroll registrations.
- Move scroll delta targeting out of `model.ts` and into `makeScrollTracker`.
- Update `makeModifiers` to instantiate factories once and compose `instance.apply`.
- Keep `RectStoreEntry` as infrastructure. Public DnD models continue exposing `RectState`.
- Use Reatom `action` for commands that mutate rect atoms, tracking state, or teardown subscriptions. Avoid identity actions that only forward values into atoms.
- Use Reatom `named(...)` for internal modifier-owned tracing names where several entries of the same kind may be created.
- Use entry-level `effect` cleanup rather than `withChangeHook` as the main mechanism for dynamic `node` and `trackWhen` tracking.
- Preserve Reatom context with `wrap(...)` or `onEvent` for DOM, ResizeObserver, and rAF callbacks that touch rect atoms/actions.

## Non-Goals

- Do not implement `makeLayoutQueue` in the first iteration.
- Do not guarantee automatic detection of every layout position shift.
- Do not implement read-time scroll-offset composition in the first iteration.
- Do not implement spatial indexing or viewport culling in the first iteration.
- Do not change strategies or collision result types.
- Do not expose idempotent hot-path rect registration from modifiers.
