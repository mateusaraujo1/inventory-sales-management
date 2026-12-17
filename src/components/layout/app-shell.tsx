"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HandCoins,
  LayoutDashboard,
  ListTodo,
  Package,
  ShoppingCart,
  Wrench,
  Users,
  Tags,
  Wallet,
  LogOut,
  Menu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/actions/auth";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/estoque", label: "Estoque", icon: Package },
  { href: "/vendas", label: "Vendas", icon: ShoppingCart },
  { href: "/parcelas", label: "A receber", icon: HandCoins },
  { href: "/financeiro", label: "Financeiro", icon: Wallet },
  { href: "/servicos", label: "Ordens de Serviço", icon: Wrench },
  { href: "/tarefas", label: "Tarefas", icon: ListTodo },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/categorias", label: "Categorias", icon: Tags },
];

type NavProps = {
  /** Usuário que só visualiza o estoque. */
  stockOnly: boolean;
  onNavigate?: () => void;
};

function NavLinks({ stockOnly, onNavigate }: NavProps) {
  const pathname = usePathname();
  const items = stockOnly
    ? navItems.filter((item) => item.href === "/estoque")
    : navItems;

  return (
    <nav className="flex flex-col gap-1 px-3">
      {items.map((item) => {
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary/10 font-semibold text-primary dark:bg-primary/15"
                : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarContent({ stockOnly, onNavigate }: NavProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-6 py-5">
        <Image
          src="/logo-icon.png"
          alt="Logo M-Tech"
          width={456}
          height={237}
          className="h-auto w-10"
          priority
        />
        <div>
          <p className="text-sm font-bold leading-tight">M-Tech</p>
          <p className="text-xs text-muted-foreground leading-tight">
            Informática
          </p>
        </div>
      </div>
      <NavLinks stockOnly={stockOnly} onNavigate={onNavigate} />
      <div className="mt-auto flex items-center gap-1 px-3 pb-4">
        <form action={logoutAction} className="flex-1">
          <Button
            type="submit"
            variant="ghost"
            className="w-full justify-start gap-3 text-muted-foreground"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </Button>
        </form>
        <ThemeToggle />
      </div>
    </div>
  );
}

export function AppShell({
  userName,
  stockOnly,
  children,
}: {
  userName: string;
  stockOnly: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen w-full">
      <aside className="hidden w-60 shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:block print:hidden">
        <div className="sticky top-0 h-screen">
          <SidebarContent stockOnly={stockOnly} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b bg-background px-4 md:hidden print:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger render={<Button variant="ghost" size="icon" />}>
              <Menu className="h-5 w-5" />
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <SidebarContent
                stockOnly={stockOnly}
                onNavigate={() => setOpen(false)}
              />
            </SheetContent>
          </Sheet>
          <Image
            src="/logo-icon.png"
            alt="Logo M-Tech"
            width={456}
            height={237}
            className="h-auto w-8"
            priority
          />
          <span className="whitespace-nowrap text-sm font-semibold">
            M-Tech Informática
          </span>
          <span className="ml-auto truncate text-xs text-muted-foreground">
            {userName}
          </span>
          <ThemeToggle />
        </header>

        <main className="flex-1 bg-muted/30 p-4 md:p-6 print:bg-white print:p-0">{children}</main>
      </div>
    </div>
  );
}
