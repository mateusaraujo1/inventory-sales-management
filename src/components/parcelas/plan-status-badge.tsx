import { Badge } from "@/components/ui/badge";
import {
  DUE_SOON_DAYS,
  type InstallmentView,
  type PlanView,
} from "@/lib/installments";

const COLORS = {
  gray: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  blue: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  red: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  green:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
};

function ColorBadge({
  color,
  children,
}: {
  color: keyof typeof COLORS;
  children: React.ReactNode;
}) {
  return (
    <Badge variant="secondary" className={COLORS[color]}>
      {children}
    </Badge>
  );
}

export function InstallmentStatusBadge({
  installment,
}: {
  installment: InstallmentView;
}) {
  const { status, daysUntilDue } = installment;
  if (status === "PAGA") return <ColorBadge color="green">Paga</ColorBadge>;
  if (status === "ATRASADA") {
    return <ColorBadge color="red">Atrasada</ColorBadge>;
  }
  return (
    <>
      {daysUntilDue <= DUE_SOON_DAYS && (
        <ColorBadge color="amber">
          {daysUntilDue === 0
            ? "Vence hoje"
            : daysUntilDue === 1
              ? "Vence amanhã"
              : `Vence em ${daysUntilDue} dias`}
        </ColorBadge>
      )}
      {status === "PARCIAL" ? (
        <ColorBadge color="blue">Parcial</ColorBadge>
      ) : (
        daysUntilDue > DUE_SOON_DAYS && (
          <ColorBadge color="gray">Pendente</ColorBadge>
        )
      )}
    </>
  );
}

/** Situação do carnê: quitado, saldo livre ou o status da próxima parcela. */
export function PlanStatusBadge({ plan }: { plan: PlanView }) {
  if (plan.settled) return <ColorBadge color="green">Quitado</ColorBadge>;
  if (!plan.next) return <ColorBadge color="gray">Saldo livre</ColorBadge>;
  return <InstallmentStatusBadge installment={plan.next} />;
}
