import Link from "next/link";
import type { Activity } from "@/lib/activity";

export function ActivityList({ items }: { items: Activity[] }) {
  if (items.length === 0) return <p className="text-grafito-2">Aún no hay actividad.</p>;

  return (
    <ul className="space-y-2">
      {items.map((a) => (
        <li key={a.id} className="rounded-md border border-linea bg-white p-3 text-sm">
          <p>
            {a.kind === "request" ? (
              <>
                <strong>{a.who}</strong> pidió un cambio en{" "}
              </>
            ) : (
              <>
                Solicitud de <strong>{a.who}</strong> atendida en{" "}
              </>
            )}
            <Link href={`/projects/${a.projectId}`} className="font-medium text-tinta hover:underline">
              {a.projectName}
            </Link>
          </p>
          {a.kind === "request" && <p className="mt-1 line-clamp-2 text-grafito-2">{a.text}</p>}
          <p className="mt-1 text-xs text-grafito-2">
            {a.at.toLocaleString("es-MX", {
              timeZone: "America/Mexico_City",
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </li>
      ))}
    </ul>
  );
}