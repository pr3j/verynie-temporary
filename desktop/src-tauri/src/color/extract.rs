//! Palette extraction from an image, ported from App.tsx's
//! `extractColorsFromImageData` (frequency-bucket method) and
//! `extractColorsKMeans` / `kmeansLab` (perceptual k-means in Lab space).
//!
//! The web/webview build downscales to a 180px-max thumbnail before running
//! either algorithm, a reasonable speed compromise for JS running on the
//! main thread, but it means extraction never actually looks at the source
//! image's real resolution. This native version has no reason to make that
//! same trade: it can process the full-resolution image directly, which is
//! a genuine quality improvement (more accurate colors, not just the same
//! result computed faster), see `commands::color::extract_palette`, which
//! is what the frontend calls for this.

use image::DynamicImage;
use rand::Rng;
use std::collections::HashMap;

use super::{lab_to_rgb, rgb_to_hex, rgb_to_lab, Lab, Rgb};

struct Bucket {
    count: u64,
    r: f64,
    g: f64,
    b: f64,
}

fn build_buckets(img: &DynamicImage, quant: f64) -> HashMap<(i32, i32, i32), Bucket> {
    let rgba = img.to_rgba8();
    let mut buckets: HashMap<(i32, i32, i32), Bucket> = HashMap::new();
    for pixel in rgba.pixels() {
        let [r, g, b, a] = pixel.0;
        if a < 125 {
            continue;
        }
        let key = (
            (r as f64 / quant).round() as i32,
            (g as f64 / quant).round() as i32,
            (b as f64 / quant).round() as i32,
        );
        let entry = buckets.entry(key).or_insert(Bucket { count: 0, r: 0.0, g: 0.0, b: 0.0 });
        entry.count += 1;
        entry.r += r as f64;
        entry.g += g as f64;
        entry.b += b as f64;
    }
    buckets
}

/// Mirrors `extractColorsFromImageData`: bucket by quantized RGB, sort by
/// frequency, greedily pick colors at least `min_dist` apart in raw RGB
/// distance, then pad with the next most-frequent buckets if still short.
pub fn extract_frequency(img: &DynamicImage, max_colors: usize) -> Vec<String> {
    let quant = 24.0;
    let min_dist = 40.0;
    let buckets = build_buckets(img, quant);

    let mut arr: Vec<(f64, f64, f64, u64)> = buckets
        .values()
        .map(|e| (e.r / e.count as f64, e.g / e.count as f64, e.b / e.count as f64, e.count))
        .collect();
    arr.sort_by(|a, b| b.3.cmp(&a.3));

    let mut picked: Vec<(f64, f64, f64)> = Vec::new();
    for c in &arr {
        if picked.len() >= max_colors {
            break;
        }
        let too_close = picked.iter().any(|p| {
            (((p.0 - c.0).powi(2) + (p.1 - c.1).powi(2) + (p.2 - c.2).powi(2)).sqrt()) < min_dist
        });
        if !too_close {
            picked.push((c.0, c.1, c.2));
        }
    }
    let mut i = 0;
    while picked.len() < max_colors && i < arr.len() {
        let c = (arr[i].0, arr[i].1, arr[i].2);
        if !picked.contains(&c) {
            picked.push(c);
        }
        i += 1;
    }

    picked
        .into_iter()
        .take(max_colors)
        .map(|(r, g, b)| rgb_to_hex(&Rgb { r, g, b }))
        .collect()
}

#[derive(Clone, Copy)]
struct LabPoint {
    l: f64,
    a: f64,
    b: f64,
    weight: f64,
}

fn dist2(p: &LabPoint, c: &LabPoint) -> f64 {
    (p.l - c.l).powi(2) + (p.a - c.a).powi(2) + (p.b - c.b).powi(2)
}

/// Mirrors `kmeansLab`: k-means++ seeding (deterministic farthest-point
/// selection after one random first pick) followed by weighted Lloyd's
/// algorithm iterations.
fn kmeans_lab(points: &[LabPoint], k: usize, max_iter: usize) -> Vec<LabPoint> {
    if points.len() <= k {
        return points.to_vec();
    }

    let mut rng = rand::thread_rng();
    let first_idx = rng.gen_range(0..points.len());
    let mut centroids: Vec<LabPoint> = vec![points[first_idx]];

    while centroids.len() < k {
        let mut best_idx = 0usize;
        let mut best_d = -1.0f64;
        for (i, p) in points.iter().enumerate() {
            let mut min_d = f64::INFINITY;
            for c in &centroids {
                let d = dist2(p, c);
                if d < min_d {
                    min_d = d;
                }
            }
            if min_d > best_d {
                best_d = min_d;
                best_idx = i;
            }
        }
        let bp = points[best_idx];
        centroids.push(LabPoint { l: bp.l, a: bp.a, b: bp.b, weight: 0.0 });
    }

    let mut assignments = vec![usize::MAX; points.len()];
    for _ in 0..max_iter {
        let mut changed = false;
        for (i, p) in points.iter().enumerate() {
            let mut min_d = f64::INFINITY;
            let mut min_idx = 0usize;
            for (ci, c) in centroids.iter().enumerate() {
                let d = dist2(p, c);
                if d < min_d {
                    min_d = d;
                    min_idx = ci;
                }
            }
            if assignments[i] != min_idx {
                changed = true;
                assignments[i] = min_idx;
            }
        }

        let mut sums = vec![(0.0f64, 0.0f64, 0.0f64, 0.0f64); centroids.len()];
        for (i, p) in points.iter().enumerate() {
            let s = &mut sums[assignments[i]];
            s.0 += p.l * p.weight;
            s.1 += p.a * p.weight;
            s.2 += p.b * p.weight;
            s.3 += p.weight;
        }
        for (ci, c) in centroids.iter_mut().enumerate() {
            if sums[ci].3 > 0.0 {
                c.l = sums[ci].0 / sums[ci].3;
                c.a = sums[ci].1 / sums[ci].3;
                c.b = sums[ci].2 / sums[ci].3;
            }
        }
        if !changed {
            break;
        }
    }

    let mut weights = vec![0.0f64; centroids.len()];
    for (i, p) in points.iter().enumerate() {
        if assignments[i] != usize::MAX {
            weights[assignments[i]] += p.weight;
        }
    }
    centroids
        .iter()
        .enumerate()
        .map(|(i, c)| LabPoint { l: c.l, a: c.a, b: c.b, weight: weights[i] })
        .collect()
}

