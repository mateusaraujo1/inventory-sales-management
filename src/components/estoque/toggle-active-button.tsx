"use client";

import { useTransition } from "react";
import { Power } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toggleProductActive } from "@/actions/products";

export function ToggleActiveButton({
  productId,
  active,
}: {
  productId: string;
  active: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await toggleProductActive(productId);
      if (result.ok) {
        toast.success(active ? "Produto desativado." : "Produto reativado.");
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={active ? "Desativar" : "Reativar"}
      title={active ? "Desativar produto" : "Reativar produto"}
      onClick={handleClick}
      disabled={pending}
    >
      <Power
        className={cn(
          "h-4 w-4",
          active ? "text-muted-foreground" : "text-emerald-600",
        )}
      />
    </Button>
  );
}
