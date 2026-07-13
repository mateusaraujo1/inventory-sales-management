"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ActionResult, actionError, actionOk } from "@/lib/action-result";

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

export async function createCategory(input: {
  name: string;
}): Promise<ActionResult> {
  await requireUser();
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  try {
    await prisma.category.create({ data: parsed.data });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return actionError("Já existe uma categoria com esse nome.");
    }
    throw error;
  }
  revalidatePath("/categorias");
  return actionOk;
}

export async function updateCategory(input: {
  id: string;
  name: string;
}): Promise<ActionResult> {
  await requireUser();
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  try {
    await prisma.category.update({
      where: { id: input.id },
      data: parsed.data,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return actionError("Já existe uma categoria com esse nome.");
    }
    throw error;
  }
  revalidatePath("/categorias");
  revalidatePath("/estoque");
  return actionOk;
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  await requireUser();

  const productCount = await prisma.product.count({
    where: { categoryId: id },
  });
  if (productCount > 0) {
    return actionError(
      `Esta categoria tem ${productCount} produto(s) cadastrado(s) e não pode ser excluída.`,
    );
  }

  await prisma.category.delete({ where: { id } });
  revalidatePath("/categorias");
  return actionOk;
}
