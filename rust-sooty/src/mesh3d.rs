//! Pure-Rust software 3D amphora lathe mesh projector, RGB palette histogram
//! curve builder, and 64-bin audio spectrum interpolator for GPUI `canvas`.

use std::f32::consts::{PI, TAU};

use crate::models::{Model3dMode, SpectrumMode};

#[derive(Clone, Copy)]
pub struct MeshQuad {
    /// Four normalized projected corners `(x, y)` in roughly `[-1.0, 1.0]`.
    pub pts: [(f32, f32); 4],
    pub fill_rgba: u32,
    pub stroke_rgba: u32,
    pub depth: f32,
}

#[derive(Clone, Copy)]
struct Vec3 {
    x: f32,
    y: f32,
    z: f32,
}

fn rotate_yx(v: Vec3, yaw: f32, pitch: f32) -> Vec3 {
    let (sy, cy) = yaw.sin_cos();
    let (sx, cx) = pitch.sin_cos();
    let x1 = v.x * cy + v.z * sy;
    let z1 = -v.x * sy + v.z * cy;
    let y2 = v.y * cx - z1 * sx;
    let z2 = v.y * sx + z1 * cx;
    Vec3 {
        x: x1,
        y: y2,
        z: z2,
    }
}

fn pack_rgba(r: f32, g: f32, b: f32, a: u32) -> u32 {
    let ri = r.round().clamp(0.0, 255.0) as u32;
    let gi = g.round().clamp(0.0, 255.0) as u32;
    let bi = b.round().clamp(0.0, 255.0) as u32;
    (ri << 24) | (gi << 16) | (bi << 8) | (a & 0xFF)
}

/// Generates depth-sorted 3D amphora lathe faces matching the web preview's
/// `Model3DCanvas` geometry and shader modes (`Material`, `Clay`, `Normals`).
pub fn build_amphora_faces(yaw: f32, pitch: f32, mode: Model3dMode) -> Vec<MeshQuad> {
    const RINGS: usize = 14;
    const SEGS: usize = 20;

    let mut rings: Vec<Vec<Vec3>> = Vec::with_capacity(RINGS + 1);
    for r in 0..=RINGS {
        let u = r as f32 / RINGS as f32;
        let y0 = (u - 0.5) * 1.72;
        // Flared amphora silhouette: narrow foot, rounded belly, pinched neck, flared rim.
        let base_profile = 0.25 + 0.56 * (u * PI).sin() * (0.85 + 0.22 * (u * TAU).sin());
        let lip_flare = if u < 0.09 {
            (0.09 - u) * 1.4
        } else if u > 0.92 {
            (u - 0.92) * 0.9
        } else {
            0.0
        };
        let radius = base_profile + lip_flare;

        let mut ring = Vec::with_capacity(SEGS);
        for s in 0..SEGS {
            let theta = (s as f32 / SEGS as f32) * TAU;
            let v = Vec3 {
                x: theta.cos() * radius,
                y: y0,
                z: theta.sin() * radius,
            };
            ring.push(rotate_yx(v, yaw, pitch));
        }
        rings.push(ring);
    }

    let stroke_rgb = match mode {
        Model3dMode::Normals => 0x7DD3FC38,
        Model3dMode::Clay => 0xD6D3D134,
        Model3dMode::Material => 0x89CFC036,
    };

    let mut faces = Vec::with_capacity(RINGS * SEGS);
    for r in 0..RINGS {
        for s in 0..SEGS {
            let sn = (s + 1) % SEGS;
            let p0 = rings[r][s];
            let p1 = rings[r][sn];
            let p2 = rings[r + 1][sn];
            let p3 = rings[r + 1][s];

            // Approximate outward normal via cross product
            let ux = p1.x - p0.x;
            let uy = p1.y - p0.y;
            let uz = p1.z - p0.z;
            let vx = p3.x - p0.x;
            let vy = p3.y - p0.y;
            let vz = p3.z - p0.z;
            let mut nx = uy * vz - uz * vy;
            let mut ny = uz * vx - ux * vz;
            let mut nz = ux * vy - uy * vx;
            let len = (nx * nx + ny * ny + nz * nz).sqrt().max(0.0001);
            nx /= len;
            ny /= len;
            nz /= len;

            let avg_z = (p0.z + p1.z + p2.z + p3.z) * 0.25;
            // Key light from top-front-left + soft fill
            let key = (nx * -0.45 + ny * -0.55 + nz * 0.70).max(0.0);
            let fill = (nx * 0.55 + ny * 0.20 + nz * 0.35).max(0.0);
            let light = (0.20 + key * 0.72 + fill * 0.22).clamp(0.16, 1.0);
            let spec = (nx * -0.28 + ny * -0.48 + nz * 0.84).max(0.0).powi(10) * 0.45;

            let fill_rgba = match mode {
                Model3dMode::Normals => {
                    let rr = 122.0 + nx * 112.0;
                    let gg = 128.0 + ny * 108.0;
                    let bb = 175.0 + nz * 78.0;
                    pack_rgba(rr, gg, bb, 0xFF)
                }
                Model3dMode::Clay => {
                    let lum = 108.0 + light * 116.0 + spec * 32.0;
                    pack_rgba(lum, lum - 3.0, lum - 9.0, 0xFF)
                }
                Model3dMode::Material => {
                    let rr = 28.0 + light * 62.0 + spec * 120.0;
                    let gg = 62.0 + light * 114.0 + spec * 135.0;
                    let bb = 56.0 + light * 98.0 + spec * 125.0;
                    pack_rgba(rr, gg, bb, 0xFF)
                }
            };

            let persp = |v: Vec3| {
                let d = 1.0 / (1.0 - v.z * 0.22).max(0.55);
                (v.x * d, v.y * d)
            };
            faces.push(MeshQuad {
                pts: [persp(p0), persp(p1), persp(p2), persp(p3)],
                fill_rgba,
                stroke_rgba: stroke_rgb,
                depth: avg_z,
            });
        }
    }

    faces.sort_by(|a, b| a.depth.total_cmp(&b.depth));
    faces
}

