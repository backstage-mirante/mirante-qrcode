import { describe, expect, it } from "vitest"

import {
  contactPhoneDigits,
  formatContactPhone,
  inspectWorksheetColumns,
  parseManualContactEntries,
  parseManualUrlEntries,
  parseTextEntries,
  parseWorksheetEntries,
  sanitizeFilename,
  validateManualContacts,
  validateManualUrls,
} from "./qr-core"

describe("formatContactPhone", () => {
  it("formata o telefone progressivamente durante a digitação", () => {
    expect(formatContactPhone("1")).toBe("(1")
    expect(formatContactPhone("11")).toBe("(11")
    expect(formatContactPhone("119735")).toBe("(11) 9735")
    expect(formatContactPhone("1197355889")).toBe("(11) 9735-5889")
    expect(formatContactPhone("11973558890")).toBe("(11) 97355-8890")
  })

  it("formata um número internacional colado e limita a treze dígitos", () => {
    expect(formatContactPhone("+55 11 97355-8890")).toBe(
      "+55 (11) 97355-8890",
    )
    expect(formatContactPhone("551197355889012345")).toBe(
      "+55 (11) 97355-8890",
    )
  })

  it("descarta uma entrada sem dígitos", () => {
    expect(formatContactPhone("")).toBe("")
    expect(formatContactPhone("abc")).toBe("")
  })
})

describe("contactPhoneDigits", () => {
  it("adiciona o código do país uma única vez", () => {
    expect(contactPhoneDigits("(11) 97355-8890")).toBe("5511973558890")
    expect(contactPhoneDigits("+55 11 97355-8890")).toBe("5511973558890")
  })
})

describe("parseManualContactEntries", () => {
  it("cria o link do WhatsApp e reutiliza o nome de arquivo da planilha", () => {
    const manual = parseManualContactEntries([
      { name: "João da Silva", phone: "(11) 97355-8890" },
    ])

    const worksheet = parseWorksheetEntries(
      [
        ["Nome", "Celular"],
        ["João da Silva", "(11) 97355-8890"],
      ],
      "Contatos",
      "contatos.xlsx",
    )

    expect(manual.entries).toEqual([
      {
        filename: "Joao-da-Silva.png",
        value: "https://wa.me/5511973558890",
        sourceFile: "Contatos digitados",
      },
    ])
    expect(manual.entries[0]?.filename).toBe(worksheet.entries[0]?.filename)
  })

  it("avisa a posição de contatos inválidos e ignora uma linha vazia", () => {
    const result = parseManualContactEntries([
      { name: "", phone: "" },
      { name: "", phone: "(11) 97355-8890" },
      { name: "Ana", phone: "123" },
    ])

    expect(result.entries).toHaveLength(0)
    expect(result.warnings).toEqual([
      {
        sourceFile: "Contatos digitados",
        message: "Contato 2 ignorado: nome ou celular inválido.",
      },
      {
        sourceFile: "Contatos digitados",
        message: "Contato 3 ignorado: nome ou celular inválido.",
      },
    ])
  })
})

describe("validateManualContacts", () => {
  it("limita o tamanho de cada campo informado", () => {
    const contacts = [{ name: "A".repeat(260), phone: "1".repeat(60) }]
    const [row] = validateManualContacts(contacts)

    expect(row?.name).toHaveLength(200)
    expect(row?.phone).toHaveLength(40)
  })

  it("rejeita mais de quinhentos contatos preenchidos", () => {
    const contacts = Array.from({ length: 501 }, () => ({
      name: "Ana",
      phone: "11973558890",
    }))

    expect(() => validateManualContacts(contacts)).toThrow(
      "Informe no máximo 500 contatos por vez.",
    )
  })

  it("mantém as posições quando há linhas vazias e preenchidas", () => {
    const contacts = [
      { name: "", phone: "" },
      { name: "Ana", phone: "11973558890" },
      { name: "   ", phone: " " },
    ]

    expect(validateManualContacts(contacts)).toEqual(contacts)
  })
})

describe("sanitizeFilename", () => {
  it("remove caracteres inválidos e acentos", () => {
    expect(sanitizeFilename(' João: da Silva / "Tour" ')).toBe(
      "Joao-da-Silva-Tour",
    )
  })

  it("fornece um nome padrão", () => {
    expect(sanitizeFilename("***")).toBe("qrcode")
  })
})

