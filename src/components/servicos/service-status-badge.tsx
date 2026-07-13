import { Badge } from "@/components/ui/badge";

export const SERVICE_STATUS_LABELS: Record<string, string> = {
  ORCAMENTO: "Orçamento",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDO: "Concluído",
  ENTREGUE: "Entregue",
};

const STATUS_CLASSES: Record<string, string> = {
  ORCAMENTO: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  EM_ANDAMENTO: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  CONCLUIDO: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  ENTREGUE: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

export function ServiceStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="secondary" className={STATUS_CLASSES[status]}>
      {SERVICE_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}
