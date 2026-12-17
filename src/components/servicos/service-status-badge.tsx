import { Badge } from "@/components/ui/badge";
import { SERVICE_STATUS_LABELS, type ServiceStatus } from "@/lib/services";

const STATUS_CLASSES: Record<ServiceStatus, string> = {
  ABERTO: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  ORCAMENTO:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  EM_ANDAMENTO:
    "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300",
  AGUARDANDO_PECA:
    "bg-orange-200 text-orange-900 dark:bg-orange-900/50 dark:text-orange-300",
  CONCLUIDO:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  ENTREGUE: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  CANCELADO: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
};

export function ServiceStatusBadge({
  status,
  children,
}: {
  status: ServiceStatus;
  /** Conteúdo extra após o rótulo (ex.: seta do menu). */
  children?: React.ReactNode;
}) {
  return (
    <Badge variant="secondary" className={STATUS_CLASSES[status]}>
      {SERVICE_STATUS_LABELS[status]}
      {children}
    </Badge>
  );
}
