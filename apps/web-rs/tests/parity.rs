//! Checks the charts and number formats against values recorded from the
//! original JavaScript app (D3 and `Intl.NumberFormat`).

use portfolio_web::d3::{Angles, FULL_CIRCLE, arc, pie};
use portfolio_web::history::HistoryLayout;
use portfolio_web::model::{Company, History, HistoryQuarter, Point, Sector, company_shades};
use portfolio_web::performance::{PerformanceLayout, returns_for};
use portfolio_web::{format, model};
use serde_json::Value;
use std::sync::LazyLock;

static GOLDEN: LazyLock<Value> =
    LazyLock::new(|| serde_json::from_str(include_str!("fixtures/golden.json")).unwrap());

fn list(value: &Value) -> &Vec<Value> {
    value.as_array().unwrap()
}
fn num(value: &Value) -> f64 {
    value.as_f64().unwrap()
}
fn text(value: &Value) -> &str {
    value.as_str().unwrap()
}

#[test]
fn formats_numbers_like_intl() {
    type Format = fn(f64) -> String;
    let formats: [(&str, Format); 8] = [
        ("money", format::money),
        ("compact", format::compact),
        ("compact2", format::compact_total),
        ("dollars", format::signed_dollars),
        ("signed", format::signed),
        ("percent", format::percent),
        ("signedPercent", format::signed_percent),
        ("market", format::market_value),
    ];
    for (name, format) in formats {
        for case in list(&GOLDEN["fmt"][name]) {
            assert_eq!(format(num(&case[0])), text(&case[1]), "{name}({})", case[0]);
        }
    }
}

#[test]
fn draws_rings_like_d3() {
    let companies: Vec<f64> = list(&GOLDEN["companies"]).iter().map(num).collect();
    let sectors = [199.2e8, 55e8, 1e8];
    let by_sector = [&companies[..], &companies[..1], &companies[4..5]];
    for (name, values) in [("all", sectors), ("energy", [0.0, 55e8, 0.0])] {
        let angles = pie(values.into_iter(), FULL_CIRCLE);
        for ((expected, angles), companies) in list(&GOLDEN["arcs"][name])
            .iter()
            .zip(angles)
            .zip(by_sector)
        {
            assert_eq!(arc(128.0, 169.0, angles), text(&expected["band"]));
            let span = Angles { ..angles };
            let paths: Vec<_> = pie(companies.iter().copied(), span)
                .into_iter()
                .map(|a| arc(81.0, 128.0, a))
                .collect();
            let expected: Vec<_> = list(&expected["companies"]).iter().map(text).collect();
            assert_eq!(paths, expected);
        }
    }
}

#[test]
fn shades_companies_by_weight() {
    let companies: Vec<Company> = list(&GOLDEN["companies"])
        .iter()
        .map(|value| Company {
            name: String::new(),
            value: num(value),
        })
        .collect();
    let expected: Vec<_> = list(&GOLDEN["shades"]).iter().map(text).collect();
    assert_eq!(company_shades("#d78a42", &companies), expected);
    assert_eq!(model::sector_color("—"), "#7a7f87");
}

fn history() -> History {
    let codes = list(&GOLDEN["history"]["sectors"]);
    History {
        sectors: codes
            .iter()
            .map(|code| Sector {
                code: text(code).into(),
                name: text(code).into(),
            })
            .collect(),
        quarters: (0..14)
            .map(|i| {
                let end = ["03-31", "06-30", "09-30", "12-31"][i % 4];
                let values = [
                    ("technology", 40 + i * 3),
                    ("energy", 30 - i),
                    ("media", i % 5),
                ];
                HistoryQuarter {
                    date: format!("{}-{end}", 2013 + i / 4),
                    total: values.iter().map(|(_, v)| *v as f64).sum(),
                    values: values
                        .into_iter()
                        .map(|(code, v)| (code.to_string(), v as f64))
                        .collect(),
                }
            })
            .collect(),
        missing: 0,
    }
}

#[test]
fn stacks_history_like_d3() {
    let history = history();
    for expected in list(&GOLDEN["history"]["layouts"]) {
        let size = expected["size"]
            .as_object()
            .map_or((720.0, 390.0), |s| (num(&s["width"]), num(&s["height"])));
        let layout = HistoryLayout::new(&history, size);
        assert_eq!(serde_json::json!(layout.bands), expected["bands"]);
        assert_eq!(
            layout.ticks,
            list(&expected["ticks"]).iter().map(num).collect::<Vec<_>>()
        );
        assert_eq!(serde_json::json!(layout.years), expected["years"]);
        assert!((layout.step - num(&expected["step"])).abs() < 1e-9);
        for hit in list(&expected["hits"]) {
            let (index, sector) = layout.hit(num(&hit[0]), num(&hit[1]));
            assert_eq!(index as f64, num(&hit[2]), "{hit}");
            let code = sector.map(|s| history.sectors[s].code.as_str());
            assert_eq!(code, hit[3].as_str(), "{hit}");
        }
    }
}

fn points(value: &Value) -> Vec<Point> {
    serde_json::from_value(value.clone()).unwrap()
}

#[test]
fn draws_performance_like_d3() {
    for expected in list(&GOLDEN["performance"]) {
        let points = points(&expected["points"]);
        let layout = PerformanceLayout::new(&points).unwrap();
        assert_eq!(layout.portfolio, text(&expected["portfolio"]));
        assert_eq!(layout.spy, text(&expected["spy"]));
        for (i, count) in (2..=5).enumerate() {
            let ticks: Vec<_> = list(&expected["ticks"][i]).iter().map(num).collect();
            assert_eq!(layout.ticks(count), ticks);
        }
        for (i, count) in (1..=4).enumerate() {
            let dates: Vec<_> = layout
                .labeled_sessions(count)
                .into_iter()
                .map(|session| points[session].date.as_str())
                .collect();
            let expected: Vec<_> = list(&expected["dates"][i]).iter().map(text).collect();
            assert_eq!(dates, expected);
        }
        for nearest in list(&expected["nearest"]) {
            assert_eq!(layout.nearest(num(&nearest[0])) as f64, num(&nearest[1]));
        }
    }
}

#[test]
fn measures_returns_from_the_same_start() {
    let points = points(&GOLDEN["performance"][0]["points"]);
    for expected in list(&GOLDEN["returns"]) {
        let returns = returns_for(&points, text(&expected[0]));
        assert_eq!(returns.len() as f64, num(&expected[1]), "{expected}");
        assert_eq!(returns[0].date, text(&expected[2]));
        assert!((returns.last().unwrap().portfolio - num(&expected[3])).abs() < 1e-12);
    }
}

#[test]
fn starts_a_month_from_the_last_close_before_the_cutoff() {
    let points: Vec<Point> = ["2024-02-29", "2024-03-01", "2024-03-31"]
        .map(|date| Point {
            date: date.into(),
            portfolio: 1.0,
            spy: 1.0,
        })
        .into();
    assert_eq!(returns_for(&points, "1M")[0].date, "2024-02-29");
}
