import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL } from "@/lib/format";
import { sumMoney } from "@/lib/installments";
import { getPlans } from "@/lib/installments-data";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
import { CustomerDialog } from "@/components/clientes/customer-dialog";
import { deleteCustomer } from "@/actions/customers";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Clientes" };
export const dynamic = "force-dynamic";

export default async function ClientesPage() {
  await requireUser();

  const [customers, plans] = await Promise.all([
    prisma.customer.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: { select: { sales: true, services: true } },
      },
    }),
    getPlans(),
  ]);
  const owed = new Map<string, number>();
  for (const { customerId, balance } of plans) {
    owed.set(customerId, sumMoney([owed.get(customerId) ?? 0, balance]));
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Clientes"
        description="Clientes das vendas e dos serviços de assistência"
      >
        <CustomerDialog />
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Telefone</TableHead>
                <TableHead>Histórico</TableHead>
                <TableHead className="text-right">A receber</TableHead>
                <TableHead className="w-24 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Nenhum cliente cadastrado.
                  </TableCell>
                </TableRow>
              )}
              {customers.map((customer) => (
                <TableRow key={customer.id}>
                  <TableCell className="font-medium">
                    <Link
                      href={`/clientes/${customer.id}`}
                      className="hover:underline"
                    >
                      {customer.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {customer.phone ?? "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1.5">
                      <Badge variant="secondary">
                        {customer._count.sales} venda(s)
                      </Badge>
                      <Badge variant="secondary">
                        {customer._count.services} serviço(s)
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {owed.get(customer.id)
                      ? formatBRL(owed.get(customer.id)!)
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end">
                      <CustomerDialog customer={customer} />
                      <ConfirmDeleteButton
                        title="Excluir cliente"
                        description={`Tem certeza que deseja excluir o cliente "${customer.name}"?`}
                        action={deleteCustomer.bind(null, customer.id)}
                        successMessage="Cliente excluído."
                      />
                    </div>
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