describe("parseTextEntries", () => {
  it("normaliza URLs e ignora comentários", () => {
    const result = parseTextEntries(
      "# comentário\nexample.com/evento\nhttps://mirante.com.br/visita\n",
      "links.txt",
    )

    expect(result.entries).toHaveLength(2)
    expect(result.entries[0]?.value).toBe("https://example.com/evento")
    expect(result.warnings).toHaveLength(0)
  })

  it("informa linhas inválidas", () => {
    const result = parseTextEntries("https://\nfile:///segredo", "links.txt")
    expect(result.entries).toHaveLength(0)
    expect(result.warnings).toHaveLength(2)
  })

  it("ignora uma URL maior que o limite do QR code", () => {
    const result = parseTextEntries(
      `example.com\nhttps://example.com/${"a".repeat(3000)}`,
      "links.txt",
    )

    expect(result.entries).toHaveLength(1)
    expect(result.warnings[0]?.message).toBe(
      "Linha 2 ignorada: URL muito longa (máximo 2048 caracteres).",
    )
  })
})

describe("parseWorksheetEntries", () => {
  it("encontra o cabeçalho e cria links do WhatsApp", () => {
    const rows = [
      ["Relatório"],
      ["Nome", "Sobrenome", "Celular"],
      ["Ana", "Lima", "(11) 99999-0000"],
    ]

    const result = parseWorksheetEntries(rows, "Contatos", "contatos.xlsx")
    expect(result.entries).toEqual([
      {
        filename: "Ana-Lima.png",
        value: "https://wa.me/5511999990000",
        sourceFile: "contatos.xlsx",
      },
    ])
  })

  it("sugere a linha de cabeçalho mesmo com títulos desconhecidos", () => {
    const rows = [
      ["Relatório"],
      ["Pessoa responsável", "Número principal"],
      ["Ana Lima", "(11) 99999-0000"],
    ]

    const inspection = inspectWorksheetColumns(rows)
    expect(inspection.suggestedHeaderRow).toBe(1)
    expect(inspection.headerRows[1]?.columns.map((column) => column.label)).toEqual(
      ["A — Pessoa responsável", "B — Número principal"],
    )
  })

  it("usa o mapeamento manual quando o cabeçalho não é reconhecido", () => {
    const rows = [
      ["Relatório"],
      ["Pessoa responsável", "Número principal"],
      ["Ana Lima", "(11) 99999-0000"],
    ]

    const result = parseWorksheetEntries(
      rows,
      "Contatos",
      "contatos.xlsx",
      { headerRow: 1, nameColumn: 0, phoneColumn: 1 },
    )

    expect(result.entries).toEqual([
      {
        filename: "Ana-Lima.png",
        value: "https://wa.me/5511999990000",
        sourceFile: "contatos.xlsx",
      },
    ])
  })
})

describe("validateManualUrls", () => {
  it("normaliza as linhas e mantém a posição de cada URL", () => {
    expect(
      validateManualUrls([
        "  example.com  ",
        "",
        "   ",
        "# comentário",
        "mirante.com.br",
      ]),
    ).toEqual(["example.com", "", "", "", "mirante.com.br"])
  })

  it("descarta uma lista sem nenhuma URL", () => {
    expect(validateManualUrls(["", "   ", "# só comentário"])).toEqual([])
  })

  it("rejeita mais de 500 URLs", () => {
    const urls = Array.from({ length: 501 }, () => "example.com")
    expect(() => validateManualUrls(urls)).toThrow(
      "Informe no máximo 500 URLs por vez.",
    )
  })

  it("não conta linhas vazias no limite de URLs", () => {
    const urls = Array.from({ length: 501 }, (_, index) =>
      index % 2 === 0 ? "example.com" : "",
    )

    expect(validateManualUrls(urls)).toHaveLength(501)
  })
})

describe("parseManualUrlEntries", () => {
  it("cria entradas com a origem digitada e informa linhas inválidas", () => {
    const result = parseManualUrlEntries(["example.com/evento", "não é url"])
    const fromText = parseTextEntries("example.com/evento", "links.txt")

    expect(result.entries).toHaveLength(1)
    expect(result.entries[0]?.sourceFile).toBe("URLs digitadas")
    expect(result.entries[0]?.filename).toBe(fromText.entries[0]?.filename)
    expect(result.warnings).toHaveLength(1)
  })

  it("numera o aviso pela linha digitada pelo usuário", () => {
    const result = parseManualUrlEntries(
      validateManualUrls([
        "# comentário",
        "",
        "example.com/evento",
        "não é url",
      ]),
    )

    expect(result.entries).toHaveLength(1)
    expect(result.warnings[0]?.message).toBe("Linha 4 ignorada: URL inválida.")
  })

  it("ignora URLs muito longas", () => {
    const result = parseManualUrlEntries([
      `https://example.com/${"a".repeat(3000)}`,
    ])

    expect(result.entries).toHaveLength(0)
    expect(result.warnings[0]?.message).toContain("URL muito longa")
  })
})
