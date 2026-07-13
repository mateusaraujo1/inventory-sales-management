import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDate } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
import { ServiceDialog } from "@/components/servicos/service-dialog";
import { ServiceStatusBadge } from "@/components/servicos/service-status-badge";
import { deleteService } from "@/actions/services";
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

export const metadata = { title: "Serviços" };
export const dynamic = "force-dynamic";

export default async function ServicosPage() {
  await requireUser();

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [services, customers, monthServices] = await Promise.all([
    prisma.service.findMany({
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: { customer: true },
      take: 100,
    }),
    prisma.customer.findMany({ orderBy: { name: "asc" } }),
    prisma.service.findMany({
      where: { date: { gte: monthStart }, status: { not: "ORCAMENTO" } },
      select: { price: true, cost: true },
    }),
  ]);

  const monthRevenue = monthServices.reduce(
    (sum, s) => sum + Number(s.price),
    0,
  );
  const monthCost = monthServices.reduce((sum, s) => sum + Number(s.cost), 0);
  const customerOptions = customers.map((c) => ({ id: c.id, name: c.name }));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Serviços"
        description="Serviços de assistência técnica realizados"
      >
        <ServiceDialog customers={customerOptions} />
      </PageHeader>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Serviços no mês
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {monthServices.length}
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
            {formatBRL(monthRevenue - monthCost)}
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
                  <TableHead>Serviço</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">Custo</TableHead>
                  <TableHead className="text-right">Lucro</TableHead>
                  <TableHead className="w-24 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {services.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="py-8 text-center text-muted-foreground"
                    >
                      Nenhum serviço registrado.
                    </TableCell>
                  </TableRow>
                )}
                {services.map((service) => {
                  const profit = Number(service.price) - Number(service.cost);
                  return (
                    <TableRow key={service.id}>
                      <TableCell>{formatDate(service.date)}</TableCell>
                      <TableCell className="max-w-56">
                        <p className="truncate font-medium">{service.title}</p>
                        {service.equipment && (
                          <p className="truncate text-xs text-muted-foreground">
                            {service.equipment}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {service.customer?.name ?? "—"}
                      </TableCell>
                      <TableCell>
                        <ServiceStatusBadge status={service.status} />
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatBRL(Number(service.price))}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatBRL(Number(service.cost))}
                      </TableCell>
                      <TableCell className="text-right font-medium text-emerald-600">
                        {formatBRL(profit)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end">
                          <ServiceDialog
                            customers={customerOptions}
                            service={{
                              id: service.id,
                              date: service.date.toISOString().slice(0, 10),
                              title: service.title,
                              description: service.description,
                              customerId: service.customerId,
                              equipment: service.equipment,
                              price: Number(service.price),
                              cost: Number(service.cost),
                              status: service.status,
                            }}
                          />
                          <ConfirmDeleteButton
                            title="Excluir serviço"
                            description={`Tem certeza que deseja excluir o serviço "${service.title}"?`}
                            action={deleteService.bind(null, service.id)}
                            successMessage="Serviço excluído."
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
