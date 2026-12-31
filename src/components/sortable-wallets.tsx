"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useOptimistic, useState, useTransition } from "react";
import { reorderWallets } from "@/lib/actions";

type Item = { id: string; name: string; card: React.ReactNode };

const INSTRUCTIONS =
  "اضغط مسافة عشان تمسك المحفظة، وحركها بالأسهم، واضغط مسافة تاني عشان تسيبها، أو Escape عشان تلغي.";

/** Grid of wallet cards the user can reorder by mouse, touch or keyboard. */
export function SortableWallets({ items }: { items: Item[] }) {
  const [order, setOrder] = useOptimistic(items.map((item) => item.id));
  const [, startTransition] = useTransition();
  const [error, setError] = useState("");
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const byId = new Map(items.map((item) => [item.id, item]));
  const sorted = order.flatMap((id) => byId.get(id) ?? []);

  const nameOf = (id: string | number) => byId.get(String(id))?.name ?? "";
  const placeOf = (id: string | number) => `${order.indexOf(String(id)) + 1} من ${order.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `مسكت ${nameOf(active.id)}. مكانها ${placeOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} بقت في مكان ${placeOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `سبت ${nameOf(active.id)} في مكان ${placeOf(over.id)}.` : undefined,
    onDragCancel: ({ active }) => `رجعت ${nameOf(active.id)} لمكانها.`,
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(
      order,
      order.indexOf(String(active.id)),
      order.indexOf(String(over.id)),
    );
    startTransition(async () => {
      setOrder(next);
      setError("");
      try {
        const result = await reorderWallets(next);
        if (!result.ok) setError(result.error);
      } catch {
        setError("الترتيب ما اتحفظش. اتأكد من الإنترنت وجرب تاني.");
      }
    });
  };

  return (
    <div>
      {error && (
        <p role="alert" className="mb-3 font-medium text-danger">
          {error}
        </p>
      )}
      <DndContext
        id="wallets"
        sensors={sensors}
        collisionDetection={closestCenter}
        accessibility={{
          announcements,
          screenReaderInstructions: { draggable: INSTRUCTIONS },
        }}
        onDragEnd={onDragEnd}
      >
        <SortableContext items={order} strategy={rectSortingStrategy}>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {sorted.map((item) => (
              <SortableCard key={item.id} item={item} movable={sorted.length > 1} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function SortableCard({ item, movable }: { item: Item; movable: boolean }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`relative grid ${isDragging ? "z-20 rounded-md shadow-2xl" : ""}`}
    >
      {item.card}
      {movable && (
        // Only the handle drags, so the page still scrolls when a card is swiped on a phone
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-roledescription="قابل للترتيب"
          aria-label={`غير مكان ${item.name}`}
          className={`absolute left-2 top-2 grid size-11 touch-none place-items-center rounded-lg text-white outline-white hover:bg-white/15 ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
        >
          <svg viewBox="0 0 24 24" aria-hidden className="size-6" fill="currentColor">
            {[6, 12, 18].flatMap((y) =>
              [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" />),
            )}
          </svg>
        </button>
      )}
    </li>
  );
}
