import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDate } from "@/lib/format";
import { PLAN_TYPE_LABELS } from "@/lib/installments";
import { getPlans } from "@/lib/installments-data";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { DueDateDialog } from "@/components/parcelas/due-date-dialog";
import { PaymentActions } from "@/components/parcelas/payment-actions";
import { PaymentDialog } from "@/components/parcelas/payment-dialog";
import { PlanDialog } from "@/components/parcelas/plan-dialog";
import { PlanProgress } from "@/components/parcelas/plan-progress";
import {
  InstallmentStatusBadge,
  PlanStatusBadge,
} from "@/components/parcelas/plan-status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "Carnê" };
export const dynamic = "force-dynamic";

export default async function CarneDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;

  const [[plan], customers] = await Promise.all([
    getPlans({ id }),
    prisma.customer.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  if (!plan) notFound();

  return (
    <div className="mx-auto max-w-4xl">
      <Button
        render={<Link href="/parcelas" />}
        nativeButton={false}
        variant="ghost"
        size="sm"
        className="mb-2 -ml-2"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para A receber
      </Button>

      <PageHeader
        title={plan.description}
        description={PLAN_TYPE_LABELS[plan.type]}
      >
        {!plan.settled && <PaymentDialog plan={plan} />}
        <PlanDialog plan={plan} customers={customers} />
      </PageHeader>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Saldo a receber"
          value={formatBRL(plan.balance)}
          hint={
            plan.excess > 0
              ? `Pago ${formatBRL(plan.excess)} a mais`
              : undefined
          }
        />
        <StatCard title="Valor total" value={formatBRL(plan.total)} />
        {plan.profit === null ? (
          <StatCard
            title="Lucro"
            value="—"
            hint="Apenas registro, sem cálculo de lucro"
          />
        ) : (
          <StatCard
            title={plan.settled ? "Lucro realizado" : "Lucro previsto"}
            value={formatBRL(plan.profit)}
            hint={`Investido: ${formatBRL(plan.cost ?? 0)}`}
            className={
              plan.profit >= 0 ? "text-emerald-600" : "text-destructive"
            }
          />
        )}
      </div>

      <Card className="mb-6">
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/clientes/${plan.customerId}`}
              className="font-medium hover:underline"
            >
              {plan.customerName}
            </Link>
            <PlanStatusBadge plan={plan} />
            {plan.settledAt && (
              <span className="text-sm text-muted-foreground">
                em {formatDate(plan.settledAt)}
              </span>
            )}
          </div>
          <PlanProgress plan={plan} />
          {plan.note && (
            <p className="text-sm whitespace-pre-wrap text-muted-foreground">
              {plan.note}
            </p>
          )}
        </CardContent>
      </Card>

      {plan.installments.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-base">Parcelas</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nº</TableHead>
                  <TableHead>Vencimento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="w-16 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plan.installments.map((installment) => (
                  <TableRow key={installment.id}>
                    <TableCell>{installment.number}</TableCell>
                    <TableCell>{formatDate(installment.dueDate)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <InstallmentStatusBadge installment={installment} />
                        {installment.paid > 0 && installment.remaining > 0 && (
                          <span className="text-xs text-muted-foreground">
                            {formatBRL(installment.paid)} de{" "}
                            {formatBRL(installment.amount)}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatBRL(installment.amount)}
                    </TableCell>
                    <TableCell className="text-right">
                      {installment.status !== "PAGA" && (
                        <DueDateDialog
                          installment={installment}
                          isLast={
                            installment.number === plan.installments.length
                          }
                        />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pagamentos recebidos</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Observação</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead className="w-16 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plan.payments.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-6 text-center text-muted-foreground"
                  >
                    Nenhum pagamento registrado.
                  </TableCell>
                </TableRow>
              )}
              {plan.payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell>{formatDate(payment.paidAt)}</TableCell>
                  <TableCell className="whitespace-normal text-muted-foreground">
                    {payment.note ?? "—"}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatBRL(payment.amount)}
                  </TableCell>
                  <TableCell>
                    <PaymentActions plan={plan} payment={payment} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
