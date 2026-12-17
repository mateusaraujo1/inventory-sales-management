"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowRight,
  CalendarDays,
  EllipsisVertical,
  GripVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import { TaskPriorityBadge } from "@/components/tarefas/task-priority-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate } from "@/lib/format";
import {
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  isTaskOverdue,
  type TaskItem,
  type TaskStatus,
} from "@/lib/tasks";
import { cn } from "@/lib/utils";

const cardClass =
  "rounded-lg bg-card p-3 text-sm text-card-foreground shadow-xs ring-1 ring-foreground/10";

function TaskDetails({ task, today }: { task: TaskItem; today: string }) {
  const overdue = isTaskOverdue(task, today);

  return (
    <>
      {task.description && (
        <p className="mt-1 line-clamp-2 text-xs break-words text-muted-foreground">
          {task.description}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <TaskPriorityBadge priority={task.priority} />
        {task.dueDate && (
          <span
            className={cn(
              "flex items-center gap-1 text-xs",
              overdue
                ? "font-medium text-destructive"
                : "text-muted-foreground",
            )}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            {formatDate(task.dueDate)}
            {overdue && " · Vencida"}
          </span>
        )}
      </div>
    </>
  );
}

/** Cópia visual do card que acompanha o ponteiro durante o arraste. */
export function TaskCardOverlay({
  task,
  today,
}: {
  task: TaskItem;
  today: string;
}) {
  return (
    <div className={cn(cardClass, "cursor-grabbing shadow-lg")}>
      <p className="pr-14 pl-6 font-medium break-words">{task.title}</p>
      <TaskDetails task={task} today={today} />
    </div>
  );
}

export function TaskCard({
  task,
  today,
  onMove,
  onEdit,
  onDelete,
}: {
  task: TaskItem;
  today: string;
  onMove: (status: TaskStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  return (
    // Mouse/toque arrastam pelo card inteiro; o teclado, só pela alça
    // (setActivatorNodeRef), para Enter/Espaço funcionarem nos outros botões.
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        cardClass,
        "cursor-grab touch-manipulation select-none [-webkit-touch-callout:none]",
        isTaskOverdue(task, today) && "ring-destructive/50",
        isDragging && "opacity-40",
      )}
      data-task-id={task.id}
      {...listeners}
    >
      <div className="flex items-start gap-1">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          aria-label={`Arrastar "${task.title}"`}
          className="-ml-1 cursor-grab rounded-sm py-0.5 text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onEdit}
          className="min-w-0 flex-1 cursor-[inherit] rounded-sm text-left font-medium break-words outline-none select-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {task.title}
        </button>
        {/* Eventos do popup (portal) também borbulham até o card no React */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="-mt-1 -mr-1"
                  aria-label={`Ações de "${task.title}"`}
                />
              }
            >
              <EllipsisVertical className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-40">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Mover para…</DropdownMenuLabel>
                {TASK_STATUSES.filter((s) => s !== task.status).map(
                  (status) => (
                    <DropdownMenuItem
                      key={status}
                      onClick={() => onMove(status)}
                    >
                      <ArrowRight />
                      {TASK_STATUS_LABELS[status]}
                    </DropdownMenuItem>
                  ),
                )}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onEdit}>
                <Pencil />
                Editar
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onClick={onDelete}>
                <Trash2 />
                Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <TaskDetails task={task} today={today} />
    </li>
  );
}
