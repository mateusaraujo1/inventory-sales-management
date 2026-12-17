/**
 * Carga de carnês a partir de um JSON FORA do repositório (dados de clientes):
 *
 *   npx tsx prisma/seed-installments.ts <arquivo.json>           # só mostra
 *   npx tsx prisma/seed-installments.ts <arquivo.json> --apply   # grava
 *
 * Idempotente: cada carnê tem uma `key`, que vira o id no banco; os que já
 * existem são ignorados. Clientes são achados pelo nome (sem acento/caixa).
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { addMonths, sumMoney } from "../src/lib/installments";
import { normalizeText } from "../src/lib/utils";

const base = {
  key: z.string().regex(/^[a-z0-9-]+$/),
  customer: z.string().trim().min(1),
  description: z.string().trim().min(1),
};
const fileSchema = z.array(
  z.union([
    z.strictObject({
      ...base,
      firstDueDate: z.iso.date(),
      amounts: z.array(z.number().positive()).min(1),
    }),
    z.strictObject({ ...base, balance: z.number().positive() }),
  ]),
);
type PlanEntry = z.infer<typeof fileSchema>[number];

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

function totalOf(plan: PlanEntry): number {
  return "amounts" in plan ? sumMoney(plan.amounts) : plan.balance;
}

async function load(plans: PlanEntry[], apply: boolean) {
  await prisma.$transaction(
    async (tx) => {
      const customers = await tx.customer.findMany({
        select: { id: true, name: true },
      });

      for (const plan of plans) {
        const id = `carga-${plan.key}`;
        const total = totalOf(plan);
        const label = `${plan.customer} / ${plan.description} / R$ ${total.toFixed(2)}`;

        if ((await tx.installmentPlan.count({ where: { id } })) > 0) {
          console.log(`= já existe: ${label}`);
          continue;
        }

        const matches = customers.filter(
          (c) => normalizeText(c.name) === normalizeText(plan.customer),
        );
        if (matches.length > 1) {
          throw new Error(`Mais de um cliente chamado "${plan.customer}".`);
        }
        let customer = matches[0];
        if (!customer) {
          console.log(`+ novo cliente: ${plan.customer}`);
          customer = apply
            ? await tx.customer.create({ data: { name: plan.customer } })
            : { id: "", name: plan.customer };
          customers.push(customer);
        }

        console.log(`+ carnê: ${label}`);
        if (!apply) continue;
        await tx.installmentPlan.create({
          data: {
            id,
            type: "amounts" in plan ? "PARCELADO" : "SALDO_LIVRE",
            customerId: customer.id,
            description: plan.description,
            totalAmount: total,
            trackProfit: false, // valor investido desconhecido
            installments:
              "amounts" in plan
                ? {
                    create: plan.amounts.map((amount, i) => ({
                      number: i + 1,
                      amount,
                      dueDate: new Date(addMonths(plan.firstDueDate, i)),
                    })),
                  }
                : undefined,
          },
        });
      }
    },
    { timeout: 60_000 },
  );
}

async function main() {
  const [path, flag] = process.argv.slice(2);
  if (!path) throw new Error("Informe o caminho do arquivo JSON.");
  const apply = flag === "--apply";
  const plans = fileSchema.parse(JSON.parse(readFileSync(path, "utf8")));
  if (new Set(plans.map((p) => p.key)).size !== plans.length) {
    throw new Error("Há `key` repetida no arquivo.");
  }

  await load(plans, apply);
  console.log(
    `${plans.length} carnês no arquivo, total R$ ${sumMoney(plans.map(totalOf)).toFixed(2)}.` +
      (apply ? " Carga gravada." : " Simulação: nada gravado (use --apply)."),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
