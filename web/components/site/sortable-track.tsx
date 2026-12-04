"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { useId, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export function TrackSort({ ids, titles, move, children }: {
  ids: string[];
  titles: string[];
  move: (from: number, to: number) => void;
  children: ReactNode;
}) {
  const id = useId();
  const orderAtStart = useRef<string[]>([]);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${titles[ids.indexOf(String(active.id))]}.`,
          onDragOver: ({ over }) => over ? `Position ${ids.indexOf(String(over.id)) + 1} of ${ids.length}.` : undefined,
          onDragEnd: ({ over }) => over ? `Dropped at position ${ids.indexOf(String(over.id)) + 1}.` : "Reorder cancelled.",
          onDragCancel: () => "Reorder cancelled.",
        },
      }}
      onDragStart={() => { orderAtStart.current = ids; }}
      onDragEnd={({ active, over }) => {
        const initial = orderAtStart.current;
        if (initial.length !== ids.length || initial.some((item, index) => item !== ids[index])) return;
        if (!over || over.id === active.id) return;
        const from = ids.indexOf(String(active.id));
        const to = ids.indexOf(String(over.id));
        if (from >= 0 && to >= 0) move(from, to);
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

const CONTROL =
  "focus-ring grid size-8 shrink-0 place-items-center rounded-lg text-ink2 hover:bg-white/10 aria-disabled:opacity-25";

export function SortableTrack({ id, title, index, count, move, children, as: Row = "div",
  disabled = false, className }: {
  id: string;
  title: string;
  index: number;
  count: number;
  move: (from: number, to: number) => void;
  children: ReactNode;
  as?: "div" | "li";
  disabled?: boolean;
  className?: string;
}) {
  const enabled = !disabled && count > 1;
  const canMoveUp = enabled && index > 0;
  const canMoveDown = enabled && index < count - 1;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id, disabled: !enabled });

  return (
    <Row
      ref={setNodeRef}
      role={Row === "div" ? "listitem" : undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("relative flex items-center gap-1", isDragging && "z-10 rounded-xl bg-elev shadow-lg", className)}
    >
      {children}
      {count > 1 && (
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-disabled={!enabled}
            className={cn(CONTROL, "touch-none cursor-grab active:cursor-grabbing")}
            aria-label={`Reorder ${title}`}
          >
            <GripVertical className="size-4" aria-hidden />
          </button>
          <button type="button" className={CONTROL} aria-disabled={!canMoveUp}
            aria-label={`Move ${title} up`} onClick={() => canMoveUp && move(index, index - 1)}>
            <ChevronUp className="size-4" aria-hidden />
          </button>
          <button type="button" className={CONTROL} aria-disabled={!canMoveDown}
            aria-label={`Move ${title} down`} onClick={() => canMoveDown && move(index, index + 1)}>
            <ChevronDown className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </Row>
  );
}
