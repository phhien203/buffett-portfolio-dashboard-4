//! Number formatting that matches `Intl.NumberFormat('en-US')`, so server and
//! browser render the same text.

/// `|n| * 10^shift` rounded half away from zero to `max` decimals, as its
/// integer and fraction digits. Works on the shortest decimal form of `n`
/// (like `Intl`), so 1.005 rounds to 1.01.
fn decimal(n: f64, shift: i32, max: usize) -> (String, String) {
    let text = format!("{:e}", n.abs());
    let (mantissa, exponent) = text.split_once('e').unwrap_or((&text, "0"));
    let mut digits: Vec<u8> = mantissa
        .bytes()
        .filter(u8::is_ascii_digit)
        .map(|d| d - b'0')
        .collect();
    let mut point = exponent.parse::<i32>().unwrap_or(0) + 1 + shift;
    if point < 1 {
        digits.splice(0..0, vec![0; (1 - point) as usize]);
        point = 1;
    }
    let mut point = point as usize;
    let keep = point + max;
    let round_up = digits.get(keep).is_some_and(|d| *d >= 5);
    digits.resize(keep, 0);
    if round_up {
        let mut carry = true;
        for d in digits.iter_mut().rev() {
            *d += 1;
            if *d < 10 {
                carry = false;
                break;
            }
            *d = 0;
        }
        if carry {
            digits.insert(0, 1);
            point += 1;
        }
    }
    let text = |part: &[u8]| {
        part.iter()
            .map(|d| char::from(d + b'0'))
            .collect::<String>()
    };
    let fraction = text(&digits[point..]);
    let int = text(&digits[..point]);
    let int = int.trim_start_matches('0');
    (
        if int.is_empty() { "0" } else { int }.to_string(),
        fraction.trim_end_matches('0').to_string(),
    )
}

fn group(int: &str) -> String {
    let mut out = String::new();
    for (i, c) in int.chars().enumerate() {
        if i > 0 && (int.len() - i).is_multiple_of(3) {
            out.push(',');
        }
        out.push(c);
    }
    out
}

fn join(int: String, fraction: &str) -> String {
    if fraction.is_empty() {
        int
    } else {
        format!("{int}.{fraction}")
    }
}

#[derive(Clone, Copy)]
enum Sign {
    /// `-` for negative numbers only.
    Auto,
    /// `+` or `-`, and nothing for a value that rounds to zero.
    ExceptZero,
}

fn sign(n: f64, digits: &str, style: Sign) -> &'static str {
    match style {
        Sign::Auto if n < 0.0 => "-",
        Sign::Auto => "",
        Sign::ExceptZero if digits.bytes().all(|b| !(b'1'..=b'9').contains(&b)) => "",
        Sign::ExceptZero if n < 0.0 => "-",
        Sign::ExceptZero => "+",
    }
}

fn standard(n: f64, shift: i32, max: usize, style: Sign) -> (&'static str, String) {
    let (int, fraction) = decimal(n, shift, max);
    let text = join(group(&int), &fraction);
    (sign(n, &text, style), text)
}

fn compact_currency(n: f64, max: usize, style: Sign) -> String {
    const UNITS: [&str; 5] = ["", "K", "M", "B", "T"];
    let mut unit = 0;
    let (int, fraction) = loop {
        let parts = decimal(n, -3 * unit as i32, max);
        if parts.0.len() < 4 || unit == UNITS.len() - 1 {
            break parts;
        }
        unit += 1;
    };
    let text = join(int, &fraction);
    format!("{}${text}{}", sign(n, &text, style), UNITS[unit])
}

/// Whole dollars, like `$1,234`.
pub fn money(n: f64) -> String {
    let (sign, text) = standard(n, 0, 0, Sign::Auto);
    format!("{sign}${text}")
}

/// Short dollars, like `$274.2B`.
pub fn compact(n: f64) -> String {
    compact_currency(n, 1, Sign::Auto)
}

/// Short dollars with two decimals, like `$274.16B`.
pub fn compact_total(n: f64) -> String {
    compact_currency(n, 2, Sign::Auto)
}

/// Short signed dollars, like `+$248M`.
pub fn signed_dollars(n: f64) -> String {
    let max = if n.abs() >= 1e9 { 2 } else { 0 };
    compact_currency(n, max, Sign::ExceptZero)
}

/// A ratio as a percentage, like `42.86%`.
pub fn percent(n: f64) -> String {
    let (sign, text) = standard(n, 2, 2, Sign::Auto);
    format!("{sign}{text}%")
}

/// A ratio as a signed percentage, like `+1.2%`.
pub fn signed_percent(n: f64) -> String {
    let (sign, text) = standard(n, 2, 2, Sign::ExceptZero);
    format!("{sign}{text}%")
}

/// A signed number with up to two decimals, like `+12.35`.
pub fn signed(n: f64) -> String {
    let (sign, text) = standard(n, 0, 2, Sign::ExceptZero);
    format!("{sign}{text}")
}

/// Market value in millions or billions of dollars, like `$49.75B`.
pub fn market_value(value: f64) -> String {
    if value > 0.0 && value < 10_000.0 {
        return "<$0.01M".into();
    }
    let (unit, suffix) = if value >= 1e9 { (1e9, 'B') } else { (1e6, 'M') };
    let (sign, text) = standard(value / unit, 0, 2, Sign::Auto);
    format!("${sign}{text}{suffix}")
}
