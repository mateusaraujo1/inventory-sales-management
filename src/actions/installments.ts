"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ActionResult, actionError, actionOk } from "@/lib/action-result";
import { formatDate } from "@/lib/format";
import {
  addMonths,
  DEFAULT_PLAN_DESCRIPTION,
  MAX_INSTALLMENTS,
  sumMoney,
  toCents,
} from "@/lib/installments";

const MAX_AMOUNT = 99_999_999.99; // Decimal(10,2)

function money(label: string) {
  return z
    .number({ message: `${label}: valor inválido.` })
    .min(0.01, `${label}: o valor deve ser maior que zero.`)
    .max(MAX_AMOUNT, `${label}: valor muito alto.`)
    .transform((value) => toCents(value) / 100);
}

const detailsShape = {
  customerId: z.string().min(1, "Selecione o cliente."),
  description: z.string().trim().max(120).optional(),
  note: z.string().trim().max(500).optional(),
  trackProfit: z.boolean(),
  costAmount: z
    .number({ message: "Valor investido inválido." })
    .nonnegative("O valor investido não pode ser negativo.")
    .max(MAX_AMOUNT, "Valor investido muito alto.")
    .nullable(),
};

const COST_REQUIRED = "Informe o valor investido para calcular o lucro.";

const detailsSchema = z
  .object(detailsShape)
  .refine((d) => !d.trackProfit || d.costAmount !== null, COST_REQUIRED);

const createSchema = z
  .discriminatedUnion("type", [
    z.object({
      ...detailsShape,
      type: z.literal("PARCELADO"),
      installments: z
        .array(
          z.object({
            amount: money("Parcela"),
            dueDate: z.iso.date("Informe o vencimento de todas as parcelas."),
          }),
        )
        .min(1, "Informe pelo menos uma parcela.")
        .max(MAX_INSTALLMENTS, `No máximo ${MAX_INSTALLMENTS} parcelas.`),
    }),
    z.object({
      ...detailsShape,
      type: z.literal("SALDO_LIVRE"),
      totalAmount: money("Saldo devedor"),
    }),
  ])
  .refine((d) => !d.trackProfit || d.costAmount !== null, COST_REQUIRED);

const paymentSchema = z.object({
  amount: money("Pagamento"),
  paidAt: z.iso.date("Informe a data do pagamento."),
  note: z.string().trim().max(300).optional(),
});

const dueDateSchema = z.object({
  installmentId: z.string().min(1),
  dueDate: z.iso.date("Informe o novo vencimento."),
  shiftFollowing: z.boolean(),
});

export type PlanDetailsInput = z.input<typeof detailsSchema>;
export type CreatePlanInput = z.input<typeof createSchema>;

type PaymentInput = z.input<typeof paymentSchema>;
/** `excess` é quanto o total pago passou do valor do carnê. */
type PaymentResult = ActionResult & { settled?: boolean; excess?: number };

const PLAN_NOT_FOUND = "Carnê não encontrado. Ele pode ter sido excluído.";

function toDetails(data: z.output<typeof detailsSchema>) {
  return {
    customerId: data.customerId,
    description: data.description || DEFAULT_PLAN_DESCRIPTION,
    note: data.note || null,
    trackProfit: data.trackProfit,
    costAmount: data.trackProfit ? data.costAmount : null,
  };
}

async function customerExists(id: string) {
  return (await prisma.customer.count({ where: { id } })) > 0;
}

function revalidatePlans() {
  revalidatePath("/parcelas");
  revalidatePath("/parcelas/[id]", "page");
  revalidatePath("/clientes");
  revalidatePath("/clientes/[id]", "page");
  revalidatePath("/financeiro");
  revalidatePath("/");
}

export async function createInstallmentPlan(
  input: CreatePlanInput,
): Promise<ActionResult> {
  await requireUser();
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);
  const data = parsed.data;

  const installments = data.type === "PARCELADO" ? data.installments : [];
  if (installments.some((i, n) => n > 0 && i.dueDate < installments[n - 1].dueDate)) {
    return actionError("Os vencimentos das parcelas precisam estar em ordem.");
  }
  const totalAmount =
    data.type === "PARCELADO"
      ? sumMoney(installments.map((i) => i.amount))
      : data.totalAmount;
  if (totalAmount > MAX_AMOUNT) return actionError("Valor total muito alto.");
  if (!(await customerExists(data.customerId))) {
    return actionError("Cliente não encontrado.");
  }

  await prisma.installmentPlan.create({
    data: {
      ...toDetails(data),
      type: data.type,
      totalAmount,
      installments: {
        create: installments.map((i, index) => ({
          number: index + 1,
          amount: i.amount,
          dueDate: new Date(i.dueDate),
        })),
      },
    },
  });
  revalidatePlans();
  return actionOk;
}

