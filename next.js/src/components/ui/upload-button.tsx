"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { makeVariants } from "@/lib/image-variants";
import { MAX_BYTES } from "@/lib/files";

export function UploadButton({ projectId }: { projectId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  async function onChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setBusy(true);
    setErrors([]);
    const failed: string[] = [];

    for (const [i, file] of files.entries()) {
      setStatus(`Subiendo ${i + 1} de ${files.length}: ${file.name}`);
      if (file.size > MAX_BYTES) {
        failed.push(`${file.name}: pesa más de 50 MB`);
        continue;
      }
      try {
        const body = new FormData();
        body.append("file", file);
        if (/\.(png|jpe?g)$/i.test(file.name)) {
          const variants = await makeVariants(file);
          if (variants?.web) body.append("web", variants.web, "web.webp");
          if (variants?.thumb) body.append("thumb", variants.thumb, "thumb.webp");
        }
        const res = await fetch(`/api/projects/${projectId}/files`, { method: "POST", body });
        if (!res.ok) failed.push(`${file.name}: ${await res.text()}`);
      } catch {
        failed.push(`${file.name}: error de red`);
      }
    }

    setBusy(false);
    setStatus(null);
    setErrors(failed);
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <input
        ref={input}
        type="file"
        multiple
        accept=".png,.jpg,.jpeg,.dwg"
        onChange={onChange}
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
      {status && <p className="text-sm text-grafito-2">{status}</p>}
      {errors.map((msg) => (
        <p key={msg} className="text-sm text-st-rechazado">
          {msg}
        </p>
      ))}
    </div>
  );
}