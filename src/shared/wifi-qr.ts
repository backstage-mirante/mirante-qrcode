import { sanitizeFilename } from "./qr-core"

/** Valores do campo `T` do formato `WIFI:` lido pelas câmeras do Android e do iOS. */
export type WifiSecurity = "WPA" | "WEP" | "nopass"

export interface WifiNetwork {
  ssid: string
  password: string
  security: WifiSecurity
  hidden: boolean
}

export interface WifiNetworkErrors {
  ssid?: string
  password?: string
}

/** IEEE 802.11 limita o SSID a 32 bytes. */
const MAX_SSID_BYTES = 32
const PRINTABLE_ASCII_PATTERN = /^[\x20-\x7E]*$/
const HEX_PATTERN = /^[\dA-Fa-f]+$/
const WIFI_SPECIAL_CHARACTERS = /[\\;,:"]/g

function escapeWifiValue(value: string): string {
  return value.replace(WIFI_SPECIAL_CHARACTERS, "\\$&")
}

function isHex(value: string, lengths: readonly number[]): boolean {
  return lengths.includes(value.length) && HEX_PATTERN.test(value)
}

function passwordError(network: WifiNetwork): string | undefined {
  const { password, security } = network

  if (security === "nopass") return undefined

  if (password === "") return "Informe a senha da rede."

  if (security === "WPA") {
    if (isHex(password, [64])) return undefined

    if (!PRINTABLE_ASCII_PATTERN.test(password))
      return "A senha WPA aceita apenas letras sem acento, números e símbolos comuns."

    if (password.length < 8 || password.length > 63)
      return "A senha WPA precisa ter de 8 a 63 caracteres."

    return undefined
  }

  if (isHex(password, [10, 26])) return undefined

  if (
    PRINTABLE_ASCII_PATTERN.test(password) &&
    (password.length === 5 || password.length === 13)
  )
    return undefined

  return "A senha WEP precisa ter 5 ou 13 caracteres, ou 10 ou 26 dígitos hexadecimais."
}

/** Valida os campos antes de gerar o QR code; um objeto vazio indica rede válida. */
export function validateWifiNetwork(network: WifiNetwork): WifiNetworkErrors {
  const errors: WifiNetworkErrors = {}

  if (network.ssid.trim() === "") errors.ssid = "Informe o nome da rede."
  else if (new TextEncoder().encode(network.ssid).length > MAX_SSID_BYTES)
    errors.ssid = "O nome da rede pode ter no máximo 32 bytes."
  const password = passwordError(network)

  if (password) errors.password = password

  return errors
}

/** Monta o texto `WIFI:T:WPA;S:rede;P:senha;;` que o celular usa para entrar na rede. */
export function buildWifiPayload(network: WifiNetwork): string {
  const fields = [
    `T:${network.security}`,
    `S:${escapeWifiValue(network.ssid)}`,
  ]

  if (network.security !== "nopass")
    fields.push(`P:${escapeWifiValue(network.password)}`)

  if (network.hidden) fields.push("H:true")

  return `WIFI:${fields.join(";")};;`
}

export function wifiQrFilename(ssid: string, size: number): string {
  return `Wi-Fi-${sanitizeFilename(ssid)}-${size}px.png`
}
