use std::collections::HashSet;
use std::fs::{self, File};
use std::io::Read;
use std::path::Path;

use sha2::{Digest, Sha256};

use crate::models::{AssetKind, CropMode, LibraryAsset};

#[derive(Clone, Debug)]
pub struct FileAnalysisReportItem {
    pub asset_id: String,
    pub name: String,
    pub summary: String,
    pub sha256_prefix: String,
    pub size_kb: u64,
    pub is_duplicate: bool,
}

pub struct AnalyzeBatchResult {
    pub assets: Vec<LibraryAsset>,
    pub report: Vec<FileAnalysisReportItem>,
}

fn detect_kind(ext: &str) -> AssetKind {
    match ext {
        "cr2" | "cr3" | "nef" | "arw" | "dng" | "raf" | "orf" => AssetKind::Raw,
        "jpg" | "jpeg" | "png" | "webp" | "gif" | "avif" | "heic" | "bmp" | "tif" | "tiff"
        | "svg" => AssetKind::Image,
        "mp4" | "mov" | "webm" | "mkv" | "m4v" | "avi" => AssetKind::Video,
        "wav" | "flac" | "mp3" | "m4a" | "ogg" | "aac" | "aiff" => AssetKind::Audio,
        "glb" | "gltf" | "obj" | "fbx" | "stl" | "usd" | "usdz" => AssetKind::Model3d,
        "ttf" | "otf" | "woff" | "woff2" => AssetKind::Font,
        "csv" | "tsv" | "xlsx" | "ods" => AssetKind::Spreadsheet,
        "pdf" => AssetKind::Pdf,
        "md" | "markdown" | "txt" | "rst" => AssetKind::Markdown,
        "epub" | "mobi" | "azw3" => AssetKind::Ebook,
        _ => AssetKind::Web,
    }
}

fn compute_sha256_hex(path: &Path) -> String {
    let Ok(mut file) = File::open(path) else {
        return "000000000000".to_string();
    };
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 8192];
    let mut total = 0usize;
    let cap = 16 * 1024 * 1024;
    while total < cap {
        let Ok(n) = file.read(&mut buf) else {
            break;
        };
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
        total += n;
    }
    let digest = hasher.finalize();
    let mut out = String::with_capacity(24);
    for b in digest.iter().take(12) {
        out.push_str(&format!("{b:02x}"));
    }
    out
}

fn parse_png_dimensions(bytes: &[u8]) -> Option<(u32, u32)> {
    if bytes.len() >= 24 && &bytes[0..8] == b"\x89PNG\r\n\x1a\n" && &bytes[12..16] == b"IHDR" {
        let w = u32::from_be_bytes([bytes[16], bytes[17], bytes[18], bytes[19]]);
        let h = u32::from_be_bytes([bytes[20], bytes[21], bytes[22], bytes[23]]);
        if w > 0 && h > 0 {
            return Some((w, h));
        }
    }
    None
}

fn parse_gif_dimensions(bytes: &[u8]) -> Option<(u32, u32)> {
    if bytes.len() >= 10 && (&bytes[0..6] == b"GIF87a" || &bytes[0..6] == b"GIF89a") {
        let w = u16::from_le_bytes([bytes[6], bytes[7]]) as u32;
        let h = u16::from_le_bytes([bytes[8], bytes[9]]) as u32;
        if w > 0 && h > 0 {
            return Some((w, h));
        }
    }
    None
}

fn parse_bmp_dimensions(bytes: &[u8]) -> Option<(u32, u32)> {
    if bytes.len() >= 26 && &bytes[0..2] == b"BM" {
        let w = i32::from_le_bytes([bytes[18], bytes[19], bytes[20], bytes[21]]).unsigned_abs();
        let h = i32::from_le_bytes([bytes[22], bytes[23], bytes[24], bytes[25]]).unsigned_abs();
        if w > 0 && h > 0 {
            return Some((w, h));
        }
    }
    None
}