/// Mirrors `extractColorsKMeans`: bucket for speed (coarser than the
/// frequency method, quant=16 vs 24, matching the original), convert
/// bucket centers to Lab, cluster in Lab space, sort clusters by total
/// pixel weight descending.
pub fn extract_kmeans(img: &DynamicImage, max_colors: usize) -> Vec<String> {
    let quant = 16.0;
    let buckets = build_buckets(img, quant);

    let lab_points: Vec<LabPoint> = buckets
        .values()
        .map(|e| {
            let avg = Rgb { r: e.r / e.count as f64, g: e.g / e.count as f64, b: e.b / e.count as f64 };
            let lab = rgb_to_lab(&avg);
            LabPoint { l: lab.l, a: lab.a, b: lab.b, weight: e.count as f64 }
        })
        .collect();

    if lab_points.is_empty() {
        return vec![];
    }

    let k = max_colors.min(lab_points.len());
    let mut clusters = kmeans_lab(&lab_points, k, 10);
    clusters.sort_by(|a, b| b.weight.partial_cmp(&a.weight).unwrap_or(std::cmp::Ordering::Equal));

    clusters
        .into_iter()
        .map(|c| rgb_to_hex(&lab_to_rgb(&Lab { l: c.l, a: c.a, b: c.b })))
        .collect()
}

/// Decodes `image_bytes` and extracts a palette using the requested method
/// ("kmeans" or anything else falls back to "frequency", matching the
/// frontend's own default branch).
pub fn extract_palette(image_bytes: &[u8], method: &str, max_colors: usize) -> Result<Vec<String>, String> {
    let img = image::load_from_memory(image_bytes)
        .map_err(|e| format!("Could not decode image: {e}"))?;
    let max_colors = max_colors.max(1);
    Ok(match method {
        "kmeans" => extract_kmeans(&img, max_colors),
        _ => extract_frequency(&img, max_colors),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::{ImageBuffer, RgbaImage};

    /// Cross-checked against the actual `extractColorsFromImageData` from
    /// App.tsx: a 12x1 synthetic image (6 red pixels, 4 green, 2 blue) was
    /// run through that function verbatim under Node, producing exactly
    /// ["#DC1414", "#14C814", "#1414DC"]. Built the equivalent image here
    /// with `RgbaImage::from_raw` rather than embedding a real PNG file, so
    /// the test has no external fixture to keep in sync.
    #[test]
    fn frequency_extraction_matches_the_original_js_implementation() {
        let mut pixels: Vec<u8> = Vec::new();
        for _ in 0..6 {
            pixels.extend_from_slice(&[220, 20, 20, 255]);
        }
        for _ in 0..4 {
            pixels.extend_from_slice(&[20, 200, 20, 255]);
        }
        for _ in 0..2 {
            pixels.extend_from_slice(&[20, 20, 220, 255]);
        }
        let width = 12u32;
        let height = 1u32;
        let rgba: RgbaImage = ImageBuffer::from_raw(width, height, pixels).expect("valid pixel buffer");
        let img = DynamicImage::ImageRgba8(rgba);

        let result = extract_frequency(&img, 3);
        assert_eq!(result, vec!["#DC1414", "#14C814", "#1414DC"]);
    }

    #[test]
    fn extraction_respects_the_alpha_threshold() {
        // Fully transparent pixels (alpha < 125) should be ignored entirely,
        // matching the JS `if (a < 125) continue;` check.
        let mut pixels: Vec<u8> = Vec::new();
        for _ in 0..10 {
            pixels.extend_from_slice(&[255, 0, 0, 10]); // near-invisible, should be skipped
        }
        for _ in 0..3 {
            pixels.extend_from_slice(&[0, 255, 0, 255]); // fully opaque, should be picked up
        }
        let rgba: RgbaImage = ImageBuffer::from_raw(13, 1, pixels).expect("valid pixel buffer");
        let img = DynamicImage::ImageRgba8(rgba);

        let result = extract_frequency(&img, 4);
        assert_eq!(result, vec!["#00FF00"]);
    }
}
