import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, todayInBrazil } from "@/lib/format";
import { summarizePlans, sumMoney, type PlanView } from "@/lib/installments";
import { getPlans } from "@/lib/installments-data";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PlanCustomerFilter } from "@/components/parcelas/plan-customer-filter";
import { PlanDialog } from "@/components/parcelas/plan-dialog";
import { PlanRow } from "@/components/parcelas/plan-row";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata = { title: "A receber" };
export const dynamic = "force-dynamic";

export default async function ParcelasPage({
  searchParams,
}: {
  searchParams: Promise<{
    cliente?: string | string[];
    quitados?: string | string[];
  }>;
}) {
  await requireUser();
  const params = await searchParams;
  const customerId =
    typeof params.cliente === "string" ? params.cliente : undefined;
  const showSettled = params.quitados === "1";

  const [plans, customers] = await Promise.all([
    getPlans(customerId ? { customerId } : undefined),
    prisma.customer.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, _count: { select: { plans: true } } },
    }),
  ]);
  const customerOptions = customers.map(({ id, name }) => ({ id, name }));

  const summary = summarizePlans(plans, todayInBrazil());
  const settledCount = plans.length - summary.openCount;
  const visible = showSettled ? plans : plans.filter((p) => !p.settled);

  // getPlans ordena por urgência, então o Map mantém os clientes nessa ordem
  const byCustomer = new Map<string, PlanView[]>();
  for (const plan of visible) {
    const list = byCustomer.get(plan.customerId);
    if (list) list.push(plan);
    else byCustomer.set(plan.customerId, [plan]);
  }

  const toggleParams = new URLSearchParams();
  if (customerId) toggleParams.set("cliente", customerId);
  if (!showSettled) toggleParams.set("quitados", "1");

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="A receber"
        description="Carnês e saldos que os clientes pagam aos poucos"
      >
        <PlanDialog
          customers={customerOptions}
          defaultCustomerId={customerId}
        />
      </PageHeader>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total a receber"
          value={formatBRL(summary.receivable)}
          hint={`${summary.openCount} carnê(s) em aberto`}
        />
        <StatCard
          title="Vence nos próximos 30 dias"
          value={formatBRL(summary.upcoming)}
        />
        <StatCard
          title="Atrasado"
          value={formatBRL(summary.overdue)}
          className={summary.overdue > 0 ? "text-destructive" : undefined}
        />
        <StatCard
          title="Lucro previsto"
          value={formatBRL(summary.expectedProfit)}
          hint="Só carnês com lucro calculado"
          className="text-emerald-600"
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <PlanCustomerFilter
          customers={customers.filter(
            (c) => c._count.plans > 0 || c.id === customerId,
          )}
          customerId={customerId}
          showSettled={showSettled}
        />
        {(settledCount > 0 || showSettled) && (
          <Link
            href={`/parcelas?${toggleParams}`}
            scroll={false}
            className="text-sm text-primary underline-offset-4 hover:underline"
          >
            {showSettled
              ? "Ocultar quitados"
              : `Mostrar quitados (${settledCount})`}
          </Link>
        )}
      </div>

      {visible.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            {showSettled ? "Nenhum carnê registrado." : "Nenhum carnê em aberto."}
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {[...byCustomer].map(([id, customerPlans]) => (
          <Card key={id} className="gap-0 pb-0">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b">
              <CardTitle className="text-base">
                <Link href={`/clientes/${id}`} className="hover:underline">
                  {customerPlans[0].customerName}
                </Link>
              </CardTitle>
              <span className="text-sm text-muted-foreground">
                Deve{" "}
                <strong className="text-foreground">
                  {formatBRL(sumMoney(customerPlans.map((p) => p.balance)))}
                </strong>
              </span>
            </CardHeader>
            <CardContent className="divide-y p-0">
              {customerPlans.map((plan) => (
                <PlanRow
                  key={plan.id}
                  plan={plan}
                  customers={customerOptions}
                />
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
