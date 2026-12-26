//! Berkshire Hathaway's Form 13F filings, from SEC EDGAR or 13f.info.

use futures::future::try_join_all;
use moka::future::Cache;
use regex::Regex;
use serde::Deserialize;
use serde_json::Value;
use std::sync::{Arc, LazyLock};
use std::time::{Duration, Instant};
use tokio::sync::Mutex;

use super::Error;

const SUBMISSIONS: &str = "https://data.sec.gov/submissions/";
const MIRROR: &str = "https://13f.info";
/// Filings before this date have no machine-readable holdings table.
const FIRST_FILED: &str = "2013-05-20";
const LIST_TTL: Duration = Duration::from_secs(3600);

#[derive(Clone, Debug, PartialEq)]
pub struct Report {
    /// Accession number without dashes.
    pub id: String,
    pub date: String,
    pub filed: String,
    /// The report's page on 13f.info.
    pub mirror: Option<String>,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Holding {
    pub name: String,
    pub cusip: String,
    pub value: f64,
    /// Trading symbol; only the mirror provides it.
    pub ticker: String,
    /// Zero when unknown or for options.
    pub shares: f64,
}

#[derive(Debug)]
pub struct Holdings {
    pub source: String,
    pub rows: Vec<Holding>,
}

pub fn report_url(id: &str) -> String {
    let part = |range: std::ops::Range<usize>| id.get(range).unwrap_or_default();
    format!(
        "https://www.sec.gov/Archives/edgar/data/1067983/{id}/{}-{}-{}-index.html",
        part(0..10),
        part(10..12),
        part(12..id.len().max(12)),
    )
}

/// Set to read EDGAR directly.
fn sec_user_agent() -> Option<String> {
    std::env::var("SEC_USER_AGENT")
        .ok()
        .filter(|v| !v.is_empty())
}

static CLIENT: LazyLock<reqwest::Client> = LazyLock::new(|| {
    reqwest::Client::builder()
        .user_agent(
            sec_user_agent().unwrap_or_else(|| "Berkshire portfolio course dashboard".into()),
        )
        .timeout(Duration::from_secs(12))
        .build()
        .expect("the HTTP client configuration is valid")
});

async fn request(url: &str) -> Result<reqwest::Response, Error> {
    Ok(CLIENT.get(url).send().await?.error_for_status()?)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct FilingList {
    accession_number: Vec<String>,
    report_date: Vec<String>,
    filing_date: Vec<String>,
    form: Vec<String>,
}

impl FilingList {
    fn reports(self) -> Vec<Report> {
        self.form
            .into_iter()
            .zip(self.report_date)
            .zip(self.filing_date)
            .zip(self.accession_number)
            .filter(|(((form, date), filed), id)| {
                form == "13F-HR"
                    && !date.is_empty()
                    && filed.as_str() >= FIRST_FILED
                    && !id.is_empty()
            })
            .map(|(((_, date), filed), id)| Report {
                id: id.replace('-', ""),
                date,
                filed,
                mirror: None,
            })
            .collect()
    }
}

#[derive(Deserialize)]
struct Submissions {
    filings: Filings,
}
#[derive(Deserialize)]
struct Filings {
    recent: FilingList,
    files: Vec<FilingFile>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct FilingFile {
    name: String,
    filing_to: String,
}

async fn list_from_edgar() -> Result<Vec<Report>, Error> {
    let index: Submissions = request(&format!("{SUBMISSIONS}CIK0001067983.json"))
        .await?
        .json()
        .await?;
    let older = index
        .filings
        .files
        .iter()
        .filter(|file| file.filing_to.as_str() >= FIRST_FILED)
        .map(|file| async move {
            let url = format!("{SUBMISSIONS}{}", file.name);
            Ok::<FilingList, Error>(request(&url).await?.json().await?)
        });
    let older = try_join_all(older).await?;
    Ok(std::iter::once(index.filings.recent)
        .chain(older)
        .flat_map(FilingList::reports)
        .collect())
}

fn parse_mirror_list(html: &str) -> Vec<Report> {
    static ROW: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"(?s)<tr\b[^>]*>.*?</tr>").expect("valid pattern"));
    static LINK: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r#"href="(/13f/(\d{18})-[^"]+)""#).expect("valid pattern"));
    static DATE: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r#"data-order="(\d{4}-\d\d-\d\d)""#).expect("valid pattern"));
    let mut reports: Vec<Report> = ROW
        .find_iter(html)
        .map(|row| row.as_str())
        .filter(|row| row.contains(r#"title="13F-HR""#))
        .filter_map(|row| {
            let link = LINK.captures(row)?;
            let mut dates = DATE.captures_iter(row).map(|c| c[1].to_string());
            Some(Report {
                id: link[2].to_string(),
                date: dates.next()?,
                filed: dates.next()?,
                mirror: Some(format!("{MIRROR}{}", &link[1])),
            })
        })
        .collect();
    // The index puts the original Q3 2023 report under “since been restated”
    // rather than in its dated table. Keep the same original-report basis.
    let original = "/13f/000095012323010898-berkshire-hathaway-inc-q3-2023";
    if html.contains(&format!(r#"href="{original}""#))
        && !reports.iter().any(|r| r.date == "2023-09-30")
    {
        reports.push(Report {
            id: "000095012323010898".into(),
            date: "2023-09-30".into(),
            filed: "2023-11-14".into(),
            mirror: Some(format!("{MIRROR}{original}")),
        });
    }
    reports
}

async fn load_list() -> Result<Vec<Report>, Error> {
    let mut reports = Vec::new();
    if sec_user_agent().is_some() {
        match list_from_edgar().await {
            Ok(list) => reports = list,
            Err(error) => eprintln!("EDGAR filing list unavailable, using 13f.info: {error}"),
        }
    }
    if reports.is_empty() {
        let url = format!("{MIRROR}/manager/0001067983-berkshire-hathaway-inc");
        reports = parse_mirror_list(&request(&url).await?.text().await?);
    }
    if reports.is_empty() {
        return Err("No reports available".into());
    }
    reports.sort_by(|a, b| b.date.cmp(&a.date));
    Ok(reports)
}

/// Every original report, newest first. Refreshed hourly; if a refresh fails,
/// the previous list stays in use and is retried a minute later.
pub async fn list() -> Result<Arc<Vec<Report>>, Error> {
    static LIST: Mutex<Option<(Instant, Arc<Vec<Report>>)>> = Mutex::const_new(None);
    let mut cached = LIST.lock().await;
    if let Some((until, reports)) = &*cached
        && Instant::now() < *until
    {
        return Ok(reports.clone());
    }
    let (ttl, reports) = match (load_list().await, &*cached) {
        (Ok(reports), _) => (LIST_TTL, Arc::new(reports)),
        (Err(error), Some((_, stale))) => {
            eprintln!("Keeping the previous filing list: {error}");
            (Duration::from_secs(60), stale.clone())
        }
        (Err(error), None) => return Err(error),
    };
    *cached = Some((Instant::now() + ttl, reports.clone()));
    Ok(reports)
}

fn parse_filing(text: &str, filed: &str) -> Result<Vec<Holding>, Error> {
    static XML: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"(?is)<XML>\s*(.*?)\s*</XML>").expect("valid pattern"));
    let documents = XML
        .captures_iter(text)
        .filter_map(|c| c.get(1))
        .map(|xml| roxmltree::Document::parse(xml.as_str()))
        .collect::<Result<Vec<_>, _>>()?;
    let field = |node: roxmltree::Node, name: &str| {
        node.descendants()
            .find(|n| n.tag_name().name() == name)
            .and_then(|n| n.text())
            .map(|text| text.trim().to_string())
    };
    // Values were filed in thousands of dollars before 2023.
    let unit = if filed < "2023-01-03" { 1000.0 } else { 1.0 };
    let mut rows = Vec::new();
    let mut sum = 0.0;
    let mut totals = None;
    for document in &documents {
        let root = document.root_element();
        match root.tag_name().name() {
            "informationTable" => {
                for entry in root
                    .children()
                    .filter(|n| n.tag_name().name() == "infoTable")
                {
                    let required =
                        |name: &str| field(entry, name).ok_or_else(|| format!("Missing {name}"));
                    let value: f64 = required("value")?.parse()?;
                    if value.is_nan() || value < 0.0 {
                        return Err("Invalid holding value".into());
                    }
                    sum += value;
                    rows.push(Holding {
                        name: required("nameOfIssuer")?,
                        cusip: required("cusip")?,
                        value: value * unit,
                        ..Default::default()
                    });
                }
            }
            "edgarSubmission" => {
                let number = |name| field(root, name).and_then(|v| v.parse::<f64>().ok());
                totals = number("tableValueTotal").zip(number("tableEntryTotal"));
            }
            _ => {}
        }
    }
    if rows.is_empty() || totals != Some((sum, rows.len() as f64)) {
        return Err("Incomplete filing".into());
    }
    Ok(rows)
}

fn parse_mirror_holdings(data: &Value) -> Result<Vec<Holding>, Error> {
    let rows = data["data"]
        .as_array()
        .filter(|rows| !rows.is_empty())
        .ok_or("No holdings on the mirror")?;
    rows.iter()
        .map(|row| {
            let thousands = row[4]
                .as_f64()
                .filter(|v| *v >= 0.0)
                .ok_or("Invalid holding value")?;
            let is_option = row[7].as_str().is_some_and(|option| !option.is_empty());
            Ok(Holding {
                name: row[1].as_str().ok_or("Missing issuer name")?.to_string(),
                cusip: row[3].as_str().ok_or("Missing CUSIP")?.to_string(),
                value: thousands * 1000.0,
                ticker: row[0].as_str().unwrap_or_default().replacen('-', ".", 1),
                shares: row[6].as_f64().filter(|_| !is_option).unwrap_or(0.0),
            })
        })
        .collect()
}

type HoldingsCache = LazyLock<Cache<String, Arc<Holdings>>>;

/// Loads a report once. A filed report never changes, so it stays cached;
/// failures are not cached.
async fn cached(
    cache: &Cache<String, Arc<Holdings>>,
    id: &str,
    load: impl Future<Output = Result<Holdings, Error>>,
) -> Result<Arc<Holdings>, Error> {
    cache
        .try_get_with_by_ref(id, async { load.await.map(Arc::new) })
        .await
        .map_err(|error: Arc<Error>| error.to_string().into())
}

/// Holdings from 13f.info, which adds trading symbols to the filing's CUSIPs.
pub async fn mirror_holdings(report: &Report) -> Result<Arc<Holdings>, Error> {
    static CACHE: HoldingsCache = LazyLock::new(|| Cache::new(500));
    cached(&CACHE, &report.id, async {
        let source = format!("{MIRROR}/data/13f/{}", report.id);
        let data: Value = request(&source).await?.json().await?;
        Ok(Holdings {
            rows: parse_mirror_holdings(&data)?,
            source: report.mirror.clone().unwrap_or(source),
        })
    })
    .await
}

async fn edgar_holdings(report: &Report) -> Result<Arc<Holdings>, Error> {
    static CACHE: HoldingsCache = LazyLock::new(|| Cache::new(500));
    cached(&CACHE, &report.id, async {
        let source = report_url(&report.id).replace("-index.html", ".txt");
        let text = request(&source).await?.text().await?;
        Ok(Holdings {
            rows: parse_filing(&text, &report.filed)?,
            source,
        })
    })
    .await
}

/// Holdings from EDGAR when it is configured, else from the mirror.
pub async fn holdings(report: &Report) -> Result<Arc<Holdings>, Error> {
    // Give EDGAR a rest after a failure instead of asking on every page view.
    static FAILED: LazyLock<Cache<String, ()>> =
        LazyLock::new(|| Cache::builder().time_to_live(LIST_TTL).build());
    if sec_user_agent().is_some() && !FAILED.contains_key(&report.id) {
        match edgar_holdings(report).await {
            Ok(holdings) => return Ok(holdings),
            Err(error) => {
                eprintln!("EDGAR report {} unavailable: {error}", report.id);
                FAILED.insert(report.id.clone(), ()).await;
            }
        }
    }
    mirror_holdings(report).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn builds_the_filing_url_from_the_accession_number() {
        assert_eq!(
            report_url("000095012323010898"),
            "https://www.sec.gov/Archives/edgar/data/1067983/000095012323010898/0000950123-23-010898-index.html"
        );
    }

    #[test]
    fn reads_original_reports_from_the_mirror_index() {
        let html = r#"<table>
            <tr><td data-order="2024-03-31"><a href="/13f/000095012324005622-berkshire-q1-2024">Q1</a></td>
              <td title="13F-HR">13F-HR</td><td data-order="2024-05-15"></td></tr>
            <tr><td data-order="2024-03-31"><a href="/13f/000095012324009999-berkshire-q1-2024">Q1</a></td>
              <td title="13F-HR/A">13F-HR/A</td><td data-order="2024-06-01"></td></tr></table>
            <a href="/13f/000095012323010898-berkshire-hathaway-inc-q3-2023">original</a>"#;
        let reports = parse_mirror_list(html);
        let dates: Vec<_> = reports.iter().map(|r| (&*r.date, &*r.filed)).collect();
        assert_eq!(
            dates,
            [("2024-03-31", "2024-05-15"), ("2023-09-30", "2023-11-14")]
        );
        assert_eq!(
            reports[0].mirror.as_deref(),
            Some("https://13f.info/13f/000095012324005622-berkshire-q1-2024")
        );
    }

    #[test]
    fn reads_mirror_rows_and_ignores_option_shares() {
        let rows = parse_mirror_holdings(&json!({ "data": [
            ["BRK-B", "Berkshire", null, "1", 5, 1.0, 10, null],
            [null, "Fund", null, "2", 7, 1.0, 20, "Put"],
        ]}))
        .unwrap();
        assert_eq!(
            (&*rows[0].ticker, rows[0].value, rows[0].shares),
            ("BRK.B", 5000.0, 10.0)
        );
        assert_eq!((&*rows[1].ticker, rows[1].shares), ("", 0.0));
        assert!(parse_mirror_holdings(&json!({ "data": [] })).is_err());
    }

    fn filing(total: u32) -> String {
        format!(
            r#"<SEC-DOCUMENT><XML>
<?xml version="1.0"?><edgarSubmission xmlns="a"><formData><summaryPage>
<tableEntryTotal>2</tableEntryTotal><tableValueTotal>{total}</tableValueTotal>
</summaryPage></formData></edgarSubmission>
</XML><XML>
<ns1:informationTable xmlns:ns1="b">
<ns1:infoTable><ns1:nameOfIssuer>A &amp; B</ns1:nameOfIssuer><ns1:cusip>1</ns1:cusip><ns1:value>30</ns1:value></ns1:infoTable>
<ns1:infoTable><ns1:nameOfIssuer>C</ns1:nameOfIssuer><ns1:cusip>2</ns1:cusip><ns1:value>12</ns1:value></ns1:infoTable>
</ns1:informationTable></XML>"#
        )
    }

    #[test]
    fn reads_an_edgar_filing_in_its_era_units() {
        let rows = parse_filing(&filing(42), "2024-05-15").unwrap();
        assert_eq!((&*rows[0].name, rows[0].value), ("A & B", 30.0));
        assert_eq!(
            parse_filing(&filing(42), "2022-11-14").unwrap()[1].value,
            12_000.0
        );
    }

    #[test]
    fn rejects_a_filing_that_does_not_match_its_totals() {
        assert!(parse_filing(&filing(43), "2024-05-15").is_err());
        assert!(parse_filing("<XML><a/></XML>", "2024-05-15").is_err());
    }
}
