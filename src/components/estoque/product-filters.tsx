"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SORT_DEFAULT,
  SORT_OPTIONS,
  STOCK_FILTER_DEFAULT,
  STOCK_FILTER_OPTIONS,
  parseSort,
  parseStockFilter,
} from "@/lib/product-filters";
import type { CategoryOption } from "./product-dialog";

const ALL = "todas";

export function ProductFilters({
  categories,
}: {
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // O valor padrão de cada filtro não vai para a URL.
  function updateParam(key: string, value: string, defaultValue = "") {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== defaultValue) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.replace(`/estoque?${params.toString()}`);
  }

  const categoryItems = [
    { value: ALL, label: "Todas as categorias" },
    ...categories.map((c) => ({ value: c.id, label: c.name })),
  ];

  // Selects controlados pela URL: assim o link "ver produtos sem estoque"
  // (navegação fora deste componente) também atualiza o rótulo exibido.
  return (
    <div className="mb-4 flex flex-wrap gap-3">
      <div className="relative min-w-52 flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Buscar produto..."
          defaultValue={searchParams.get("q") ?? ""}
          onChange={(e) => updateParam("q", e.target.value)}
        />
      </div>
      <Select
        value={searchParams.get("categoria") ?? ALL}
        onValueChange={(v) => updateParam("categoria", v ?? ALL, ALL)}
        items={categoryItems}
      >
        <SelectTrigger className="w-48" aria-label="Categoria">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {categoryItems.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={parseStockFilter(searchParams.get("estoque"))}
        onValueChange={(v) =>
          updateParam("estoque", v ?? STOCK_FILTER_DEFAULT, STOCK_FILTER_DEFAULT)
        }
        items={[...STOCK_FILTER_OPTIONS]}
      >
        <SelectTrigger className="w-40" aria-label="Disponibilidade">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {STOCK_FILTER_OPTIONS.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={parseSort(searchParams.get("ordem"))}
        onValueChange={(v) =>
          updateParam("ordem", v ?? SORT_DEFAULT, SORT_DEFAULT)
        }
        items={[...SORT_OPTIONS]}
      >
        <SelectTrigger className="w-56" aria-label="Ordenação">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SORT_OPTIONS.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
