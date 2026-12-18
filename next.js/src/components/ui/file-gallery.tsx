"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { useSelection } from "@/components/ui/selection";
import { uploadFiles } from "@/lib/upload";

type FileItem = {
  id: string;
  name: string;
  kind: "IMAGE" | "DWG" | "VIDEO";
  size: number;
  hasWeb: boolean;
  hasThumb: boolean;
  phaseId: string | null;
  canDelete: boolean;
};
type PhaseItem = { id: string; name: string };

const FILE_DRAG = "application/x-archflow-file";
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

export function FileGallery({
  projectId,
  files,
  phases,
  canUpload,
}: {
  projectId: string;
  files: FileItem[];
  phases: PhaseItem[];
  canUpload: boolean;
}) {
  const router = useRouter();
  const { currentId, setCurrentId } = useSelection();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  const count = files.length;
  const idx = Math.max(0, files.findIndex((f) => f.id === currentId));
  const current = count > 0 ? files[idx] : null;
  const phaseName = (id: string | null) => phases.find((p) => p.id === id)?.name ?? "Sin fase";
  const go = (step: number) => setCurrentId(files[(idx + step + count) % count].id);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowLeft" && count > 1) setCurrentId(files[(idx - 1 + count) % count].id);
      if (e.key === "ArrowRight" && count > 1) setCurrentId(files[(idx + 1) % count].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, count, idx, files, setCurrentId]);

  async function handleFiles(list: File[]) {
    if (!canUpload || busy || list.length === 0) return;
    setBusy(true);
    setErrors([]);
    const { failed, ids } = await uploadFiles(projectId, list, setStatus);
    setBusy(false);
    setStatus(null);
    setErrors(failed);
    if (ids[0]) setCurrentId(ids[0]);
    router.refresh();
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    void handleFiles(picked);
  }

  async function deleteCurrent() {
    if (!current || deleting) return;
    if (!window.confirm(`¿Borrar «${current.name}» de la base de datos? No se puede deshacer.`)) {
      return;
    }
    setDeleting(true);
    const res = await fetch(`/api/files/${current.id}`, { method: "DELETE" });
    setDeleting(false);
    if (!res.ok) {
      setErrors([`${current.name}: ${await res.text()}`]);
      return;
    }
    setCurrentId(files[idx + 1]?.id ?? files[idx - 1]?.id ?? null);
    router.refresh();
  }

  async function changePhase(fileId: string, phaseId: string | null) {
    const res = await fetch(`/api/files/${fileId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phaseId }),
    });
    if (!res.ok) {
      setErrors([await res.text()]);
      return;
    }
    router.refresh();
  }

  const hasFiles = (e: DragEvent<HTMLDivElement>) => e.dataTransfer.types.includes("Files");

  function onDragOver(e: DragEvent<HTMLDivElement>) {
    if (!canUpload || !hasFiles(e)) return;
    e.preventDefault();
    setDragging(true);
  }

  function onDragLeave(e: DragEvent<HTMLDivElement>) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragging(false);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    if (!canUpload || !hasFiles(e)) return;
    e.preventDefault();
    setDragging(false);
    void handleFiles(Array.from(e.dataTransfer.files));
  }

  const showsImage = current && (current.kind === "IMAGE" || current.hasWeb);
  const imageSrc = current ? `/api/files/${current.id}${current.hasWeb ? "?v=web" : ""}` : "";

  return (
    <section id="file-viewer" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="semi text-lg font-semibold">Archivos ({count})</h2>
        {canUpload && (
          <>
            <input
              ref={input}
              type="file"
              multiple
              accept=".png,.jpg,.jpeg,.dwg,.mp4"
              onChange={onPick}
              className="sr-only"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => input.current?.click()}
              className="rounded-md bg-tinta px-4 py-2 text-sm font-semibold text-white hover:bg-tinta/90 disabled:opacity-50"
            >
              {busy ? "Subiendo…" : "⬆ Subir archivos"}
            </button>
          </>
        )}
      </div>

      {status && <p className="text-sm text-grafito-2">{status}</p>}
      {errors.map((msg) => (
        <p key={msg} className="text-sm text-st-rechazado">
          {msg}
        </p>
      ))}

      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className="relative aspect-[16/10] max-h-[72vh] min-h-56 w-full overflow-hidden rounded-[10px] bg-mesa"
      >
        {!current ? (
          <p className="grid h-full place-items-center px-6 text-center text-white/70">
            {canUpload
              ? "Arrastra aquí tus archivos o pulsa «Subir archivos». PNG, JPG o DWG de hasta 50 MB."
              : "Aún no hay archivos."}
          </p>

        ) : current.kind === "VIDEO" ? (
          <video
            key={current.id}
            src={`/api/files/${current.id}`}
            controls
            className="h-full w-full bg-black object-contain"
          />

        ) : showsImage ? (
          <>
            <img
              key={current.id}
              src={imageSrc}
              alt={current.name}
              onClick={() => setOpen(true)}
              className="h-full w-full cursor-zoom-in object-contain"
            />
            {current.kind === "DWG" && (
              <span className="absolute left-3 top-3 rounded-[2px] bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">
                DWG
              </span>
            )}
            
          </>
        ) : (
          <div className="grid h-full place-items-center text-center text-white">
            <div className="space-y-3">
              <p className="wide text-3xl font-semibold">DWG</p>
              <p className="text-white/70">Este plano no tiene vista previa.</p>
              <a
                href={`/api/files/${current.id}`}
                className="inline-block rounded-md bg-white px-4 py-2 text-sm font-semibold text-grafito"
              >
                Descargar
              </a>
            </div>
          </div>
        )}

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Archivo anterior"
              className="absolute left-3 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-white/90 text-2xl text-grafito hover:bg-white"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Archivo siguiente"
              className="absolute right-3 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-white/90 text-2xl text-grafito hover:bg-white"
            >
              ›
            </button>
          </>
        )}

        {dragging && (
          <div className="absolute inset-0 grid place-items-center border-2 border-dashed border-white bg-tinta/80 text-lg font-semibold text-white">
            Suelta para subir
          </div>
        )}
      </div>

      {current && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 text-sm text-grafito-2">
            <p className="truncate">
              {current.name} · {mb(current.size)} · {idx + 1} / {count}
            </p>
            {current.canDelete ? (
              <label className="flex items-center gap-1.5">
                Fase:
                <select
                  value={current.phaseId ?? ""}
                  onChange={(e) => void changePhase(current.id, e.target.value || null)}
                  className="h-7 rounded-md border border-linea bg-white px-2 text-sm text-grafito"
                >
                  <option value="">Sin fase</option>
                  {phases.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p>Fase: {phaseName(current.phaseId)}</p>
            )}
          </div>
          <div className="flex gap-2">
            <a
              href={`/api/files/${current.id}?download=1`}
              className="rounded-md border border-linea bg-white px-3 py-1.5 text-sm font-medium hover:bg-muted"
            >
              ⬇ Descargar
            </a>
            {current.canDelete && (
              <button
                type="button"
                onClick={deleteCurrent}
                disabled={deleting}
                className="rounded-md border border-st-rechazado/40 bg-white px-3 py-1.5 text-sm font-medium text-st-rechazado hover:bg-st-rechazado-bg disabled:opacity-50"
              >
                {deleting ? "Borrando…" : "🗑 Borrar"}
              </button>
            )}
          </div>
        </div>
      )}

      {count > 0 && (
        <div className="flex gap-2 overflow-x-auto rounded-[10px] border border-linea bg-white p-2">
          {files.map((f) => (
            <div
              key={f.id}
              draggable={f.canDelete}
              onDragStart={(e) => {
                e.dataTransfer.setData(FILE_DRAG, f.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              className="shrink-0"
            >
              <button
                type="button"
                onClick={() => setCurrentId(f.id)}
                aria-label={f.name}
                className={`h-16 w-24 overflow-hidden rounded-[2px] border bg-papel ${
                  current?.id === f.id ? "ring-2 ring-tinta" : "border-linea"
                }`}
              >
                {f.hasThumb ? (
                  <img
                    src={`/api/files/${f.id}?v=thumb`}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="grid h-full place-items-center text-xs font-semibold text-grafito-2">
                    {f.kind === "DWG" ? "DWG" : f.kind === "VIDEO" ? "MP4" : "IMG"}
                  </span>
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      {open && current && showsImage && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/90" onClick={() => setOpen(false)}>
          <div
            className="flex items-center justify-between gap-3 p-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="truncate font-semibold">{current.name}</p>
              <p className="text-sm text-white/70">Fase: {phaseName(current.phaseId)}</p>
            </div>
            <div className="flex gap-2">
              <a
                href={`/api/files/${current.id}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-md border border-white/40 px-3 py-1.5 text-sm font-medium hover:bg-white/10"
              >
                {current.kind === "DWG" ? "Descargar DWG" : "Abrir original"}
              </a>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar"
                className="h-9 w-9 rounded-md border border-white/40 text-lg hover:bg-white/10"
              >
                ✕
              </button>
            </div>
          </div>
          <div className="relative min-h-0 flex-1 p-4 pt-0">
            <img
              src={imageSrc}
              alt={current.name}
              onClick={(e) => e.stopPropagation()}
              className="h-full w-full object-contain"
            />
            {count > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(-1);
                  }}
                  aria-label="Archivo anterior"
                  className="absolute left-6 top-1/2 h-12 w-12 -translate-y-1/2 rounded-full bg-white/90 text-3xl text-grafito hover:bg-white"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(1);
                  }}
                  aria-label="Archivo siguiente"
                  className="absolute right-6 top-1/2 h-12 w-12 -translate-y-1/2 rounded-full bg-white/90 text-3xl text-grafito hover:bg-white"
                >
                  ›
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}