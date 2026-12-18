import Link from "next/link";
import { prisma } from "@/lib/db";
import { daysUntil, dueTone, formatDay, greeting, type DueTone } from "@/lib/date";

const TONES: Record<DueTone, string> = {
  red: "bg-st-rechazado-bg text-st-rechazado",
  yellow: "bg-st-cambios-bg text-st-cambios",
  green: "bg-st-aprobado-bg text-st-aprobado",
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export async function ClientDashboard({ userId, name }: { userId: string; name: string }) {
  const memberships = await prisma.projectMember.findMany({
    where: { userId, role: "CLIENTE", project: { status: "ACTIVO" } },
    select: {
      project: {
        select: {
          id: true,
          name: true,
          phases: { orderBy: { order: "asc" }, select: { id: true, name: true, dueDate: true } },
          members: {
            where: { user: { role: { in: ["ARQUITECTO", "ADMIN"] }, status: "APROBADO" } },
            select: { user: { select: { name: true, email: true } } },
          },
          _count: { select: { files: true } },
        },
      },
    },
    orderBy: { project: { createdAt: "desc" } },
  });

  return (
    <>
      <div>
        <h1 className="wide text-4xl font-semibold tracking-tight">
          {greeting()}, {name}
        </h1>
        <p className="mt-1 text-grafito-2">
          {memberships.length === 0
            ? "Aún no tienes proyectos asignados. Cuando el estudio te invite a uno, aparecerá aquí."
            : `Tienes ${plural(memberships.length, "proyecto", "proyectos")} con el estudio.`}
        </p>
      </div>

      {memberships.map(({ project }) => {
        const architects = project.members.map((m) => m.user.name ?? m.user.email).join(", ");
        return (
          <section
            key={project.id}
            className="space-y-4 rounded-[10px] border border-linea bg-white p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="wide text-2xl font-semibold">{project.name}</h2>
                <p className="text-sm text-grafito-2">
                  Tu arquitecto: {architects || "por asignar"} ·{" "}
                  {plural(project._count.files, "archivo", "archivos")}
                </p>
              </div>
              <Link
                href={`/projects/${project.id}`}
                className="rounded-md bg-tinta px-4 py-2 text-sm font-semibold text-white hover:bg-tinta/90"
              >
                Abrir proyecto
              </Link>
            </div>

            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {project.phases.map((phase) => {
                const days = daysUntil(phase.dueDate);
                return (
                  <li
                    key={phase.id}
                    className="flex items-center gap-3 rounded-md border border-linea p-2"
                  >
                    <div
                      className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[2px] ${TONES[dueTone(days)]}`}
                    >
                      <span className="wide text-lg font-bold leading-none">
                        {days < 0 ? `−${Math.abs(days)}` : days}
                      </span>
                      <span className="text-[10px] font-semibold">
                        {Math.abs(days) === 1 ? "día" : "días"}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{phase.name}</p>
                      <p className="truncate text-xs text-grafito-2">{formatDay(phase.dueDate)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}