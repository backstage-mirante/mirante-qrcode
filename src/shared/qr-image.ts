import QRCode from "qrcode"

/** Ícone desenhado no centro de um QR code gerado em lote. */
export type QrBadgeIcon = "person"

/** Lado, em pixels, de cada PNG gerado em lote. */
export const QR_IMAGE_SIZE = 768
export const QR_DARK_COLOR = "#111827"
export const QR_LIGHT_COLOR = "#FFFFFF"

/** Margem branca obrigatória da especificação do QR code, em módulos. */
export const QR_QUIET_ZONE_MODULES = 4
export const QR_BADGE_RADIUS_RATIO = 0.2

/** Fração do selo ocupada por um ícone de traço. */
export const QR_ICON_RATIO = 0.7

/** Os ícones Tabler são desenhados numa grade de 24 × 24 com traço de 2. */
export const QR_ICON_GRID = 24
export const QR_ICON_STROKE = 2

/**
 * Lado do selo central como fração do símbolo. O selo cobre cerca de 5% da área,
 * bem abaixo dos 30% que o nível de correção H recupera.
 */
const BADGE_RATIO = 0.22

const DARK_RGB = [0x11, 0x18, 0x27] as const
const LIGHT_VALUE = 255

/**
 * Cada pixel guarda a tinta, de 0 (fundo branco) a 255 (módulo escuro). A paleta
 * do PNG mistura as duas cores; as bordas suaves do ícone usam os tons do meio.
 */
const FULL_INK = 255
const WHATSAPP_HOST = /(^|\.)(wa\.me|whatsapp\.com)$/i

export interface PixelSquare {
  x: number
  y: number
  side: number
}

export interface QrGeometry {
  /** Borda, em pixel inteiro, da linha ou coluna `index` de módulos do símbolo. */
  edge: (index: number) => number
  /** Selo central alinhado à grade de módulos. */
  badge: PixelSquare
}

/**
 * Calcula a posição dos módulos de um símbolo de `count` módulos numa imagem de
 * `size` pixels. Cada borda cai num pixel inteiro, então nenhum módulo fica borrado.
 */
export function qrGeometry(count: number, size: number): QrGeometry {
  const total = count + QR_QUIET_ZONE_MODULES * 2

  const edge = (index: number): number =>
    Math.round(((index + QR_QUIET_ZONE_MODULES) * size) / total)

  // `count` é sempre ímpar; um selo ímpar fica centrado na grade de módulos.
  const badgeModules = Math.round((count * BADGE_RATIO) / 2) * 2 + 1
  const start = edge((count - badgeModules) / 2)

  return {
    edge,
    badge: {
      x: start,
      y: start,
      side: edge((count + badgeModules) / 2) - start,
    },
  }
}

export function insetSquare(square: PixelSquare, ratio: number): PixelSquare {
  const side = square.side * ratio
  const offset = (square.side - side) / 2

  return { x: square.x + offset, y: square.y + offset, side }
}

/** Links do WhatsApp recebem o ícone de pessoa; os outros QR codes ficam sem ícone. */
export function badgeIconForValue(value: string): QrBadgeIcon | undefined {
  try {
    return WHATSAPP_HOST.test(new URL(value).hostname) ? "person" : undefined
  } catch {
    return undefined
  }
}

type Point = readonly [number, number]

/** Ombros do ícone `user`: dois quartos de círculo de raio 4. */
function shoulderArc(
  centerX: number,
  centerY: number,
  start: number,
  end: number,
): Point[] {
  const radius = 4
  const steps = 12

  return Array.from({ length: steps + 1 }, (_, step) => {
    const angle = start + ((end - start) * step) / steps

    return [centerX + radius * Math.cos(angle), centerY + radius * Math.sin(angle)]
  })
}

/** Ícone Tabler `user` 3.55 (MIT): cabeça em círculo e ombros em um traço. */
const PERSON_HEAD = { x: 12, y: 7, radius: 4 }

const PERSON_BODY: Point[] = [
  [6, 21],
  ...shoulderArc(10, 19, Math.PI, Math.PI * 1.5),
  ...shoulderArc(14, 19, Math.PI * 1.5, Math.PI * 2),
  [18, 21],
]

function segmentDistance(x: number, y: number, from: Point, to: Point): number {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]

  const t = Math.max(
    0,
    Math.min(1, ((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy)),
  )

  return Math.hypot(x - from[0] - t * dx, y - from[1] - t * dy)
}

function personDistance(x: number, y: number): number {
  let distance = Math.abs(
    Math.hypot(x - PERSON_HEAD.x, y - PERSON_HEAD.y) - PERSON_HEAD.radius,
  )

  for (let index = 1; index < PERSON_BODY.length; index += 1) {
    distance = Math.min(
      distance,
      segmentDistance(x, y, PERSON_BODY[index - 1], PERSON_BODY[index]),
    )
  }

  return distance
}

