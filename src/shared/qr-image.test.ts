import { inflateSync } from "node:zlib"

import QRCode from "qrcode"
import { describe, expect, it } from "vitest"

import {
  badgeIconForValue,
  insetSquare,
  qrGeometry,
  QR_ICON_GRID,
  QR_ICON_RATIO,
  renderQrPng,
  type QrBadgeIcon,
} from "./qr-image"

const SIZE = 400

interface DecodedPng {
  width: number
  height: number
  /** Soma dos canais RGB do pixel: 0 é preto e 765 é branco. */
  brightness: (x: number, y: number) => number
}

/** Lê o PNG com paleta gerado por `renderQrPng`, que usa só o filtro 2 (Up). */
function decodePng(png: Uint8Array): DecodedPng {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  const width = view.getUint32(16)
  const height = view.getUint32(20)
  const data: Uint8Array[] = []
  let palette: Uint8Array = new Uint8Array()

  for (let offset = 8; offset < png.length; ) {
    const length = view.getUint32(offset)
    const type = String.fromCharCode(...png.subarray(offset + 4, offset + 8))
    const body = png.subarray(offset + 8, offset + 8 + length)

    if (type === "IDAT") data.push(body)

    if (type === "PLTE") palette = body
    offset += length + 12
  }

  const raw = inflateSync(Buffer.concat(data))
  const indexes = new Uint8Array(width * height)

  for (let row = 0; row < height; row += 1) {
    const filter = raw[row * (width + 1)]

    if (filter !== 2) throw new Error(`Filtro ${filter}`)

    for (let index = 0; index < width; index += 1) {
      const above = row > 0 ? indexes[(row - 1) * width + index] : 0
      indexes[row * width + index] = raw[row * (width + 1) + 1 + index] + above
    }
  }

  return {
    width,
    height,
    brightness: (x, y) => {
      const entry = indexes[y * width + x] * 3

      return palette[entry] + palette[entry + 1] + palette[entry + 2]
    },
  }
}

/** Renderiza o QR code e lista os módulos fora do selo cuja cor não bate com a matriz. */
async function renderAndCompare(
  value: string,
  icon: QrBadgeIcon | undefined,
) {
  const png = decodePng(await renderQrPng(value, SIZE, icon))

  const { modules } = QRCode.create(value, {
    errorCorrectionLevel: icon ? "H" : "M",
  })

  const { edge, badge } = qrGeometry(modules.size, SIZE)

  const center = (index: number) =>
    Math.floor((edge(index) + edge(index + 1)) / 2)

  const mismatches: string[] = []

  for (let row = 0; row < modules.size; row += 1) {
    for (let column = 0; column < modules.size; column += 1) {
      const x = center(column)
      const y = center(row)

      const insideBadge =
        icon !== undefined &&
        x >= badge.x &&
        x < badge.x + badge.side &&
        y >= badge.y &&
        y < badge.y + badge.side

      const dark = png.brightness(x, y) < 383

      if (!insideBadge && dark !== Boolean(modules.get(row, column)))
        mismatches.push(`${row},${column}`)
    }
  }

  return { png, badge, mismatches }
}

describe("badgeIconForValue", () => {
  it("usa o ícone de pessoa só nos links do WhatsApp", () => {
    expect(badgeIconForValue("https://wa.me/5511973558890")).toBe("person")
    expect(
      badgeIconForValue("https://api.whatsapp.com/send?phone=5511973558890"),
    ).toBe("person")
    expect(badgeIconForValue("https://example.com/wa.me")).toBeUndefined()
    expect(badgeIconForValue("https://wa.me.example.com/")).toBeUndefined()
    expect(badgeIconForValue("https://notwa.me/")).toBeUndefined()
  })
})

describe("renderQrPng", () => {
  it("reproduz a matriz do QR code sem ícone", async () => {
    const { png, mismatches } = await renderAndCompare(
      "https://example.com/evento",
      undefined,
    )

    expect([png.width, png.height]).toEqual([SIZE, SIZE])
    expect(mismatches).toEqual([])
  })

  it("mantém os módulos fora do selo e desenha a pessoa dentro dele", async () => {
    const { png, badge, mismatches } = await renderAndCompare(
      "https://wa.me/5511973558890",
      "person",
    )

    expect(mismatches).toEqual([])
    const icon = insetSquare(badge, QR_ICON_RATIO)

    const pixel = (gridX: number, gridY: number) =>
      png.brightness(
        Math.floor(icon.x + (gridX * icon.side) / QR_ICON_GRID),
        Math.floor(icon.y + (gridY * icon.side) / QR_ICON_GRID),
      )

    // Topo do traço da cabeça e base do ombro esquerdo ficam escuros.
    expect(pixel(12, 3)).toBeLessThan(383)
    expect(pixel(6, 20)).toBeLessThan(383)
    // Centro da cabeça, espaço entre cabeça e ombros e canto do selo ficam brancos.
    expect(pixel(12, 7)).toBe(765)
    expect(pixel(12, 13)).toBe(765)
    expect(png.brightness(badge.x + 2, badge.y + Math.floor(badge.side / 2))).toBe(
      765,
    )
  })
})
