/**
 * Cria um usuário que só visualiza o estoque (ou redefine a senha dele):
 *
 *   npx tsx prisma/create-stock-user.ts <email> "<nome>"
 *
 * A senha vem de STOCK_USER_PASSWORD ou é gerada, e aparece só nesta saída.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  const email = z.email("E-mail inválido.").parse(process.argv[2]);
  const name = z.string().trim().min(1).parse(process.argv[3]);
  const password =
    process.env.STOCK_USER_PASSWORD || randomBytes(9).toString("base64url");

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && existing.role !== "ESTOQUE_LEITURA") {
    throw new Error(`${email} é administrador; nada foi alterado.`);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash },
    create: { email, name, passwordHash, role: "ESTOQUE_LEITURA" },
  });
  console.log(
    `${existing ? "Senha redefinida" : "Usuário criado"}. Login: ${email} / senha: ${password}`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
