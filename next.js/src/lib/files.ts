export const MAX_BYTES = 50 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 5 * 1024 * 1024;

export function sniff(b: Uint8Array): { kind: "IMAGE" | "DWG" | "VIDEO"; mime: string } | null {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return { kind: "IMAGE", mime: "image/png" };
  }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return { kind: "IMAGE", mime: "image/jpeg" };
  }
  const head = Array.from(b.slice(0, 6), (c) => String.fromCharCode(c)).join("");
  if (/^AC10\d\d$/.test(head)) return { kind: "DWG", mime: "application/acad" };
    if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) {
    return { kind: "VIDEO", mime: "video/mp4" }; 
  }
  return null;
}