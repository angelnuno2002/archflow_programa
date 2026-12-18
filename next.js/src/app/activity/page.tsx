import { Suspense } from "react";
import Link from "next/link";
import { requireStaff } from "@/lib/permissions";
import { getActivity } from "@/lib/activity";
import { AppShell } from "@/components/ui/app-shell";
import { ActivityList } from "@/components/ui/activity-list";

async function Feed() {
  const user = await requireStaff();
  return <ActivityList items={await getActivity(user.id, user.role, 50)} />;
}

export default function ActivityPage() {
  return (
    <AppShell>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/dashboard"
          className="rounded-md border border-linea bg-white px-4 py-2 text-sm font-medium hover:bg-muted"
        >
          ← Dashboard
        </Link>
        <h1 className="wide text-3xl font-semibold tracking-tight sm:text-4xl">
          Actividad reciente
        </h1>
      </div>
      <Suspense fallback={<p>Cargando…</p>}>
        <Feed />
      </Suspense>
    </AppShell>
  );
}