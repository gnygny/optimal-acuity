//! Read-only Eagle `.library` metadata importer (exact parity with `eagleImport.ts`).
//! Never modifies source files; uses `serde_json` and optional native OS folder dialog.

use std::fs;
use std::path::Path;

use serde_json::Value;

use crate::models::{AssetKind, CropMode, LibraryAsset};

fn infer_kind_from_ext(ext_raw: &str) -> AssetKind {
    match ext_raw.to_ascii_lowercase().trim_start_matches('.') {
        "cr2" | "cr3" | "nef" | "arw" | "dng" | "raf" | "orf" | "rw2" | "pef" | "srw" => {
            AssetKind::Raw
        }
        "mp4" | "mov" | "mkv" | "webm" | "avi" => AssetKind::Video,
        "mp3" | "wav" | "flac" | "aac" | "aiff" | "alac" | "ogg" | "caf" => AssetKind::Audio,
        "glb" | "gltf" | "fbx" | "obj" | "stl" | "ply" | "3ds" => AssetKind::Model3d,
        "ttf" | "otf" | "woff2" | "ttc" => AssetKind::Font,
        "xlsx" | "xls" | "ods" | "csv" => AssetKind::Spreadsheet,
        "pdf" => AssetKind::Pdf,
        "md" | "markdown" | "rs" | "ts" | "tsx" | "js" | "json" | "toml" => AssetKind::Markdown,
        "epub" | "mobi" | "azw3" | "fb2" | "cbz" => AssetKind::Ebook,
        "html" | "mhtml" | "post" => AssetKind::Web,
        _ => AssetKind::Image,
    }
}

fn palette_for_record(kind: AssetKind, raw: &Value) -> &'static [(u32, u8)] {
    if !kind.supports_palette() {
        return &[];
    }
    let Some(arr) = raw.get("palettes").and_then(|v| v.as_array()) else {
        return &[(0x64748B, 52), (0xCBD5E1, 48)];
    };
    let mut parsed: Vec<(u32, u8)> = Vec::new();
    for entry in arr.iter().take(5) {
        if let Some(rgb) = entry
            .get("color")
            .and_then(|c| c.as_array())
            .filter(|a| a.len() == 3)
        {
            let r = rgb[0].as_u64().unwrap_or(100).min(255) as u32;
            let g = rgb[1].as_u64().unwrap_or(116).min(255) as u32;
            let b = rgb[2].as_u64().unwrap_or(139).min(255) as u32;
            let hex = (r << 16) | (g << 8) | b;
            let ratio = entry
                .get("ratio")
                .and_then(|v| v.as_f64())
                .map(|v| v.round().clamp(1.0, 100.0) as u8)
                .unwrap_or(20);
            parsed.push((hex, ratio));
        }
    }
    if parsed.is_empty() {
        &[(0x64748B, 52), (0xCBD5E1, 48)]
    } else {
        Box::leak(parsed.into_boxed_slice())
    }
}

