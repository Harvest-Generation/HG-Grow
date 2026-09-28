// PostgREST caps every response at the project's max_rows (1000 by default), so
// unbounded reads must page. Pages are requested until one comes back empty,
// which stays correct even if max_rows is lower than PAGE_SIZE. Callers must
// order by a unique key so pages don't overlap.
const PAGE_SIZE = 1000

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>

export async function fetchAllRows<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; ) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1)
    if (error) throw error
    if (!data || data.length === 0) return rows
    rows.push(...data)
    from += data.length
  }
}

/** Split long id lists so `.in()` filters stay within URL length limits. */
export function chunk<T>(values: T[], size = 150): T[][] {
  const chunks: T[][] = []
  for (let index = 0; index < values.length; index += size) chunks.push(values.slice(index, index + size))
  return chunks
}
