import { makeVariants } from "@/lib/image-variants";
import { extractDwgPreview } from "@/lib/dwg-preview";
import { MAX_BYTES } from "@/lib/files";

export async function uploadFiles(
  projectId: string,
  files: File[],
  onStatus: (text: string) => void,
  phaseId: string | null = null,
) {
  const failed: string[] = [];
  let uploaded = 0;
  const ids: string[] = [];

  for (const [i, file] of files.entries()) {
    onStatus(`Subiendo ${i + 1} de ${files.length}: ${file.name}`);

    if (!/\.(png|jpe?g|dwg)$/i.test(file.name)) {
      failed.push(`${file.name}: solo PNG, JPG o DWG`);
      continue;
    }
    if (file.size > MAX_BYTES) {
      failed.push(`${file.name}: pesa más de 50 MB`);
      continue;
    }

    try {
      const body = new FormData();
      body.append("file", file);
            if (phaseId) body.append("phaseId", phaseId);

      const source = /\.dwg$/i.test(file.name) ? await extractDwgPreview(file) : file;
      if (source) {
        const variants = await makeVariants(source);
        if (variants?.web) body.append("web", variants.web, "web.webp");
        if (variants?.thumb) body.append("thumb", variants.thumb, "thumb.webp");
      }

      const res = await fetch(`/api/projects/${projectId}/files`, { method: "POST", body });
      if (res.ok) {
        uploaded++;
        const data = (await res.json()) as { id?: string };
        if (data.id) ids.push(data.id);
      }
  }
  finally {
    return { failed, uploaded, ids };
  }
}}