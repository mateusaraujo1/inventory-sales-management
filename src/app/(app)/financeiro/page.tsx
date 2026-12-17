import Link from "next/link";
import { Tags } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatMonth } from "@/lib/format";
import { getPlansSummary } from "@/lib/installments-data";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { ExpenseDialog } from "@/components/financeiro/expense-dialog";
import { FinanceView } from "@/components/financeiro/finance-view";
import {
  monthKey,
  STOCK_CATEGORY_ID,
  STOCK_CATEGORY_NAME,
  type FinanceEntry,
} from "@/lib/finance";

export const metadata = { title: "Financeiro" };
export const dynamic = "force-dynamic";

export default async function FinanceiroPage() {
  await requireUser();

  const [expenses, categories, stockProducts, plansSummary] = await Promise.all([
    prisma.expense.findMany({
      include: { category: true },
      orderBy: { date: "desc" },
    }),
    prisma.expenseCategory.findMany({ orderBy: { name: "asc" } }),
    // Produtos com estoque > 0 viram lançamentos virtuais "Produtos em estoque";
    // somem sozinhos quando a venda zera a quantidade (nada a sincronizar).
    prisma.product.findMany({
      where: { quantity: { gt: 0 } },
      include: { category: true },
      orderBy: { name: "asc" },
    }),
    getPlansSummary(),
  ]);

  const entries: FinanceEntry[] = [
    ...expenses.map((e) => ({
      id: e.id,
      name: e.name,
      description: e.description,
      amount: Number(e.amount),
      date: e.date.toISOString(),
      categoryId: e.categoryId,
      categoryName: e.category.name,
      kind: "expense" as const,
    })),
    ...stockProducts.map((p) => ({
      id: `stock-${p.id}`,
      name: p.name,
      description: p.description,
      amount: p.quantity * Number(p.costPrice),
      date: p.createdAt.toISOString(),
      categoryId: STOCK_CATEGORY_ID,
      categoryName: STOCK_CATEGORY_NAME,
      kind: "stock" as const,
      productId: p.id,
    })),
  ];

  const formCategories = categories.map((c) => ({ id: c.id, name: c.name }));
  const filterCategories = [
    ...formCategories,
    { id: STOCK_CATEGORY_ID, name: STOCK_CATEGORY_NAME },
  ];

  // Esqueleto de 12 meses (chave UTC yyyy-mm) para o gráfico
  const now = new Date();
  const months: { key: string; label: string }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() - i, 1));
    months.push({ key: monthKey(d), label: formatMonth(d) });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Financeiro"
        description="Gastos pessoais e da loja, com o estoque atual integrado"
      >
        <Button
          render={<Link href="/financeiro/categorias" />}
          nativeButton={false}
          variant="outline"
        >
          <Tags className="h-4 w-4" />
          Categorias
        </Button>
        <ExpenseDialog categories={formCategories} />
      </PageHeader>

      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <Link href="/parcelas" className="rounded-xl">
          <StatCard
            title="A receber (carnês)"
            value={formatBRL(plansSummary.receivable)}
            hint={`Atrasado: ${formatBRL(plansSummary.overdue)}`}
          />
        </Link>
        <StatCard
          title="Lucro de carnês quitados no mês"
          value={formatBRL(plansSummary.monthProfit)}
          className="text-emerald-600"
        />
      </div>

      <FinanceView
        entries={entries}
        months={months}
        filterCategories={filterCategories}
        formCategories={formCategories}
      />
    </div>
  );
}
