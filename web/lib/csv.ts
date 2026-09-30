/** Client-side CSV building + download helpers (dashboard "Export Dossier"). */

export type CsvCell = string | number | null | undefined
export type CsvRow = CsvCell[]

/** RFC-4180-ish escaping: quote cells containing commas, quotes or newlines. */
export function toCsv(rows: CsvRow[]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const value = cell === null || cell === undefined ? "" : String(cell)
          return /[",\r\n]/.test(value)
            ? `"${value.replace(/"/g, '""')}"`
            : value
        })
        .join(",")
    )
    .join("\r\n")
}

/** Trigger a browser download of `rows` as a UTF-8 (BOM) CSV file. */
export function downloadCsv(filename: string, rows: CsvRow[]): number {
  const blob = new Blob(["\uFEFF" + toCsv(rows)], {
    type: "text/csv;charset=utf-8",
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
  return rows.length
}
