import { describe, expect, it } from "vitest"

import type { WifiNetwork } from "./wifi-qr"
import { buildWifiPayload, validateWifiNetwork, wifiQrFilename } from "./wifi-qr"

const network: WifiNetwork = {
  ssid: "MIRANTE-VISITANTE",
  password: "senha-segura",
  security: "WPA",
  hidden: false,
}

describe("buildWifiPayload", () => {
  it("monta o texto lido pela câmera do celular", () => {
    expect(buildWifiPayload(network)).toBe(
      "WIFI:T:WPA;S:MIRANTE-VISITANTE;P:senha-segura;;",
    )
  })

  it("escapa os caracteres reservados do formato", () => {
    expect(
      buildWifiPayload({
        ...network,
        ssid: 'Café; "Mirante"',
        password: String.raw`a\b,c:d;e`,
      }),
    ).toBe(String.raw`WIFI:T:WPA;S:Café\; \"Mirante\";P:a\\b\,c\:d\;e;;`)
  })

  it("omite a senha de rede aberta e marca a rede oculta", () => {
    expect(
      buildWifiPayload({
        ...network,
        security: "nopass",
        password: "ignorada",
        hidden: true,
      }),
    ).toBe("WIFI:T:nopass;S:MIRANTE-VISITANTE;H:true;;")
  })
})

describe("validateWifiNetwork", () => {
  it("aceita uma rede WPA válida", () => {
    expect(validateWifiNetwork(network)).toEqual({})
  })

  it("exige nome da rede com no máximo 32 bytes", () => {
    expect(validateWifiNetwork({ ...network, ssid: "  " }).ssid).toBe(
      "Informe o nome da rede.",
    )
    // 16 caracteres "é" ocupam 32 bytes em UTF-8; o 17º passa do limite.
    expect(validateWifiNetwork({ ...network, ssid: "é".repeat(16) })).toEqual(
      {},
    )
    expect(
      validateWifiNetwork({ ...network, ssid: "é".repeat(17) }).ssid,
    ).toBeDefined()
  })

  it("aplica os limites da senha WPA", () => {
    expect(
      validateWifiNetwork({ ...network, password: "1234567" }).password,
    ).toBe("A senha WPA precisa ter de 8 a 63 caracteres.")
    expect(validateWifiNetwork({ ...network, password: "12345678" })).toEqual(
      {},
    )
    expect(
      validateWifiNetwork({ ...network, password: "a".repeat(64) }),
    ).toEqual({})
    expect(
      validateWifiNetwork({ ...network, password: "g".repeat(64) }).password,
    ).toBeDefined()
    expect(
      validateWifiNetwork({ ...network, password: "senhacomçedilha" })
        .password,
    ).toBeDefined()
  })

  it("aplica os tamanhos da chave WEP", () => {
    const wep: WifiNetwork = { ...network, security: "WEP" }
    expect(validateWifiNetwork({ ...wep, password: "abcde" })).toEqual({})
    expect(validateWifiNetwork({ ...wep, password: "0123456789" })).toEqual({})
    expect(
      validateWifiNetwork({ ...wep, password: "abcdef" }).password,
    ).toBeDefined()
  })

  it("ignora a senha de rede aberta", () => {
    expect(
      validateWifiNetwork({ ...network, security: "nopass", password: "" }),
    ).toEqual({})
  })
})

describe("wifiQrFilename", () => {
  it("usa o nome da rede normalizado e a resolução", () => {
    expect(wifiQrFilename("Café Mirante", 2048)).toBe(
      "Wi-Fi-Cafe-Mirante-2048px.png",
    )
  })
})
