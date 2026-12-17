import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { todayInBrazil } from "@/lib/format";
import { comparePlans, derivePlan, summarizePlans } from "@/lib/installments";

/** Carnês já com saldo, status e lucro derivados (só no servidor). */
export async function getPlans(where?: Prisma.InstallmentPlanWhereInput) {
  const today = todayInBrazil();
  const records = await prisma.installmentPlan.findMany({
    where,
    include: {
      customer: { select: { name: true } },
      installments: true,
      payments: true,
    },
  });
  return records.map((r) => derivePlan(r, today)).sort(comparePlans);
}

export async function getPlansSummary() {
  return summarizePlans(await getPlans(), todayInBrazil());
}
