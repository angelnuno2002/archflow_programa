/* eslint-disable @next/next/no-img-element */
import { setRequestStatus } from "@/app/projects/request-actions";
import { Button } from "@/components/ui/button";

type RequestItem = {
  id: string;
  text: string;
  status: "ABIERTA" | "ATENDIDA";
  createdAt: Date;
  author: { name: string | null; email: string } | null;
  files: { id: string; name: string; kind: "IMAGE" | "DWG" | "VIDEO"; hasThumb: boolean }[];
};

export function RequestsPanel({
  requests,
  canResolve,
}: {
  requests: RequestItem[];
  canResolve: boolean;
}) {
  if (requests.length === 0) {
    return <p className="text-grafito-2">Aún no hay solicitudes de cambio.</p>;
  }

  return (
    <ul className="space-y-3">
      {requests.map((r) => (
        <li key={r.id} className="space-y-2 rounded-[10px] border border-linea bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-grafito-2">
              <span className="font-semibold text-grafito">
                {r.author?.name ?? r.author?.email ?? "Cliente"}
              </span>{" "}
              ·{" "}
              {r.createdAt.toLocaleString("es-MX", {
                timeZone: "America/Mexico_City",
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
            <span
              className={`rounded-[2px] px-2 py-0.5 text-xs font-semibold ${
                r.status === "ATENDIDA"
                  ? "bg-st-aprobado-bg text-st-aprobado"
                  : "bg-st-cambios-bg text-st-cambios"
              }`}
            >
              {r.status === "ATENDIDA" ? "Atendida" : "Abierta"}
            </span>
          </div>

          <p className="whitespace-pre-wrap">{r.text}</p>

          {r.files.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {r.files.map((f) => (
                <a
                  key={f.id}
                  href={`/api/files/${f.id}`}
                  target="_blank"
                  rel="noreferrer"
                  title={f.name}
                  className="relative h-16 w-24 overflow-hidden rounded-[2px] border border-linea bg-papel"
                >
                  {f.hasThumb ? (
                    <img
                      src={`/api/files/${f.id}?v=thumb`}
                      alt={f.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="grid h-full place-items-center px-1 text-center text-xs font-semibold text-grafito-2">
                        {f.kind === "DWG" ? "DWG" : f.kind === "VIDEO" ? "MP4" : "IMG"}
                    </span>
                  )}
                  {f.kind === "DWG" && f.hasThumb && (
                    <span className="absolute left-1 top-1 rounded-[2px] bg-black/60 px-1 text-[10px] font-semibold text-white">
                      DWG
                    </span>
                  )}
                </a>
              ))}
            </div>
          )}

          {canResolve && (
            <form
              action={setRequestStatus.bind(
                null,
                r.id,
                r.status === "ATENDIDA" ? "ABIERTA" : "ATENDIDA",
              )}
            >
              <Button type="submit" variant="outline" className="h-8 text-xs">
                {r.status === "ATENDIDA" ? "Reabrir" : "Marcar como atendida"}
              </Button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}