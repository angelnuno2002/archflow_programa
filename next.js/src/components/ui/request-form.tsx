"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { createRequest } from "@/app/projects/request-actions";
import { uploadFiles } from "@/lib/upload";

const MAX_FILES = 5;

export function RequestForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  function addFiles(list: File[]) {
    setFiles((prev) => [...prev, ...list].slice(0, MAX_FILES));
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(e.target.files ?? []));
    e.target.value = "";
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    addFiles(Array.from(e.dataTransfer.files));
  }

  async function submit() {
    if (busy) return;
    setBusy(true);
    setErrors([]);

  const created = await createRequest(projectId, text);

  if ("error" in created && created.error) {
    setErrors([created.error]);
    setBusy(false);
    return;
}

    let failed: string[] = [];
    if (files.length > 0) {
      const result = await uploadFiles(projectId, files, setStatus, null, created.id);
      failed = result.failed;
    }

    setBusy(false);
    setStatus(null);
    setText("");
    setFiles([]);
    setErrors(
      failed.length > 0 ? ["La solicitud se envió, pero no se pudieron adjuntar:", ...failed] : [],
    );
    router.refresh();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="space-y-3 rounded-[10px] border border-linea bg-white p-4"
    >
      <label htmlFor="change-text" className="text-sm font-semibold">
        ¿Qué quieres cambiar?
      </label>
      <textarea
        id="change-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        required
        minLength={3}
        maxLength={2000}
        rows={4}
        placeholder="Describe el cambio que necesitas…"
        className="w-full rounded-md border border-linea p-3 text-sm outline-none focus:border-tinta focus:ring-2 focus:ring-tinta/20"
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`rounded-md border border-dashed p-3 text-sm ${
          dragging ? "border-tinta bg-tinta/5" : "border-linea"
        }`}
      >
        <input
          ref={input}
          type="file"
          multiple
          accept=".png,.jpg,.jpeg,.dwg"
          onChange={onPick}
          className="sr-only"
        />
        <p className="text-grafito-2">
          Arrastra aquí archivos de referencia o{" "}
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="font-medium text-tinta hover:underline"
          >
            elígelos
          </button>
          . PNG, JPG o DWG, hasta {MAX_FILES} archivos de 50 MB.
        </p>
        {files.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {files.map((f, i) => (
              <li
                key={`${f.name}-${i}`}
                className="flex items-center gap-1.5 rounded-[2px] bg-papel px-2 py-1"
              >
                <span className="max-w-40 truncate">{f.name}</span>
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                  aria-label={`Quitar ${f.name}`}
                  className="text-grafito-2 hover:text-st-rechazado"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {status && <p className="text-sm text-grafito-2">{status}</p>}
      {errors.map((msg) => (
        <p key={msg} className="text-sm text-st-rechazado">
          {msg}
        </p>
      ))}

      <button
        type="submit"
        disabled={busy}
        className="rounded-md bg-tinta px-4 py-2 text-sm font-semibold text-white hover:bg-tinta/90 disabled:opacity-50"
      >
        {busy ? "Enviando…" : "Enviar solicitud"}
      </button>
    </form>
  );
}