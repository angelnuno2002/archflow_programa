const u32 = (b: Uint8Array, o: number) =>
  new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(o, true);

async function read(file: Blob, start: number, length: number) {
  return new Uint8Array(await file.slice(start, start + length).arrayBuffer());
}

type Descriptor = { code: number; start: number; size: number };

// base = dirección del contenedor de la vista previa
async function readDescriptors(file: Blob, base: number): Promise<Descriptor[] | null> {
  if (base <= 0 || base + 21 > file.size) return null;
  const head = await read(file, base, 96);
  const count = head[20]; // 16 bytes de marcador + 4 de tamaño total
  if (count < 1 || count > 6) return null;

  const list: Descriptor[] = [];
  for (let i = 0; i < count; i++) {
    const o = 21 + i * 9;
    const start = u32(head, o + 1);
    const size = u32(head, o + 5);
    if (start + size > file.size) return null;
    list.push({ code: head[o], start, size });
  }
  return list;
}

// El BMP del DWG viene sin la cabecera de archivo (14 bytes): se la añadimos
function bmpBlob(dib: Uint8Array<ArrayBuffer>) {
  const view = new DataView(dib.buffer, dib.byteOffset, dib.byteLength);
  const headerSize = view.getUint32(0, true);
  const bitCount = view.getUint16(14, true);
  const used = view.getUint32(32, true);
  const palette = bitCount <= 8 ? (used || 1 << bitCount) * 4 : 0;

  const fileHeader = new Uint8Array(14);
  const fh = new DataView(fileHeader.buffer);
  fileHeader[0] = 0x42; // "B"
  fileHeader[1] = 0x4d; // "M"
  fh.setUint32(2, 14 + dib.byteLength, true);
  fh.setUint32(10, 14 + headerSize + palette, true);
  return new Blob([fileHeader, dib], { type: "image/bmp" });
}

export async function extractDwgPreview(file: File): Promise<Blob | null> {
  try {
    const header = await read(file, 0, 32);
    const seeker = u32(header, 0x0d);

    // Algunas fuentes cuentan la dirección desde 0x14: probamos ambas
    for (const base of [seeker, seeker + 0x14]) {
      const list = await readDescriptors(file, base);
      if (!list) continue;

      for (const d of list) {
        if (d.code === 1 || d.code === 3 || d.size < 16) continue; // cabecera o WMF
        const data = await read(file, d.start, d.size);
        const isPng = data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47;
        if (isPng) return new Blob([data], { type: "image/png" });
        if (d.code === 2) return bmpBlob(data);
      }
    }
  } catch {
    // sin vista previa: se mostrará la tarjeta DWG
  }
  return null;
}