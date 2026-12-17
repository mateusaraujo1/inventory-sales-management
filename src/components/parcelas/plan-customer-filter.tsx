"use client";

import { useRouter } from "next/navigation";
import { Combobox } from "@/components/ui/combobox";
import type { CustomerOption } from "@/components/clientes/customer-select";

const ALL = "todos";

export function PlanCustomerFilter({
  customers,
  customerId,
  showSettled,
}: {
  customers: CustomerOption[];
  customerId?: string;
  showSettled: boolean;
}) {
  const router = useRouter();

  return (
    <Combobox
      className="w-56"
      aria-label="Filtrar por cliente"
      value={customerId ?? ALL}
      onValueChange={(v) => {
        const params = new URLSearchParams();
        if (v && v !== ALL) params.set("cliente", v);
        if (showSettled) params.set("quitados", "1");
        router.replace(`/parcelas?${params}`, { scroll: false });
      }}
      items={[
        { value: ALL, label: "Todos os clientes" },
        ...customers.map((c) => ({ value: c.id, label: c.name })),
      ]}
      searchPlaceholder="Pesquisar cliente..."
    />
  );
}
