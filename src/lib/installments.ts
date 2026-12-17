/**
 * Regras dos carnês (/parcelas). A fonte da verdade são os pagamentos: saldo,
 * status das parcelas e lucro são derivados aqui, na leitura. Datas em
 * yyyy-MM-dd (ordenam como texto); somas em centavos para não acumular erro.
 */

export const PLAN_TYPES = ["PARCELADO", "SALDO_LIVRE"] as const;
export type PlanType = (typeof PLAN_TYPES)[number];

export const PLAN_TYPE_LABELS: Record<PlanType, string> = {
  PARCELADO: "Parcelado",
  SALDO_LIVRE: "Saldo livre",
};

export const DEFAULT_PLAN_DESCRIPTION = "Carnê";
export const MAX_INSTALLMENTS = 120;

/** Parcela que vence em até N dias ganha destaque âmbar. */
export const DUE_SOON_DAYS = 7;
/** Janela do card "Vence nos próximos 30 dias". */
export const UPCOMING_DAYS = 30;

export type InstallmentStatus = "PAGA" | "PARCIAL" | "PENDENTE" | "ATRASADA";

export type InstallmentView = {
  id: string;
  number: number;
  amount: number;
  paid: number;
  remaining: number;
  dueDate: string;
  daysUntilDue: number;
  status: InstallmentStatus;
};

export type PaymentView = {
  id: string;
  amount: number;
  paidAt: string;
  note: string | null;
};

export type PlanView = {
  id: string;
  type: PlanType;
  customerId: string;
  customerName: string;
  description: string;
  note: string | null;
  total: number;
  paid: number;
  /** Quanto falta receber (nunca negativo). */
  balance: number;
  /** Quanto foi pago além do total. */
  excess: number;
  settled: boolean;
  /** Data do pagamento que quitou o carnê. */
  settledAt: string | null;
  trackProfit: boolean;
  cost: number | null;
  /** Previsto até quitar, realizado em settledAt; null = apenas registro. */
  profit: number | null;
  installments: InstallmentView[];
  /** Primeira parcela ainda não paga por completo. */
  next: InstallmentView | null;
  /** Mais recentes primeiro. */
  payments: PaymentView[];
};

type DecimalLike = number | { toString(): string };

/** Formato do registro vindo do Prisma, com customer, installments e payments. */
export type PlanRecord = {
  id: string;
  type: PlanType;
  customerId: string;
  customer: { name: string };
  description: string;
  note: string | null;
  totalAmount: DecimalLike;
  trackProfit: boolean;
  costAmount: DecimalLike | null;
  installments: {
    id: string;
    number: number;
    amount: DecimalLike;
    dueDate: Date;
  }[];
  payments: {
    id: string;
    amount: DecimalLike;
    paidAt: Date;
    note: string | null;
    createdAt: Date;
  }[];
};

export function toCents(value: DecimalLike): number {
  return Math.round(Number(value) * 100);
}

function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** Mesmo dia, N meses depois; se o dia não existir, o último do mês. */
export function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return toDateKey(
    new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))),
  );
}

export function derivePlan(plan: PlanRecord, today: string): PlanView {
  const total = toCents(plan.totalAmount);
  const payments = [...plan.payments].sort(
    (a, b) =>
      a.paidAt.getTime() - b.paidAt.getTime() ||
      a.createdAt.getTime() - b.createdAt.getTime(),
  );

  let paid = 0;
  let settledAt: string | null = null;
  for (const payment of payments) {
    paid += toCents(payment.amount);
    if (settledAt === null && paid >= total) {
      settledAt = toDateKey(payment.paidAt);
    }
  }

  // Pagamentos abatem as parcelas em ordem (FIFO)
  let available = paid;
  const installments = [...plan.installments]
    .sort((a, b) => a.number - b.number)
    .map((installment): InstallmentView => {
      const amount = toCents(installment.amount);
      const covered = Math.min(available, amount);
      available -= covered;
      const dueDate = toDateKey(installment.dueDate);
      let status: InstallmentStatus = "PENDENTE";
      if (covered >= amount) status = "PAGA";
      else if (dueDate < today) status = "ATRASADA";
      else if (covered > 0) status = "PARCIAL";
      return {
        id: installment.id,
        number: installment.number,
        amount: amount / 100,
        paid: covered / 100,
        remaining: (amount - covered) / 100,
        dueDate,
        daysUntilDue: daysBetween(today, dueDate),
        status,
      };
    });

  const tracksProfit = plan.trackProfit && plan.costAmount !== null;

  return {
    id: plan.id,
    type: plan.type,
    customerId: plan.customerId,
    customerName: plan.customer.name,
    description: plan.description,
    note: plan.note,
    total: total / 100,
    paid: paid / 100,
    balance: Math.max(0, total - paid) / 100,
    excess: Math.max(0, paid - total) / 100,
    settled: paid >= total,
    settledAt,
    trackProfit: plan.trackProfit,
    cost: plan.costAmount === null ? null : Number(plan.costAmount),
    profit: tracksProfit ? (total - toCents(plan.costAmount!)) / 100 : null,
    installments,
    next: installments.find((i) => i.status !== "PAGA") ?? null,
    payments: payments
      .map((p) => ({
        id: p.id,
        amount: Number(p.amount),
        paidAt: toDateKey(p.paidAt),
        note: p.note,
      }))
      .reverse(),
  };
}

/** Soma em centavos para não acumular erro de ponto flutuante. */
export function sumMoney(values: number[]): number {
  return values.reduce((sum, value) => sum + toCents(value), 0) / 100;
}

export function summarizePlans(plans: PlanView[], today: string) {
  const open = plans.filter((p) => !p.settled);
  const unpaid = open
    .flatMap((p) => p.installments)
    .filter((i) => i.status !== "PAGA");
  const month = today.slice(0, 7);

  return {
    openCount: open.length,
    receivable: sumMoney(open.map((p) => p.balance)),
    upcoming: sumMoney(
      unpaid
        .filter((i) => i.daysUntilDue >= 0 && i.daysUntilDue <= UPCOMING_DAYS)
        .map((i) => i.remaining),
    ),
    overdue: sumMoney(
      unpaid.filter((i) => i.status === "ATRASADA").map((i) => i.remaining),
    ),
    expectedProfit: sumMoney(open.map((p) => p.profit ?? 0)),
    monthProfit: sumMoney(
      plans
        .filter((p) => p.settledAt?.startsWith(month))
        .map((p) => p.profit ?? 0),
    ),
  };
}

/** Mais urgentes primeiro; saldo livre e quitados (sem vencimento) no fim. */
export function comparePlans(a: PlanView, b: PlanView): number {
  return (
    Number(a.settled) - Number(b.settled) ||
    (a.next?.dueDate ?? "9999").localeCompare(b.next?.dueDate ?? "9999") ||
    a.description.localeCompare(b.description, "pt-BR")
  );
}
