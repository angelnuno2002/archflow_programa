import { makeVariants } from "@/lib/image-variants";
import { extractDwgPreview } from "@/lib/dwg-preview";
import { MAX_BYTES } from "@/lib/files";

export async function uploadFiles(
  projectId: string,
  files: File[],
  onStatus: (text: string) => void,
  phaseId: string | null = null,
  requestId: string | null = null,
) {
  const failed: string[] = [];
  const ids: string[] = [];
  let uploaded = 0;

  for (const [i, file] of files.entries()) {
    onStatus(`Subiendo ${i + 1} de ${files.length}: ${file.name}`);

if (!/\.(png|jpe?g|dwg|mp4)$/i.test(file.name)) {
  failed.push(`${file.name}: solo PNG, JPG, DWG o MP4`);
  continue;
}
if (/\.mp4$/i.test(file.name) && file.size > 5 * 1024 * 1024) {
  failed.push(`${file.name}: los videos pesan máximo 5 MB`);
  continue;
}
    try {
      const body = new FormData();
      body.append("file", file);
      if (requestId) body.append("requestId", requestId);
      else if (phaseId) body.append("phaseId", phaseId);

      const source = /\.dwg$/i.test(file.name)
  ? await extractDwgPreview(file)
  : /\.mp4$/i.test(file.name)
    ? null
    : file;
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
      } else {
        failed.push(`${file.name}: ${await res.text()}`);
      }
    } catch {
      failed.push(`${file.name}: error de red`);
    }
  }

  return { failed, uploaded, ids };
}