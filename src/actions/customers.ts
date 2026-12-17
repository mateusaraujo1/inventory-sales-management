"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ActionResult, actionError, actionOk } from "@/lib/action-result";

const customerSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome do cliente.").max(120),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

function normalize(data: z.infer<typeof customerSchema>) {
  return {
    name: data.name,
    phone: data.phone || null,
    email: data.email || null,
    notes: data.notes || null,
  };
}

export async function createCustomer(input: {
  name: string;
  phone?: string;
  email?: string;
  notes?: string;
}): Promise<ActionResult & { id?: string }> {
  await requireUser();
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  const customer = await prisma.customer.create({
    data: normalize(parsed.data),
  });
  revalidatePath("/clientes");
  return { ...actionOk, id: customer.id };
}

export async function updateCustomer(input: {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  notes?: string;
}): Promise<ActionResult> {
  await requireUser();
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  await prisma.customer.update({
    where: { id: input.id },
    data: normalize(parsed.data),
  });
  revalidatePath("/clientes");
  revalidatePath(`/clientes/${input.id}`);
  return actionOk;
}

export async function deleteCustomer(id: string): Promise<ActionResult> {
  await requireUser();

  const [saleCount, serviceCount, planCount] = await Promise.all([
    prisma.sale.count({ where: { customerId: id } }),
    prisma.service.count({ where: { customerId: id } }),
    prisma.installmentPlan.count({ where: { customerId: id } }),
  ]);
  if (saleCount > 0 || serviceCount > 0) {
    return actionError(
      "Este cliente tem vendas ou serviços registrados e não pode ser excluído.",
    );
  }

  if (planCount > 0) {
    return actionError(
      `Este cliente tem ${planCount} carnê(s) e não pode ser excluído.`,
    );
  }

  await prisma.customer.delete({ where: { id } });
  revalidatePath("/clientes");
  return actionOk;
}