function paintBadge(ink: Uint8Array, size: number, badge: PixelSquare): void {
  const half = badge.side / 2
  const radius = badge.side * QR_BADGE_RADIUS_RATIO
  const centerX = badge.x + half
  const centerY = badge.y + half

  for (let y = badge.y; y < badge.y + badge.side; y += 1) {
    for (let x = badge.x; x < badge.x + badge.side; x += 1) {
      // Distância com sinal até a borda do quadrado de cantos arredondados.
      const qx = Math.abs(x + 0.5 - centerX) - half + radius
      const qy = Math.abs(y + 0.5 - centerY) - half + radius

      const distance =
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
        Math.min(Math.max(qx, qy), 0) -
        radius

      const coverage = Math.min(1, Math.max(0, 0.5 - distance))
      const index = y * size + x

      if (coverage > 0) ink[index] = Math.round(ink[index] * (1 - coverage))
    }
  }
}

function paintPerson(ink: Uint8Array, size: number, area: PixelSquare): void {
  const scale = area.side / QR_ICON_GRID
  const halfStroke = (QR_ICON_STROKE / 2) * scale

  for (let y = Math.floor(area.y); y < Math.ceil(area.y + area.side); y += 1) {
    for (let x = Math.floor(area.x); x < Math.ceil(area.x + area.side); x += 1) {
      const distance =
        personDistance((x + 0.5 - area.x) / scale, (y + 0.5 - area.y) / scale) *
        scale

      const coverage = Math.min(1, Math.max(0, halfStroke + 0.5 - distance))
      const index = y * size + x

      if (coverage > 0)
        ink[index] = Math.round(ink[index] + (FULL_INK - ink[index]) * coverage)
    }
  }
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index

  for (let bit = 0; bit < 8; bit += 1)
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1

  return value >>> 0
})

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(data.length + 12)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, data.length)

  for (let index = 0; index < 4; index += 1)
    chunk[4 + index] = type.charCodeAt(index)
  chunk.set(data, 8)
  let crc = 0xffffffff

  for (let index = 4; index < data.length + 8; index += 1)
    crc = CRC_TABLE[(crc ^ chunk[index]) & 0xff] ^ (crc >>> 8)
  view.setUint32(data.length + 8, (crc ^ 0xffffffff) >>> 0)

  return chunk
}

/** Codifica a tinta de 8 bits em PNG com paleta; roda no navegador e no Node dos testes. */
async function encodePng(
  ink: Uint8Array,
  width: number,
  height: number,
): Promise<Uint8Array> {
  // Filtro "Up" (2): cada byte guarda a diferença para a linha de cima, e as
  // linhas repetidas de um módulo viram zeros.
  const raw = new Uint8Array((width + 1) * height)

  for (let row = 0; row < height; row += 1) {
    const start = row * (width + 1)
    const current = row * width
    raw[start] = 2

    for (let index = 0; index < width; index += 1)
      raw[start + 1 + index] =
        ink[current + index] - (row === 0 ? 0 : ink[current - width + index])
  }

  const compressed = new Uint8Array(
    await new Response(
      new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate")),
    ).arrayBuffer(),
  )

  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header[8] = 8 // bits por índice
  header[9] = 3 // cor com paleta

  const palette = new Uint8Array((FULL_INK + 1) * 3)

  for (let level = 0; level <= FULL_INK; level += 1)
    for (let channel = 0; channel < 3; channel += 1)
      palette[level * 3 + channel] = Math.round(
        LIGHT_VALUE + ((DARK_RGB[channel] - LIGHT_VALUE) * level) / FULL_INK,
      )

  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("PLTE", palette),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", new Uint8Array()),
  ]

  const png = new Uint8Array(parts.reduce((total, part) => total + part.length, 0))
  let offset = 0

  for (const part of parts) {
    png.set(part, offset)
    offset += part.length
  }

  return png
}

/**
 * Gera o PNG quadrado de `size` pixels. Com ícone, o código usa o nível de
 * correção H, e o selo central cobre os módulos que o nível H recupera.
 */
export async function renderQrPng(
  value: string,
  size: number,
  icon: QrBadgeIcon | undefined,
): Promise<Uint8Array> {
  const { modules } = QRCode.create(value, {
    errorCorrectionLevel: icon ? "H" : "M",
  })

  const count = modules.size
  const { edge, badge } = qrGeometry(count, size)
  const ink = new Uint8Array(size * size)

  for (let row = 0; row < count; row += 1) {
    const top = edge(row)
    const bottom = edge(row + 1)
    const first = top * size

    for (let column = 0; column < count; column += 1)
      if (modules.get(row, column))
        ink.fill(FULL_INK, first + edge(column), first + edge(column + 1))

    // As outras linhas de pixels do módulo repetem a primeira.
    for (let y = top + 1; y < bottom; y += 1)
      ink.copyWithin(y * size, first, first + size)
  }

  if (icon === "person") {
    paintBadge(ink, size, badge)
    paintPerson(ink, size, insetSquare(badge, QR_ICON_RATIO))
  }

  return encodePng(ink, size, size)
}
