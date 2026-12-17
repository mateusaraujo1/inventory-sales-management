import { formatBRL, formatDate } from "@/lib/format";
import { formatServiceNumber } from "@/lib/services";

/**
 * Comprovante do cliente: só aparece na impressão. Não inclua custo nem lucro.
 */
export function ServiceReceipt({
  service,
}: {
  service: {
    number: number;
    date: Date;
    dueDate: Date | null;
    title: string;
    description: string | null;
    equipment: string | null;
    reportedIssue: string | null;
    accessories: string | null;
    price: number;
    customer: { name: string; phone: string | null } | null;
  };
}) {
  const rows: [string, string | null | undefined][] = [
    ["Cliente", service.customer?.name],
    ["Telefone", service.customer?.phone],
    ["Equipamento", service.equipment],
    ["Defeito relatado", service.reportedIssue],
    ["Acessórios deixados", service.accessories],
    ["Serviço", service.title],
    ["Detalhes", service.description],
    ["Entrada", formatDate(service.date)],
    ["Previsão de entrega", service.dueDate && formatDate(service.dueDate)],
    ["Valor", service.price > 0 ? formatBRL(service.price) : "A definir"],
  ];

  return (
    <div className="hidden text-sm text-black print:block">
      <div className="mb-6 flex items-end justify-between border-b border-black pb-3">
        <div>
          <p className="text-lg font-bold">M-Tech Informática</p>
          <p>Comprovante de ordem de serviço</p>
        </div>
        <p className="text-xl font-bold">
          {formatServiceNumber(service.number)}
        </p>
      </div>
      <dl className="space-y-2">
        {rows.map(
          ([label, value]) =>
            value && (
              <div key={label} className="flex gap-4">
                <dt className="w-44 shrink-0 font-semibold">{label}</dt>
                <dd className="whitespace-pre-wrap">{value}</dd>
              </div>
            ),
        )}
      </dl>
      <div className="mt-20 w-72 border-t border-black pt-1 text-center">
        Assinatura do cliente
      </div>
    </div>
  );
}
