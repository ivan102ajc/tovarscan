import { offers } from "./mock-data";
// Compare a small RGB grid in memory. Uploaded bytes never leave the device.
async function sample(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 16;
  const c = canvas.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.fillStyle = "#fff";
  c.fillRect(0, 0, 16, 16);
  c.drawImage(img, 0, 0, 16, 16);
  return c.getImageData(0, 0, 16, 16).data;
}
export const photoKey = (image: string) =>
  image
    .split("/")
    .pop()!
    .replace(/-\d+\.webp$/, "");
export async function similarPhotos(file: File) {
  if (!file.type.startsWith("image/") || file.size > 12 * 1024 * 1024)
    throw Error("Файл должен быть изображением до 12 МБ.");
  const src = URL.createObjectURL(file);
  try {
    const input = await sample(src);
    // One small sprite avoids hundreds of image downloads for a single query.
    const sprite = new Image();
    sprite.src = `/matches.png?n=${offers.length}`;
    await sprite.decode();
    const canvas = document.createElement("canvas");
    canvas.width = sprite.width;
    canvas.height = sprite.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(sprite, 0, 0);
    const distances = offers.map(({ images: [path] }, n) => {
      const values = ctx.getImageData(
        (n % 16) * 16,
        Math.floor(n / 16) * 16,
        16,
        16,
      ).data;
      const score = values.reduce((sum, v, i) => sum + (v - input[i]) ** 2, 0);
      return { key: photoKey(path), score };
    });
    return distances
      .sort((a, b) => a.score - b.score)
      .slice(0, 4)
      .map((r) => r.key)
      .join(",");
  } finally {
    URL.revokeObjectURL(src);
  }
}
