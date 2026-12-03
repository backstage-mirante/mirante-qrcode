export type InputKind = "txt" | "xlsx"

export interface SpreadsheetColumnOption {
  index: number
  label: string
}

export interface SpreadsheetHeaderRow {
  index: number
  label: string
  columns: SpreadsheetColumnOption[]
  detectedNameColumn?: number
  detectedLastNameColumn?: number
  detectedPhoneColumn?: number
}

export interface WorksheetColumnMapping {
  headerRow: number
  nameColumn?: number
  lastNameColumn?: number
  phoneColumn?: number
  ignored?: boolean
}

export interface SpreadsheetSheetAnalysis {
  sheetName: string
  headerRows: SpreadsheetHeaderRow[]
  mapping: WorksheetColumnMapping
  manualMappingRequired: boolean
}

export interface SpreadsheetAnalysis {
  sheets: SpreadsheetSheetAnalysis[]
  error?: string
}

export interface InputFile {
  path: string
  name: string
  size: number
  kind: InputKind
  spreadsheet?: SpreadsheetAnalysis
}

export interface SpreadsheetMappingRequest extends WorksheetColumnMapping {
  path: string
  sheetName: string
}

export interface ManualContact {
  /** Nome informado pelo usuário, sem normalização. */
  name: string
  /** Telefone informado pelo usuário, com ou sem formatação. */
  phone: string
}

export interface GenerateRequest {
  /** Chaves dos arquivos escolhidos, como em `InputFile.path`. */
  paths: string[]
  /** URLs digitadas pelo usuário, uma por item. */
  urls?: string[]
  /** Contatos digitados pelo usuário, um por item. */
  contacts?: ManualContact[]
  spreadsheetMappings?: SpreadsheetMappingRequest[]
}

export interface GeneratedQrCode {
  id: string
  filename: string
  sourceFile: string
  encodedValue: string
  previewDataUrl: string
}

export interface GenerationWarning {
  sourceFile: string
  message: string
}

export interface GenerationSummary {
  /** Nome do lote, como `QR-Codes_2026-08-13_12-30-00`. */
  batchName: string
  zipFilename: string
  items: GeneratedQrCode[]
  warnings: GenerationWarning[]
}

export interface GenerationProgress {
  completed: number
  total: number
  message: string
}