fn parse_single_record(v: &Value, seq: u32) -> Option<LibraryAsset> {
    let raw_name = v.get("name")?.as_str()?.trim();
    if raw_name.is_empty() {
        return None;
    }
    let ext = v
        .get("ext")
        .and_then(|e| e.as_str())
        .unwrap_or("png")
        .trim()
        .trim_start_matches('.')
        .to_ascii_lowercase();
    let kind = infer_kind_from_ext(&ext);
    let size_kb = v
        .get("size")
        .and_then(|s| s.as_u64())
        .map(|b| (b / 1024).max(1))
        .unwrap_or(512);
    let width = v.get("width").and_then(|w| w.as_u64()).map(|w| w as u32);
    let height = v.get("height").and_then(|h| h.as_u64()).map(|h| h as u32);
    let dimensions = width.zip(height).map(|(w, h)| format!("{w}×{h}"));
    let duration_sec = v.get("duration").and_then(|d| d.as_f64()).map(|d| d as f32);
    let rating = v
        .get("star")
        .and_then(|s| s.as_u64())
        .map(|s| s.min(5) as u8)
        .unwrap_or(0);
    let tags: Vec<String> = v
        .get("tags")
        .and_then(|t| t.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.as_str().map(str::trim))
                .filter(|s| !s.is_empty())
                .map(str::to_string)
                .collect()
        })
        .unwrap_or_default();
    let notes = v
        .get("annotation")
        .and_then(|a| a.as_str())
        .unwrap_or("")
        .to_string();
    let source_url = v
        .get("url")
        .and_then(|u| u.as_str())
        .filter(|s| s.starts_with("http://") || s.starts_with("https://"))
        .map(str::to_string);
    let id_suffix = v
        .get("id")
        .and_then(|i| i.as_str())
        .map(|s| {
            s.chars()
                .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
                .collect::<String>()
        })
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| format!("{seq}"));
    let full_name = if raw_name.to_ascii_lowercase().ends_with(&format!(".{ext}")) {
        raw_name.to_string()
    } else {
        format!("{raw_name}.{ext}")
    };
    let fallback_img = match kind {
        AssetKind::Raw => Some("images/raw_pavilion.jpg"),
        AssetKind::Video | AssetKind::Image => Some("images/celadon_poster.jpg"),
        _ => None,
    };

    Some(LibraryAsset {
        id: format!("eagle-{id_suffix}-{seq}"),
        name: full_name.clone(),
        original_name: full_name,
        ext,
        kind,
        size_kb,
        rating,
        folder_idx: None,
        trashed: false,
        recent: true,
        age_days: 0,
        sha256_tag: format!("eagle-{id_suffix}"),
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
        ai_desc: "eagle library imported reference metadata",
        image_path: fallback_img,
        file_path: None,
        meta: "Import Eagle (.library)",
        exif: None,
        source_url,
        tags,
        notes,
        stack_id: None,
        crop_mode: CropMode::Off,
        annotations: 0,
        markdown_body: String::new(),
        markdown_versions: Vec::new(),
        palette: palette_for_record(kind, v),
    })
}

pub fn parse_eagle_json(raw: &str, seq_start: u32) -> Result<Vec<LibraryAsset>, String> {
    let val: Value = serde_json::from_str(raw).map_err(|e| format!("Invalid Eagle JSON: {e}"))?;
    let mut out = Vec::new();
    let mut seq = seq_start;
    match &val {
        Value::Array(arr) => {
            for item in arr {
                if let Some(asset) = parse_single_record(item, seq) {
                    out.push(asset);
                    seq += 1;
                }
            }
        }
        Value::Object(_) => {
            if let Some(asset) = parse_single_record(&val, seq) {
                out.push(asset);
            }
        }
        _ => return Err("Expected a JSON object or array.".to_string()),
    }
    Ok(out)
}

/// Scans an Eagle `.library` folder (read-only) for `images/*.info/metadata.json`
/// or a direct `metadata.json` file.
pub fn scan_eagle_library_dir(dir: &Path, seq_start: u32) -> Result<Vec<LibraryAsset>, String> {
    if !dir.exists() {
        return Err(format!("Folder not found: {}", dir.display()));
    }
    let mut out = Vec::new();
    let mut seq = seq_start;

    let direct_meta = dir.join("metadata.json");
    if direct_meta.is_file() {
        let raw = fs::read_to_string(&direct_meta)
            .map_err(|e| format!("Cannot read metadata.json: {e}"))?;
        let mut items = parse_eagle_json(&raw, seq)?;
        out.append(&mut items);
        return Ok(out);
    }

    let images_dir = dir.join("images");
    let scan_root = if images_dir.is_dir() {
        images_dir
    } else {
        dir.to_path_buf()
    };

    let entries = fs::read_dir(&scan_root).map_err(|e| format!("Cannot read directory: {e}"))?;
    for entry in entries.flatten().take(250) {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let meta_file = path.join("metadata.json");
        if !meta_file.is_file() {
            continue;
        }
        let parsed = fs::read_to_string(&meta_file)
            .ok()
            .and_then(|raw| parse_eagle_json(&raw, seq).ok());
        if let Some(mut items) = parsed {
            seq += items.len() as u32;
            out.append(&mut items);
        }
    }

    if out.is_empty() {
        Err("No valid metadata.json found inside this folder.".to_string())
    } else {
        Ok(out)
    }
}

