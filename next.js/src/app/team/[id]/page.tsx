import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/permissions";
import { deletableRoles } from "@/lib/roles";
import { AppShell } from "@/components/ui/app-shell";
import { RemoveStaff, RestoreStaff } from "@/components/ui/staff-buttons";
import { Button } from "@/components/ui/button";
import { setArchitectProjects } from "@/lib/team-actions";

async function ArchitectView({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireStaff();
  if (!deletableRoles(viewer.role).includes("ARQUITECTO")) notFound();
  const { id } = await params;

  const [person, projects] = await Promise.all([
    prisma.user.findFirst({
      where: { id, role: "ARQUITECTO", status: { in: ["APROBADO", "INACTIVO"] } },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        memberships: { select: { projectId: true } },
      },
    }),
    prisma.project.findMany({
      where: { status: "ACTIVO" },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  if (!person) notFound();

  const assigned = new Set(person.memberships.map((m) => m.projectId));
  const removed = person.status === "INACTIVO";
  const displayName = person.name ?? person.email;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <Link
          href="/team"
          className="rounded-md border border-linea bg-white px-4 py-2 text-sm font-medium hover:bg-muted"
        >
          ← Arquitectos
        </Link>
        {removed ? (
          <RestoreStaff userId={person.id} />
        ) : (
          <RemoveStaff userId={person.id} name={displayName} />
        )}
      </div>

      <div>
        <h1 className="wide text-3xl font-semibold tracking-tight">{displayName}</h1>
        <p className="text-grafito-2">
          {person.name && `${person.email} · `}
          {removed ? (
            <span className="font-semibold text-st-rechazado">Eliminado (acceso desactivado)</span>
          ) : (
            `Asignado a ${assigned.size} ${assigned.size === 1 ? "proyecto" : "proyectos"}`
          )}
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="semi text-lg font-semibold">Proyectos asignados</h2>
        {removed ? (
          <p className="text-grafito-2">Restaura la cuenta para asignarle proyectos.</p>
        ) : projects.length === 0 ? (
          <p className="text-grafito-2">No hay proyectos activos.</p>
        ) : (
          <form action={setArchitectProjects.bind(null, person.id)} className="space-y-3">
            <ul className="grid gap-2 sm:grid-cols-2">
              {projects.map((p) => (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-md border border-linea bg-white p-3">
                    <input
                      type="checkbox"
                      name="projectId"
                      value={p.id}
                      defaultChecked={assigned.has(p.id)}
                      className="h-4 w-4 accent-tinta"
                    />
                    <span className="truncate">{p.name}</span>
                  </label>
                </li>
              ))}
            </ul>
            <Button type="submit">Guardar asignaciones</Button>
          </form>
        )}
      </section>
    </div>
  );
}

export default function ArchitectPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AppShell>
      <Suspense fallback={<p>Cargando…</p>}>
        <ArchitectView params={params} />
      </Suspense>
    </AppShell>
  );
}