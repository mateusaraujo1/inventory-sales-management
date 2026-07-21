import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  const email = process.env.ADMIN_EMAIL ?? "admin@mtech.com";
  const password = process.env.ADMIN_PASSWORD ?? "mtech2026";
  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, name: "M-Tech Informática", passwordHash },
  });

  const categories = [
    "Peças de PC",
    "Periféricos",
    "Acessórios de Celular",
    "Celulares",
  ];
  for (const name of categories) {
    await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // Categorias financeiras iniciais ("Produtos em estoque" é virtual — não é semeada)
  const expenseCategories = ["Pessoal", "Loja", "Investimento"];
  for (const name of expenseCategories) {
    await prisma.expenseCategory.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  console.log(`Seed concluído. Login: ${email} / senha: ${password}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