fn parse_jpeg_dimensions(bytes: &[u8]) -> Option<(u32, u32)> {
    if bytes.len() < 4 || bytes[0] != 0xFF || bytes[1] != 0xD8 {
        return None;
    }
    let mut i = 2usize;
    while i + 9 < bytes.len() {
        if bytes[i] != 0xFF {
            i += 1;
            continue;
        }
        let marker = bytes[i + 1];
        if marker == 0xD8 || marker == 0xD9 || marker == 0x01 || (0xD0..=0xD7).contains(&marker) {
            i += 2;
            continue;
        }
        let seg_len = u16::from_be_bytes([bytes[i + 2], bytes[i + 3]]) as usize;
        if matches!(marker, 0xC0..=0xC2) {
            let h = u16::from_be_bytes([bytes[i + 5], bytes[i + 6]]) as u32;
            let w = u16::from_be_bytes([bytes[i + 7], bytes[i + 8]]) as u32;
            if w > 0 && h > 0 {
                return Some((w, h));
            }
            return None;
        }
        if seg_len < 2 {
            break;
        }
        i = i.saturating_add(2 + seg_len);
    }
    None
}

fn parse_image_dimensions(bytes: &[u8]) -> Option<(u32, u32)> {
    parse_png_dimensions(bytes)
        .or_else(|| parse_jpeg_dimensions(bytes))
        .or_else(|| parse_gif_dimensions(bytes))
        .or_else(|| parse_bmp_dimensions(bytes))
}

fn parse_wav_duration(bytes: &[u8], total_size_bytes: u64) -> Option<f32> {
    if bytes.len() >= 44 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WAVE" {
        let byte_rate = u32::from_le_bytes([bytes[28], bytes[29], bytes[30], bytes[31]]);
        if byte_rate > 0 && total_size_bytes > 44 {
            return Some((total_size_bytes - 44) as f32 / byte_rate as f32);
        }
    }
    None
}

fn parse_glb_version(bytes: &[u8]) -> Option<u32> {
    if bytes.len() >= 12 && &bytes[0..4] == b"glTF" {
        return Some(u32::from_le_bytes([bytes[4], bytes[5], bytes[6], bytes[7]]));
    }
    None
}

fn read_head(path: &Path, limit: usize) -> Vec<u8> {
    let Ok(mut f) = File::open(path) else {
        return Vec::new();
    };
    let mut buf = vec![0u8; limit];
    match f.read(&mut buf) {
        Ok(n) => {
            buf.truncate(n);
            buf
        }
        Err(_) => Vec::new(),
    }
}

