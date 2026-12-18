import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import type { UserRole } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/permissions";
import { AppShell } from "@/components/ui/app-shell";
import { RemoveStaff, RestoreStaff } from "@/components/ui/staff-buttons";
import { ROLE_LABEL, deletableRoles } from "@/lib/roles";
import Link from "next/link";

type Person = {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  _count: { memberships: number };
};

function Row({ p, children }: { p: Person; children: ReactNode }) {
  const n = p._count.memberships;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-linea bg-white p-4">
      <div className="min-w-0">
        <p className="truncate font-semibold">{p.name ?? p.email}</p>
        <p className="truncate text-sm text-grafito-2">
          {p.name && `${p.email} · `}
          {ROLE_LABEL[p.role]} · {n} {n === 1 ? "proyecto" : "proyectos"}
        </p>
      </div>
      {children}
    </li>
  );
}

async function TeamList() {
  const viewer = await requireStaff();
  const roles = deletableRoles(viewer.role).filter((r) => r !== "CLIENTE");
  if (roles.length === 0) notFound();

  const people = await prisma.user.findMany({
    where: { role: { in: roles }, status: { in: ["APROBADO", "INACTIVO"] } },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      _count: { select: { memberships: true } },
    },
    orderBy: [{ role: "asc" }, { email: "asc" }],
  });
  const active = people.filter((p) => p.status === "APROBADO");
  const removed = people.filter((p) => p.status === "INACTIVO");
  const link = (id: string) => (
  <Link
    href={`/team/${id}`}
    className="rounded-md border border-linea px-3 py-1.5 text-sm font-medium text-tinta hover:bg-tinta hover:text-white"
  >
    Ver proyectos →
  </Link>
);

  return (
    <>
      {active.length === 0 ? (
        <p className="text-grafito-2">Aún no hay personas en el equipo.</p>
      ) : (
        <ul className="grid gap-3">
          {active.map((p) => (
            <Row key={p.id} p={p}>
        <div className="flex items-start gap-2">
            {p.role === "ARQUITECTO" && link(p.id)}
            <RemoveStaff userId={p.id} name={p.name ?? p.email} />
            </div>
        </Row>
          ))}
        </ul>
      )}

      <section className="space-y-3 border-t border-linea pt-6">
        <h2 className="semi text-lg font-semibold">Eliminados</h2>
        {removed.length === 0 ? (
          <p className="text-grafito-2">No hay personas eliminadas.</p>
        ) : (
          <ul className="grid gap-3">
            {removed.map((p) => (
              <Row key={p.id} p={p}>
                <div className="flex items-start gap-2">
                {p.role === "ARQUITECTO" && link(p.id)}
                <RestoreStaff userId={p.id} />
            </div>
        </Row>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function TeamPage() {
  return (
    <AppShell>
      <h1 className="wide text-3xl font-semibold tracking-tight sm:text-4xl">Arquitectos</h1>
      <Suspense fallback={<p>Cargando…</p>}>
        <TeamList />
      </Suspense>
    </AppShell>
  );
}