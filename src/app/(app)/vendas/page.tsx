import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDate } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
import { deleteSale } from "@/actions/sales";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Vendas" };
export const dynamic = "force-dynamic";

export default async function VendasPage() {
  await requireUser();

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [sales, monthAggregate] = await Promise.all([
    prisma.sale.findMany({
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: {
        customer: true,
        items: { include: { product: true } },
      },
      take: 100,
    }),
    prisma.sale.aggregate({
      where: { date: { gte: monthStart } },
      _sum: { total: true, profit: true },
      _count: true,
    }),
  ]);

  const monthRevenue = Number(monthAggregate._sum.total ?? 0);
  const monthProfit = Number(monthAggregate._sum.profit ?? 0);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Vendas" description="Vendas de produtos do estoque">
        <Button render={<Link href="/vendas/nova" />} nativeButton={false}>
          <Plus className="h-4 w-4" />
          Nova venda
        </Button>
      </PageHeader>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Vendas no mês
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {monthAggregate._count}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Receita no mês
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {formatBRL(monthRevenue)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Lucro no mês
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-emerald-600">
            {formatBRL(monthProfit)}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Itens</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Lucro</TableHead>
                  <TableHead className="w-16 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-8 text-center text-muted-foreground"
                    >
                      Nenhuma venda registrada.
                    </TableCell>
                  </TableRow>
                )}
                {sales.map((sale) => (
                  <TableRow key={sale.id}>
                    <TableCell>{formatDate(sale.date)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {sale.customer?.name ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-72">
                      <p className="truncate text-sm">
                        {sale.items
                          .map(
                            (item) => `${item.quantity}x ${item.product.name}`,
                          )
                          .join(", ")}
                      </p>
                      {Number(sale.discount) > 0 && (
                        <p className="text-xs text-muted-foreground">
                          Desconto: {formatBRL(Number(sale.discount))}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatBRL(Number(sale.total))}
                    </TableCell>
                    <TableCell className="text-right font-medium text-emerald-600">
                      {formatBRL(Number(sale.profit))}
                    </TableCell>
                    <TableCell className="text-right">
                      <ConfirmDeleteButton
                        title="Estornar venda"
                        description="A venda será excluída e os produtos voltarão para o estoque."
                        action={deleteSale.bind(null, sale.id)}
                        successMessage="Venda estornada; estoque restaurado."
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
