//! Groups holdings into sectors by the issuer's SIC code.

use serde::Deserialize;
use std::collections::{BTreeMap, HashMap};
use std::sync::LazyLock;

use super::company_names::company_name;
use super::reports::Holding;
use crate::model::{Company, History, HistoryQuarter, Industry, SECTORS, Sector};

/// Inclusive four-digit SIC ranges. The first matching rule wins, so the
/// narrow exceptions come before the broad SIC divisions.
const RULES: &[(u16, u16, &str)] = &[
    // Exceptions inside broader ranges
    (1300, 1399, "energy"),        // oil and gas extraction
    (2830, 2836, "health"),        // drugs and biological products
    (2840, 2844, "staples"),       // soap, cleaners and cosmetics
    (2900, 2999, "energy"),        // petroleum refining
    (3530, 3533, "energy"),        // oil and gas field machinery
    (3570, 3579, "technology"),    // computers and office equipment
    (3660, 3679, "technology"),    // communications equipment and semiconductors
    (3710, 3716, "discretionary"), // motor vehicles
    (3840, 3851, "health"),        // medical instruments and supplies
    (4600, 4699, "energy"),        // pipelines
    (5122, 5122, "health"),        // drug wholesalers
    (5140, 5149, "staples"),       // grocery wholesalers
    (5331, 5331, "staples"),       // variety stores and warehouse clubs
    (5400, 5499, "staples"),       // food stores
    (5912, 5912, "staples"),       // drug stores
    (6324, 6324, "health"),        // health insurance
    (7320, 7320, "financials"),    // credit reporting and ratings
    (7370, 7379, "technology"),    // software and computer services
    (7389, 7389, "financials"),    // business services n.e.c. (card networks)
    (8200, 8299, "discretionary"), // education
    // SIC divisions and major groups
    (100, 999, "staples"),         // agriculture, forestry and fishing
    (1000, 1499, "industrials"),   // mining
    (1500, 1799, "discretionary"), // construction and homebuilding
    (2000, 2199, "staples"),       // food, beverages and tobacco
    (2700, 2799, "media"),         // printing and publishing
    (2000, 3999, "industrials"),   // other manufacturing
    (4000, 4799, "industrials"),   // transportation
    (4800, 4899, "media"),         // communications
    (4900, 4999, "energy"),        // utilities
    (5000, 5089, "industrials"),   // durable goods wholesalers
    (5090, 5099, "discretionary"), // leisure and consumer goods wholesalers
    (5100, 5199, "industrials"),   // nondurable goods wholesalers
    (5200, 5999, "discretionary"), // retail
    (6000, 6799, "financials"),    // finance, insurance and real estate
    (7000, 7299, "discretionary"), // hotels and personal services
    (7300, 7399, "industrials"),   // business services
    (7500, 7699, "discretionary"), // auto and repair services
    (7800, 7999, "media"),         // film, recreation and entertainment
    (8000, 8099, "health"),        // health services
    (8100, 8999, "industrials"),   // professional services
];

pub fn sector_of(sic: &str) -> Option<&'static str> {
    let sic: u16 = sic.parse().ok()?;
    RULES
        .iter()
        .find(|(from, to, _)| (*from..=*to).contains(&sic))
        .map(|(.., sector)| *sector)
}

#[derive(Deserialize)]
struct Issuer {
    name: String,
    sic: String,
    cik: u64,
}

/// Verified issuers by CUSIP.
static ISSUERS: LazyLock<HashMap<String, Issuer>> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../data/issuer-codes.json"))
        .expect("data/issuer-codes.json is valid")
});

fn largest_first(a: f64, b: f64) -> std::cmp::Ordering {
    b.total_cmp(&a)
}

/// Sectors with their companies, largest first.
pub fn group_holdings(rows: &[Holding]) -> Vec<Industry> {
    // (issuer key, company), in filing order so equal values keep it.
    let mut groups: Vec<(&str, Vec<(String, Company)>)> = Vec::new();
    for row in rows {
        let issuer = ISSUERS.get(&row.cusip);
        let code = issuer.and_then(|i| sector_of(&i.sic)).unwrap_or("—");
        let key = issuer.map_or_else(|| row.name.clone(), |i| i.cik.to_string());
        let group = match groups.iter().position(|(c, _)| *c == code) {
            Some(i) => &mut groups[i].1,
            None => {
                groups.push((code, Vec::new()));
                &mut groups.last_mut().expect("just pushed").1
            }
        };
        match group.iter_mut().find(|(k, _)| *k == key) {
            Some((_, company)) => company.value += row.value,
            None => {
                let name = company_name(issuer.map_or(&row.name, |i| &i.name));
                group.push((
                    key,
                    Company {
                        name: name.to_string(),
                        value: row.value,
                    },
                ));
            }
        }
    }
    let mut industries: Vec<Industry> = groups
        .into_iter()
        .map(|(code, companies)| {
            let mut companies: Vec<Company> = companies.into_iter().map(|(_, c)| c).collect();
            companies.sort_by(|a, b| largest_first(a.value, b.value));
            Industry {
                code: code.to_string(),
                name: SECTORS
                    .iter()
                    .find(|(c, ..)| *c == code)
                    .map_or("Unclassified", |(_, name, _)| name)
                    .to_string(),
                value: companies.iter().map(|c| c.value).sum(),
                companies,
            }
        })
        .collect();
    industries.sort_by(|a, b| largest_first(a.value, b.value));
    industries
}

