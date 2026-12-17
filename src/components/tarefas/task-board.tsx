"use client";

import { startTransition, useOptimistic, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  closestCorners,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { toast } from "sonner";
import { deleteTask, moveTask } from "@/actions/tasks";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-button";
import { TaskCard, TaskCardOverlay } from "@/components/tarefas/task-card";
import { TaskDialog } from "@/components/tarefas/task-dialog";
import { Badge } from "@/components/ui/badge";
import {
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  positionBetween,
  type TaskItem,
  type TaskStatus,
} from "@/lib/tasks";
import { cn } from "@/lib/utils";

type Move = { id: string; status: TaskStatus; position: number };

const STATUS_DOT: Record<TaskStatus, string> = {
  A_FAZER: "bg-zinc-400",
  FAZENDO: "bg-blue-500",
  FEITO: "bg-emerald-500",
};

function isStatus(id: UniqueIdentifier): id is TaskStatus {
  return (TASK_STATUSES as readonly UniqueIdentifier[]).includes(id);
}

function applyMove(tasks: TaskItem[], { id, status, position }: Move) {
  return tasks
    .map((t) => (t.id === id ? { ...t, status, position } : t))
    .sort((a, b) => a.position - b.position);
}

// A coluna é a que está sob o ponteiro (no teclado, sob o centro do card);
// dentro dela vale o card mais próximo.
const collisionDetection: CollisionDetection = (args) => {
  const { left, top, width, height } = args.collisionRect;
  const pointerCoordinates = args.pointerCoordinates ?? {
    x: left + width / 2,
    y: top + height / 2,
  };
  const column = pointerWithin({ ...args, pointerCoordinates }).find((c) =>
    isStatus(c.id),
  );
  if (!column) return closestCorners(args);
  const cards = args.droppableContainers.filter(
    (c) => c.data.current?.sortable?.containerId === column.id,
  );
  return cards.length > 0
    ? closestCenter({ ...args, droppableContainers: cards })
    : [column];
};

// Esquerda/direita vão para a coluna vizinha. O getter padrão escolheria a
// própria coluna, cuja borda também fica à esquerda do card.
const keyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  const step =
    event.code === "ArrowLeft" ? -1 : event.code === "ArrowRight" ? 1 : 0;
  if (step === 0) return sortableKeyboardCoordinates(event, args);

  event.preventDefault();
  const { active, collisionRect, droppableRects } = args.context;
  const current = active?.data.current?.sortable?.containerId;
  const target = TASK_STATUSES[TASK_STATUSES.indexOf(current) + step];
  const rect = target && droppableRects.get(target);
  if (!rect || !collisionRect) return;
  return {
    x: rect.left + (rect.width - collisionRect.width) / 2,
    y: args.currentCoordinates.y,
  };
};

function TaskColumn({
  status,
  tasks,
  dragging,
  footer,
  children,
}: {
  status: TaskStatus;
  tasks: TaskItem[];
  dragging: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id: status });

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={`coluna-${status}`}
      data-status={status}
      className={cn(
        "flex min-h-64 w-[82vw] max-w-sm shrink-0 snap-center flex-col rounded-xl bg-muted/60 p-3 ring-1 ring-foreground/5 md:w-auto md:max-w-none",
        dragging && "ring-primary/30",
      )}
    >
      <div className="mb-3 flex items-center gap-2 px-1">
        <span className={cn("h-2 w-2 rounded-full", STATUS_DOT[status])} />
        <h2 id={`coluna-${status}`} className="text-sm font-semibold">
          {TASK_STATUS_LABELS[status]}
        </h2>
        <Badge variant="secondary" className="ml-auto">
          {tasks.length}
        </Badge>
      </div>
      <SortableContext
        id={status}
        items={tasks}
        strategy={verticalListSortingStrategy}
      >
        <ul className="flex flex-1 flex-col gap-2">{children}</ul>
      </SortableContext>
      {tasks.length === 0 && (
        <p className="pointer-events-none flex-1 text-center text-xs text-muted-foreground">
          Nenhuma tarefa aqui.
        </p>
      )}
      {footer && <div className="mt-3 text-center text-xs">{footer}</div>}
    </section>
  );
}

