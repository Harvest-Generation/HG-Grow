// RFC 4180 CSV with spreadsheet formula-injection protection: cells that
// start with = + - @ (or tab/CR) are prefixed with an apostrophe.
function cell(value: unknown): string {
  if (value === null || value === undefined) return ''
  let text = Array.isArray(value) ? value.join('; ') : String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function toCsv<T extends Record<string, unknown>>(columns: readonly (keyof T & string)[], rows: T[]): string {
  const lines = [columns.join(',')]
  for (const row of rows) lines.push(columns.map(column => cell(row[column])).join(','))
  return lines.join('\r\n') + '\r\n'
}

/** Minimal RFC 4180 parser (quotes, escaped quotes, CRLF, BOM). Returns non-empty rows. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const input = text.replace(/^﻿/, '')
  for (let index = 0; index < input.length; index++) {
    const char = input[index]
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') { field += '"'; index++ }
      else if (char === '"') quoted = false
      else field += char
    } else if (char === '"') quoted = true
    else if (char === ',') { row.push(field); field = '' }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index++
      row.push(field); field = ''
      if (row.some(value => value.trim() !== '')) rows.push(row)
      row = []
    } else field += char
  }
  row.push(field)
  if (row.some(value => value.trim() !== '')) rows.push(row)
  return rows
}
