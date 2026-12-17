export const TASK_STATUSES = ["A_FAZER", "FAZENDO", "FEITO"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  A_FAZER: "A fazer",
  FAZENDO: "Fazendo",
  FEITO: "Feito",
};

export const TASK_PRIORITIES = ["BAIXA", "MEDIA", "ALTA"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  BAIXA: "Baixa",
  MEDIA: "Média",
  ALTA: "Alta",
};

/** Dias em que uma tarefa concluída continua visível na coluna "Feito". */
export const DONE_VISIBLE_DAYS = 30;

export type TaskItem = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null; // yyyy-MM-dd
  position: number;
};

/** Distância padrão entre tarefas vizinhas na coluna. */
export const POSITION_STEP = 1024;

/** Posição fracionária entre dois vizinhos (undefined = ponta da coluna). */
export function positionBetween(prev?: number, next?: number): number {
  if (prev !== undefined && next !== undefined) return (prev + next) / 2;
  if (prev !== undefined) return prev + POSITION_STEP;
  if (next !== undefined) return next - POSITION_STEP;
  return POSITION_STEP;
}

/** `today` e `dueDate` em yyyy-MM-dd, que ordena como texto. */
export function isTaskOverdue(
  task: Pick<TaskItem, "status" | "dueDate">,
  today: string,
): boolean {
  return (
    task.status !== "FEITO" && task.dueDate !== null && task.dueDate < today
  );
}
