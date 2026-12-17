import { Badge } from "@/components/ui/badge";
import { SERVICE_PRIORITY_LABELS, type ServicePriority } from "@/lib/services";

const PRIORITY_CLASSES: Record<ServicePriority, string> = {
  BAIXA: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  MEDIA:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300",
  ALTA: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
};

export function ServicePriorityBadge({
  priority,
}: {
  priority: ServicePriority;
}) {
  return (
    <Badge variant="secondary" className={PRIORITY_CLASSES[priority]}>
      {SERVICE_PRIORITY_LABELS[priority]}
    </Badge>
  );
}
