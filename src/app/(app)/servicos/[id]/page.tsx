import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDate, todayInBrazil } from "@/lib/format";
import {
  countsAsRevenue,
  formatServiceNumber,
  isServiceOverdue,
} from "@/lib/services";
import { toServiceFormData } from "@/lib/services-data";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PrintButton } from "@/components/servicos/print-button";
import { ServiceDialog } from "@/components/servicos/service-dialog";
import { ServicePriorityBadge } from "@/components/servicos/service-priority-badge";
import { ServiceReceipt } from "@/components/servicos/service-receipt";
import { ServiceStatusMenu } from "@/components/servicos/service-status-menu";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata = { title: "Ordem de Serviço" };
export const dynamic = "force-dynamic";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm break-words whitespace-pre-wrap">
        {children || "—"}
      </dd>
    </div>
  );
}

export default async function OrdemServicoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;

  const [service, customers] = await Promise.all([
    prisma.service.findUnique({ where: { id }, include: { customer: true } }),
    prisma.customer.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  if (!service) notFound();

  const price = Number(service.price);
  const cost = Number(service.cost);
  const overdue = isServiceOverdue(service, todayInBrazil());

  return (
    <>
      <div className="mx-auto max-w-4xl print:hidden">
        <Button
          render={<Link href="/servicos" />}
          nativeButton={false}
          variant="ghost"
          size="sm"
          className="mb-2 -ml-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para ordens de serviço
        </Button>

        <PageHeader
          title={formatServiceNumber(service.number)}
          description={service.title}
        >
          <PrintButton />
          <ServiceDialog
            customers={customers}
            service={toServiceFormData(service)}
          />
        </PageHeader>

        <div className="mb-6 flex flex-wrap items-center gap-2">
          <ServiceStatusMenu id={service.id} status={service.status} />
          <span className="ml-2 text-xs text-muted-foreground">Prioridade</span>
          <ServicePriorityBadge priority={service.priority} />
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <StatCard title="Valor cobrado" value={formatBRL(price)} />
          <StatCard title="Custo com materiais" value={formatBRL(cost)} />
          <StatCard
            title="Lucro"
            value={formatBRL(price - cost)}
            className={
              price >= cost ? "text-emerald-600" : "text-destructive"
            }
            hint={
              countsAsRevenue(service.status)
                ? undefined
                : "Só entra nos totais quando concluída ou entregue"
            }
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dados da OS</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Field label="Cliente">
                {service.customer && (
                  <>
                    <Link
                      href={`/clientes/${service.customer.id}`}
                      className="font-medium hover:underline"
                    >
                      {service.customer.name}
                    </Link>
                    {service.customer.phone && ` · ${service.customer.phone}`}
                  </>
                )}
              </Field>
              <Field label="Equipamento">{service.equipment}</Field>
              <Field label="Defeito relatado">{service.reportedIssue}</Field>
              <Field label="Acessórios deixados">{service.accessories}</Field>
              <Field label="Entrada">{formatDate(service.date)}</Field>
              <Field label="Previsão de entrega">
                {service.dueDate && (
                  <span
                    className={
                      overdue ? "font-medium text-destructive" : undefined
                    }
                  >
                    {formatDate(service.dueDate)}
                    {overdue && " · Atrasada"}
                  </span>
                )}
              </Field>
              <Field label="Finalizada em">
                {/* Instante real (não data pura): exibe no fuso da loja. */}
                {service.closedAt?.toLocaleDateString("pt-BR", {
                  timeZone: "America/Sao_Paulo",
                })}
              </Field>
              <Field label="Descrição">{service.description}</Field>
            </dl>
          </CardContent>
        </Card>
      </div>

      <ServiceReceipt service={{ ...service, price }} />
    </>
  );
}
