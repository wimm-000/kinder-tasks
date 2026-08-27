import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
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
import { GripVertical } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useFetcher } from "react-router";

import { FormMessage } from "~/components/feedback/form-message";
import { Button } from "~/components/ui/button";
import { TextField } from "~/components/ui/text-field";
import { formatMoney } from "~/domain/money/money";
import { t } from "~/lib/i18n";

interface TaskListItem {
  id: string;
  title: string;
  type: string;
  rewardCents: number;
  sortOrder: number;
}

interface ReorderResult {
  taskIds?: string[];
  error?: string;
}

function SortableTaskCard({
  familyId,
  task,
  disabled,
}: {
  familyId: string;
  task: TaskListItem;
  disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled,
  });

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`relative rounded-3xl border bg-card/80 p-6 ${
        isDragging ? "z-10 opacity-70 shadow-xl" : ""
      }`}
    >
      <Button
        type="button"
        variant="ghost"
        className="absolute right-3 top-3 size-11 touch-none px-0"
        disabled={disabled}
        aria-label={`${t("tasks.order.handle")}: ${task.title}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-5" />
      </Button>
      <p className="pr-10 text-sm font-bold uppercase tracking-wider text-secondary">{task.type}</p>
      <h2 className="mt-3 pr-10 font-display text-2xl font-semibold">{task.title}</h2>
      <p className="mt-4 font-bold">{formatMoney(task.rewardCents)}</p>
      <Button className="mt-5" variant="outline" asChild>
        <Link to={`/app/${familyId}/tasks/${task.id}/edit`}>{t("tasks.form.edit")}</Link>
      </Button>
    </article>
  );
}

export function SortableTaskList({ familyId, tasks }: { familyId: string; tasks: TaskListItem[] }) {
  const fetcher = useFetcher<ReorderResult>();
  const [filter, setFilter] = useState("");
  const [orderedTasks, setOrderedTasks] = useState(tasks);
  const previousTasks = useRef<TaskListItem[] | null>(null);
  const saveInFlight = useRef(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => setOrderedTasks(tasks), [tasks]);

  useEffect(() => {
    if (fetcher.state !== "idle" || !saveInFlight.current || !fetcher.data) return;
    if (fetcher.data.error && previousTasks.current) {
      setOrderedTasks(previousTasks.current);
    } else if (fetcher.data.taskIds) {
      const tasksById = new Map(orderedTasks.map((task) => [task.id, task]));
      setOrderedTasks(
        fetcher.data.taskIds.flatMap((taskId) => {
          const task = tasksById.get(taskId);
          return task ? [task] : [];
        }),
      );
    }
    previousTasks.current = null;
    saveInFlight.current = false;
  }, [fetcher.data, fetcher.state, orderedTasks]);

  const normalizedFilter = filter.trim().toLocaleLowerCase("es");
  const visibleTasks = normalizedFilter
    ? orderedTasks.filter((task) => task.title.toLocaleLowerCase("es").includes(normalizedFilter))
    : orderedTasks;
  const sortingDisabled = Boolean(normalizedFilter) || fetcher.state !== "idle";

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (sortingDisabled || !over || active.id === over.id) return;
    const oldIndex = orderedTasks.findIndex((task) => task.id === active.id);
    const newIndex = orderedTasks.findIndex((task) => task.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const nextTasks = arrayMove(orderedTasks, oldIndex, newIndex);
    previousTasks.current = orderedTasks;
    saveInFlight.current = true;
    setOrderedTasks(nextTasks);
    void fetcher.submit(
      { intent: "reorder", taskIds: JSON.stringify(nextTasks.map((task) => task.id)) },
      { method: "post" },
    );
  }

  return (
    <section className="mt-6" aria-labelledby="task-list-filter">
      {orderedTasks.length ? (
        <div className="max-w-xl">
          <TextField
            id="task-list-filter"
            type="search"
            label={t("tasks.filter.label")}
            placeholder={t("tasks.filter.placeholder")}
            value={filter}
            onChange={(event) => setFilter(event.currentTarget.value)}
            hint={normalizedFilter ? t("tasks.filter.reorderHint") : undefined}
          />
        </div>
      ) : null}

      <div className="mt-4" aria-live="polite">
        {fetcher.data?.error ? <FormMessage message={fetcher.data.error} /> : null}
        {fetcher.state !== "idle" ? (
          <p className="text-sm font-semibold text-muted-foreground">{t("tasks.order.saving")}</p>
        ) : null}
        {fetcher.state === "idle" && fetcher.data?.taskIds ? (
          <p className="text-sm font-semibold text-muted-foreground">{t("tasks.order.saved")}</p>
        ) : null}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
        accessibility={{
          screenReaderInstructions: {
            draggable: t("tasks.order.instructions"),
          },
        }}
      >
        <SortableContext items={visibleTasks.map((task) => task.id)} strategy={rectSortingStrategy}>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {visibleTasks.map((task) => (
              <SortableTaskCard
                key={task.id}
                familyId={familyId}
                task={task}
                disabled={sortingDisabled}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {!orderedTasks.length ? (
        <p className="rounded-3xl border bg-card p-6">{t("tasks.empty")}</p>
      ) : null}
      {orderedTasks.length && !visibleTasks.length ? (
        <p className="mt-4 rounded-3xl border bg-card p-6">{t("tasks.filter.empty")}</p>
      ) : null}
    </section>
  );
}
