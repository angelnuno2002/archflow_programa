async function resize(bitmap: ImageBitmap, maxSide: number, quality: number) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
}

export async function makeVariants(file: Blob) {
  try {
    const bitmap = await createImageBitmap(file);
    const web = await resize(bitmap, 2560, 0.85);
    const thumb = await resize(bitmap, 320, 0.8);
    bitmap.close();
    return { web, thumb };
  } catch {
    return null;
  }
}