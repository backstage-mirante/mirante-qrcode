import type {
  GeneratedQrCode,
  GenerateRequest,
  GenerationProgress,
  GenerationSummary,
  InputFile,
  InputKind,
  SpreadsheetAnalysis,
} from "@shared/contracts"
import { inspectWorksheetColumns } from "@shared/qr-core"
import readXlsxFile from "read-excel-file/browser"

import { downloadBlob } from "./download"
import { processQrFilesInBrowser } from "./web-qr-service"

const selectedFiles = new Map<string, File>()

/** ZIP de cada lote desta sessão, pelo nome do lote. */
const generatedArchives = new Map<string, Blob>()
const progressListeners = new Set<(progress: GenerationProgress) => void>()

function kindFromName(name: string): InputKind {
  return /\.txt$/i.test(name) ? "txt" : "xlsx"
}

async function analyzeSpreadsheet(file: File): Promise<SpreadsheetAnalysis> {
  try {
    const workbook = await readXlsxFile(file)

    return {
      sheets: workbook.flatMap((sheet) => {
        const inspection = inspectWorksheetColumns(sheet.data)

        if (!inspection.hasTabularData) return []

        const suggested = inspection.headerRows.find(
          (row) => row.index === inspection.suggestedHeaderRow,
        )

        if (!suggested) return []

        return [
          {
            sheetName: sheet.sheet,
            headerRows: inspection.headerRows,
            mapping: {
              headerRow: suggested.index,
              nameColumn: suggested.detectedNameColumn,
              lastNameColumn: suggested.detectedLastNameColumn,
              phoneColumn: suggested.detectedPhoneColumn,
            },
            manualMappingRequired:
              suggested.detectedNameColumn === undefined ||
              suggested.detectedPhoneColumn === undefined,
          },
        ]
      }),
    }
  } catch (error) {
    return {
      sheets: [],
      error:
        error instanceof Error
          ? error.message
          : "Não foi possível analisar a planilha.",
    }
  }
}

async function describeFile(file: File): Promise<InputFile> {
  const path = `web:${file.name}:${file.size}:${file.lastModified}`
  selectedFiles.set(path, file)

  return {
    path,
    name: file.name,
    size: file.size,
    kind: kindFromName(file.name),
    spreadsheet: /\.xlsx$/i.test(file.name)
      ? await analyzeSpreadsheet(file)
      : undefined,
  }
}

function supportedFiles(files: File[]): File[] {
  return files.filter((file) => /\.(txt|xlsx)$/i.test(file.name)).slice(0, 100)
}

async function describeFiles(files: File[]): Promise<InputFile[]> {
  const described: InputFile[] = []

  for (const file of supportedFiles(files)) {
    described.push(await describeFile(file))
  }

  return described
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const anchor = document.createElement("a")
  anchor.href = dataUrl
  anchor.download = filename
  anchor.click()
}

async function readClipboardText(): Promise<string> {
  try {
    if (!navigator.clipboard?.readText) throw new Error()

    return await navigator.clipboard.readText()
  } catch {
    throw new Error("Não foi possível ler a área de transferência.")
  }
}

async function selectFiles(): Promise<InputFile[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".txt,.xlsx"
    input.multiple = true

    const finish = async (): Promise<void> => {
      resolve(await describeFiles(Array.from(input.files ?? [])))
      input.remove()
    }

    input.addEventListener("change", () => void finish(), { once: true })
    input.addEventListener(
      "cancel",
      () => {
        input.remove()
        resolve([])
      },
      { once: true },
    )
    input.click()
  })
}

function emitProgress(progress: GenerationProgress): void {
  for (const listener of progressListeners) listener(progress)
}

async function generate(request: GenerateRequest): Promise<GenerationSummary> {
  const files = request.paths.flatMap((path) => {
    const file = selectedFiles.get(path)

    return file ? [{ path, file }] : []
  })

  const { summary, zipBlob } = await processQrFilesInBrowser({
    files,
    urls: request.urls,
    contacts: request.contacts,
    spreadsheetMappings: request.spreadsheetMappings,
    onProgress: emitProgress,
  })

  generatedArchives.set(summary.batchName, zipBlob)
  downloadBlob(zipBlob, summary.zipFilename)

  return summary
}

/** Operações que a interface usa; tudo roda no navegador, sem envio de arquivos. */
export const qrApp = {
  selectFiles,
  describeDroppedFiles: describeFiles,
  generate,
  downloadArchive: (summary: GenerationSummary): void => {
    const archive = generatedArchives.get(summary.batchName)

    if (!archive) throw new Error("O arquivo ZIP não está mais disponível.")
    downloadBlob(archive, summary.zipFilename)
  },
  downloadImage: (item: GeneratedQrCode): void =>
    downloadDataUrl(item.previewDataUrl, item.filename),
  readClipboardText,
  onGenerationProgress: (
    callback: (progress: GenerationProgress) => void,
  ): (() => void) => {
    progressListeners.add(callback)

    return () => progressListeners.delete(callback)
  },
}
