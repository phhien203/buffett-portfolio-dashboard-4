//! The few D3 algorithms the charts need: pie angles, arc, line and area
//! paths, and linear ticks. Results match d3-shape, d3-scale and d3-array.

use std::f64::consts::{FRAC_PI_2, PI, TAU};
use std::fmt::Write;

/// JavaScript's `Math.round`.
fn js_round(n: f64) -> f64 {
    (n + 0.5).floor()
}

/// A coordinate rounded to three decimals.
fn coord(n: f64) -> f64 {
    // Adding zero turns -0 into 0.
    js_round(n * 1000.0) / 1000.0 + 0.0
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Angles {
    pub start: f64,
    pub end: f64,
}

/// Splits `span` into one slice per value, in order.
pub fn pie(values: impl Iterator<Item = f64> + Clone, span: Angles) -> Vec<Angles> {
    let sum: f64 = values.clone().filter(|v| *v > 0.0).sum();
    let width = (span.end - span.start).clamp(-TAU, TAU);
    let k = if sum > 0.0 { width / sum } else { 0.0 };
    let mut at = span.start;
    values
        .map(|v| {
            let start = at;
            at += if v > 0.0 { v * k } else { 0.0 };
            Angles { start, end: at }
        })
        .collect()
}

pub const FULL_CIRCLE: Angles = Angles {
    start: 0.0,
    end: TAU,
};

fn circle_arc(out: &mut String, r: f64, from: f64, to: f64, clockwise: bool) {
    let (x0, y0) = (r * from.cos(), r * from.sin());
    let sweep = u8::from(clockwise);
    let mut turn = if clockwise { to - from } else { from - to };
    if turn < 0.0 {
        turn = turn % TAU + TAU;
    }
    let _ = if turn > TAU - 1e-6 {
        write!(
            out,
            "A{r},{r},0,1,{sweep},{},{}A{r},{r},0,1,{sweep},{},{}",
            coord(-x0),
            coord(-y0),
            coord(x0),
            coord(y0)
        )
    } else if turn > 1e-6 {
        write!(
            out,
            "A{r},{r},0,{},{sweep},{},{}",
            u8::from(turn >= PI),
            coord(r * to.cos()),
            coord(r * to.sin())
        )
    } else {
        Ok(())
    };
}

/// A ring segment centered on the origin, with 0 at twelve o'clock.
pub fn arc(inner: f64, outer: f64, angles: Angles) -> String {
    const EPSILON: f64 = 1e-12;
    let (a0, a1) = (angles.start - FRAC_PI_2, angles.end - FRAC_PI_2);
    let turn = (a1 - a0).abs();
    let clockwise = a1 > a0;
    let mut out = String::new();
    let point = |out: &mut String, command: char, r: f64, a: f64| {
        let _ = write!(
            out,
            "{command}{},{}",
            coord(r * a.cos()),
            coord(r * a.sin())
        );
    };
    point(&mut out, 'M', outer, a0);
    if turn > TAU - EPSILON {
        circle_arc(&mut out, outer, a0, a1, clockwise);
        point(&mut out, 'M', inner, a1);
        circle_arc(&mut out, inner, a1, a0, !clockwise);
    } else {
        if turn > EPSILON {
            circle_arc(&mut out, outer, a0, a1, clockwise);
        }
        point(&mut out, 'L', inner, a1);
        if turn > EPSILON {
            circle_arc(&mut out, inner, a1, a0, !clockwise);
        }
    }
    out.push('Z');
    out
}

/// A straight-segment path through `points`.
pub fn line(points: impl Iterator<Item = (f64, f64)>) -> String {
    let mut out = String::new();
    for (i, (x, y)) in points.enumerate() {
        let command = if i == 0 { 'M' } else { 'L' };
        let _ = write!(out, "{command}{},{}", coord(x), coord(y));
    }
    out
}

/// A closed band between `(x, bottom, top)` points.
pub fn area(points: &[(f64, f64, f64)]) -> String {
    let top = points.iter().map(|(x, _, top)| (*x, *top));
    let bottom = points.iter().rev().map(|(x, bottom, _)| (*x, *bottom));
    let mut out = line(top.chain(bottom));
    out.push('Z');
    out
}

struct TickSpec {
    first: f64,
    last: f64,
    /// Negative when it is the inverse of a step below one.
    increment: f64,
}

fn tick_spec(start: f64, stop: f64, count: f64) -> TickSpec {
    let step = (stop - start) / count;
    let power = step.log10().floor();
    let error = step / 10f64.powf(power);
    let factor = if error >= 50f64.sqrt() {
        10.0
    } else if error >= 10f64.sqrt() {
        5.0
    } else if error >= 2f64.sqrt() {
        2.0
    } else {
        1.0
    };
    let spec = if power < 0.0 {
        let inverse = 10f64.powf(-power) / factor;
        let mut first = js_round(start * inverse);
        let mut last = js_round(stop * inverse);
        if first / inverse < start {
            first += 1.0;
        }
        if last / inverse > stop {
            last -= 1.0;
        }
        TickSpec {
            first,
            last,
            increment: -inverse,
        }
    } else {
        let increment = 10f64.powf(power) * factor;
        let mut first = js_round(start / increment);
        let mut last = js_round(stop / increment);
        if first * increment < start {
            first += 1.0;
        }
        if last * increment > stop {
            last -= 1.0;
        }
        TickSpec {
            first,
            last,
            increment,
        }
    };
    if spec.last < spec.first && (0.5..2.0).contains(&count) {
        return tick_spec(start, stop, count * 2.0);
    }
    spec
}

/// About `count` round values between `start` and `stop`.
pub fn ticks(start: f64, stop: f64, count: usize) -> Vec<f64> {
    if start == stop {
        return vec![start];
    }
    let TickSpec {
        first,
        last,
        increment,
    } = tick_spec(start, stop, count as f64);
    if last < first {
        return Vec::new();
    }
    (0..=(last - first) as usize)
        .map(|i| {
            let n = first + i as f64;
            if increment < 0.0 {
                n / -increment
            } else {
                n * increment
            }
        })
        .collect()
}

/// Extends a domain to round values.
pub fn nice(mut start: f64, mut stop: f64, count: usize) -> (f64, f64) {
    let mut previous = f64::NAN;
    for _ in 0..10 {
        let step = tick_spec(start, stop, count as f64).increment;
        if step == previous {
            break;
        }
        if step > 0.0 {
            start = (start / step).floor() * step;
            stop = (stop / step).ceil() * step;
        } else if step < 0.0 {
            start = (start * step).ceil() / step;
            stop = (stop * step).floor() / step;
        } else {
            break;
        }
        previous = step;
    }
    (start, stop)
}

/// Index of the value closest to `x` in a sorted, non-empty list.
pub fn bisect_center(sorted: &[f64], x: f64) -> usize {
    let i = sorted
        .partition_point(|v| *v < x)
        .min(sorted.len().saturating_sub(1));
    if i > 0 && sorted[i - 1] - x > x - sorted[i] {
        i - 1
    } else {
        i
    }
}
