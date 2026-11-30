import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/permissions";
import { AppShell } from "@/components/ui/app-shell";

async function ClientsList() {
  const user = await requireStaff();

  const rows = await prisma.projectMember.findMany({
    where: {
      role: "CLIENTE",
      user: { status: "APROBADO" },
      project: { status: "ACTIVO", members: { some: { userId: user.id } } },
    },
    select: {
      user: { select: { id: true, name: true, email: true } },
      project: { select: { id: true, name: true } },
    },
    orderBy: { project: { name: "asc" } },
  });

  const clients = new Map<
    string,
    { name: string | null; email: string; projects: { id: string; name: string }[] }
  >();
  for (const { user: u, project } of rows) {
    const entry = clients.get(u.id) ?? { name: u.name, email: u.email, projects: [] };
    entry.projects.push(project);
    clients.set(u.id, entry);
  }
  const list = [...clients.entries()].sort((a, b) => a[1].email.localeCompare(b[1].email));

  if (list.length === 0) {
    return (
      <p className="text-grafito-2">
        Aún no hay clientes en tus proyectos. Invita a uno desde la página de un proyecto.
      </p>
    );
  }

  return (
    <ul className="grid gap-3">
      {list.map(([id, client]) => (
        <li key={id} className="rounded-[10px] border border-linea bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href={`/projects/${client.projects[0].id}`} className="min-w-0 hover:underline">
              <p className="truncate font-semibold">{client.name ?? client.email}</p>
              {client.name && <p className="truncate text-sm text-grafito-2">{client.email}</p>}
            </Link>
            <div className="flex flex-wrap gap-2">
              {client.projects.map((p) => (
                <Link
                  key={p.id}
                  href={`/projects/${p.id}`}
                  className="rounded-md border border-linea px-3 py-1.5 text-sm font-medium text-tinta hover:bg-tinta hover:text-white"
                >
                  {p.name} →
                </Link>
              ))}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function ClientsPage() {
  return (
    <AppShell>
      <h1 className="wide text-4xl font-semibold tracking-tight">Clientes</h1>
      <Suspense fallback={<p>Cargando…</p>}>
        <ClientsList />
      </Suspense>
    </AppShell>
  );
}