pub fn build_history(mut reports: Vec<(String, Vec<Industry>)>, missing: usize) -> History {
    reports.sort_by(|(a, _), (b, _)| a.cmp(b));
    let mut sectors: Vec<Sector> = Vec::new();
    let mut quarters = Vec::new();
    for (date, industries) in reports {
        for g in &industries {
            if !sectors.iter().any(|s| s.code == g.code) {
                sectors.push(Sector {
                    code: g.code.clone(),
                    name: g.name.clone(),
                });
            }
        }
        quarters.push(HistoryQuarter {
            date,
            total: industries.iter().map(|g| g.value).sum(),
            values: industries.into_iter().map(|g| (g.code, g.value)).collect(),
        });
    }
    let share = |q: &HistoryQuarter, code: &str| {
        let total = if q.total == 0.0 { 1.0 } else { q.total };
        q.values.get(code).copied().unwrap_or(0.0) / total
    };
    // Sectors gone by the latest quarter keep their peak share as a tiebreak,
    // so a big past holding still sits low in the stack.
    let rank: BTreeMap<String, (f64, f64)> = sectors
        .iter()
        .map(|s| {
            let latest = quarters.last().map_or(0.0, |q| share(q, &s.code));
            let peak = quarters
                .iter()
                .map(|q| share(q, &s.code))
                .fold(0.0, f64::max);
            (s.code.clone(), (latest, peak))
        })
        .collect();
    sectors.sort_by(|a, b| {
        let (a, b) = (rank[&a.code], rank[&b.code]);
        largest_first(a.0, b.0).then(largest_first(a.1, b.1))
    });
    History {
        sectors,
        quarters,
        missing,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn assigns_every_known_issuer_to_a_sector() {
        let missing: Vec<_> = ISSUERS
            .values()
            .filter(|i| sector_of(&i.sic).is_none())
            .map(|i| &i.name)
            .collect();
        assert!(missing.is_empty(), "{missing:?}");
    }

    #[test]
    fn maps_sic_codes_to_sectors() {
        for (sic, sector) in [
            ("3571", "technology"),    // Apple
            ("2080", "staples"),       // Coca-Cola
            ("2911", "energy"),        // Chevron
            ("6199", "financials"),    // American Express
            ("7389", "financials"),    // Visa
            ("6324", "health"),        // UnitedHealth
            ("5961", "discretionary"), // Amazon
            ("5331", "staples"),       // Costco
            ("4813", "media"),         // Verizon
            ("4210", "industrials"),   // UPS
        ] {
            assert_eq!(sector_of(sic), Some(sector), "{sic}");
        }
    }

    fn holding(cusip: &str, name: &str, value: f64) -> Holding {
        Holding {
            cusip: cusip.into(),
            name: name.into(),
            value,
            ..Default::default()
        }
    }

    #[test]
    fn displays_brand_names() {
        for (cusip, name, brand) in [
            ("037833100", "APPLE INC", "Apple"),
            ("025816109", "AMERICAN EXPRESS CO", "American Express"),
            ("191216100", "COCA COLA CO", "Coca-Cola"),
            ("459200101", "INTERNATIONAL BUSINESS MACHINES CORP", "IBM"),
            (
                "00507V109",
                "ACTIVISION BLIZZARD INC",
                "Activision Blizzard",
            ),
            ("000000000", "Unknown Co", "Unknown Co"),
        ] {
            let groups = group_holdings(&[holding(cusip, name, 10.0)]);
            assert_eq!(groups[0].companies[0].name, brand);
        }
    }

    #[test]
    fn merges_an_issuer_and_keeps_unverified_ones_unclassified() {
        let groups = group_holdings(&[
            holding("000000000", "Unknown Co", 10.0),
            holding("037833100", "APPLE INC", 10.0),
            holding("037833100", "APPLE INC", 5.0),
        ]);
        assert_eq!((&*groups[0].name, groups[0].value), ("Technology", 15.0));
        assert_eq!(groups[0].companies.len(), 1);
        assert_eq!((&*groups[1].code, &*groups[1].name), ("—", "Unclassified"));
    }

    #[test]
    fn orders_history_by_date_and_sectors_by_latest_then_peak_share() {
        let sector = |code: &str, value: f64| Industry {
            code: code.into(),
            name: code.into(),
            value,
            companies: Vec::new(),
        };
        let history = build_history(
            vec![
                (
                    "2024-06-30".into(),
                    vec![sector("technology", 60.0), sector("energy", 40.0)],
                ),
                (
                    "2024-03-31".into(),
                    vec![sector("technology", 80.0), sector("media", 20.0)],
                ),
                (
                    "2024-09-30".into(),
                    vec![sector("financials", 70.0), sector("technology", 30.0)],
                ),
            ],
            0,
        );
        let dates: Vec<_> = history.quarters.iter().map(|q| &*q.date).collect();
        assert_eq!(dates, ["2024-03-31", "2024-06-30", "2024-09-30"]);
        assert_eq!(history.quarters[1].total, 100.0);
        let codes: Vec<_> = history.sectors.iter().map(|s| &*s.code).collect();
        assert_eq!(codes, ["financials", "technology", "energy", "media"]);
    }
}
