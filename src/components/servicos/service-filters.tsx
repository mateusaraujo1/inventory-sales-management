"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SERVICE_PRIORITIES,
  SERVICE_PRIORITY_LABELS,
  SERVICE_STATUSES,
  SERVICE_STATUS_LABELS,
  parseServicePriority,
  parseServiceStatus,
} from "@/lib/services";

const ALL = "todos";

const statusItems = [
  { value: ALL, label: "Todos os status" },
  ...SERVICE_STATUSES.map((value) => ({
    value,
    label: SERVICE_STATUS_LABELS[value],
  })),
];

const priorityItems = [
  { value: ALL, label: "Todas as prioridades" },
  // Alta primeiro, como na listagem.
  ...[...SERVICE_PRIORITIES].reverse().map((value) => ({
    value,
    label: SERVICE_PRIORITY_LABELS[value],
  })),
];

export function ServiceFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();

  function updateParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== ALL) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.replace(`/servicos?${params.toString()}`);
  }

  return (
    <div className="mb-4 flex flex-wrap gap-3">
      <Select
        value={parseServiceStatus(searchParams.get("status")) ?? ALL}
        onValueChange={(v) => updateParam("status", v)}
        items={statusItems}
      >
        <SelectTrigger className="w-52" aria-label="Filtrar por status">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {statusItems.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={parseServicePriority(searchParams.get("prioridade")) ?? ALL}
        onValueChange={(v) => updateParam("prioridade", v)}
        items={priorityItems}
      >
        <SelectTrigger className="w-52" aria-label="Filtrar por prioridade">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {priorityItems.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
