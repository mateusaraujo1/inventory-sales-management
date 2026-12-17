import Link from "next/link";
import {
  HandCoins,
  ListTodo,
  Package,
  ShoppingCart,
  TrendingUp,
  Wrench,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import {
  formatBRL,
  formatDate,
  formatMonth,
  todayInBrazil,
} from "@/lib/format";
import { getPlansSummary } from "@/lib/installments-data";
import { REVENUE_SERVICE_STATUSES, formatServiceNumber } from "@/lib/services";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import {
  ProfitChart,
  type MonthlyProfitPoint,
} from "@/components/dashboard/profit-chart";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  await requireUser();

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const chartStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const today = new Date(todayInBrazil());

  const [
    products,
    monthSales,
    monthServices,
    chartSales,
    chartServices,
    lowStock,
    recentSales,
    recentServices,
    dueTasks,
    plansSummary,
  ] = await Promise.all([
    prisma.product.findMany({ where: { active: true } }),
    prisma.sale.aggregate({
      where: { date: { gte: monthStart } },
      _sum: { total: true, profit: true },
      _count: true,
    }),
    prisma.service.findMany({
      where: { date: { gte: monthStart }, status: { in: REVENUE_SERVICE_STATUSES } },
      select: { price: true, cost: true },
    }),
    prisma.sale.findMany({
      where: { date: { gte: chartStart } },
      select: { date: true, profit: true },
    }),
    prisma.service.findMany({
      where: { date: { gte: chartStart }, status: { in: REVENUE_SERVICE_STATUSES } },
      select: { date: true, price: true, cost: true },
    }),
    prisma.product.findMany({
      // minStock 0 = alerta desativado para o produto
      where: {
        active: true,
        minStock: { gt: 0 },
        quantity: { lte: prisma.product.fields.minStock },
      },
      orderBy: { quantity: "asc" },
      take: 8,
      include: { category: true },
    }),
    prisma.sale.findMany({
      orderBy: { createdAt: "desc" },
      take: 4,
      include: { items: { include: { product: true } }, customer: true },
    }),
    prisma.service.findMany({
      orderBy: { createdAt: "desc" },
      take: 4,
      include: { customer: true },
    }),
    prisma.task.findMany({
      where: { status: { not: "FEITO" }, dueDate: { lte: today } },
      select: { dueDate: true },
    }),
    getPlansSummary(),
  ]);

  const tasksOverdue = dueTasks.filter((t) => t.dueDate! < today).length;
  const tasksToday = dueTasks.length - tasksOverdue;

  const stockCostValue = products.reduce(
    (sum, p) => sum + p.quantity * Number(p.costPrice),
    0,
  );
  const stockSaleValue = products.reduce(
    (sum, p) => sum + p.quantity * Number(p.salePrice ?? p.costPrice),
    0,
  );

  const monthSalesRevenue = Number(monthSales._sum.total ?? 0);
  const monthSalesProfit = Number(monthSales._sum.profit ?? 0);
  const monthServicesRevenue = monthServices.reduce(
    (sum, s) => sum + Number(s.price),
    0,
  );
  const monthServicesProfit = monthServices.reduce(
    (sum, s) => sum + Number(s.price) - Number(s.cost),
    0,
  );

  // Série de 12 meses para o gráfico (chave yyyy-mm)
  const chartData: MonthlyProfitPoint[] = [];
  const byMonth = new Map<string, MonthlyProfitPoint>();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const point = { month: formatMonth(new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1))), vendas: 0, servicos: 0 };
    byMonth.set(key, point);
    chartData.push(point);
  }
  for (const sale of chartSales) {
    const d = sale.date;
    const point = byMonth.get(`${d.getUTCFullYear()}-${d.getUTCMonth()}`);
    if (point) point.vendas += Number(sale.profit);
  }
  for (const service of chartServices) {
    const d = service.date;
    const point = byMonth.get(`${d.getUTCFullYear()}-${d.getUTCMonth()}`);
    if (point) point.servicos += Number(service.price) - Number(service.cost);
  }

  const recentActivity = [
    ...recentSales.map((sale) => ({
      id: `venda-${sale.id}`,
      type: "venda" as const,
      date: sale.date,
      createdAt: sale.createdAt,
      title: sale.items
        .map((i) => `${i.quantity}x ${i.product.name}`)
        .join(", "),
      subtitle: sale.customer?.name,
      value: Number(sale.total),
    })),
    ...recentServices.map((service) => ({
      id: `servico-${service.id}`,
      type: "servico" as const,
      date: service.date,
      createdAt: service.createdAt,
      title: `${formatServiceNumber(service.number)} · ${service.title}`,
      subtitle: service.customer?.name ?? service.equipment ?? undefined,
      value: Number(service.price),
    })),
  ]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 6);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Dashboard"
        description="Visão geral da M-Tech Informática"
      />

      {dueTasks.length > 0 && (
        <Link
          href="/tarefas"
          className="mb-4 flex items-center gap-3 rounded-xl bg-card px-4 py-3 text-sm ring-1 ring-foreground/10 hover:bg-muted/60"
        >
          <ListTodo className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="font-medium">Tarefas</span>
          <span className="ml-auto text-muted-foreground">
            {tasksToday} para hoje ·{" "}
            <span
              className={
                tasksOverdue > 0 ? "font-medium text-destructive" : undefined
              }
            >
              {tasksOverdue} atrasada(s)
            </span>
          </span>
        </Link>
      )}

      {/* 5 cards: 1 + 2 + 2 no tablet, 3 + 2 no desktop */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <Card className="sm:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Valor em estoque (custo)
            </CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(stockCostValue)}</p>
            <p className="text-xs text-muted-foreground">
              Potencial de venda: {formatBRL(stockSaleValue)}
            </p>
          </CardContent>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Lucro no mês
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-emerald-600">
              {formatBRL(monthSalesProfit + monthServicesProfit)}
            </p>
            <p className="text-xs text-muted-foreground">
              Vendas {formatBRL(monthSalesProfit)} · Serviços{" "}
              {formatBRL(monthServicesProfit)}
            </p>
          </CardContent>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Receita no mês
            </CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {formatBRL(monthSalesRevenue + monthServicesRevenue)}
            </p>
            <p className="text-xs text-muted-foreground">
              {monthSales._count} venda(s) · {monthServices.length} serviço(s)
            </p>
          </CardContent>
        </Card>
        <Link href="/parcelas" className="rounded-xl xl:col-span-3">
          <StatCard
            title="A receber"
            value={formatBRL(plansSummary.receivable)}
            hint={
              plansSummary.overdue > 0 ? (
                <span className="text-destructive">
                  Atrasado: {formatBRL(plansSummary.overdue)}
                </span>
              ) : (
                `${plansSummary.openCount} carnê(s) em aberto`
              )
            }
            icon={<HandCoins className="h-4 w-4 text-muted-foreground" />}
          />
        </Link>
        <div className="xl:col-span-3">
          <StatCard
            title="Lucro de carnês quitados no mês"
            value={formatBRL(plansSummary.monthProfit)}
            hint="Não incluso no lucro de vendas e serviços"
            className="text-emerald-600"
            icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
          />
        </div>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Lucro por mês (últimos 12 meses)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ProfitChart data={chartData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Alertas de estoque</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {lowStock.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Nenhum produto abaixo do estoque mínimo. 👍
              </p>
            )}
            {lowStock.map((product) => (
              <Link
                key={product.id}
                href={`/estoque/${product.id}`}
                className="flex items-center justify-between rounded-md border p-2.5 text-sm hover:bg-muted/60"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{product.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {product.category.name}
                  </p>
                </div>
                <Badge
                  variant="secondary"
                  className="bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                >
                  {product.quantity} un.
                </Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Últimas movimentações</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {recentActivity.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nenhuma movimentação ainda. Registre sua primeira venda ou serviço!
            </p>
          )}
          {recentActivity.map((activity) => (
            <div
              key={activity.id}
              className="flex items-center gap-3 rounded-md border p-3 text-sm"
            >
              {activity.type === "venda" ? (
                <ShoppingCart className="h-4 w-4 shrink-0 text-[#2a78d6]" />
              ) : (
                <Wrench className="h-4 w-4 shrink-0 text-[#1baf7a]" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{activity.title}</p>
                <p className="text-xs text-muted-foreground">
                  {activity.type === "venda" ? "Venda" : "Serviço"} ·{" "}
                  {formatDate(activity.date)}
                  {activity.subtitle ? ` · ${activity.subtitle}` : ""}
                </p>
              </div>
              <span className="font-medium">{formatBRL(activity.value)}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
