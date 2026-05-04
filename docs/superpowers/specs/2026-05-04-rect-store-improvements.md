# Rect Store Improvement Backlog

Date: 2026-05-04

Этот список фиксирует направления развития `makeRectStore`, `makeScrollTracker` и будущего `makeLayoutQueue`, если текущий дизайн станет долгоживущей основой библиотеки.

## Производительность

- [ ] Спроектировать `makeLayoutQueue`, который обслуживает `entry.requestRefresh()` и batch layout measurements вместо синхронных массовых reads.
- [ ] Решить, должен ли `startTracking()` остаться полностью sync через `refreshSync()` или перейти на async старт с ожиданием queue flush.
- [ ] Добавить lazy measuring, чтобы измерять только rect entries, реально нужные текущему drag flow.
- [ ] Добавить measuring strategies, например `beforeDragging`, `whileDragging`, `manual`, `always`.
- [ ] Исследовать spatial indexing или viewport filtering для больших наборов droppables.
- [ ] Исследовать read-time scroll-offset composition вместо write-time `rect.updateWithOffset(...)` для больших scroll containers.
- [ ] Рассмотреть более глубокий shared rect cache поверх v1 physical node tracking, если отдельные logical rect atoms окажутся дорогими.
- [ ] Добавить explicit invalidation API для layout shifts без scroll, например `entry.invalidate()` или `rectStore.invalidate(entry)`.
- [ ] Добавить dev diagnostics для stale rect scenarios, чтобы проще находить неверные collision offsets.

## Масштабируемость

- [ ] Обновлять scroll parent registrations при смене node.
- [ ] Добавить ручной `recomputeScrollParents()` для случаев, когда DOM hierarchy изменилась без смены node.
- [ ] Документировать ограничения первой версии для динамических scroll parent hierarchies.
- [ ] Оптимизировать collision strategies, которые сейчас потенциально остаются O(N) по droppables.
- [ ] Добавить candidate provider для collision strategies, чтобы strategy могла запрашивать ближайшие droppables вместо полного списка.
- [ ] Исследовать grouping, uniform grid или R-tree для droppables, чтобы ограничивать candidate set перед collision strategy.
- [ ] Добавить viewport-aware filtering для больших досок, canvas и virtualized layouts.
- [ ] Добавить `IntersectionObserver`-gate как `tracking && trackWhen && visible`, чтобы invisible entries не подключали live tracking.
- [ ] Исследовать один registry-level effect вместо per-entry effects, если тысячи entries начнут заметно давить на память.
- [ ] Проработать lifecycle helpers для modifiers, которые создают disposable resources.
- [ ] Добавить dev warning для modifier instances, которые создали entries, но не вернули `dispose`.

## Удобство Использования

- [ ] Написать документацию о том, когда rect может стать stale.
- [ ] Добавить примеры для `requestRefresh()` / `refreshSync()` после CSS class changes, font load, container reflow и manual layout changes.
- [ ] Описать box model trade-offs `contentRect` относительно padding, border, transforms и zoom.
- [ ] Добавить явную measuring policy: `content-box`, `border-box`, `bounding-client-rect`, `custom measure`.
- [ ] Улучшить типы и примеры для custom modifier factories and instances.
- [ ] Добавить helper для простого создания disposable modifiers.
- [ ] Добавить debug API вроде `rectStore.inspect()` для просмотра entries, tracking state и scroll parent registrations.

## Долгосрочный Вывод

- [ ] Сохранить v1 как простой internal layout layer с materialized `RectState`, sync drag-start measuring и write-time scroll deltas.
- [ ] Развивать `makeLayoutQueue` как главный следующий слой производительности.
- [ ] Развивать shared logical entries только как явный opt-in, если v1 physical node tracking окажется недостаточным.
- [ ] Улучшить invalidation and debug APIs до того, как библиотека начнет использоваться в сложных dynamic layouts.
- [ ] Проработать spatial filtering до поддержки очень больших drag-and-drop surfaces.
- [ ] Усилить lifecycle ergonomics, чтобы custom modifiers не протекали из-за забытого cleanup.
