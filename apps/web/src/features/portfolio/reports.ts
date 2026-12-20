import 'server-only'
import { XMLParser } from 'fast-xml-parser'
import { cacheLife } from 'next/cache'
import { z } from 'zod'

export interface Report {
  id: string
  date: string
  filed: string
  mirror?: string
}

export const reportUrl = (id: string) =>
  `https://www.sec.gov/Archives/edgar/data/1067983/${id}/${id.slice(0, 10)}-${id.slice(10, 12)}-${id.slice(12)}-index.html`

const request = async (url: string) => {
  const response = await fetch(url, {
    headers: {
      'User-Agent':
        process.env.SEC_USER_AGENT ?? 'Berkshire portfolio course dashboard',
    },
    signal: AbortSignal.timeout(12000),
    next: { revalidate: 3600 },
  })
  if (!response.ok) throw new Error(`Report source returned ${response.status}`)
  return response
}

const filingList = z.object({
  accessionNumber: z.array(z.string()),
  reportDate: z.array(z.string()),
  filingDate: z.array(z.string()),
  form: z.array(z.string()),
})
const submissions = 'https://data.sec.gov/submissions/'
const fromEdgar = async () => {
  const index = z
    .object({
      filings: z.object({
        recent: filingList,
        files: z.array(z.object({ name: z.string(), filingTo: z.string() })),
      }),
    })
    .parse(await (await request(`${submissions}CIK0001067983.json`)).json())
  const history = await Promise.all(
    index.filings.files
      .filter((file) => file.filingTo >= '2013-05-20')
      .map(async (file) =>
        filingList.parse(await (await request(submissions + file.name)).json()),
      ),
  )
  const lists = [index.filings.recent, ...history]
  const reports: Report[] = []
  for (const list of lists) {
    for (const [i, form] of list.form.entries()) {
      const date = list.reportDate[i],
        filed = list.filingDate[i],
        id = list.accessionNumber[i]?.replaceAll('-', '')
      if (form === '13F-HR' && date && filed && filed >= '2013-05-20' && id)
        reports.push({ date, filed, id })
    }
  }
  if (!reports.length) throw new Error('No reports')
  return reports.toSorted((a, b) => b.date.localeCompare(a.date))
}

const mirrorBase = 'https://13f.info'
export const listReports = async (): Promise<Report[]> => {
  if (process.env.SEC_USER_AGENT) {
    try {
      return await fromEdgar()
    } catch {
      /* Try the public filing index. */
    }
  }
  const html = await (
    await request(`${mirrorBase}/manager/0001067983-berkshire-hathaway-inc`)
  ).text()
  const reports: Report[] = []
  for (const [row] of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gu)) {
    if (!row.includes('title="13F-HR"')) continue
    const [, mirror, id] = /href="(\/13f\/(\d{18})-[^"]+)"/u.exec(row) ?? []
    const [date, filed] = Array.from(
      row.matchAll(/data-order="(\d{4}-\d\d-\d\d)"/gu),
      (m) => m[1],
    )
    if (date && filed && mirror && id)
      reports.push({ id, date, filed, mirror: mirrorBase + mirror })
  }
  // The index puts the original Q3 2023 report under “since been restated”
  // rather than in its dated table. Keep the same original-report basis.
  const original = '/13f/000095012323010898-berkshire-hathaway-inc-q3-2023'
  if (
    html.includes(`href="${original}"`) &&
    !reports.some((r) => r.date === '2023-09-30')
  ) {
    reports.push({
      id: '000095012323010898',
      date: '2023-09-30',
      filed: '2023-11-14',
      mirror: mirrorBase + original,
    })
  }
  if (!reports.length) throw new Error('No reports available')
  return reports.toSorted((a, b) => b.date.localeCompare(a.date))
}

const xml = new XMLParser({ removeNSPrefix: true, parseTagValue: false })
const entry = z.object({
  nameOfIssuer: z.string(),
  cusip: z.string(),
  value: z.coerce.number().nonnegative(),
})
const directHoldings = async (report: Report) => {
  const url = reportUrl(report.id).replace('-index.html', '.txt')
  const text = await (await request(url)).text()
  const documents = Array.from(
    text.matchAll(/<XML>\s*([\s\S]*?)\s*<\/XML>/giu),
    (m) => xml.parse(m[1] ?? ''),
  )
  const table = documents.find((d) => d.informationTable)?.informationTable
    .infoTable
  const summary = documents.find((d) => d.edgarSubmission)?.edgarSubmission
    .formData.summaryPage
  const entries = z
    .array(entry)
    .nonempty()
    .parse(Array.isArray(table) ? table : [table])
  const sum = entries.reduce((n, r) => n + r.value, 0)
  if (
    sum !== Number(summary?.tableValueTotal) ||
    entries.length !== Number(summary?.tableEntryTotal)
  )
    throw new Error('Incomplete filing')
  const unit = report.filed < '2023-01-03' ? 1000 : 1
  return {
    source: url,
    rows: entries.map((r) => ({
      name: r.nameOfIssuer,
      cusip: r.cusip,
      value: r.value * unit,
    })),
  }
}

interface Holding {
  name: string
  cusip: string
  value: number
}

export const getHoldings = async (
  report: Report,
): Promise<{ source: string; rows: Holding[] }> => {
  if (process.env.SEC_USER_AGENT) {
    try {
      return await directHoldings(report)
    } catch {
      /* Use the same accession on the mirror. */
    }
  }
  return getMirrorHoldings(report)
}

// The mirror adds trading symbols to the filing's CUSIPs.
export const getMirrorHoldings = async (report: Report) => {
  const source = `${mirrorBase}/data/13f/${report.id}`
  const data = z
    .object({
      data: z
        .array(
          z
            .tuple([
              z.string().nullable(),
              z.string(),
              z.string().nullable(),
              z.string(),
              z.number().nonnegative(),
            ])
            .rest(z.unknown()),
        )
        .nonempty(),
    })
    .parse(await (await request(source)).json())
  return {
    source: report.mirror ?? source,
    rows: data.data.map(
      ([ticker, name, , cusip, thousands, , shares, option]) => ({
        name,
        cusip,
        ticker: ticker?.replace('-', '.') ?? '',
        shares: typeof shares === 'number' && !option ? shares : 0,
        value: thousands * 1000,
      }),
    ),
  }
}

// A filed report never changes, so its holdings can stay cached. Failed
// loads throw and are not cached.
const cachedHoldings = async (report: Report) => {
  'use cache'
  cacheLife('max')
  return (await getHoldings(report)).rows
}

/**
 * Holdings for every report, a few requests at a time to stay well under
 * SEC's rate limit. Reports that fail to load are left out.
 */
export const getAllHoldings = async (reports: Report[], concurrency = 6) => {
  const results: { report: Report; rows: Holding[] }[] = []
  let next = 0
  const worker = async () => {
    while (next < reports.length) {
      const report = reports[next++]
      if (!report) continue
      try {
        // oxlint-disable-next-line no-await-in-loop -- each worker loads one report at a time.
        results.push({ report, rows: await cachedHoldings(report) })
      } catch {
        /* Skip it; the chart notes how many quarters are missing. */
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker))
  return results
}
