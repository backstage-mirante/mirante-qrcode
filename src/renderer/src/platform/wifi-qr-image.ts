import QRCode from "qrcode"

export const WIFI_QR_SIZES = [512, 1024, 2048, 4096] as const
export type WifiQrSize = (typeof WIFI_QR_SIZES)[number]

export type WifiQrPresetIcon = "wifi" | "lock" | "coffee" | "home" | "star"

export type WifiQrCenter =
  | { kind: "none" }
  | { kind: "preset"; icon: WifiQrPresetIcon }
  | { kind: "image"; image: HTMLImageElement }

const DARK_COLOR = "#111827"
const LIGHT_COLOR = "#FFFFFF"
/** Margem branca obrigatória da especificação do QR code, em módulos. */
const QUIET_ZONE_MODULES = 4
/**
 * Lado do selo central como fração do código. O selo cobre cerca de 5% da área,
 * bem abaixo dos 30% que o nível de correção H recupera.
 */
const BADGE_RATIO = 0.22
const ICON_RATIO = 0.7
const IMAGE_RATIO = 0.8
const BADGE_RADIUS_RATIO = 0.2
const ICON_GRID = 24
const ICON_STROKE = 2

/** Traços dos ícones Tabler 3.46 (MIT), desenhados numa grade de 24 × 24. */
const PRESET_ICON_PATHS = {
  wifi: [
    "M12 18l.01 0",
    "M9.172 15.172a4 4 0 0 1 5.656 0",
    "M6.343 12.343a8 8 0 0 1 11.314 0",
    "M3.515 9.515c4.686 -4.687 12.284 -4.687 17 0",
  ],
  lock: [
    "M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6",
    "M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0",
    "M8 11v-4a4 4 0 1 1 8 0v4",
  ],
  coffee: [
    "M3 14c.83 .642 2.077 1.017 3.5 1c1.423 .017 2.67 -.358 3.5 -1c.83 -.642 2.077 -1.017 3.5 -1c1.423 -.017 2.67 .358 3.5 1",
    "M8 3a2.4 2.4 0 0 0 -1 2a2.4 2.4 0 0 0 1 2",
    "M12 3a2.4 2.4 0 0 0 -1 2a2.4 2.4 0 0 0 1 2",
    "M3 10h14v5a6 6 0 0 1 -6 6h-2a6 6 0 0 1 -6 -6v-5",
    "M16.746 16.726a3 3 0 1 0 .252 -5.555",
  ],
  home: [
    "M5 12l-2 0l9 -9l9 9l-2 0",
    "M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7",
    "M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6",
  ],
  star: [
    "M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873l-6.158 -3.245",
  ],
} satisfies Record<WifiQrPresetIcon, readonly string[]>

interface Square {
  x: number
  y: number
  side: number
}

function drawPresetIcon(
  context: CanvasRenderingContext2D,
  icon: WifiQrPresetIcon,
  area: Square,
): void {
  context.save()
  context.translate(area.x, area.y)
  context.scale(area.side / ICON_GRID, area.side / ICON_GRID)
  context.strokeStyle = DARK_COLOR
  context.lineWidth = ICON_STROKE
  context.lineCap = "round"
  context.lineJoin = "round"
  for (const path of PRESET_ICON_PATHS[icon]) context.stroke(new Path2D(path))
  context.restore()
}

function drawImage(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  area: Square,
): void {
  // SVG sem largura e altura declaradas informa 0; nesse caso, ocupa o quadrado.
  const width = image.naturalWidth || 1
  const height = image.naturalHeight || 1
  const scale = area.side / Math.max(width, height)
  context.imageSmoothingQuality = "high"
  context.drawImage(
    image,
    area.x + (area.side - width * scale) / 2,
    area.y + (area.side - height * scale) / 2,
    width * scale,
    height * scale,
  )
}

function inset(square: Square, ratio: number): Square {
  const side = square.side * ratio
  const offset = (square.side - side) / 2
  return { x: square.x + offset, y: square.y + offset, side }
}

/** Desenha o QR code em um PNG quadrado de `size` pixels, com o selo central escolhido. */
export async function renderWifiQrPng(
  payload: string,
  size: number,
  center: WifiQrCenter,
): Promise<Blob> {
  const { modules } = QRCode.create(payload, {
    errorCorrectionLevel: center.kind === "none" ? "M" : "H",
  })
  const count = modules.size
  const total = count + QUIET_ZONE_MODULES * 2
  // Arredonda cada borda para o pixel inteiro: os módulos não ficam borrados em nenhuma resolução.
  const edge = (module: number): number => Math.round((module * size) / total)

  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext("2d")
  if (!context) throw new Error("O navegador não permitiu desenhar o QR code.")

  context.fillStyle = LIGHT_COLOR
  context.fillRect(0, 0, size, size)
  context.fillStyle = DARK_COLOR
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      if (!modules.get(row, column)) continue
      const x = edge(column + QUIET_ZONE_MODULES)
      const y = edge(row + QUIET_ZONE_MODULES)
      context.fillRect(
        x,
        y,
        edge(column + QUIET_ZONE_MODULES + 1) - x,
        edge(row + QUIET_ZONE_MODULES + 1) - y,
      )
    }
  }

  if (center.kind !== "none") {
    // `count` é sempre ímpar; um selo ímpar fica alinhado à grade de módulos.
    const badgeModules = Math.round((count * BADGE_RATIO) / 2) * 2 + 1
    const start = edge(QUIET_ZONE_MODULES + (count - badgeModules) / 2)
    const badge: Square = {
      x: start,
      y: start,
      side: edge(QUIET_ZONE_MODULES + (count + badgeModules) / 2) - start,
    }
    context.fillStyle = LIGHT_COLOR
    context.beginPath()
    context.roundRect(
      badge.x,
      badge.y,
      badge.side,
      badge.side,
      badge.side * BADGE_RADIUS_RATIO,
    )
    context.fill()
    if (center.kind === "preset")
      drawPresetIcon(context, center.icon, inset(badge, ICON_RATIO))
    else drawImage(context, center.image, inset(badge, IMAGE_RATIO))
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error("O navegador não conseguiu gerar o PNG."))
    }, "image/png")
  })
}

/** Lê uma imagem escolhida pelo usuário sem enviá-la para fora do dispositivo. */
export async function loadLocalImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } catch {
    throw new Error("Não foi possível abrir a imagem. Use PNG, JPG, SVG ou WebP.")
  } finally {
    URL.revokeObjectURL(url)
  }
}
