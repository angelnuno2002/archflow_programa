import { makeVariants } from "@/lib/image-variants";
import { extractDwgPreview } from "@/lib/dwg-preview";
import { MAX_BYTES } from "@/lib/files";

export async function uploadFiles(
  projectId: string,
  files: File[],
  onStatus: (text: string) => void,
) {
  const failed: string[] = [];
  let uploaded = 0;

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

      const source = /\.dwg$/i.test(file.name) ? await extractDwgPreview(file) : file;
      if (source) {
        const variants = await makeVariants(source);
        if (variants?.web) body.append("web", variants.web, "web.webp");
        if (variants?.thumb) body.append("thumb", variants.thumb, "thumb.webp");
      }

      const res = await fetch(`/api/projects/${projectId}/files`, { method: "POST", body });
      if (res.ok) uploaded++;
      else failed.push(`${file.name}: ${await res.text()}`);
    } catch {
      failed.push(`${file.name}: error de red`);
    }
  }

  return { failed, uploaded };
}