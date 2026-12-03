import {
  IconBan,
  IconCoffee,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconHome,
  IconLock,
  IconPhoto,
  IconStar,
  IconWifi,
  type Icon,
} from "@tabler/icons-react"
import { useEffect, useId, useRef, useState, type ReactNode } from "react"

import { PasteButton } from "@renderer/components/paste-button"
import { Button } from "@renderer/components/ui/button"
import { Input } from "@renderer/components/ui/input"
import { cn } from "@renderer/lib/utils"
import { downloadBlob } from "@renderer/platform/download"
import {
  loadLocalImage,
  renderWifiQrPng,
  WIFI_QR_SIZES,
  type WifiQrCenter,
  type WifiQrPresetIcon,
  type WifiQrSize,
} from "@renderer/platform/wifi-qr-image"
import {
  buildWifiPayload,
  validateWifiNetwork,
  wifiQrFilename,
  type WifiNetwork,
  type WifiSecurity,
} from "@shared/wifi-qr"

const PREVIEW_SIZE = 512
const DEFAULT_SIZE: WifiQrSize = 1024
const ssidPlaceholder = "MIRANTE-VISITANTE"

const securityOptions: { value: WifiSecurity; label: string }[] = [
  { value: "WPA", label: "WPA/WPA2/WPA3" },
  { value: "WEP", label: "WEP" },
  { value: "nopass", label: "Sem senha" },
]

const presetIcons: { value: WifiQrPresetIcon; label: string; icon: Icon }[] = [
  { value: "wifi", label: "Wi-Fi", icon: IconWifi },
  { value: "lock", label: "Cadeado", icon: IconLock },
  { value: "coffee", label: "Café", icon: IconCoffee },
  { value: "home", label: "Casa", icon: IconHome },
  { value: "star", label: "Estrela", icon: IconStar },
]

const unexpectedError = "Ocorreu um erro inesperado."

interface ChoiceProps {
  name: string
  checked: boolean
  disabled?: boolean
  onSelect: () => void
  children: ReactNode
}

/** Opção de um grupo de rádio com aparência de botão. */
function Choice({ name, checked, disabled, onSelect, children }: ChoiceProps) {
  return (
    <label
      className={cn(
        "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition select-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-400/40 [&_svg]:size-4",
        checked
          ? "border-indigo-400/40 bg-indigo-400/[.14] text-white"
          : "border-white/10 bg-white/[.04] text-zinc-400 hover:border-white/20 hover:text-zinc-200",
        disabled && "pointer-events-none opacity-45",
      )}
    >
      <input
        checked={checked}
        className="sr-only"
        disabled={disabled}
        name={name}
        type="radio"
        onChange={onSelect}
      />
      {children}
    </label>
  )
}

