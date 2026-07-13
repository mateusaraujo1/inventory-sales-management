"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ActionResult, actionError, actionOk } from "@/lib/action-result";

const productBaseSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome do produto.").max(120),
  description: z.string().trim().max(500).optional(),
  categoryId: z.string().min(1, "Selecione uma categoria."),
  salePrice: z
    .number({ message: "Preço de venda inválido." })
    .nonnegative("O preço de venda não pode ser negativo.")
    .optional(),
  minStock: z
    .number({ message: "Estoque mínimo inválido." })
    .int("Estoque mínimo deve ser um número inteiro.")
    .nonnegative()
    .default(0),
});

const initialPurchaseSchema = z.object({
  quantity: z
    .number({ message: "Quantidade inválida." })
    .int("A quantidade deve ser um número inteiro.")
    .positive("A quantidade deve ser maior que zero."),
  unitCost: z
    .number({ message: "Valor unitário inválido." })
    .nonnegative("O valor unitário não pode ser negativo."),
  purchaseDate: z.string().min(1, "Informe a data da compra."),
  note: z.string().trim().max(300).optional(),
});

function revalidateStock() {
  revalidatePath("/estoque");
  revalidatePath("/");
}

export async function createProduct(input: {
  name: string;
  description?: string;
  categoryId: string;
  salePrice?: number;
  minStock?: number;
  quantity: number;
  unitCost: number;
  purchaseDate: string;
}): Promise<ActionResult> {
  await requireUser();

  const product = productBaseSchema.safeParse(input);
  if (!product.success) return actionError(product.error.issues[0].message);
  const purchase = initialPurchaseSchema.safeParse(input);
  if (!purchase.success) return actionError(purchase.error.issues[0].message);

  await prisma.product.create({
    data: {
      name: product.data.name,
      description: product.data.description || null,
      categoryId: product.data.categoryId,
      salePrice: product.data.salePrice ?? null,
      minStock: product.data.minStock,
      quantity: purchase.data.quantity,
      costPrice: purchase.data.unitCost,
      purchases: {
        create: {
          quantity: purchase.data.quantity,
          unitCost: purchase.data.unitCost,
          purchaseDate: new Date(purchase.data.purchaseDate),
          note: purchase.data.note || null,
        },
      },
    },
  });

  revalidateStock();
  return actionOk;
}

export async function updateProduct(input: {
  id: string;
  name: string;
  description?: string;
  categoryId: string;
  salePrice?: number;
  minStock?: number;
}): Promise<ActionResult> {
  await requireUser();

  const parsed = productBaseSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  await prisma.product.update({
    where: { id: input.id },
    data: {
      name: parsed.data.name,
      description: parsed.data.description || null,
      categoryId: parsed.data.categoryId,
      salePrice: parsed.data.salePrice ?? null,
      minStock: parsed.data.minStock,
    },
  });

  revalidateStock();
  return actionOk;
}

export async function toggleProductActive(id: string): Promise<ActionResult> {
  await requireUser();

  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) return actionError("Produto não encontrado.");

  await prisma.product.update({
    where: { id },
    data: { active: !product.active },
  });

  revalidateStock();
  return actionOk;
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  await requireUser();

  const saleCount = await prisma.saleItem.count({ where: { productId: id } });
  if (saleCount > 0) {
    return actionError(
      "Este produto tem vendas registradas. Desative-o em vez de excluir.",
    );
  }

  await prisma.$transaction([
    prisma.purchase.deleteMany({ where: { productId: id } }),
    prisma.product.delete({ where: { id } }),
  ]);

  revalidateStock();
  return actionOk;
}

export async function addPurchase(input: {
  productId: string;
  quantity: number;
  unitCost: number;
  purchaseDate: string;
  note?: string;
}): Promise<ActionResult> {
  await requireUser();

  const parsed = initialPurchaseSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUniqueOrThrow({
      where: { id: input.productId },
    });

    const currentQty = product.quantity;
    const currentCost = Number(product.costPrice);
    const newQty = currentQty + parsed.data.quantity;
    // Custo médio ponderado; se o estoque atual está zerado, assume o custo da nova compra
    const newCost =
      currentQty <= 0
        ? parsed.data.unitCost
        : (currentQty * currentCost +
            parsed.data.quantity * parsed.data.unitCost) /
          newQty;

    await tx.purchase.create({
      data: {
        productId: input.productId,
        quantity: parsed.data.quantity,
        unitCost: parsed.data.unitCost,
        purchaseDate: new Date(parsed.data.purchaseDate),
        note: parsed.data.note || null,
      },
    });
    await tx.product.update({
      where: { id: input.productId },
      data: { quantity: newQty, costPrice: Math.round(newCost * 100) / 100 },
    });
  });

  revalidateStock();
  return actionOk;
}

export async function deletePurchase(id: string): Promise<ActionResult> {
  await requireUser();

  const purchase = await prisma.purchase.findUnique({
    where: { id },
    include: { product: true },
  });
  if (!purchase) return actionError("Compra não encontrada.");

  if (purchase.product.quantity - purchase.quantity < 0) {
    return actionError(
      "Não é possível excluir esta compra: o estoque ficaria negativo (itens já foram vendidos).",
    );
  }

  await prisma.$transaction([
    prisma.purchase.delete({ where: { id } }),
    prisma.product.update({
      where: { id: purchase.productId },
      data: { quantity: { decrement: purchase.quantity } },
    }),
  ]);

  revalidateStock();
  revalidatePath(`/estoque/${purchase.productId}`);
  return actionOk;
}