pub fn analyze_dropped_paths(
    paths: &[std::path::PathBuf],
    existing_hashes: &HashSet<String>,
    seq_start: u32,
) -> AnalyzeBatchResult {
    let mut assets = Vec::new();
    let mut report = Vec::new();
    let mut seen_hashes = existing_hashes.clone();
    let mut seq = seq_start;

    for path in paths {
        if !path.is_file() {
            continue;
        }
        let name = path
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("file")
            .to_string();
        let ext = path
            .extension()
            .and_then(|s| s.to_str())
            .unwrap_or("bin")
            .to_ascii_lowercase();
        let kind = detect_kind(&ext);
        let size_bytes = fs::metadata(path).map(|m| m.len()).unwrap_or(0);
        let size_kb = (size_bytes / 1000).max(1);
        let sha = compute_sha256_hex(path);
        let tag_hash = sha.chars().take(12).collect::<String>();
        let is_duplicate = seen_hashes.contains(&tag_hash);
        seen_hashes.insert(tag_hash.clone());

        let head = read_head(path, 65_536);
        let mut width = None;
        let mut height = None;
        let mut dimensions = None;
        let mut duration_sec = None;
        let mut markdown_body = String::new();
        let mut parts = vec![ext.to_ascii_uppercase()];

        match kind {
            AssetKind::Image | AssetKind::Raw => {
                if let Some((w, h)) = parse_image_dimensions(&head) {
                    width = Some(w);
                    height = Some(h);
                    let dim = format!("{w}×{h}");
                    parts.push(dim.clone());
                    dimensions = Some(dim);
                }
            }
            AssetKind::Audio => {
                if let Some(dur) = parse_wav_duration(&head, size_bytes) {
                    duration_sec = Some(dur);
                    parts.push(format!("{dur:.1}s"));
                }
            }
            AssetKind::Model3d if ext == "glb" => {
                if let Some(ver) = parse_glb_version(&head) {
                    parts.push(format!("glTF v{ver}"));
                }
            }
            AssetKind::Markdown | AssetKind::Spreadsheet => {
                if let Ok(txt) = fs::read_to_string(path) {
                    let lines = txt.lines().count();
                    let words = txt.split_whitespace().count();
                    if kind == AssetKind::Spreadsheet {
                        parts.push(format!("{lines} rows"));
                    } else {
                        parts.push(format!("{words} words"));
                    }
                    markdown_body = txt.chars().take(4096).collect();
                }
            }
            _ => {}
        }

        let summary = parts.join(" · ");
        let asset_id = format!("drop-{seq}");
        seq = seq.saturating_add(1);

        let notes = if is_duplicate {
            format!("Duplicate SHA-256 ({tag_hash}) — {}", path.display())
        } else {
            format!("Imported & analyzed ({summary}) — {}", path.display())
        };

        let palette: &'static [(u32, u8)] = match kind {
            AssetKind::Audio | AssetKind::Video => &[],
            AssetKind::Image | AssetKind::Raw => &[(0x4B7B70, 50), (0xD8D1C7, 50)],
            AssetKind::Model3d => &[(0x8A8F98, 60), (0x2B5F56, 40)],
            AssetKind::Spreadsheet => &[(0x3D7A5E, 40), (0xE4E4E7, 60)],
            _ => &[(0xE4E4E7, 65), (0x2B5F56, 35)],
        };

        report.push(FileAnalysisReportItem {
            asset_id: asset_id.clone(),
            name: name.clone(),
            summary: summary.clone(),
            sha256_prefix: tag_hash.chars().take(8).collect(),
            size_kb,
            is_duplicate,
        });

        assets.push(LibraryAsset {
            id: asset_id,
            name: name.clone(),
            original_name: name,
            ext,
            kind,
            size_kb,
            rating: 0,
            folder_idx: None,
            trashed: false,
            recent: true,
            age_days: 0,
            sha256_tag: tag_hash,
            dimensions,
            width,
            height,
            duration_sec,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "",
            ai_desc: "imported dropped file analyzed locally",
            image_path: None,
            file_path: Some(path.clone()),
            meta: "Imported locally",
            exif: None,
            source_url: None,
            tags: vec!["import".to_string(), kind.label().to_ascii_lowercase()],
            notes,
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body,
            markdown_versions: Vec::new(),
            palette,
        });
    }

    AnalyzeBatchResult { assets, report }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_png_header_dimensions() {
        let mut hdr = vec![0u8; 24];
        hdr[0..8].copy_from_slice(b"\x89PNG\r\n\x1a\n");
        hdr[12..16].copy_from_slice(b"IHDR");
        hdr[16..20].copy_from_slice(&1920u32.to_be_bytes());
        hdr[20..24].copy_from_slice(&1080u32.to_be_bytes());
        assert_eq!(parse_image_dimensions(&hdr), Some((1920, 1080)));
    }

    #[test]
    fn parses_glb_magic_version() {
        let mut hdr = vec![0u8; 12];
        hdr[0..4].copy_from_slice(b"glTF");
        hdr[4..8].copy_from_slice(&2u32.to_le_bytes());
        assert_eq!(parse_glb_version(&hdr), Some(2));
    }
}
