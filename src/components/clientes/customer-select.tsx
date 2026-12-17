"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { CustomerDialog } from "@/components/clientes/customer-dialog";

export type CustomerOption = { id: string; name: string };

/** Seleção de cliente com busca e "+" para cadastrar um sem sair do formulário. */
export function CustomerSelect({
  id,
  customers,
  value,
  onValueChange,
  optional = false,
}: {
  id: string;
  customers: CustomerOption[];
  /** Id do cliente; "" = nenhum. */
  value: string;
  onValueChange: (customerId: string) => void;
  /** Oferece "Sem cliente". */
  optional?: boolean;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  // Recém-criados, até a página trazer a lista atualizada
  const [created, setCreated] = useState<CustomerOption[]>([]);

  const options = [
    ...customers,
    ...created.filter((c) => !customers.some((other) => other.id === c.id)),
  ].map((c) => ({ value: c.id, label: c.name }));

  return (
    <div className="flex gap-2">
      <Combobox
        id={id}
        value={value}
        onValueChange={(v) => onValueChange(v ?? "")}
        items={
          optional ? [{ value: "", label: "Sem cliente" }, ...options] : options
        }
        placeholder="Selecione o cliente"
        searchPlaceholder="Pesquisar cliente..."
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="shrink-0"
        aria-label="Novo cliente"
        title="Novo cliente"
        onClick={() => setDialogOpen(true)}
      >
        <Plus className="h-4 w-4" />
      </Button>
      <CustomerDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onCreated={(customer) => {
          setCreated((current) => [...current, customer]);
          onValueChange(customer.id);
        }}
      />
    </div>
  );
}
