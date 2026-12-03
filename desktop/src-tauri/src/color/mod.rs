//! Core color-space math, ported faithfully from the JS implementations in
//! `src/App.tsx` (hexToRgb, rgbToHex, srgbChannelToLinear, rgbToXyz, xyzToLab,
//! hexToLab, linearToSrgbChannel, xyzToRgb, labToXyz, labToRgb, labToHex).
//! Every constant below (the sRGB<->linear breakpoints, the RGB<->XYZ matrix,
//! the D65 reference white, the Lab breakpoint) is copied exactly from that
//! file so results match to floating-point precision. Tthis is the shared
//! foundation `extract` and `ase` build on, and the natural place to grow
//! from if more engines move to Rust later.

pub mod ase;
pub mod extract;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rgb {
    pub r: f64,
    pub g: f64,
    pub b: f64,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Lab {
    pub l: f64,
    pub a: f64,
    pub b: f64,
}

fn clamp(v: f64, lo: f64, hi: f64) -> f64 {
    v.max(lo).min(hi)
}

/// Mirrors App.tsx's `hexToRgb`: 3- or 6-digit hex, with or without `#`.
pub fn hex_to_rgb(hex: &str) -> Rgb {
    let raw = hex.trim().trim_start_matches('#');
    let expanded: String = if raw.len() == 3 {
        raw.chars().flat_map(|c| [c, c]).collect()
    } else {
        raw.to_string()
    };
    let num = u32::from_str_radix(&expanded, 16).unwrap_or(0);
    Rgb {
        r: ((num >> 16) & 255) as f64,
        g: ((num >> 8) & 255) as f64,
        b: (num & 255) as f64,
    }
}

/// Mirrors App.tsx's `rgbToHex`, rounds, clamps to 0-255, uppercase.
pub fn rgb_to_hex(rgb: &Rgb) -> String {
    let to_hex = |v: f64| -> String { format!("{:02X}", clamp(v.round(), 0.0, 255.0) as u8) };
    format!("#{}{}{}", to_hex(rgb.r), to_hex(rgb.g), to_hex(rgb.b))
}

fn srgb_channel_to_linear(c: f64) -> f64 {
    let c = c / 255.0;
    if c <= 0.04045 {
        c / 12.92
    } else {
        ((c + 0.055) / 1.055).powf(2.4)
    }
}

fn rgb_to_xyz(rgb: &Rgb) -> (f64, f64, f64) {
    let rl = srgb_channel_to_linear(rgb.r);
    let gl = srgb_channel_to_linear(rgb.g);
    let bl = srgb_channel_to_linear(rgb.b);
    (
        (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) * 100.0,
        (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750) * 100.0,
        (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) * 100.0,
    )
}

/// D65 reference white, matches App.tsx's REF_WHITE exactly.
const REF_WHITE: (f64, f64, f64) = (95.047, 100.0, 108.883);

fn xyz_to_lab(xyz: (f64, f64, f64)) -> Lab {
    fn f(t: f64) -> f64 {
        if t > 0.008856 {
            t.cbrt()
        } else {
            7.787 * t + 16.0 / 116.0
        }
    }
    let fx = f(xyz.0 / REF_WHITE.0);
    let fy = f(xyz.1 / REF_WHITE.1);
    let fz = f(xyz.2 / REF_WHITE.2);
    Lab {
        l: 116.0 * fy - 16.0,
        a: 500.0 * (fx - fy),
        b: 200.0 * (fy - fz),
    }
}

/// Mirrors App.tsx's `hexToLab` (via rgbToXyz -> xyzToLab).
pub fn hex_to_lab(hex: &str) -> Lab {
    xyz_to_lab(rgb_to_xyz(&hex_to_rgb(hex)))
}

pub fn rgb_to_lab(rgb: &Rgb) -> Lab {
    xyz_to_lab(rgb_to_xyz(rgb))
}

fn linear_to_srgb_channel(c: f64) -> f64 {
    let v = if c <= 0.0031308 {
        c * 12.92
    } else {
        1.055 * c.powf(1.0 / 2.4) - 0.055
    };
    clamp(v * 255.0, 0.0, 255.0)
}

fn xyz_to_rgb(xyz: (f64, f64, f64)) -> Rgb {
    let (x, y, z) = (xyz.0 / 100.0, xyz.1 / 100.0, xyz.2 / 100.0);
    let rl = x * 3.2404542 + y * -1.5371385 + z * -0.4985314;
    let gl = x * -0.9692660 + y * 1.8760108 + z * 0.0415560;
    let bl = x * 0.0556434 + y * -0.2040259 + z * 1.0572252;
    Rgb {
        r: linear_to_srgb_channel(rl),
        g: linear_to_srgb_channel(gl),
        b: linear_to_srgb_channel(bl),
    }
}

fn lab_to_xyz(lab: &Lab) -> (f64, f64, f64) {
    let fy = (lab.l + 16.0) / 116.0;
    let fx = fy + lab.a / 500.0;
    let fz = fy - lab.b / 200.0;
    fn finv(t: f64) -> f64 {
        let t3 = t * t * t;
        if t3 > 0.008856 {
            t3
        } else {
            (t - 16.0 / 116.0) / 7.787
        }
    }
    (
        finv(fx) * REF_WHITE.0,
        finv(fy) * REF_WHITE.1,
        finv(fz) * REF_WHITE.2,
    )
}

/// Mirrors App.tsx's `labToRgb` (via labToXyz -> xyzToRgb).
pub fn lab_to_rgb(lab: &Lab) -> Rgb {
    xyz_to_rgb(lab_to_xyz(lab))
}

pub fn lab_to_hex(lab: &Lab) -> String {
    rgb_to_hex(&lab_to_rgb(lab))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hex_rgb_roundtrip() {
        let rgb = hex_to_rgb("#3D32B8");
        assert_eq!(rgb.r as u8, 0x3D);
        assert_eq!(rgb.g as u8, 0x32);
        assert_eq!(rgb.b as u8, 0xB8);
        assert_eq!(rgb_to_hex(&rgb), "#3D32B8");
    }

    #[test]
    fn three_digit_hex_expands() {
        let rgb = hex_to_rgb("#0C2");
        assert_eq!(rgb.r as u8, 0x00);
        assert_eq!(rgb.g as u8, 0xCC);
        assert_eq!(rgb.b as u8, 0x22);
    }

    #[test]
    fn lab_roundtrip_is_close() {
        // Converting to Lab and back should land within rounding distance of the original.
        let original = hex_to_rgb("#7446E8");
        let lab = rgb_to_lab(&original);
        let back = lab_to_rgb(&lab);
        assert!((original.r - back.r).abs() < 1.0);
        assert!((original.g - back.g).abs() < 1.0);
        assert!((original.b - back.b).abs() < 1.0);
    }

    /// Cross-checked against the ACTUAL App.tsx conversion chain, not just
    /// reasoned about on paper: these (hex, L, a, b) tuples were captured by
    /// extracting hexToRgb/rgbToXyz/xyzToLab verbatim and running them under
    /// Node against these exact inputs. If this ever fails after an edit to
    /// this file, the Rust port has drifted from what the app actually ships
    /// in the browser/webview build. Tthat's a real bug, not a flaky test.
    #[test]
    fn hex_to_lab_matches_the_original_js_implementation() {
        let cases: &[(&str, f64, f64, f64)] = &[
            ("#3D32B8", 31.191148, 45.413818, -68.728824),
            ("#00C7C2", 72.718917, -41.386512, -9.231545),
            ("#1646A3", 32.244725, 21.033194, -54.538003),
            ("#7446E8", 44.115795, 56.707217, -75.116768),
            ("#111827", 8.296428, 1.982164, -11.296114),
            ("#F7F9FC", 97.854631, -0.126237, -1.665948),
            ("#FFFFFF", 100.000004, -0.000017, 0.000007),
            ("#000000", 0.0, 0.0, 0.0),
            ("#FF0000", 53.240794, 80.09246, 67.203197),
            ("#00FF00", 87.734722, -86.182716, 83.179321),
            ("#0000FF", 32.297011, 79.18752, -107.860162),
        ];
        for (hex, l, a, b) in cases {
            let lab = hex_to_lab(hex);
            let eps = 1e-3; // JS and Rust IEEE-754 math should agree far tighter than this; loose on purpose
            assert!((lab.l - l).abs() < eps, "{hex}: L expected {l}, got {}", lab.l);
            assert!((lab.a - a).abs() < eps, "{hex}: a expected {a}, got {}", lab.a);
            assert!((lab.b - b).abs() < eps, "{hex}: b expected {b}, got {}", lab.b);
            // Every one of these round-trips exactly in the original JS too (labToHex(hexToLab(hex)) === hex).
            assert_eq!(&lab_to_hex(&lab), hex, "{hex}: Lab->RGB round-trip should recover the same hex");
        }
    }
}
