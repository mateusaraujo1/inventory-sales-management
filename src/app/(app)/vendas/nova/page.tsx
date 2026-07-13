import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/shared/page-header";
import { SaleForm } from "@/components/vendas/sale-form";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Nova venda" };
export const dynamic = "force-dynamic";

export default async function NovaVendaPage() {
  await requireUser();

  const [products, customers] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    }),
    prisma.customer.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <Button
        render={<Link href="/vendas" />}
        nativeButton={false}
        variant="ghost"
        size="sm"
        className="mb-2 -ml-2"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para vendas
      </Button>

      <PageHeader
        title="Nova venda"
        description="Adicione os produtos vendidos; o estoque é atualizado automaticamente"
      />

      <SaleForm
        products={products.map((p) => ({
          id: p.id,
          name: p.name,
          quantity: p.quantity,
          costPrice: Number(p.costPrice),
          salePrice: p.salePrice != null ? Number(p.salePrice) : null,
        }))}
        customers={customers.map((c) => ({ id: c.id, name: c.name }))}
      />
    </div>
  );
}
