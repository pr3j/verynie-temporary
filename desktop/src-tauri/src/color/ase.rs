//! Adobe Swatch Exchange (.ase) binary encoder, ported from App.tsx's
//! `buildAseBuffer`. Same format: 4-byte "ASEF" signature, u16 version
//! major/minor, u32 block count, then one color-entry block per swatch
//! (u16 name length incl. null terminator, UTF-16BE name, 4-byte color
//! model "RGB ", 3x float32 0-1, u16 color type). Big-endian throughout.
//!
//! Binary formats like this are exactly the kind of thing Rust is a better
//! fit for than hand-rolled JS `DataView` offset math, not because the JS
//! version was slow (a handful of swatches is nothing), but because the
//! byte layout is easy to get subtly wrong by hand and Rust's explicit
//! `to_be_bytes()` calls make each field's width and endianness impossible
//! to fumble silently.

use super::hex_to_rgb;

fn utf16be_name(s: &str) -> Vec<u8> {
    let mut bytes = Vec::with_capacity(s.len() * 2 + 2);
    for unit in s.encode_utf16() {
        bytes.push((unit >> 8) as u8);
        bytes.push((unit & 0xff) as u8);
    }
    bytes.push(0);
    bytes.push(0); // null terminator (also UTF-16BE, 2 bytes)
    bytes
}

struct Block {
    name_bytes: Vec<u8>,
    name_units: u16,
    r: f32,
    g: f32,
    b: f32,
}

/// Builds the raw .ase file bytes for `colors`, naming each swatch
/// "Verynie N" exactly as the web build did.
pub fn build_ase(colors: &[String]) -> Vec<u8> {
    let blocks: Vec<Block> = colors
        .iter()
        .enumerate()
        .map(|(i, hex)| {
            let name = format!("Verynie {}", i + 1);
            let name_bytes = utf16be_name(&name);
            let rgb = hex_to_rgb(hex);
            Block {
                name_units: (name_bytes.len() / 2) as u16,
                name_bytes,
                r: (rgb.r / 255.0) as f32,
                g: (rgb.g / 255.0) as f32,
                b: (rgb.b / 255.0) as f32,
            }
        })
        .collect();

    let mut buf: Vec<u8> = Vec::new();
    buf.extend_from_slice(b"ASEF");
    buf.extend_from_slice(&1u16.to_be_bytes()); // version major
    buf.extend_from_slice(&0u16.to_be_bytes()); // version minor
    buf.extend_from_slice(&(blocks.len() as u32).to_be_bytes());

    for b in &blocks {
        // data length = name-length field (2) + name bytes + color model (4) + 3x f32 (12) + color type (2)
        let data_len: u32 = (2 + b.name_bytes.len() + 4 + 12 + 2) as u32;
        buf.extend_from_slice(&0x0001u16.to_be_bytes()); // block type: color entry
        buf.extend_from_slice(&data_len.to_be_bytes());
        buf.extend_from_slice(&b.name_units.to_be_bytes());
        buf.extend_from_slice(&b.name_bytes);
        buf.extend_from_slice(b"RGB ");
        buf.extend_from_slice(&b.r.to_be_bytes());
        buf.extend_from_slice(&b.g.to_be_bytes());
        buf.extend_from_slice(&b.b.to_be_bytes());
        buf.extend_from_slice(&2u16.to_be_bytes()); // color type: normal (as opposed to spot/global)
    }
    buf
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn header_and_block_count_are_correct() {
        let bytes = build_ase(&["#3D32B8".to_string(), "#00C7C2".to_string()]);
        assert_eq!(&bytes[0..4], b"ASEF");
        // block count, big-endian u32, at offset 8
        let count = u32::from_be_bytes([bytes[8], bytes[9], bytes[10], bytes[11]]);
        assert_eq!(count, 2);
    }

    #[test]
    fn empty_palette_still_has_a_valid_header() {
        let bytes = build_ase(&[]);
        assert_eq!(bytes.len(), 4 + 2 + 2 + 4);
    }

    /// Byte-for-byte cross-check against the real `buildAseBuffer` from
    /// App.tsx: this exact 104-byte sequence was captured by running the
    /// actual JS function under Node for these two colors, then confirmed
    /// against a field-by-field re-implementation of this Rust module's
    /// logic before being baked in here as ground truth. If this ever
    /// fails after an edit, the .ase files this produces would no longer
    /// open correctly in Illustrator/Photoshop/etc.. Tthat's a real
    /// regression, not a flaky test.
    #[test]
    fn matches_the_original_js_implementation_byte_for_byte() {
        let bytes = build_ase(&["#3D32B8".to_string(), "#00C7C2".to_string()]);
        let expected_hex = "415345460001000000000002000100000028000A0056006500720079006E00690065002000310000524742203E74F4F53E48C8C93F38B8B90002000100000028000A0056006500720079006E0069006500200032000052474220000000003F47C7C83F42C2C30002";
        let expected: Vec<u8> = (0..expected_hex.len())
            .step_by(2)
            .map(|i| u8::from_str_radix(&expected_hex[i..i + 2], 16).unwrap())
            .collect();
        assert_eq!(bytes, expected);
    }
}
