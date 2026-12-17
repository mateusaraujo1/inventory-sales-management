"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ActionResult, actionError, actionOk } from "@/lib/action-result";
import {
  SERVICE_PRIORITIES,
  SERVICE_STATUSES,
  countsAsRevenue,
  type ServiceStatus,
} from "@/lib/services";

const statusSchema = z.enum(SERVICE_STATUSES, "Status inválido.");

const serviceSchema = z.object({
  date: z.iso.date("Informe a data de entrada."),
  title: z.string().trim().min(1, "Informe o nome do serviço.").max(120),
  description: z.string().trim().max(500).optional(),
  customerId: z.string().optional(),
  equipment: z.string().trim().max(120).optional(),
  reportedIssue: z.string().trim().max(500).optional(),
  accessories: z.string().trim().max(200).optional(),
  price: z
    .number({ message: "Valor cobrado inválido." })
    .nonnegative("O valor cobrado não pode ser negativo."),
  cost: z
    .number({ message: "Custo inválido." })
    .nonnegative("O custo não pode ser negativo.")
    .default(0),
  status: statusSchema,
  priority: z.enum(SERVICE_PRIORITIES, "Prioridade inválida."),
  dueDate: z
    .union([z.literal(""), z.iso.date()], "Previsão de entrega inválida.")
    .optional(),
});

export type ServiceInput = z.infer<typeof serviceSchema>;

const SERVICE_NOT_FOUND =
  "Ordem de serviço não encontrada. Ela pode ter sido excluída.";

function toData(data: ServiceInput) {
  return {
    date: new Date(data.date),
    title: data.title,
    description: data.description || null,
    customerId: data.customerId || null,
    equipment: data.equipment || null,
    reportedIssue: data.reportedIssue || null,
    accessories: data.accessories || null,
    price: data.price,
    cost: data.cost,
    status: data.status,
    priority: data.priority,
    dueDate: data.dueDate ? new Date(data.dueDate) : null,
  };
}

// Concluído -> Entregue mantém a data original; reabrir ou cancelar limpa.
function nextClosedAt(
  current: { status: ServiceStatus; closedAt: Date | null },
  next: ServiceStatus,
): Date | null {
  if (!countsAsRevenue(next)) return null;
  return countsAsRevenue(current.status) ? current.closedAt : new Date();
}

function revalidateServices(id?: string) {
  revalidatePath("/servicos");
  if (id) revalidatePath(`/servicos/${id}`);
  revalidatePath("/");
}

export async function createService(input: ServiceInput): Promise<ActionResult> {
  await requireUser();
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  await prisma.service.create({
    data: {
      ...toData(parsed.data),
      closedAt: countsAsRevenue(parsed.data.status) ? new Date() : null,
    },
  });
  revalidateServices();
  return actionOk;
}

export async function updateService(
  input: ServiceInput & { id: string },
): Promise<ActionResult> {
  await requireUser();
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  const current = await prisma.service.findUnique({
    where: { id: input.id },
    select: { status: true, closedAt: true },
  });
  if (!current) return actionError(SERVICE_NOT_FOUND);

  await prisma.service.update({
    where: { id: input.id },
    data: {
      ...toData(parsed.data),
      closedAt: nextClosedAt(current, parsed.data.status),
    },
  });
  revalidateServices(input.id);
  return actionOk;
}

/** Troca rápida de status pelo badge, sem abrir o formulário. */
export async function updateServiceStatus(
  id: string,
  status: ServiceStatus,
): Promise<ActionResult> {
  await requireUser();
  const parsed = statusSchema.safeParse(status);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  const current = await prisma.service.findUnique({
    where: { id },
    select: { status: true, closedAt: true },
  });
  if (!current) return actionError(SERVICE_NOT_FOUND);

  await prisma.service.update({
    where: { id },
    data: {
      status: parsed.data,
      closedAt: nextClosedAt(current, parsed.data),
    },
  });
  revalidateServices(id);
  return actionOk;
}

export async function deleteService(id: string): Promise<ActionResult> {
  await requireUser();
  await prisma.service.delete({ where: { id } });
  revalidateServices();
  return actionOk;
}