export function WifiComposer() {
  const fieldId = useId()
  const imageInput = useRef<HTMLInputElement>(null)

  const [network, setNetwork] = useState<WifiNetwork>({
    ssid: "",
    password: "",
    security: "WPA",
    hidden: false,
  })

  const [showPassword, setShowPassword] = useState(false)

  const [center, setCenter] = useState<WifiQrCenter>({
    kind: "preset",
    icon: "wifi",
  })

  const [imageName, setImageName] = useState<string>()
  const [size, setSize] = useState<WifiQrSize>(DEFAULT_SIZE)
  const [previewUrl, setPreviewUrl] = useState<string>()
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string>()

  const errors = validateWifiNetwork(network)

  const payload =
    errors.ssid || errors.password ? undefined : buildWifiPayload(network)

  useEffect(() => {
    if (!payload) return
    let active = true
    renderWifiQrPng(payload, PREVIEW_SIZE, center)
      .then((blob) => {
        if (active) setPreviewUrl(URL.createObjectURL(blob))
      })
      .catch((renderError: Error) => {
        if (active) setError(renderError.message)
      })

    return () => {
      active = false
    }
  }, [payload, center])

  // Libera a prévia anterior só depois que a nova já está na tela.
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    },
    [previewUrl],
  )

  function update(patch: Partial<WifiNetwork>): void {
    setNetwork((current) => ({ ...current, ...patch }))
  }

  async function chooseImage(file: File | undefined): Promise<void> {
    if (!file) return

    try {
      setError(undefined)
      setCenter({ kind: "image", image: await loadLocalImage(file) })
      setImageName(file.name)
    } catch (imageError) {
      setError(
        imageError instanceof Error ? imageError.message : unexpectedError,
      )
    }
  }

  async function download(): Promise<void> {
    if (!payload) return
    setDownloading(true)
    setError(undefined)

    try {
      const blob = await renderWifiQrPng(payload, size, center)
      downloadBlob(blob, wifiQrFilename(network.ssid, size))
    } catch (downloadError) {
      setError(
        downloadError instanceof Error ? downloadError.message : unexpectedError,
      )
    } finally {
      setDownloading(false)
    }
  }

  const ssidId = `${fieldId}-ssid`
  const passwordId = `${fieldId}-password`
  const needsPassword = network.security !== "nopass"
  const ssidError = network.ssid === "" ? undefined : errors.ssid
  const passwordError = network.password === "" ? undefined : errors.password

  return (
    <div>
      <div className="mb-3 flex items-center gap-2.5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-indigo-400/20 bg-indigo-400/10 text-indigo-300">
          <IconWifi size={17} />
        </div>
        <h2 className="text-sm font-semibold text-white">QR code de Wi-Fi</h2>
      </div>

      <p className="mb-3 text-xs leading-5 text-zinc-500">
        O celular lê o código com a câmera e entra na rede sem digitar a senha.
        A imagem é gerada no navegador; nada é enviado para a internet.
      </p>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
        <div className="space-y-3.5">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                className="text-xs font-medium text-zinc-400"
                htmlFor={ssidId}
              >
                Nome da rede
              </label>
              <PasteButton
                label="Colar nome"
                onPaste={(text) => update({ ssid: text })}
              />
            </div>
            <Input
              aria-describedby={ssidError ? `${ssidId}-error` : undefined}
              aria-invalid={Boolean(ssidError)}
              autoComplete="off"
              id={ssidId}
              placeholder={ssidPlaceholder}
              spellCheck={false}
              value={network.ssid}
              onChange={(event) => update({ ssid: event.target.value })}
            />
            {ssidError && (
              <p
                className="mt-1.5 text-[11px] text-amber-200/75"
                id={`${ssidId}-error`}
              >
                {ssidError}
              </p>
            )}
          </div>

          <fieldset>
            <legend className="mb-1.5 text-xs font-medium text-zinc-400">
              Segurança
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {securityOptions.map((option) => (
                <Choice
                  key={option.value}
                  checked={network.security === option.value}
                  name={`${fieldId}-security`}
                  onSelect={() => update({ security: option.value })}
                >
                  {option.label}
                </Choice>
              ))}
            </div>
          </fieldset>

          {needsPassword && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  className="text-xs font-medium text-zinc-400"
                  htmlFor={passwordId}
                >
                  Senha
                </label>
                <PasteButton
                  label="Colar senha"
                  onPaste={(text) => update({ password: text })}
                />
              </div>
              <div className="relative">
                <Input
                  aria-describedby={
                    passwordError ? `${passwordId}-error` : undefined
                  }
                  aria-invalid={Boolean(passwordError)}
                  autoComplete="off"
                  className="pr-11"
                  id={passwordId}
                  spellCheck={false}
                  type={showPassword ? "text" : "password"}
                  value={network.password}
                  onChange={(event) => update({ password: event.target.value })}
                />
                <Button
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  aria-pressed={showPassword}
                  className="absolute top-1 right-1"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowPassword((current) => !current)}
                >
                  {showPassword ? <IconEyeOff /> : <IconEye />}
                </Button>
              </div>
              {passwordError && (
                <p
                  className="mt-1.5 text-[11px] text-amber-200/75"
                  id={`${passwordId}-error`}
                >
                  {passwordError}
                </p>
              )}
            </div>
          )}

          <label className="flex w-fit cursor-pointer items-center gap-2 text-xs text-zinc-400">
            <input
              checked={network.hidden}
              className="size-4 accent-indigo-500"
              type="checkbox"
              onChange={(event) => update({ hidden: event.target.checked })}
            />
            Rede oculta (o nome não aparece na lista de redes)
          </label>

          <fieldset>
            <legend className="mb-1.5 text-xs font-medium text-zinc-400">
              Ícone no centro
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {presetIcons.map((option) => (
                <Choice
                  key={option.value}
                  checked={
                    center.kind === "preset" && center.icon === option.value
                  }
                  name={`${fieldId}-icon`}
                  onSelect={() =>
                    setCenter({ kind: "preset", icon: option.value })
                  }
                >
                  <option.icon /> {option.label}
                </Choice>
              ))}
              <Choice
                checked={center.kind === "image"}
                name={`${fieldId}-icon`}
                onSelect={() => imageInput.current?.click()}
              >
                <IconPhoto /> Imagem própria
              </Choice>
              <Choice
                checked={center.kind === "none"}
                name={`${fieldId}-icon`}
                onSelect={() => setCenter({ kind: "none" })}
              >
                <IconBan /> Sem ícone
              </Choice>
            </div>
            <input
              ref={imageInput}
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              className="hidden"
              type="file"
              onChange={(event) => {
                void chooseImage(event.target.files?.[0])
                event.target.value = ""
              }}
            />
            {center.kind === "image" && imageName && (
              <p className="mt-1.5 flex items-center gap-2 text-[11px] text-zinc-500">
                <span className="min-w-0 truncate">{imageName}</span>
                <button
                  className="shrink-0 font-semibold text-indigo-300 hover:text-indigo-200"
                  type="button"
                  onClick={() => imageInput.current?.click()}
                >
                  Trocar imagem
                </button>
              </p>
            )}
          </fieldset>

          <fieldset>
            <legend className="mb-1.5 text-xs font-medium text-zinc-400">
              Resolução do PNG
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {WIFI_QR_SIZES.map((option) => (
                <Choice
                  key={option}
                  checked={size === option}
                  name={`${fieldId}-size`}
                  onSelect={() => setSize(option)}
                >
                  {option} × {option}
                </Choice>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-white/[.08] bg-black/10">
            {payload && previewUrl ? (
              <img
                alt={`Prévia do QR code da rede ${network.ssid}`}
                className="size-full bg-white object-contain"
                src={previewUrl}
              />
            ) : (
              <p className="px-5 text-center text-[11px] leading-5 text-zinc-500">
                Preencha o nome da rede e a senha para ver a prévia.
              </p>
            )}
          </div>
          {payload && (
            <p className="truncate text-center text-[11px] text-zinc-500">
              {wifiQrFilename(network.ssid, size)}
            </p>
          )}
          <Button
            disabled={!payload || downloading}
            onClick={() => void download()}
          >
            <IconDownload /> {downloading ? "Gerando…" : "Baixar PNG"}
          </Button>
        </div>
      </div>

      {error && (
        <p
          className="mt-3 rounded-xl border border-rose-400/20 bg-rose-400/[.08] p-3 text-xs text-rose-200"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  )
}
