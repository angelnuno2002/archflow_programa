import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/permissions";
import { AppShell } from "@/components/ui/app-shell";
import { RemoveClient, RestoreClient } from "@/components/ui/client-buttons";

type Row = { id: string; name: string | null; email: string };

function ClientRow({ client, children }: { client: Row; children?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-linea bg-white p-4">
      <Link href={`/clients/${client.id}`} className="min-w-0 hover:underline">
        <p className="truncate font-semibold">{client.name ?? client.email}</p>
        {client.name && <p className="truncate text-sm text-grafito-2">{client.email}</p>}
      </Link>
      <div className="flex items-start gap-2">
        <Link
          href={`/clients/${client.id}`}
          className="rounded-md border border-linea px-3 py-1.5 text-sm font-medium text-tinta hover:bg-tinta hover:text-white"
        >
          Ver proyectos →
        </Link>
        {children}
      </div>
    </li>
  );
}

async function ClientsList() {
  const viewer = await requireStaff();
  const isSuper = viewer.role === "SUPER_ADMIN";

  // El super admin ve a todos; el resto, solo a clientes de sus proyectos
  const scope = isSuper
    ? {}
    : { memberships: { some: { project: { members: { some: { userId: viewer.id } } } } } };
  const fields = { id: true, name: true, email: true } as const;

  const [active, removed] = await Promise.all([
    prisma.user.findMany({
      where: { role: "CLIENTE", status: "APROBADO", ...scope },
      select: fields,
      orderBy: { email: "asc" },
    }),
    isSuper
      ? prisma.user.findMany({
          where: { role: "CLIENTE", status: "INACTIVO" },
          select: fields,
          orderBy: { email: "asc" },
        })
      : Promise.resolve([]),
  ]);

  return (
    <>
      {active.length === 0 ? (
        <p className="text-grafito-2">
          Aún no hay clientes. Invita a uno desde la página de un proyecto.
        </p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {active.map((c) => (
            <ClientRow key={c.id} client={c}>
              {isSuper && <RemoveClient clientId={c.id} name={c.name ?? c.email} />}
            </ClientRow>
          ))}
        </ul>
      )}

      {isSuper && (
        <section className="space-y-3 border-t border-linea pt-6">
          <h2 className="semi text-lg font-semibold">Eliminados</h2>
          {removed.length === 0 ? (
            <p className="text-grafito-2">No hay clientes eliminados.</p>
          ) : (
            <ul className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
              {removed.map((c) => (
                <ClientRow key={c.id} client={c}>
                  <RestoreClient clientId={c.id} />
                </ClientRow>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

export default function ClientsPage() {
  return (
    <AppShell>
      <h1 className="wide text-3xl sm:text-4xl font-semibold tracking-tight">Clientes</h1>
      <Suspense fallback={<p>Cargando…</p>}>
        <ClientsList />
      </Suspense>
    </AppShell>
  );
}