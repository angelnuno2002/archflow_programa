"use client";
/* eslint-disable @next/next/no-img-element */

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { uploadFiles } from "@/lib/upload";

type FileItem = {
  id: string;
  name: string;
  kind: "IMAGE" | "DWG";
  size: number;
  hasWeb: boolean;
  hasThumb: boolean;
  canDelete: boolean;
};

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

export function FileGallery({
  projectId,
  files,
  canUpload,
}: {
  projectId: string;
  files: FileItem[];
  canUpload: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [index, setIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);

  const count = files.length;
  const current = count > 0 ? files[Math.min(index, count - 1)] : null;
  const go = (step: number) => setIndex((i) => (i + step + count) % count);

  async function handleFiles(list: File[]) {
    if (!canUpload || busy || list.length === 0) return;
    setBusy(true);
    setErrors([]);
    const { failed, uploaded } = await uploadFiles(projectId, list, setStatus);
    setBusy(false);
    setStatus(null);
    setErrors(failed);
    if (uploaded > 0) setIndex(count); // salta al primer archivo nuevo
    router.refresh();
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
  setIndex((i) => Math.max(0, Math.min(i, count - 2)));
  router.refresh();
}

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    void handleFiles(picked);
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

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="semi text-lg font-semibold">Archivos ({count})</h2>
        {canUpload && (
          <>
            <input
              ref={input}
              type="file"
              multiple
              accept=".png,.jpg,.jpeg,.dwg"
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
        className="relative aspect-[16/10] overflow-hidden rounded-[10px] bg-mesa"
      >
        {!current ? (
          <p className="grid h-full place-items-center px-6 text-center text-white/70">
            {canUpload
              ? "Arrastra aquí tus archivos o pulsa «Subir archivos». PNG, JPG o DWG de hasta 50 MB."
              : "Aún no hay archivos."}
          </p>
        ) : current.kind === "IMAGE" || current.hasWeb ? (
          <>
            <img
              key={current.id}
              src={`/api/files/${current.id}${current.hasWeb ? "?v=web" : ""}`}
              alt={current.name}
              className="h-full w-full object-contain"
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
    <p className="min-w-0 truncate text-sm text-grafito-2">
      {current.name} · {mb(current.size)} · {Math.min(index, count - 1) + 1} / {count}
    </p>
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
          {files.map((f, i) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={f.name}
              className={`h-16 w-24 shrink-0 overflow-hidden rounded-[2px] border bg-papel ${
                current?.id === f.id ? "ring-2 ring-tinta" : "border-linea"
              }`}
            >
              {f.kind === "IMAGE" && f.hasThumb ? (
                <img
                  src={`/api/files/${f.id}?v=thumb`}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="grid h-full place-items-center text-xs font-semibold text-grafito-2">
                  {f.kind === "DWG" ? "DWG" : "IMG"}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}