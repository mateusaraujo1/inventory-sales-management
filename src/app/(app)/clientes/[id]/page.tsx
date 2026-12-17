import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDate } from "@/lib/format";
import { sumMoney } from "@/lib/installments";
import { getPlans } from "@/lib/installments-data";
import { countsAsRevenue, formatServiceNumber } from "@/lib/services";
import { PageHeader } from "@/components/shared/page-header";
import { PlanDialog } from "@/components/parcelas/plan-dialog";
import { PlanRow } from "@/components/parcelas/plan-row";
import { ServiceStatusBadge } from "@/components/servicos/service-status-badge";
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

export const metadata = { title: "Cliente" };
export const dynamic = "force-dynamic";

export default async function ClienteDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;

  const [customer, plans, customerOptions] = await Promise.all([
    prisma.customer.findUnique({
      where: { id },
      include: {
        sales: {
          orderBy: { date: "desc" },
          include: { items: { include: { product: true } } },
        },
        services: { orderBy: { date: "desc" } },
      },
    }),
    getPlans({ customerId: id }),
    prisma.customer.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  if (!customer) notFound();

  const totalSpent =
    customer.sales.reduce((sum, sale) => sum + Number(sale.total), 0) +
    customer.services
      .filter((service) => countsAsRevenue(service.status))
      .reduce((sum, service) => sum + Number(service.price), 0);

  return (
    <div className="mx-auto max-w-4xl">
      <Button
        render={<Link href="/clientes" />}
        nativeButton={false}
        variant="ghost"
        size="sm"
        className="mb-2 -ml-2"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para clientes
      </Button>

      <PageHeader
        title={customer.name}
        description={[customer.phone, customer.email]
          .filter(Boolean)
          .join(" · ")}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Total gasto
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {formatBRL(totalSpent)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Compras
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {customer.sales.length}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Serviços
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {customer.services.length}
          </CardContent>
        </Card>
      </div>

      {customer.notes && (
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Observações</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {customer.notes}
          </CardContent>
        </Card>
      )}

      <Card className="mb-6 gap-0 pb-0">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b">
          <div>
            <CardTitle className="text-base">Carnês</CardTitle>
            <p className="text-sm text-muted-foreground">
              Saldo devido: {formatBRL(sumMoney(plans.map((p) => p.balance)))}
            </p>
          </div>
          <PlanDialog customers={customerOptions} defaultCustomerId={id} />
        </CardHeader>
        <CardContent className="divide-y p-0">
          {plans.length === 0 && (
            <p className="py-6 text-center text-muted-foreground">
              Nenhum carnê registrado.
            </p>
          )}
          {plans.map((plan) => (
            <PlanRow key={plan.id} plan={plan} customers={customerOptions} />
          ))}
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base">Compras</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Itens</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customer.sales.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={3}
                    className="py-6 text-center text-muted-foreground"
                  >
                    Nenhuma compra registrada.
                  </TableCell>
                </TableRow>
              )}
              {customer.sales.map((sale) => (
                <TableRow key={sale.id}>
                  <TableCell>{formatDate(sale.date)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {sale.items
                      .map((item) => `${item.quantity}x ${item.product.name}`)
                      .join(", ")}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatBRL(Number(sale.total))}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Serviços</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Serviço</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Valor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customer.services.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-6 text-center text-muted-foreground"
                  >
                    Nenhum serviço registrado.
                  </TableCell>
                </TableRow>
              )}
              {customer.services.map((service) => (
                <TableRow key={service.id}>
                  <TableCell>{formatDate(service.date)}</TableCell>
                  <TableCell>
                    <Link
                      href={`/servicos/${service.id}`}
                      className="font-medium hover:underline"
                    >
                      {formatServiceNumber(service.number)} · {service.title}
                    </Link>
                    {service.equipment && (
                      <p className="text-xs text-muted-foreground">
                        {service.equipment}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    <ServiceStatusBadge status={service.status} />
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatBRL(Number(service.price))}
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
