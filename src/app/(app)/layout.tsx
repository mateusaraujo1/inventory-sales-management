import { requireStockViewer } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireStockViewer();

  return (
    <AppShell userName={user.name} stockOnly={user.role !== "ADMIN"}>
      {children}
    </AppShell>
  );
}