/** Valores e tipo não mudam depois de criado; vencimentos em updateInstallmentDueDate. */
export async function updateInstallmentPlan(
  input: PlanDetailsInput & { id: string },
): Promise<ActionResult> {
  await requireUser();
  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);
  if (!(await customerExists(parsed.data.customerId))) {
    return actionError("Cliente não encontrado.");
  }

  const { count } = await prisma.installmentPlan.updateMany({
    where: { id: input.id },
    data: toDetails(parsed.data),
  });
  revalidatePlans();
  return count > 0 ? actionOk : actionError(PLAN_NOT_FOUND);
}

/**
 * Muda o vencimento de uma parcela. Com shiftFollowing, as seguintes passam a
 * vencer no mesmo dia dos meses seguintes ao novo vencimento.
 */
export async function updateInstallmentDueDate(
  input: z.input<typeof dueDateSchema>,
): Promise<ActionResult> {
  await requireUser();
  const parsed = dueDateSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);
  const { installmentId, dueDate, shiftFollowing } = parsed.data;

  const installment = await prisma.installment.findUnique({
    where: { id: installmentId },
    include: { plan: { include: { installments: true } } },
  });
  if (!installment) return actionError("Parcela não encontrada.");

  const siblings = installment.plan.installments;
  const previous = siblings.find((i) => i.number === installment.number - 1);
  const next = siblings.find((i) => i.number === installment.number + 1);
  const newDate = new Date(dueDate);
  if (previous && newDate < previous.dueDate) {
    return actionError(
      `O vencimento não pode ser antes da parcela anterior (${formatDate(previous.dueDate)}).`,
    );
  }
  if (!shiftFollowing && next && newDate > next.dueDate) {
    return actionError(
      `O vencimento passa da parcela seguinte (${formatDate(next.dueDate)}). Marque a opção de ajustar as seguintes.`,
    );
  }

  const targets = siblings.filter(
    (i) =>
      i.id === installment.id ||
      (shiftFollowing && i.number > installment.number),
  );
  await prisma.$transaction(
    targets.map((i) =>
      prisma.installment.update({
        where: { id: i.id },
        data: {
          dueDate: new Date(addMonths(dueDate, i.number - installment.number)),
        },
      }),
    ),
  );
  revalidatePlans();
  return actionOk;
}

export async function deleteInstallmentPlan(id: string): Promise<ActionResult> {
  await requireUser();
  // Excluir algo já excluído (ex.: em outra aba) não é erro
  await prisma.installmentPlan.deleteMany({ where: { id } });
  revalidatePlans();
  return actionOk;
}

function toPaymentData(data: z.output<typeof paymentSchema>) {
  return {
    amount: data.amount,
    paidAt: new Date(data.paidAt),
    note: data.note || null,
  };
}

async function paymentResult(planId: string): Promise<PaymentResult> {
  const plan = await prisma.installmentPlan.findUnique({
    where: { id: planId },
    select: { totalAmount: true, payments: { select: { amount: true } } },
  });
  if (!plan) return actionError(PLAN_NOT_FOUND);
  const paid = plan.payments.reduce((sum, p) => sum + toCents(p.amount), 0);
  const overTotal = paid - toCents(plan.totalAmount);
  return {
    ...actionOk,
    settled: overTotal >= 0,
    excess: Math.max(0, overTotal) / 100,
  };
}

/** Aceita qualquer valor > 0, inclusive acima do saldo. */
export async function registerPayment(
  input: PaymentInput & { planId: string },
): Promise<PaymentResult> {
  await requireUser();
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);
  const { planId } = input;

  const exists = await prisma.installmentPlan.count({ where: { id: planId } });
  if (exists === 0) return actionError(PLAN_NOT_FOUND);

  await prisma.installmentPayment.create({
    data: { planId, ...toPaymentData(parsed.data) },
  });
  revalidatePlans();
  return paymentResult(planId);
}

export async function updatePayment(
  input: PaymentInput & { id: string },
): Promise<PaymentResult> {
  await requireUser();
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0].message);

  const payment = await prisma.installmentPayment.findUnique({
    where: { id: input.id },
    select: { planId: true },
  });
  if (!payment) {
    return actionError("Pagamento não encontrado. Ele pode ter sido excluído.");
  }

  await prisma.installmentPayment.update({
    where: { id: input.id },
    data: toPaymentData(parsed.data),
  });
  revalidatePlans();
  return paymentResult(payment.planId);
}

export async function deletePayment(id: string): Promise<ActionResult> {
  await requireUser();
  await prisma.installmentPayment.deleteMany({ where: { id } });
  revalidatePlans();
  return actionOk;
}
