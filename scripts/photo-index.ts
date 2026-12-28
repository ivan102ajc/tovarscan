import { createRequire } from "node:module";
const sharp = createRequire(require.resolve("next/package.json"))("sharp");
// Keep the same order, white backing and square stretch as lib/photo.ts.
export async function buildPhotoIndex(rows: { id: string }[]) {
  const side = 16,
    columns = 16,
    width = side * columns,
    height = side * Math.ceil(rows.length / columns);
  const pixels = Buffer.alloc(width * height * 3, 255);
  for (const [index, { id }] of rows.entries()) {
    if (!/^[a-z0-9_-]+$/i.test(id)) throw Error("Неверный код обложки");
    const tile: Buffer = await sharp(`public/offers/${id}-0.webp`)
      .flatten({ background: "#fff" })
      .resize(side, side, { fit: "fill" })
      .toColourspace("srgb")
      .raw()
      .toBuffer();
    const left = (index % columns) * side,
      top = Math.floor(index / columns) * side;
    for (let i = 0; i < side; i++)
      tile.copy(
        pixels,
        ((top + i) * width + left) * 3,
        i * side * 3,
        (i + 1) * side * 3,
      );
  }
  await sharp(pixels, { raw: { width, height, channels: 3 } })
    .png()
    .toFile("public/matches.png");
}