/// Computes smooth 48-bin RGB luminance histogram curves derived directly from
/// the asset's dominant color palette for GPUI `PathBuilder::fill()` rendering.
pub fn build_rgb_histogram(palette: &[(u32, u8)]) -> ([f32; 48], [f32; 48], [f32; 48]) {
    const BINS: usize = 48;
    let mut r_bins = [0.0_f32; BINS];
    let mut g_bins = [0.0_f32; BINS];
    let mut b_bins = [0.0_f32; BINS];

    let fallback: &[(u32, u8)] = &[(0x2B5F56, 40), (0x95A696, 35), (0xD6C9B4, 25)];
    let src = if palette.is_empty() {
        fallback
    } else {
        palette
    };

    for (hex, cov) in src {
        let w = (*cov as f32 / 100.0).max(0.12);
        let rc = ((*hex >> 16) & 0xFF) as f32 / 255.0 * (BINS - 1) as f32;
        let gc = ((*hex >> 8) & 0xFF) as f32 / 255.0 * (BINS - 1) as f32;
        let bc = (*hex & 0xFF) as f32 / 255.0 * (BINS - 1) as f32;
        let sigma = 5.4_f32;
        let inv_2s2 = 1.0 / (2.0 * sigma * sigma);

        for i in 0..BINS {
            let x = i as f32;
            let dr = x - rc;
            let dg = x - gc;
            let db = x - bc;
            r_bins[i] += w * (-dr * dr * inv_2s2).exp();
            g_bins[i] += w * (-dg * dg * inv_2s2).exp();
            b_bins[i] += w * (-db * db * inv_2s2).exp();
        }
    }

    // Add gentle shadow/highlight roll-off so curves feel photographic.
    let mut max_val = 0.001_f32;
    for i in 0..BINS {
        let u = i as f32 / (BINS - 1) as f32;
        let floor_curve = (u * PI).sin() * 0.09;
        r_bins[i] += floor_curve * (0.9 + (u * 5.0).sin() * 0.12);
        g_bins[i] += floor_curve * (0.95 + (u * 4.2 + 1.1).sin() * 0.10);
        b_bins[i] += floor_curve * (0.92 + (u * 4.7 + 2.3).sin() * 0.11);
        max_val = max_val.max(r_bins[i]).max(g_bins[i]).max(b_bins[i]);
    }
    for i in 0..BINS {
        r_bins[i] = (r_bins[i] / max_val).clamp(0.02, 1.0);
        g_bins[i] = (g_bins[i] / max_val).clamp(0.02, 1.0);
        b_bins[i] = (b_bins[i] / max_val).clamp(0.02, 1.0);
    }
    (r_bins, g_bins, b_bins)
}

