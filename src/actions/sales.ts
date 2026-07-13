"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ActionResult, actionError, actionOk } from "@/lib/action-result";

const saleSchema = z.object({
  date: z.string().min(1, "Informe a data da venda."),
  customerId: z.string().optional(),
  discount: z
    .number({ message: "Desconto inválido." })
    .nonnegative("O desconto não pode ser negativo.")
    .default(0),
  note: z.string().trim().max(300).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, "Selecione o produto em todos os itens."),
        quantity: z
          .number({ message: "Quantidade inválida." })
          .int("A quantidade deve ser um número inteiro.")
          .positive("A quantidade deve ser maior que zero."),
        unitPrice: z
          .number({ message: "Valor de venda inválido." })
          .nonnegative("O valor de venda não pode ser negativo."),
      }),
    )
    .min(1, "Adicione pelo menos um produto à venda."),
});

export type SaleInput = z.infer<typeof saleSchema>;

function revalidateSales() {
  revalidatePath("/vendas");
  revalidatePath("/estoque");
  revalidatePath("/");
}

export async function createSale(input: SaleInput): Promise<ActionResult> {
  await requireUser();

  const parsed = saleSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);
  const data = parsed.data;

  const duplicated = new Set(data.items.map((i) => i.productId));
  if (duplicated.size !== data.items.length) {
    return actionError(
      "Há produtos repetidos na venda. Some as quantidades em um único item.",
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      let total = 0;
      let totalCost = 0;

      const itemsData = [];
      for (const item of data.items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
        });
        if (!product) throw new SaleError("Produto não encontrado.");
        if (product.quantity < item.quantity) {
          throw new SaleError(
            `Estoque insuficiente de "${product.name}": disponível ${product.quantity}, pedido ${item.quantity}.`,
          );
        }

        const unitCost = Number(product.costPrice);
        const itemTotal = item.quantity * item.unitPrice;
        const itemCost = item.quantity * unitCost;
        total += itemTotal;
        totalCost += itemCost;

        itemsData.push({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          unitCost,
          profit: round2(itemTotal - itemCost),
        });

        await tx.product.update({
          where: { id: item.productId },
          data: { quantity: { decrement: item.quantity } },
        });
      }

      if (data.discount > total) {
        throw new SaleError("O desconto não pode ser maior que o total da venda.");
      }

      const finalTotal = round2(total - data.discount);
      await tx.sale.create({
        data: {
          date: new Date(data.date),
          customerId: data.customerId || null,
          discount: data.discount,
          total: finalTotal,
          totalCost: round2(totalCost),
          profit: round2(finalTotal - totalCost),
          note: data.note || null,
          items: { create: itemsData },
        },
      });
    });
  } catch (error) {
    if (error instanceof SaleError) return actionError(error.message);
    throw error;
  }

  revalidateSales();
  return actionOk;
}

export async function deleteSale(id: string): Promise<ActionResult> {
  await requireUser();

  const sale = await prisma.sale.findUnique({
    where: { id },
    include: { items: true },
  });
  if (!sale) return actionError("Venda não encontrada.");

  await prisma.$transaction(async (tx) => {
    for (const item of sale.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { quantity: { increment: item.quantity } },
      });
    }
    await tx.sale.delete({ where: { id } });
  });

  revalidateSales();
  return actionOk;
}

class SaleError extends Error {}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
