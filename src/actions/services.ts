"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ActionResult, actionError, actionOk } from "@/lib/action-result";

const serviceSchema = z.object({
  date: z.string().min(1, "Informe a data do serviço."),
  title: z.string().trim().min(1, "Informe o nome do serviço.").max(120),
  description: z.string().trim().max(500).optional(),
  customerId: z.string().optional(),
  equipment: z.string().trim().max(120).optional(),
  price: z
    .number({ message: "Valor cobrado inválido." })
    .nonnegative("O valor cobrado não pode ser negativo."),
  cost: z
    .number({ message: "Custo inválido." })
    .nonnegative("O custo não pode ser negativo.")
    .default(0),
  status: z.enum(["ORCAMENTO", "EM_ANDAMENTO", "CONCLUIDO", "ENTREGUE"]),
});

export type ServiceInput = z.infer<typeof serviceSchema>;

function toData(data: ServiceInput) {
  return {
    date: new Date(data.date),
    title: data.title,
    description: data.description || null,
    customerId: data.customerId || null,
    equipment: data.equipment || null,
    price: data.price,
    cost: data.cost,
    status: data.status,
  };
}

function revalidateServices() {
  revalidatePath("/servicos");
  revalidatePath("/");
}

export async function createService(input: ServiceInput): Promise<ActionResult> {
  await requireUser();
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  await prisma.service.create({ data: toData(parsed.data) });
  revalidateServices();
  return actionOk;
}

export async function updateService(
  input: ServiceInput & { id: string },
): Promise<ActionResult> {
  await requireUser();
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  await prisma.service.update({
    where: { id: input.id },
    data: toData(parsed.data),
  });
  revalidateServices();
  return actionOk;
}

export async function deleteService(id: string): Promise<ActionResult> {
  await requireUser();
  await prisma.service.delete({ where: { id } });
  revalidateServices();
  return actionOk;
}
