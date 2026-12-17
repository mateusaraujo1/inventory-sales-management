import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
      },
      authorize: async (credentials) => {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;
        if (!email || !password) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
});

/**
 * Usuário da sessão, lido do banco (uma vez por requisição): mudar o perfil ou
 * excluir o usuário vale na hora, sem esperar o JWT expirar.
 */
export const getCurrentUser = cache(async () => {
  const email = (await auth())?.user?.email;
  if (!email) return null;
  return prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, role: true },
  });
});

/** Qualquer usuário logado. Só para o layout e as páginas de /estoque. */
export async function requireStockViewer() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Exige administrador. Padrão em todas as páginas e server actions. */
export async function requireUser() {
  const user = await requireStockViewer();
  if (user.role !== "ADMIN") redirect("/estoque");
  return user;
}