/// Returns the two built-in sample Eagle `.library` items matching `SAMPLE_EAGLE_JSON`.
pub fn sample_eagle_assets(seq_start: u32) -> Vec<LibraryAsset> {
    vec![
        LibraryAsset {
            id: format!("eagle-EAGL8412A-{seq_start}"),
            name: "nordic-staircase.jpg".to_string(),
            original_name: "nordic-staircase.jpg".to_string(),
            ext: "jpg".to_string(),
            kind: AssetKind::Image,
            size_kb: 2400,
            rating: 5,
            folder_idx: None,
            trashed: false,
            recent: true,
            age_days: 0,
            sha256_tag: "eagle-EAGL8412A".to_string(),
            dimensions: Some("3200×2400".to_string()),
            width: Some(3200),
            height: Some(2400),
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "",
            ai_desc: "nordic concrete staircase architectural daylight shadow study",
            image_path: Some("images/raw_pavilion.jpg"),
            file_path: None,
            meta: "Import Eagle (.library)",
            exif: Some("3200×2400 · Eagle .library"),
            source_url: Some("https://sooty.app/fr/".to_string()),
            tags: vec![
                "architecture".to_string(),
                "lumière".to_string(),
                "béton".to_string(),
            ],
            notes: "Importé sans modifier la bibliothèque Eagle originale.".to_string(),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0xA8A69E, 48), (0x3E4246, 32), (0xD8D4CC, 20)],
        },
        LibraryAsset {
            id: format!("eagle-EAGL8413B-{}", seq_start + 1),
            name: "studio-moodboard.png".to_string(),
            original_name: "studio-moodboard.png".to_string(),
            ext: "png".to_string(),
            kind: AssetKind::Image,
            size_kb: 17988,
            rating: 4,
            folder_idx: None,
            trashed: false,
            recent: true,
            age_days: 0,
            sha256_tag: "eagle-EAGL8413B".to_string(),
            dimensions: Some("4000×3000".to_string()),
            width: Some(4000),
            height: Some(3000),
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "",
            ai_desc: "editorial spring magazine moodboard print sage stone",
            image_path: Some("images/celadon_poster.jpg"),
            file_path: None,
            meta: "Import Eagle (.library)",
            exif: Some("4000×3000 · Eagle .library"),
            source_url: None,
            tags: vec![
                "editorial".to_string(),
                "print".to_string(),
                "brouillon".to_string(),
            ],
            notes: "Mise en page magazine printemps.".to_string(),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0x95A696, 54), (0x2B5F56, 28), (0xE6E1D6, 18)],
        },
    ]
}

/// Opens a native OS folder picker without flashing a console window.
#[cfg(target_os = "windows")]
pub fn pick_eagle_folder_native() -> Option<String> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let script = concat!(
        "Add-Type -AssemblyName System.Windows.Forms;",
        "$d = New-Object System.Windows.Forms.FolderBrowserDialog;",
        "$d.Description = 'Select Eagle .library folder';",
        "if ($d.ShowDialog() -eq 'OK') { [Console]::Write($d.SelectedPath) }"
    );
    let output = Command::new("powershell")
        .args(["-NoProfile", "-STA", "-Command", script])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .ok()?;
    let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if path.is_empty() { None } else { Some(path) }
}

#[cfg(not(target_os = "windows"))]
pub fn pick_eagle_folder_native() -> Option<String> {
    use std::process::Command;
    let output = Command::new("zenity")
        .args([
            "--file-selection",
            "--directory",
            "--title=Select Eagle .library folder",
        ])
        .output()
        .ok()?;
    let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if path.is_empty() { None } else { Some(path) }
}

