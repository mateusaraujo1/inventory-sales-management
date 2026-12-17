"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ActionResult, actionError, actionOk } from "@/lib/action-result";
import { POSITION_STEP, TASK_PRIORITIES, TASK_STATUSES } from "@/lib/tasks";

const taskSchema = z.object({
  title: z.string().trim().min(1, "Informe o título da tarefa.").max(120),
  description: z.string().trim().max(1000).optional(),
  priority: z.enum(TASK_PRIORITIES, "Prioridade inválida."),
  dueDate: z
    .union([z.literal(""), z.iso.date()], "Data limite inválida.")
    .optional(),
});

const moveSchema = z.object({
  id: z.string().min(1),
  status: z.enum(TASK_STATUSES),
  position: z.number(),
});

export type TaskInput = z.infer<typeof taskSchema>;

const TASK_NOT_FOUND = "Tarefa não encontrada. Ela pode ter sido excluída.";

// Vizinhos mais próximos que isso fazem a coluna ser renumerada, bem antes
// de a precisão do Float acabar.
const MIN_POSITION_GAP = 1e-6;

function toData(data: TaskInput) {
  return {
    title: data.title,
    description: data.description || null,
    priority: data.priority,
    dueDate: data.dueDate ? new Date(data.dueDate) : null,
  };
}

function revalidateTasks() {
  revalidatePath("/tarefas");
  revalidatePath("/");
}

export async function createTask(input: TaskInput): Promise<ActionResult> {
  await requireUser();
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  const last = await prisma.task.aggregate({
    where: { status: "A_FAZER" },
    _max: { position: true },
  });
  await prisma.task.create({
    data: {
      ...toData(parsed.data),
      position: (last._max.position ?? 0) + POSITION_STEP,
    },
  });
  revalidateTasks();
  return actionOk;
}

export async function updateTask(
  input: TaskInput & { id: string },
): Promise<ActionResult> {
  await requireUser();
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  const { count } = await prisma.task.updateMany({
    where: { id: input.id },
    data: toData(parsed.data),
  });
  revalidateTasks();
  return count > 0 ? actionOk : actionError(TASK_NOT_FOUND);
}

export async function deleteTask(id: string): Promise<ActionResult> {
  await requireUser();
  // Excluir algo já excluído (ex.: em outra aba) não é erro
  await prisma.task.deleteMany({ where: { id } });
  revalidateTasks();
  return actionOk;
}

/** Muda a coluna e/ou a ordem da tarefa. */
export async function moveTask(
  id: string,
  status: (typeof TASK_STATUSES)[number],
  position: number,
): Promise<ActionResult> {
  await requireUser();
  const parsed = moveSchema.safeParse({ id, status, position });
  if (!parsed.success) return actionError("Movimentação inválida.");
  const target = parsed.data;

  const moved = await prisma.$transaction(async (tx) => {
    const task = await tx.task.findUnique({ where: { id: target.id } });
    if (!task) return false;

    await tx.task.update({
      where: { id: task.id },
      data: {
        status: target.status,
        position: target.position,
        // Reordenar dentro de "Feito" preserva a data de conclusão original
        completedAt:
          target.status === "FEITO" ? (task.completedAt ?? new Date()) : null,
      },
    });

    const tooClose = await tx.task.count({
      where: {
        id: { not: task.id },
        status: target.status,
        position: {
          gt: target.position - MIN_POSITION_GAP,
          lt: target.position + MIN_POSITION_GAP,
        },
      },
    });
    if (tooClose > 0) {
      const column = await tx.task.findMany({
        where: { status: target.status },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true },
      });
      for (const [index, item] of column.entries()) {
        await tx.task.update({
          where: { id: item.id },
          data: { position: (index + 1) * POSITION_STEP },
        });
      }
    }
    return true;
  });

  revalidateTasks();
  return moved ? actionOk : actionError(TASK_NOT_FOUND);
}
