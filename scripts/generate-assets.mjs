import { mkdir, readFile } from "node:fs/promises"
import { resolve } from "node:path"

import sharp from "sharp"

const svg = await readFile(resolve("build/icon.svg"))
const pwaAssetsPath = resolve("public")

await mkdir(pwaAssetsPath, { recursive: true })

await Promise.all([
  sharp(svg).resize(192, 192).png().toFile(resolve(pwaAssetsPath, "pwa-192x192.png")),
  sharp(svg).resize(512, 512).png().toFile(resolve(pwaAssetsPath, "pwa-512x512.png")),
  sharp(svg)
    .resize(410, 410, { fit: "contain" })
    .extend({
      top: 51,
      bottom: 51,
      left: 51,
      right: 51,
      background: "#0b0a12",
    })
    .png()
    .toFile(resolve(pwaAssetsPath, "pwa-maskable-512x512.png")),
])