/// Opens a native OS multi-file picker without flashing a console window.
#[cfg(target_os = "windows")]
pub fn pick_files_native() -> Vec<std::path::PathBuf> {
    use std::os::windows::process::CommandExt;
    use std::path::PathBuf;
    use std::process::Command;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let script = concat!(
        "Add-Type -AssemblyName System.Windows.Forms;",
        "$d = New-Object System.Windows.Forms.OpenFileDialog;",
        "$d.Title = 'Import files';",
        "$d.Multiselect = $true;",
        "$d.Filter = 'All files (*.*)|*.*';",
        "if ($d.ShowDialog() -eq 'OK') {",
        " foreach ($f in $d.FileNames) { [Console]::Out.WriteLine($f) }",
        " }"
    );
    let Ok(output) = Command::new("powershell")
        .args(["-NoProfile", "-STA", "-Command", script])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
    else {
        return Vec::new();
    };
    String::from_utf8_lossy(&output.stdout)
        .lines()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(PathBuf::from)
        .collect()
}

#[cfg(target_os = "macos")]
pub fn pick_files_native() -> Vec<std::path::PathBuf> {
    use std::path::PathBuf;
    use std::process::Command;

    let script = concat!(
        "set chosen to choose file with prompt \"Import files\" ",
        "with multiple selections allowed\n",
        "set out to \"\"\n",
        "repeat with f in chosen\n",
        "set out to out & POSIX path of f & linefeed\n",
        "end repeat\n",
        "return out"
    );
    let Ok(output) = Command::new("osascript").args(["-e", script]).output() else {
        return Vec::new();
    };
    String::from_utf8_lossy(&output.stdout)
        .lines()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(PathBuf::from)
        .collect()
}

#[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
pub fn pick_files_native() -> Vec<std::path::PathBuf> {
    use std::path::PathBuf;
    use std::process::Command;

    if let Ok(output) = Command::new("zenity")
        .args([
            "--file-selection",
            "--multiple",
            "--separator=\n",
            "--title=Import files",
        ])
        .output()
    {
        let paths: Vec<PathBuf> = String::from_utf8_lossy(&output.stdout)
            .lines()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(PathBuf::from)
            .collect();
        if !paths.is_empty() || output.status.success() {
            return paths;
        }
    }
    if let Ok(output) = Command::new("kdialog")
        .args(["--getopenfilename", ".", "--multiple", "--separate-output"])
        .output()
    {
        return String::from_utf8_lossy(&output.stdout)
            .lines()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(PathBuf::from)
            .collect();
    }
    Vec::new()
}

/// Opens a local file path or URL in the operating system's default external application.
#[cfg(target_os = "windows")]
pub fn open_external_native(target: &str) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    Command::new("cmd")
        .args(["/C", "start", "", target])
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Failed to open externally: {e}"))
}

#[cfg(target_os = "macos")]
pub fn open_external_native(target: &str) -> Result<(), String> {
    use std::process::Command;
    Command::new("open")
        .arg(target)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Failed to open externally: {e}"))
}

#[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
pub fn open_external_native(target: &str) -> Result<(), String> {
    use std::process::Command;
    Command::new("xdg-open")
        .arg(target)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Failed to open externally: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_eagle_array_and_excludes_video_palette() {
        let json = r#"[
            {"id":"E1","name":"vase","ext":"jpg","size":204800,"star":5,"tags":["ceramic"],"palettes":[{"color":[43,95,86],"ratio":60}]},
            {"id":"E2","name":"clip","ext":"mp4","size":900000,"duration":12.5,"palettes":[{"color":[10,20,30],"ratio":80}]}
        ]"#;
        let items = parse_eagle_json(json, 1).unwrap();
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].kind, AssetKind::Image);
        assert_eq!(items[0].palette[0], (0x2B5F56, 60));
        assert_eq!(items[1].kind, AssetKind::Video);
        assert!(items[1].palette.is_empty());
    }

    #[test]
    fn sample_pack_returns_two_items() {
        let items = sample_eagle_assets(10);
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].name, "nordic-staircase.jpg");
        assert_eq!(items[1].tags.len(), 3);
    }
}
