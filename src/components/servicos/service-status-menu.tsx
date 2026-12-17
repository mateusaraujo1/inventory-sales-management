"use client";

import { useTransition } from "react";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ServiceStatusBadge } from "@/components/servicos/service-status-badge";
import { updateServiceStatus } from "@/actions/services";
import {
  SERVICE_STATUSES,
  SERVICE_STATUS_LABELS,
  type ServiceStatus,
} from "@/lib/services";

/** Badge de status clicável: troca o status sem abrir o formulário. */
export function ServiceStatusMenu({
  id,
  status,
}: {
  id: string;
  status: ServiceStatus;
}) {
  const [pending, startTransition] = useTransition();

  function handleChange(next: ServiceStatus) {
    if (next === status) return;
    startTransition(async () => {
      const result = await updateServiceStatus(id, next);
      if (result.ok) {
        toast.success(`Status alterado para ${SERVICE_STATUS_LABELS[next]}.`);
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="cursor-pointer rounded-4xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
        aria-label={`Status: ${SERVICE_STATUS_LABELS[status]}. Alterar`}
        disabled={pending}
      >
        <ServiceStatusBadge status={status}>
          <ChevronDown />
        </ServiceStatusBadge>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        <DropdownMenuRadioGroup
          value={status}
          onValueChange={(v) => handleChange(v as ServiceStatus)}
        >
          {SERVICE_STATUSES.map((value) => (
            <DropdownMenuRadioItem key={value} value={value} closeOnClick>
              <ServiceStatusBadge status={value} />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
