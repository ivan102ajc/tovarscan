import { products } from "./mock-data";
// Compare a small RGB grid in memory. Uploaded bytes never leave the device.
async function sample(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 16;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, 16, 16);
  c.drawImage(img, 0, 0, 16, 16);
  return c.getImageData(0, 0, 16, 16).data;
}
export const photoKey = (image: string) =>
  image.split("/").pop()!.split("-")[0];
export async function similarPhotos(file: File) {
  if (!file.type.startsWith("image/") || file.size > 12 * 1024 * 1024)
    throw Error("Файл должен быть изображением до 12 МБ.");
  const src = URL.createObjectURL(file);
  try {
    const input = await sample(src);
    const refs = [...new Set(products.map((p) => p.images[0]))];
    const distances = await Promise.all(
      refs.map(async (path) => {
        const values = await sample(path);
        const score = values.reduce(
          (sum, v, i) => sum + (v - input[i]) ** 2,
          0,
        );
        return { key: photoKey(path), score };
      }),
    );
    return distances
      .sort((a, b) => a.score - b.score)
      .slice(0, 4)
      .map((r) => r.key)
      .join(",");
  } finally {
    URL.revokeObjectURL(src);
  }
}
