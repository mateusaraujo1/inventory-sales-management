import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { todayInBrazil } from "@/lib/format";
import { DONE_VISIBLE_DAYS } from "@/lib/tasks";
import { PageHeader } from "@/components/shared/page-header";
import { TaskBoard } from "@/components/tarefas/task-board";
import { NewTaskButton } from "@/components/tarefas/task-dialog";

export const metadata = { title: "Tarefas" };
export const dynamic = "force-dynamic";

export default async function TarefasPage({
  searchParams,
}: {
  searchParams: Promise<{ feitas?: string | string[] }>;
}) {
  await requireUser();
  const showAllDone = (await searchParams).feitas === "todas";

  const doneSince = new Date();
  doneSince.setDate(doneSince.getDate() - DONE_VISIBLE_DAYS);

  const [tasks, oldDoneCount] = await Promise.all([
    prisma.task.findMany({
      where: showAllDone
        ? undefined
        : {
            OR: [
              { status: { not: "FEITO" } },
              { completedAt: { gte: doneSince } },
            ],
          },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    prisma.task.count({
      where: { status: "FEITO", completedAt: { lt: doneSince } },
    }),
  ]);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Tarefas"
        description="Afazeres da loja que não são ordens de serviço"
      >
        <NewTaskButton />
      </PageHeader>

      <TaskBoard
        today={todayInBrazil()}
        tasks={tasks.map((task) => ({
          id: task.id,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          dueDate: task.dueDate?.toISOString().slice(0, 10) ?? null,
          position: task.position,
        }))}
        doneFooter={
          oldDoneCount > 0 && (
            <Link
              href={showAllDone ? "/tarefas" : "/tarefas?feitas=todas"}
              scroll={false}
              className="text-primary underline-offset-4 hover:underline"
            >
              {showAllDone
                ? `Mostrar só os últimos ${DONE_VISIBLE_DAYS} dias`
                : `Ver todos (mais ${oldDoneCount})`}
            </Link>
          )
        }
      />
    </div>
  );
}