/// Interpolates the 36-bin envelope into 64 crisp bins with live harmonic
/// spectrum values and peak-hold caps matching `AudioSpectrum.tsx`.
pub fn build_spectrum_64(
    base: &[f32],
    time_sec: f32,
    playing: bool,
    mode: SpectrumMode,
) -> ([f32; 64], [f32; 64], [f32; 64]) {
    const N: usize = 64;
    let mut env = [0.25_f32; N];
    let mut fft = [0.2_f32; N];
    let mut peaks = [0.25_f32; N];

    let max_idx = base.len().saturating_sub(1).max(1) as f32;
    let ph = time_sec * 5.2;

    for i in 0..N {
        let pos = (i as f32 / (N - 1) as f32) * max_idx;
        let lo = pos.floor() as usize;
        let hi = (lo + 1).min(base.len().saturating_sub(1));
        let frac = pos - lo as f32;
        let e = base[lo] * (1.0 - frac) + base[hi] * frac;
        env[i] = e;

        let u = i as f32 / N as f32;
        let live = if playing {
            let w1 = (u * 13.0 - ph * 1.15).sin();
            let w2 = (u * 29.0 + ph * 1.8).cos();
            let wave = (0.48 + 0.32 * w1 + 0.22 * w2).clamp(0.10, 1.08);
            let tilt = 0.80 + u * 0.32;
            (e * wave * tilt).clamp(0.08, 0.96)
        } else {
            (e * 0.72).clamp(0.08, 0.85)
        };

        let mode_val = match mode {
            SpectrumMode::Hybrid => live,
            SpectrumMode::Fft => (live * if i < 30 { 1.08 } else { 0.86 }).clamp(0.08, 0.98),
            SpectrumMode::Waveform => (e * (0.65 + (u * 18.0).sin().abs() * 0.32)).clamp(0.1, 0.95),
        };
        fft[i] = mode_val;
        let peak_pad = if playing {
            0.08 + (u * 9.0 + ph).sin().abs() * 0.06
        } else {
            0.03
        };
        peaks[i] = (mode_val + peak_pad).min(0.99);
    }

    (env, fft, peaks)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn amphora_faces_sorted_back_to_front() {
        let faces = build_amphora_faces(0.5, 0.35, Model3dMode::Material);
        assert_eq!(faces.len(), 14 * 20);
        for win in faces.windows(2) {
            assert!(win[0].depth <= win[1].depth);
        }
    }

    #[test]
    fn histogram_curves_normalized() {
        let (r, g, b) = build_rgb_histogram(&[(0x2B5F56, 52), (0xD8A76E, 48)]);
        assert!(r.iter().all(|v| (0.0..=1.0).contains(v)));
        assert!(g.iter().all(|v| (0.0..=1.0).contains(v)));
        assert!(b.iter().all(|v| (0.0..=1.0).contains(v)));
    }

    #[test]
    fn spectrum_has_64_bins() {
        let seed = [0.4_f32; 36];
        let (env, fft, peaks) = build_spectrum_64(&seed, 3.2, true, SpectrumMode::Hybrid);
        assert_eq!(env.len(), 64);
        assert!(fft.iter().zip(peaks.iter()).all(|(f, p)| p >= f));
    }
}
