# Repository guide

## Commands

- `bun install`: instala as dependências do projeto.
- `bun run dev`: executa a PWA em modo de desenvolvimento.
- `bun run check`: executa lint, verificação de tipos, testes e o build da PWA.
- `bun run build`: gera a PWA instalável em `dist-web`.

## Architecture boundaries

- The project is a PWA only. Do not add a desktop or server runtime.
- Keep parsing rules and pure generation code in `src/shared`; it runs in the browser and in the Vitest Node environment, so keep it free of DOM-only APIs.
- Batch PNG rendering lives in `src/shared/qr-image.ts`.
- Browser-specific code (files, downloads, clipboard, canvas) belongs in `src/renderer/src/platform`. Components call it through `qrApp` in `src/renderer/src/platform/web-api.ts`.
- Shared data types belong in `src/shared/contracts.ts`.

## Product rules

- User-facing text is Brazilian Portuguese.
- Processing must remain local; never upload input files.
- The PWA must produce a local ZIP download and remain usable offline after its first load.
- Preserve TXT and spreadsheet compatibility.
- The Wi-Fi tab draws a single PNG with the browser canvas in `src/renderer/src/platform/wifi-qr-image.ts`; the payload rules live in `src/shared/wifi-qr.ts`.
