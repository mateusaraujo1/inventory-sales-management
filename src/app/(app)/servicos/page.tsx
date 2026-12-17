import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDate, todayInBrazil } from "@/lib/format";
import {
  FINISHED_SERVICE_STATUSES,
  REVENUE_SERVICE_STATUSES,
  formatServiceNumber,
  isServiceOverdue,
  parseServicePriority,
  parseServiceStatus,
} from "@/lib/services";
import { toServiceFormData } from "@/lib/services-data";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
import { ServiceDialog } from "@/components/servicos/service-dialog";
import { ServiceFilters } from "@/components/servicos/service-filters";
import { ServicePriorityBadge } from "@/components/servicos/service-priority-badge";
import { ServiceStatusMenu } from "@/components/servicos/service-status-menu";
import { deleteService } from "@/actions/services";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "Ordens de Serviço" };
export const dynamic = "force-dynamic";

export default async function ServicosPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; prioridade?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const status = parseServiceStatus(params.status);
  const priority = parseServicePriority(params.prioridade);
  // Em AND para não ser sobrescrito pelo recorte abertas/finalizadas.
  const filter = { AND: [{ status }, { priority }] };

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const today = todayInBrazil();

  const [openServices, finishedServices, customers, monthServices] =
    await Promise.all([
      // Em aberto: todas, por prioridade e depois pela previsão mais próxima.
      prisma.service.findMany({
        where: { ...filter, status: { notIn: FINISHED_SERVICE_STATUSES } },
        orderBy: [
          { priority: "desc" },
          { dueDate: { sort: "asc", nulls: "last" } },
          { number: "asc" },
        ],
        include: { customer: true },
      }),
      // Finalizadas: prioridade já não importa, as mais recentes primeiro.
      prisma.service.findMany({
        where: { ...filter, status: { in: FINISHED_SERVICE_STATUSES } },
        orderBy: [{ date: "desc" }, { number: "desc" }],
        include: { customer: true },
        take: 100,
      }),
      prisma.customer.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
      prisma.service.findMany({
        where: {
          date: { gte: monthStart },
          status: { in: REVENUE_SERVICE_STATUSES },
        },
        select: { price: true, cost: true },
      }),
    ]);

  const services = [...openServices, ...finishedServices];
  const monthRevenue = monthServices.reduce(
    (sum, s) => sum + Number(s.price),
    0,
  );
  const monthCost = monthServices.reduce((sum, s) => sum + Number(s.cost), 0);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Ordens de Serviço"
        description="Serviços de assistência técnica, da entrada à entrega"
      >
        <ServiceDialog customers={customers} />
      </PageHeader>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Serviços no mês"
          value={String(monthServices.length)}
          hint="Concluídos ou entregues"
        />
        <StatCard title="Receita no mês" value={formatBRL(monthRevenue)} />
        <StatCard
          title="Lucro no mês"
          value={formatBRL(monthRevenue - monthCost)}
          className="text-emerald-600"
        />
      </div>

      <ServiceFilters />

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nº</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Equipamento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Prioridade</TableHead>
                  <TableHead>Entrada</TableHead>
                  <TableHead>Previsão</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="w-24 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {services.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="py-8 text-center text-muted-foreground"
                    >
                      {status || priority
                        ? "Nenhuma ordem de serviço com esses filtros."
                        : "Nenhuma ordem de serviço registrada."}
                    </TableCell>
                  </TableRow>
                )}
                {services.map((service) => {
                  const number = formatServiceNumber(service.number);
                  const overdue = isServiceOverdue(service, today);
                  return (
                    <TableRow
                      key={service.id}
                      className={overdue ? "bg-destructive/5" : undefined}
                    >
                      <TableCell>
                        <Link
                          href={`/servicos/${service.id}`}
                          className="font-medium whitespace-nowrap hover:underline"
                        >
                          {number}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-40 truncate">
                        {service.customer?.name ?? "—"}
                      </TableCell>
                      <TableCell className="max-w-56">
                        <p className="truncate font-medium">
                          {service.equipment ?? "—"}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {service.title}
                        </p>
                      </TableCell>
                      <TableCell>
                        <ServiceStatusMenu
                          id={service.id}
                          status={service.status}
                        />
                      </TableCell>
                      <TableCell>
                        <ServicePriorityBadge priority={service.priority} />
                      </TableCell>
                      <TableCell>{formatDate(service.date)}</TableCell>
                      <TableCell
                        className={
                          overdue ? "font-medium text-destructive" : undefined
                        }
                      >
                        {service.dueDate ? formatDate(service.dueDate) : "—"}
                        {overdue && <p className="text-xs">Atrasada</p>}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatBRL(Number(service.price))}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end">
                          <ServiceDialog
                            customers={customers}
                            service={toServiceFormData(service)}
                          />
                          <ConfirmDeleteButton
                            title="Excluir ordem de serviço"
                            description={`Tem certeza que deseja excluir a ${number} ("${service.title}")?`}
                            action={deleteService.bind(null, service.id)}
                            successMessage="Ordem de serviço excluída."
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