export function TaskBoard({
  tasks: savedTasks,
  today,
  doneFooter,
}: {
  tasks: TaskItem[];
  today: string; // yyyy-MM-dd
  doneFooter?: React.ReactNode;
}) {
  const [optimisticTasks, addMove] = useOptimistic(savedTasks, applyMove);
  // Durante o arraste, a lista com o card já encaixado na coluna sob o ponteiro
  const [preview, setPreview] = useState<TaskItem[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ task?: TaskItem; open: boolean }>({
    open: false,
  });
  const [deleting, setDeleting] = useState<{ task?: TaskItem; open: boolean }>({
    open: false,
  });

  const tasks = preview ?? optimisticTasks;
  const activeTask = tasks.find((t) => t.id === activeId);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // Segurar para arrastar: um toque rápido continua rolando a página
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: keyboardCoordinates,
    }),
  );

  function saveMove(move: Move) {
    startTransition(async () => {
      addMove(move);
      try {
        const result = await moveTask(move.id, move.status, move.position);
        if (!result.ok) toast.error(result.error);
      } catch (error) {
        unstable_rethrow(error);
        toast.error("Não foi possível mover a tarefa. Tente novamente.");
      }
    });
  }

  function moveToColumn(task: TaskItem, status: TaskStatus) {
    const column = optimisticTasks.filter((t) => t.status === status);
    // Concluídas entram no topo (mais recentes primeiro); as demais, no fim
    const position =
      status === "FEITO"
        ? positionBetween(undefined, column[0]?.position)
        : positionBetween(column.at(-1)?.position, undefined);
    saveMove({ id: task.id, status, position });
  }

  function statusOf(id: UniqueIdentifier): TaskStatus | undefined {
    return isStatus(id) ? id : tasks.find((t) => t.id === id)?.status;
  }

  function endDrag() {
    setActiveId(null);
    setPreview(null);
  }

  function handleDragOver({ active, over }: DragOverEvent) {
    const status = over && statusOf(over.id);
    const task = tasks.find((t) => t.id === active.id);
    if (!over || !status || !task || task.status === status) return;

    const rest = tasks.filter((t) => t.id !== task.id);
    let index = rest.length;
    if (!isStatus(over.id)) {
      const activeTop = active.rect.current.translated?.top ?? 0;
      const below = activeTop > over.rect.top + over.rect.height / 2;
      index = rest.findIndex((t) => t.id === over.id) + (below ? 1 : 0);
    }
    setPreview([
      ...rest.slice(0, index),
      { ...task, status },
      ...rest.slice(index),
    ]);
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    const task = tasks.find((t) => t.id === active.id);
    endDrag();
    if (!over || !task) return;

    let column = tasks.filter((t) => t.status === task.status);
    const from = column.findIndex((t) => t.id === task.id);
    const to = column.findIndex((t) => t.id === over.id);
    if (to !== -1) column = arrayMove(column, from, to);

    const before = optimisticTasks.filter((t) => t.status === task.status);
    const index = column.findIndex((t) => t.id === task.id);
    if (before[index]?.id === task.id && before.length === column.length) {
      return; // solto no mesmo lugar
    }
    saveMove({
      id: task.id,
      status: task.status,
      position: positionBetween(
        column[index - 1]?.position,
        column[index + 1]?.position,
      ),
    });
  }

  function describe(id: UniqueIdentifier) {
    return `"${tasks.find((t) => t.id === id)?.title ?? ""}"`;
  }
  function describeTarget(id: UniqueIdentifier | undefined) {
    const status = id && statusOf(id);
    return status ? `na coluna ${TASK_STATUS_LABELS[status]}` : "fora do quadro";
  }
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Tarefa ${describe(active.id)} selecionada.`,
    onDragOver: ({ active, over }) =>
      `Tarefa ${describe(active.id)} ${describeTarget(over?.id)}.`,
    onDragEnd: ({ active, over }) =>
      `Tarefa ${describe(active.id)} solta ${describeTarget(over?.id)}.`,
    onDragCancel: ({ active }) =>
      `Movimentação da tarefa ${describe(active.id)} cancelada.`,
  };

  return (
    <>
      <DndContext
        id="quadro-tarefas"
        sensors={sensors}
        collisionDetection={collisionDetection}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              "Pressione espaço para pegar a tarefa, use as setas para movê-la, espaço para soltar ou Esc para cancelar.",
          },
        }}
        onDragStart={({ active }) => {
          setActiveId(String(active.id));
          setPreview(optimisticTasks);
        }}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={endDrag}
      >
        <div
          className={cn(
            "-mx-4 flex items-stretch gap-3 overflow-x-auto px-4 py-1 md:mx-0 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0",
            // O snap brigaria com a rolagem automática durante o arraste
            !activeId && "snap-x snap-mandatory",
          )}
        >
          {TASK_STATUSES.map((status) => {
            const columnTasks = tasks.filter((t) => t.status === status);
            return (
              <TaskColumn
                key={status}
                status={status}
                tasks={columnTasks}
                dragging={activeTask?.status === status}
                footer={status === "FEITO" ? doneFooter : undefined}
              >
                {columnTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    today={today}
                    onMove={(target) => moveToColumn(task, target)}
                    onEdit={() => setEditing({ task, open: true })}
                    onDelete={() => setDeleting({ task, open: true })}
                  />
                ))}
              </TaskColumn>
            );
          })}
        </div>
        <DragOverlay>
          {activeTask && <TaskCardOverlay task={activeTask} today={today} />}
        </DragOverlay>
      </DndContext>

      <TaskDialog
        task={editing.task}
        open={editing.open}
        onOpenChange={(open) => setEditing((s) => ({ ...s, open }))}
      />
      <ConfirmDeleteDialog
        open={deleting.open}
        onOpenChange={(open) => setDeleting((s) => ({ ...s, open }))}
        title="Excluir tarefa"
        description={`Tem certeza que deseja excluir a tarefa "${deleting.task?.title ?? ""}"?`}
        action={() => deleteTask(deleting.task!.id)}
        successMessage="Tarefa excluída."
      />
    </>
  );
}
