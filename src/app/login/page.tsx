import Image from "next/image";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata = { title: "Entrar" };

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/");

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <Image
            src="/logo-icon.png"
            alt="Logo M-Tech"
            width={456}
            height={237}
            className="mx-auto mb-4 h-auto w-24"
            priority
          />
          <h1 className="text-2xl font-bold tracking-tight">
            M-Tech Informática
          </h1>
          <p className="text-sm text-muted-foreground">
            Gestão de estoque, vendas e serviços
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
