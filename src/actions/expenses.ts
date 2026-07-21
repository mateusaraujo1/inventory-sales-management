"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ActionResult, actionError, actionOk } from "@/lib/action-result";
import { STOCK_CATEGORY_NAME } from "@/lib/finance";

const expenseSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome do gasto.").max(120),
  description: z.string().trim().max(500).optional(),
  amount: z
    .number({ message: "Valor inválido." })
    .positive("O valor deve ser maior que zero."),
  date: z.string().min(1, "Informe a data."),
  categoryId: z.string().min(1, "Selecione uma categoria."),
});

const categorySchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da categoria.").max(60),
});

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

function isReservedName(name: string): boolean {
  return name.trim().toLowerCase() === STOCK_CATEGORY_NAME.toLowerCase();
}

function revalidateFinance() {
  revalidatePath("/financeiro");
}

// --- Gastos ---------------------------------------------------------------

export async function createExpense(input: {
  name: string;
  description?: string;
  amount: number;
  date: string;
  categoryId: string;
}): Promise<ActionResult> {
  await requireUser();
  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  await prisma.expense.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description || null,
      amount: parsed.data.amount,
      date: new Date(parsed.data.date),
      categoryId: parsed.data.categoryId,
    },
  });

  revalidateFinance();
  return actionOk;
}

export async function updateExpense(input: {
  id: string;
  name: string;
  description?: string;
  amount: number;
  date: string;
  categoryId: string;
}): Promise<ActionResult> {
  await requireUser();
  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  await prisma.expense.update({
    where: { id: input.id },
    data: {
      name: parsed.data.name,
      description: parsed.data.description || null,
      amount: parsed.data.amount,
      date: new Date(parsed.data.date),
      categoryId: parsed.data.categoryId,
    },
  });

  revalidateFinance();
  return actionOk;
}

export async function deleteExpense(id: string): Promise<ActionResult> {
  await requireUser();
  await prisma.expense.delete({ where: { id } });
  revalidateFinance();
  return actionOk;
}

// --- Categorias financeiras ----------------------------------------------

export async function createExpenseCategory(input: {
  name: string;
}): Promise<ActionResult> {
  await requireUser();
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);
  if (isReservedName(parsed.data.name)) {
    return actionError(
      `"${STOCK_CATEGORY_NAME}" é uma categoria reservada do sistema.`,
    );
  }

  try {
    await prisma.expenseCategory.create({ data: parsed.data });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return actionError("Já existe uma categoria com esse nome.");
    }
    throw error;
  }
  revalidateFinance();
  return actionOk;
}

export async function updateExpenseCategory(input: {
  id: string;
  name: string;
}): Promise<ActionResult> {
  await requireUser();
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);
  if (isReservedName(parsed.data.name)) {
    return actionError(
      `"${STOCK_CATEGORY_NAME}" é uma categoria reservada do sistema.`,
    );
  }

  try {
    await prisma.expenseCategory.update({
      where: { id: input.id },
      data: parsed.data,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return actionError("Já existe uma categoria com esse nome.");
    }
    throw error;
  }
  revalidateFinance();
  return actionOk;
}

export async function deleteExpenseCategory(id: string): Promise<ActionResult> {
  await requireUser();

  const count = await prisma.expense.count({ where: { categoryId: id } });
  if (count > 0) {
    return actionError(
      `Esta categoria tem ${count} lançamento(s) e não pode ser excluída.`,
    );
  }

  await prisma.expenseCategory.delete({ where: { id } });
  revalidateFinance();
  return actionOk;
}
