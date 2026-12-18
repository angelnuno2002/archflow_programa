import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/permissions";
import { AppShell } from "@/components/ui/app-shell";
import { deletableRoles, seesAllProjects } from "@/lib/roles";
import { RemoveClient, RestoreClient } from "@/components/ui/client-buttons";

type Item = { id: string; name: string; files: number; canOpen: boolean };

function ProjectItem({ p }: { p: Item }) {
  const body = (
    <>
      <p className="font-semibold">{p.name}</p>
      <p className="text-sm text-grafito-2">
        {p.files} {p.files === 1 ? "archivo" : "archivos"}
      </p>
    </>
  );
  return (
    <li className="rounded-[10px] border border-linea bg-white p-4">
      {p.canOpen ? (
        <Link href={`/projects/${p.id}`} className="block hover:underline">
          {body}
        </Link>
      ) : (
        body
      )}
    </li>
  );
}

async function ClientView({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireStaff();
  const { id } = await params;
  const canDelete = deletableRoles(viewer.role).includes("CLIENTE");
  const seesAll = seesAllProjects(viewer.role);
  const client = await prisma.user.findFirst({
    where: { id, role: "CLIENTE", status: { in: ["APROBADO", "INACTIVO"] } },
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      memberships: {
        orderBy: { project: { createdAt: "desc" } },
        select: {
          project: {
            select: {
              id: true,
              name: true,
              status: true,
              _count: { select: { files: true } },
              members: { where: { userId: viewer.id }, select: { id: true } },
            },
          },
        },
      },
    },
  });

  if (!client) notFound();
  if (!canDelete && client.status === "INACTIVO") notFound();

  const projects = client.memberships.map(({ project: p }) => ({
    status: p.status,
    item: { id: p.id, name: p.name, files: p._count.files, canOpen: seesAll || p.members.length > 0 },
  }));
  const active = projects.filter((p) => p.status === "ACTIVO").map((p) => p.item);
  const archived = projects.filter((p) => p.status === "ARCHIVADO").map((p) => p.item);
  const displayName = client.name ?? client.email;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <Link
          href="/clients"
          className="rounded-md border border-linea bg-white px-4 py-2 text-sm font-medium hover:bg-muted"
        >
          ← Clientes
        </Link>
        <div className="flex items-start gap-2">
          {canDelete &&
            (client.status === "INACTIVO" ? (
              <RestoreClient clientId={client.id} />
            ) : (
              <RemoveClient clientId={client.id} name={displayName} />
            ))}
        </div>
      </div>

      <div>
        <h1 className="wide text-3xl font-semibold tracking-tight">{displayName}</h1>
        <p className="text-grafito-2">
          {client.name && `${client.email} · `}
          {client.status === "INACTIVO" ? (
            <span className="font-semibold text-st-rechazado">Eliminado (acceso desactivado)</span>
          ) : (
            "Cliente activo"
          )}
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="semi text-lg font-semibold">Proyectos ({active.length})</h2>
        {active.length === 0 ? (
          <p className="text-grafito-2">No tiene proyectos activos.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {active.map((p) => (
              <ProjectItem key={p.id} p={p} />
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3 border-t border-linea pt-6">
        <h2 className="semi text-lg font-semibold">Historial: archivados ({archived.length})</h2>
        {archived.length === 0 ? (
          <p className="text-grafito-2">No hay proyectos archivados.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {archived.map((p) => (
              <ProjectItem key={p.id} p={p} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AppShell>
      <Suspense fallback={<p>Cargando…</p>}>
        <ClientView params={params} />
      </Suspense>
    </AppShell>
  );
}