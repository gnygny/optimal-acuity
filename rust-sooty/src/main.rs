#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

mod crypto;
mod vault_db;

use std::borrow::Cow;

use gpui::{
    AnyElement, App, Application, AssetSource, Bounds, Context, FocusHandle, Focusable, FontWeight,
    KeyDownEvent, ObjectFit, Result as GpuiResult, SharedString, TitlebarOptions, Window,
    WindowBounds, WindowOptions, div, img, prelude::*, px, rgb, rgba, size, svg,
};

struct EmbeddedAssets;

impl AssetSource for EmbeddedAssets {
    fn load(&self, path: &str) -> GpuiResult<Option<Cow<'static, [u8]>>> {
        let bytes: Option<&'static [u8]> = match path {
            "images/dusk_sea.jpg" => Some(include_bytes!("../assets/images/dusk_sea.jpg")),
            "images/celadon_poster.jpg" => {
                Some(include_bytes!("../assets/images/celadon_poster.jpg"))
            }
            "images/raw_pavilion.jpg" => Some(include_bytes!("../assets/images/raw_pavilion.jpg")),
            "images/eucalyptus_vase.jpg" => {
                Some(include_bytes!("../assets/images/eucalyptus_vase.jpg"))
            }
            "images/stoneware_plinth.jpg" => {
                Some(include_bytes!("../assets/images/stoneware_plinth.jpg"))
            }
            "icons/cube3d.svg" => Some(include_bytes!("../assets/icons/cube3d.svg")),
            "icons/play.svg" => Some(include_bytes!("../assets/icons/play.svg")),
            "icons/pause.svg" => Some(include_bytes!("../assets/icons/pause.svg")),
            "icons/search.svg" => Some(include_bytes!("../assets/icons/search.svg")),
            "icons/folder.svg" => Some(include_bytes!("../assets/icons/folder.svg")),
            "icons/grid.svg" => Some(include_bytes!("../assets/icons/grid.svg")),
            "icons/list.svg" => Some(include_bytes!("../assets/icons/list.svg")),
            _ => None,
        };
        Ok(bytes.map(Cow::Borrowed))
    }

    fn list(&self, path: &str) -> GpuiResult<Vec<SharedString>> {
        let items: &[&'static str] = match path {
            "images" => &[
                "images/dusk_sea.jpg",
                "images/celadon_poster.jpg",
                "images/raw_pavilion.jpg",
                "images/eucalyptus_vase.jpg",
                "images/stoneware_plinth.jpg",
            ],
            "icons" => &[
                "icons/cube3d.svg",
                "icons/play.svg",
                "icons/pause.svg",
                "icons/search.svg",
                "icons/folder.svg",
                "icons/grid.svg",
                "icons/list.svg",
            ],
            _ => &[],
        };
        Ok(items.iter().map(|s| SharedString::from(*s)).collect())
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum NavSection {
    Library,
    Stats,
    Help,
    Settings,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum ScopeFilter {
    All,
    Unsorted,
    Recent,
    Duplicates,
    Trash,
    Folder(usize),
    Smart(usize),
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum FormatFilter {
    All,
    Jpg,
    Cr3,
    Psd,
    Mp4,
    Wav,
    Glb,
    Ttf,
    Csv,
    Pdf,
    Md,
    Epub,
    Post,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum ViewMode {
    Grid,
    List,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum SortMode {
    Recent,
    Rating,
    Size,
    Name,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum SettingsTab {
    General,
    AiMcp,
    Plugins,
    Vault,
    Build,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum AssetKind {
    Image,
    Raw,
    Audio,
    Video,
    Model3d,
    Font,
    Spreadsheet,
    Pdf,
    Markdown,
    Ebook,
    Web,
}

impl AssetKind {
    fn label(self) -> &'static str {
        match self {
            Self::Image => "IMAGE",
            Self::Raw => "RAW",
            Self::Audio => "AUDIO",
            Self::Video => "VIDEO",
            Self::Model3d => "3D",
            Self::Font => "FONT",
            Self::Spreadsheet => "CSV",
            Self::Pdf => "PDF",
            Self::Markdown => "MD",
            Self::Ebook => "EPUB",
            Self::Web => "WEB",
        }
    }

    fn badge_color(self) -> u32 {
        match self {
            Self::Image => 0x2B5F56,
            Self::Raw => 0x4B7B70,
            Self::Audio => 0x3C7F73,
            Self::Video => 0x2B4257,
            Self::Model3d => 0x52525B,
            Self::Font => 0x5B6B68,
            Self::Spreadsheet => 0x2B5F56,
            Self::Pdf => 0xB35D4B,
            Self::Markdown => 0x4B5563,
            Self::Ebook => 0x2B4C7E,
            Self::Web => 0x4C7A8A,
        }
    }

    fn supports_palette(self) -> bool {
        !matches!(self, Self::Audio | Self::Video)
    }
}

#[derive(Clone)]
struct LibraryAsset {
    id: &'static str,
    name: &'static str,
    ext: &'static str,
    kind: AssetKind,
    size_kb: u64,
    rating: u8,
    folder_idx: Option<usize>,
    trashed: bool,
    recent: bool,
    sha256_tag: &'static str,
    dimensions: Option<&'static str>,
    bpm: Option<u16>,
    ocr_text: &'static str,
    image_path: Option<&'static str>,
    meta: &'static str,
    exif: Option<&'static str>,
    tags: &'static [&'static str],
    notes: &'static str,
    palette: &'static [u32],
}

struct Palette {
    bg: u32,
    sidebar_bg: u32,
    card_bg: u32,
    surface_alt: u32,
    border: u32,
    fg: u32,
    muted: u32,
    accent: u32,
    accent_soft: u32,
    accent_fg: u32,
    hover_bg: u32,
    active_bg: u32,
    selected_bg: u32,
    warn: u32,
    paper_bg: u32,
    ebook_bg: u32,
}

const FOLDERS: &[(&str, &str)] = &[
    ("Éditorial & Print", "Editorial & Print"),
    ("Photographie & RAW", "Photography & RAW"),
    ("Audio & 3D", "Audio & 3D"),
    ("Notes & Références", "Notes & References"),
];

const SMART_FOLDERS: &[(&str, &str)] = &[
    ("Cette semaine", "This Week"),
    ("Petits, bien notés", "Small & Top Rated"),
    ("Bruts & RAW", "Unprocessed & RAW"),
    ("Audio > 110 BPM", "Audio > 110 BPM"),
    ("Texte OCR « Paris »", "OCR Text “Paris”"),
];

const AUDIO_SPECTRUM: [f32; 36] = [
    0.26, 0.34, 0.48, 0.54, 0.62, 0.50, 0.68, 0.78, 0.64, 0.58, 0.72, 0.84, 0.70, 0.60, 0.82, 0.92,
    0.76, 0.66, 0.80, 0.70, 0.56, 0.64, 0.52, 0.44, 0.50, 0.42, 0.36, 0.46, 0.38, 0.30, 0.36, 0.28,
    0.24, 0.32, 0.26, 0.20,
];

const CSV_PREVIEW_ROWS: &[(&str, &str, &str)] = &[
    ("Affiches", "Celadon", "1 280"),
    ("Couvertures", "Quiet Forms", "960"),
    ("Affiches", "Atelier Nord", "2 400"),
    ("Références", "Tabby", "640"),
    ("Couvertures", "Material", "1 120"),
];

fn seed_assets() -> Vec<LibraryAsset> {
    vec![
        LibraryAsset {
            id: "a-md-ideas",
            name: "idées.md",
            ext: "md",
            kind: AssetKind::Markdown,
            size_kb: 14,
            rating: 5,
            folder_idx: Some(3),
            trashed: false,
            recent: true,
            sha256_tag: "sha-md-10",
            dimensions: None,
            bpm: None,
            ocr_text: "idees la sieste de charbon enseigne bouquiniste mer en hiver paris",
            image_path: None,
            meta: "3 versions · Markdown",
            exif: None,
            tags: &["notes", "markdown", "idées"],
            notes: "Appuyez sur E dans l’aperçu pour éditer et conserver l’historique.",
            palette: &[0xF4F4F5, 0x2B5F56],
        },
        LibraryAsset {
            id: "a-dusk-sea",
            name: "dusk-by-the-sea.jpg",
            ext: "jpg",
            kind: AssetKind::Image,
            size_kb: 3340,
            rating: 5,
            folder_idx: Some(1),
            trashed: false,
            recent: true,
            sha256_tag: "sha-dusk-dup",
            dimensions: Some("4000×3000"),
            bpm: None,
            ocr_text: "",
            image_path: Some("images/dusk_sea.jpg"),
            meta: "4000×3000 · Display P3",
            exif: Some("Leica M11 · ISO 400 · 1/125 · f/4 · 35mm"),
            tags: &["mer", "crépuscule", "côte", "photo"],
            notes: "Lumière rase sur l’atlantique, référence étalonnage froid/ambre.",
            palette: &[0x2B4257, 0xE3B478, 0x1E252B],
        },
        LibraryAsset {
            id: "a-celadon-poster",
            name: "celadon-atelier-nord.png",
            ext: "png",
            kind: AssetKind::Image,
            size_kb: 2130,
            rating: 5,
            folder_idx: Some(0),
            trashed: false,
            recent: true,
            sha256_tag: "sha-celadon-01",
            dimensions: Some("2400×3200"),
            bpm: None,
            ocr_text: "celadon exhibition modernist form space atelier nord paris",
            image_path: Some("images/celadon_poster.jpg"),
            meta: "2400×3200 · A1 Offset mat 170g",
            exif: None,
            tags: &["affiche", "editorial", "paris", "celadon"],
            notes: "Affiche exposition octobre, typographie néo-grotesque sur papier mat.",
            palette: &[0x95A696, 0xE6E2D8, 0x2B2D2A],
        },
        LibraryAsset {
            id: "a-raw-pavilion",
            name: "pavilion-skylight.cr3",
            ext: "cr3",
            kind: AssetKind::Raw,
            size_kb: 27968,
            rating: 4,
            folder_idx: Some(1),
            trashed: false,
            recent: true,
            sha256_tag: "sha-skylight-04",
            dimensions: Some("6000×4000"),
            bpm: None,
            ocr_text: "",
            image_path: Some("images/raw_pavilion.jpg"),
            meta: "6000×4000 · 14-bit CR3",
            exif: Some("Canon EOS R5 · ISO 200 · 1/250 · f/8 · 24mm"),
            tags: &["architecture", "béton", "lumière", "raw"],
            notes: "RAW non développé, forte dynamique dans la fente zénithale.",
            palette: &[0x6F6E6A, 0xEAE5DA, 0x262522],
        },
        LibraryAsset {
            id: "a-audio-rain",
            name: "rain-on-tin.wav",
            ext: "wav",
            kind: AssetKind::Audio,
            size_kb: 8710,
            rating: 4,
            folder_idx: Some(2),
            trashed: false,
            recent: true,
            sha256_tag: "sha-rain-05",
            dimensions: None,
            bpm: Some(124),
            ocr_text: "",
            image_path: None,
            meta: "0:29 · 48 kHz / 24-bit · 124 BPM · la mineur",
            exif: Some("48 kHz / 24-bit · Stéréo · 2.46 Mbps"),
            tags: &["audio", "ambiance", "pluie", "loop"],
            notes: "Enregistrement de terrain stéréo 24-bit / 48 kHz, boucle propre.",
            palette: &[],
        },
        LibraryAsset {
            id: "a-font-specimen",
            name: "PlusJakartaSans-Variable.woff2",
            ext: "woff2",
            kind: AssetKind::Font,
            size_kb: 180,
            rating: 5,
            folder_idx: Some(0),
            trashed: false,
            recent: true,
            sha256_tag: "sha-font-08",
            dimensions: None,
            bpm: None,
            ocr_text: "",
            image_path: None,
            meta: "WOFF2 · Weights 200–800 · OFL 1.1",
            exif: None,
            tags: &["police", "variable", "ui", "sans"],
            notes: "Graisses 200 à 800, excellente lisibilité pour interfaces denses.",
            palette: &[0x18181B, 0xF4F4F5],
        },
        LibraryAsset {
            id: "a-csv-inventory",
            name: "atelier-catalogue-2026.csv",
            ext: "csv",
            kind: AssetKind::Spreadsheet,
            size_kb: 627,
            rating: 4,
            folder_idx: Some(3),
            trashed: false,
            recent: true,
            sha256_tag: "sha-csv-11",
            dimensions: None,
            bpm: None,
            ocr_text: "affiches celadon quiet forms atelier nord tabby material",
            image_path: None,
            meta: "128 406 lignes indexées · =SUM(D2:D405)",
            exif: None,
            tags: &["tableur", "catalogue", "budget"],
            notes: "Inventaire studio, défilement rapide et aperçu formule.",
            palette: &[0x2B5F56, 0xE4E4E7],
        },
        LibraryAsset {
            id: "a-eucalyptus",
            name: "eucalyptus-celadon-vase.heic",
            ext: "heic",
            kind: AssetKind::Image,
            size_kb: 1894,
            rating: 4,
            folder_idx: Some(0),
            trashed: false,
            recent: true,
            sha256_tag: "sha-euc-15",
            dimensions: Some("3024×3024"),
            bpm: None,
            ocr_text: "",
            image_path: Some("images/eucalyptus_vase.jpg"),
            meta: "3024×3024 · Adobe RGB",
            exif: Some("Fujifilm GFX 100S · ISO 160 · 1/160 · f/5.6 · 80mm"),
            tags: &["nature", "céladon", "céramique", "plage-matières"],
            notes: "Harmonie verte douce + travertin brut pour direction artistique.",
            palette: &[0x94A694, 0x9E9384, 0xD8D1C7],
        },
        LibraryAsset {
            id: "a-ceramic-vessel",
            name: "stoneware-plinth-04.tif",
            ext: "tif",
            kind: AssetKind::Image,
            size_kb: 4736,
            rating: 5,
            folder_idx: Some(0),
            trashed: false,
            recent: true,
            sha256_tag: "sha-tif-14",
            dimensions: Some("3800×2850"),
            bpm: None,
            ocr_text: "",
            image_path: Some("images/stoneware_plinth.jpg"),
            meta: "3800×2850 · Grès mat non émaillé",
            exif: None,
            tags: &["sculpture", "céramique", "matière", "studio"],
            notes: "Référence grain grès ivoire sur socle en ardoise.",
            palette: &[0xD5CFC3, 0x383B3D, 0x867A6E],
        },
        LibraryAsset {
            id: "a-video-cliff",
            name: "cliff-tide-timelapse.mp4",
            ext: "mp4",
            kind: AssetKind::Video,
            size_kb: 18018,
            rating: 4,
            folder_idx: Some(1),
            trashed: false,
            recent: true,
            sha256_tag: "sha-cliff-07",
            dimensions: Some("3840×2160"),
            bpm: None,
            ocr_text: "",
            image_path: Some("images/dusk_sea.jpg"),
            meta: "0:42 · 3840×2160 · H.265 · 4K · 60 fps",
            exif: Some("H.265 · 4K · 60 fps · 0:42"),
            tags: &["vidéo", "4k", "côte", "plage-matières"],
            notes: "Timelapse 4K 60 ips — marée descendante sur la falaise.",
            palette: &[],
        },
        LibraryAsset {
            id: "a-dusk-sea-dup",
            name: "dusk-by-the-sea-copy.jpg",
            ext: "jpg",
            kind: AssetKind::Image,
            size_kb: 3340,
            rating: 2,
            folder_idx: None,
            trashed: false,
            recent: false,
            sha256_tag: "sha-dusk-dup",
            dimensions: Some("4000×3000"),
            bpm: None,
            ocr_text: "",
            image_path: Some("images/dusk_sea.jpg"),
            meta: "4000×3000 · doublon SHA-256",
            exif: None,
            tags: &["mer", "brouillon", "côte"],
            notes: "Doublon détecté via empreinte SHA-256 identique à dusk-by-the-sea.jpg.",
            palette: &[0x2B4257, 0xE3B478, 0x1E252B],
        },
        LibraryAsset {
            id: "a-model-scan",
            name: "amphora-scan-lod0.glb",
            ext: "glb",
            kind: AssetKind::Model3d,
            size_kb: 41309,
            rating: 5,
            folder_idx: Some(2),
            trashed: false,
            recent: false,
            sha256_tag: "sha-amphora-06",
            dimensions: None,
            bpm: None,
            ocr_text: "",
            image_path: None,
            meta: "2 081 664 faces · GLB · PBR / Clay / Normals",
            exif: Some("Topology: Triangulated scan · 2 081 664 faces"),
            tags: &["3d", "scan", "céramique", "photogrammétrie"],
            notes: "Scan photogrammétrique complet — matériau, argile et normales.",
            palette: &[0x8A8F98, 0x2B5F56, 0xD4D4D8],
        },
        LibraryAsset {
            id: "a-pdf-drawing",
            name: "drawing-notes.pdf",
            ext: "pdf",
            kind: AssetKind::Pdf,
            size_kb: 1211,
            rating: 4,
            folder_idx: Some(3),
            trashed: false,
            recent: false,
            sha256_tag: "sha-pdf-09",
            dimensions: None,
            bpm: None,
            ocr_text: "line study contour drawing blind contour volume cross-contour lines",
            image_path: None,
            meta: "7 pages · Full-text indexed",
            exif: None,
            tags: &["pdf", "dessin", "carnet", "référence"],
            notes: "Notes d’étude de trait et de contour, recherche plein texte active.",
            palette: &[0xFAFAFA, 0x3F3F46],
        },
        LibraryAsset {
            id: "a-epub-wave",
            name: "floating-world.epub",
            ext: "epub",
            kind: AssetKind::Ebook,
            size_kb: 2549,
            rating: 4,
            folder_idx: Some(3),
            trashed: false,
            recent: false,
            sha256_tag: "sha-epub-12",
            dimensions: None,
            bpm: None,
            ocr_text: "floating world the wave hokusai seventy mountain weather boats",
            image_path: None,
            meta: "26% read · EPUB · Serif / Sans",
            exif: None,
            tags: &["livre", "epub", "estampes", "lecture"],
            notes: "Lecture EPUB intégrée avec contrôle de taille et police Serif/Sans.",
            palette: &[0x2B4C7E, 0xF5F2EB],
        },
        LibraryAsset {
            id: "a-web-halden",
            name: "halden-design-studio.post",
            ext: "post",
            kind: AssetKind::Web,
            size_kb: 402,
            rating: 3,
            folder_idx: None,
            trashed: false,
            recent: false,
            sha256_tag: "sha-web-13",
            dimensions: None,
            bpm: None,
            ocr_text: "halden design studio oslo paris typographiques catalogues musee",
            image_path: None,
            meta: "halden.atelier · Source URL preserved",
            exif: Some("Source: https://halden.atelier · Sooty Web Clipper"),
            tags: &["web", "studio", "typographie", "brouillon"],
            notes: "Site web archivé avec titre, domaine et URL source d’origine.",
            palette: &[0x18181B, 0xE4E4E7],
        },
    ]
}

fn format_size(size_kb: u64) -> String {
    if size_kb >= 1024 {
        let mb = (size_kb as f64) / 1024.0;
        format!("{mb:.1} MB")
    } else {
        format!("{size_kb} KB")
    }
}

fn bytes_to_hex(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(bytes.len() * 2);
    for &byte in bytes {
        out.push(HEX[(byte >> 4) as usize] as char);
        out.push(HEX[(byte & 0x0f) as usize] as char);
    }
    out
}

fn matches_query(asset: &LibraryAsset, raw_query: &str) -> bool {
    let trimmed = raw_query.trim().to_ascii_lowercase();
    if trimmed.is_empty() {
        return true;
    }
    for token in trimmed.split_whitespace() {
        if let Some(rest) = token.strip_prefix("rating:") {
            let ok = if let Some(val) = rest.strip_prefix(">=") {
                val.parse::<u8>().map(|n| asset.rating >= n).unwrap_or(true)
            } else if let Some(val) = rest.strip_prefix("<=") {
                val.parse::<u8>().map(|n| asset.rating <= n).unwrap_or(true)
            } else if let Some(val) = rest.strip_prefix('>') {
                val.parse::<u8>().map(|n| asset.rating > n).unwrap_or(true)
            } else if let Some(val) = rest.strip_prefix('<') {
                val.parse::<u8>().map(|n| asset.rating < n).unwrap_or(true)
            } else {
                rest.parse::<u8>()
                    .map(|n| asset.rating == n)
                    .unwrap_or(true)
            };
            if !ok {
                return false;
            }
            continue;
        }
        if let Some(rest) = token.strip_prefix("size:") {
            let parse_kb = |s: &str| -> Option<u64> {
                if let Some(mb) = s.strip_suffix("mb") {
                    mb.parse::<u64>().ok().map(|v| v * 1024)
                } else if let Some(kb) = s.strip_suffix("kb") {
                    kb.parse::<u64>().ok()
                } else {
                    s.parse::<u64>().ok()
                }
            };
            let ok = if let Some(val) = rest.strip_prefix('<') {
                parse_kb(val).map(|n| asset.size_kb < n).unwrap_or(true)
            } else if let Some(val) = rest.strip_prefix('>') {
                parse_kb(val).map(|n| asset.size_kb > n).unwrap_or(true)
            } else {
                true
            };
            if !ok {
                return false;
            }
            continue;
        }
        if let Some(val) = token.strip_prefix("-tag:") {
            if asset.tags.iter().any(|t| t.to_ascii_lowercase() == val) {
                return false;
            }
            continue;
        }
        if let Some(val) = token.strip_prefix("tag:") {
            if !asset.tags.iter().any(|t| t.to_ascii_lowercase().contains(val)) {
                return false;
            }
            continue;
        }
        if let Some(val) = token.strip_prefix("ext:") {
            if asset.ext != val {
                return false;
            }
            continue;
        }
        if let Some(val) = token.strip_prefix("type:") {
            let kind_match = match val {
                "image" | "img" => asset.kind == AssetKind::Image,
                "raw" => asset.kind == AssetKind::Raw,
                "audio" => asset.kind == AssetKind::Audio,
                "video" => asset.kind == AssetKind::Video,
                "3d" | "model3d" => asset.kind == AssetKind::Model3d,
                "font" => asset.kind == AssetKind::Font,
                "pdf" => asset.kind == AssetKind::Pdf,
                "csv" | "spreadsheet" => asset.kind == AssetKind::Spreadsheet,
                "md" | "markdown" => asset.kind == AssetKind::Markdown,
                "epub" | "ebook" => asset.kind == AssetKind::Ebook,
                "web" => asset.kind == AssetKind::Web,
                _ => true,
            };
            if !kind_match {
                return false;
            }
            continue;
        }
        if let Some(val) = token.strip_prefix("bpm:>") {
            if let Ok(min_bpm) = val.parse::<u16>() {
                if !asset.bpm.map(|b| b > min_bpm).unwrap_or(false) {
                    return false;
                }
            }
            continue;
        }
        if let Some(val) = token.strip_prefix("ocr:") {
            let needle = val.trim_matches('"');
            if !asset.ocr_text.to_ascii_lowercase().contains(needle) {
                return false;
            }
            continue;
        }

        let in_name = asset.name.to_ascii_lowercase().contains(token);
        let in_ext = asset.ext.to_ascii_lowercase().contains(token);
        let in_meta = asset.meta.to_ascii_lowercase().contains(token);
        let in_notes = asset.notes.to_ascii_lowercase().contains(token);
        let in_ocr = asset.ocr_text.to_ascii_lowercase().contains(token);
        let in_tags = asset
            .tags
            .iter()
            .any(|t| t.to_ascii_lowercase().contains(token));
        if !(in_name || in_ext || in_meta || in_notes || in_ocr || in_tags) {
            return false;
        }
    }
    true
}

fn run_vault_self_test() -> Result<String, String> {
    let salt = [0x42u8; 32];
    let argon_key = crypto::MasterKey::derive_argon2id("optimal-acuity-native-test", &salt)
        .map_err(|e: crypto::CryptoError| e.to_string())?;
    let x25519_ss = [0x11u8; 32];
    let mlkem_ss = [0x22u8; 32];
    let hybrid_key = crypto::MasterKey::combine_hybrid_kem(&x25519_ss, &mlkem_ss);
    let sealed: crypto::SealedBlob = crypto::seal_aead(&hybrid_key, b"sooty-vault-ok")
        .map_err(|e: crypto::CryptoError| e.to_string())?;
    let opened =
        crypto::open_aead(&hybrid_key, &sealed).map_err(|e: crypto::CryptoError| e.to_string())?;
    if opened != b"sooty-vault-ok" {
        return Err("AEAD round-trip payload mismatch".to_string());
    }

    let key_hex = bytes_to_hex(argon_key.as_bytes());
    let db = vault_db::VaultDb::open_encrypted(":memory:", &key_hex)
        .map_err(|e| format!("SQLCipher open failed: {e}"))?;
    let rec1 = vault_db::AssetRecord {
        id: "dup-1".to_string(),
        name: "dusk-by-the-sea.jpg".to_string(),
        ext: "jpg".to_string(),
        kind: "image".to_string(),
        size_bytes: 3_420_000,
        rating: 5,
        folder_id: Some("photo".to_string()),
        trashed: false,
        sha256: "abc123".to_string(),
        tags_json: "[\"mer\"]".to_string(),
        notes: "master".to_string(),
        source_url: None,
    };
    let rec2 = vault_db::AssetRecord {
        id: "dup-2".to_string(),
        name: "dusk-by-the-sea-copy.jpg".to_string(),
        ..rec1.clone()
    };
    db.upsert_asset(&rec1)
        .map_err(|e| format!("SQLCipher upsert failed: {e}"))?;
    db.upsert_asset(&rec2)
        .map_err(|e| format!("SQLCipher upsert failed: {e}"))?;
    let dups = db
        .list_duplicates()
        .map_err(|e| format!("Duplicate query failed: {e}"))?;
    let digest_prefix = &sealed.sha256_hex[..12];
    Ok(format!(
        "OK · Argon2id + Hybrid KEM + AES-256-GCM ({digest_prefix}…) · SQLCipher ({} dup rows)",
        dups.len()
    ))
}

struct SootyApp {
    focus_handle: FocusHandle,
    search_query: String,
    search_focused: bool,
    nav: NavSection,
    scope: ScopeFilter,
    format_filter: FormatFilter,
    view_mode: ViewMode,
    sort_mode: SortMode,
    settings_tab: SettingsTab,
    dark_mode: bool,
    is_fr: bool,
    audio_playing: bool,
    assets: Vec<LibraryAsset>,
    selected_asset_id: Option<&'static str>,
    settings_saved_note: bool,
    local_ai_enabled: bool,
    vault_status: Option<String>,
    vault_error: Option<String>,
}

impl Focusable for SootyApp {
    fn focus_handle(&self, _cx: &App) -> FocusHandle {
        self.focus_handle.clone()
    }
}

impl SootyApp {
    fn new(cx: &mut Context<Self>) -> Self {
        Self {
            focus_handle: cx.focus_handle(),
            search_query: String::new(),
            search_focused: false,
            nav: NavSection::Library,
            scope: ScopeFilter::All,
            format_filter: FormatFilter::All,
            view_mode: ViewMode::Grid,
            sort_mode: SortMode::Recent,
            settings_tab: SettingsTab::General,
            dark_mode: false,
            is_fr: true,
            audio_playing: false,
            assets: seed_assets(),
            selected_asset_id: None,
            settings_saved_note: false,
            local_ai_enabled: true,
            vault_status: None,
            vault_error: None,
        }
    }

    fn palette(&self) -> Palette {
        if self.dark_mode {
            Palette {
                bg: 0x0F1114,
                sidebar_bg: 0x14171B,
                card_bg: 0x191D23,
                surface_alt: 0x20252C,
                border: 0x2A2F38,
                fg: 0xF4F4F5,
                muted: 0x9CA3AF,
                accent: 0x6CB3A4,
                accent_soft: 0x89CFC0,
                accent_fg: 0x0D1715,
                hover_bg: 0x22272F,
                active_bg: 0x262D36,
                selected_bg: 0x1B2B28,
                warn: 0xE3B478,
                paper_bg: 0x1B1E24,
                ebook_bg: 0x181A1F,
            }
        } else {
            Palette {
                bg: 0xF4F2EC,
                sidebar_bg: 0xECEAE3,
                card_bg: 0xFFFFFF,
                surface_alt: 0xF3F1EB,
                border: 0xE1DDD4,
                fg: 0x1C1B18,
                muted: 0x6B675E,
                accent: 0x2B5F56,
                accent_soft: 0x6CB3A4,
                accent_fg: 0xFFFFFF,
                hover_bg: 0xE4E0D6,
                active_bg: 0xDFDBD0,
                selected_bg: 0xEBF3F1,
                warn: 0xB35D4B,
                paper_bg: 0xF7F6F2,
                ebook_bg: 0xF4F1EA,
            }
        }
    }

    fn handle_key_down(&mut self, event: &KeyDownEvent, cx: &mut Context<Self>) {
        if !self.search_focused {
            return;
        }
        let key = event.keystroke.key.as_str();
        if key == "backspace" {
            self.search_query.pop();
            cx.notify();
            return;
        }
        if key == "escape" {
            self.search_query.clear();
            self.search_focused = false;
            cx.notify();
            return;
        }
        if key == "enter" {
            self.nav = NavSection::Library;
            cx.notify();
            return;
        }
        if event.keystroke.modifiers.control || event.keystroke.modifiers.platform {
            return;
        }
        if let Some(ch) = &event.keystroke.key_char {
            if !ch.is_empty() && ch.chars().all(|c| !c.is_control()) {
                self.search_query.push_str(ch);
                self.nav = NavSection::Library;
                cx.notify();
            }
        } else if key == "space" {
            self.search_query.push(' ');
            cx.notify();
        } else if key.len() == 1 {
            self.search_query.push_str(key);
            self.nav = NavSection::Library;
            cx.notify();
        }
    }

    fn duplicate_count(&self) -> usize {
        self.assets
            .iter()
            .filter(|a| !a.trashed && self.is_duplicate(a.sha256_tag))
            .count()
    }

    fn is_duplicate(&self, sha_tag: &str) -> bool {
        self.assets
            .iter()
            .filter(|a| !a.trashed && a.sha256_tag == sha_tag)
            .count()
            > 1
    }

    fn matches_smart_folder(asset: &LibraryAsset, idx: usize) -> bool {
        if asset.trashed {
            return false;
        }
        match idx {
            0 => asset.rating >= 3,
            1 => asset.rating >= 4 && asset.size_kb < 5120 && !asset.tags.contains(&"brouillon"),
            2 => asset.kind == AssetKind::Raw || asset.ext == "cr3",
            3 => asset.kind == AssetKind::Audio && asset.bpm.map(|b| b > 110).unwrap_or(false),
            4 => asset.ocr_text.to_ascii_lowercase().contains("paris"),
            _ => false,
        }
    }

    fn scope_title(&self) -> &'static str {
        let fr = self.is_fr;
        match self.scope {
            ScopeFilter::All => {
                if fr {
                    "Tout"
                } else {
                    "All"
                }
            }
            ScopeFilter::Unsorted => {
                if fr {
                    "Non triés"
                } else {
                    "Unsorted"
                }
            }
            ScopeFilter::Recent => {
                if fr {
                    "Utilisés récemment"
                } else {
                    "Recently Used"
                }
            }
            ScopeFilter::Duplicates => {
                if fr {
                    "Doublons"
                } else {
                    "Duplicates"
                }
            }
            ScopeFilter::Trash => {
                if fr {
                    "Corbeille"
                } else {
                    "Trash"
                }
            }
            ScopeFilter::Folder(idx) => {
                if fr {
                    FOLDERS[idx].0
                } else {
                    FOLDERS[idx].1
                }
            }
            ScopeFilter::Smart(idx) => {
                if fr {
                    SMART_FOLDERS[idx].0
                } else {
                    SMART_FOLDERS[idx].1
                }
            }
        }
    }

    fn scope_count(&self, scope: ScopeFilter) -> usize {
        match scope {
            ScopeFilter::All => self.assets.iter().filter(|a| !a.trashed).count(),
            ScopeFilter::Unsorted => self
                .assets
                .iter()
                .filter(|a| !a.trashed && a.folder_idx.is_none())
                .count(),
            ScopeFilter::Recent => self
                .assets
                .iter()
                .filter(|a| !a.trashed && a.recent)
                .count(),
            ScopeFilter::Duplicates => self.duplicate_count(),
            ScopeFilter::Trash => self.assets.iter().filter(|a| a.trashed).count(),
            ScopeFilter::Folder(idx) => self
                .assets
                .iter()
                .filter(|a| !a.trashed && a.folder_idx == Some(idx))
                .count(),
            ScopeFilter::Smart(idx) => self
                .assets
                .iter()
                .filter(|a| Self::matches_smart_folder(a, idx))
                .count(),
        }
    }

    fn filtered_assets(&self) -> Vec<LibraryAsset> {
        let mut items: Vec<LibraryAsset> = self
            .assets
            .iter()
            .filter(|a| {
                let in_scope = match self.scope {
                    ScopeFilter::All => !a.trashed,
                    ScopeFilter::Unsorted => !a.trashed && a.folder_idx.is_none(),
                    ScopeFilter::Recent => !a.trashed && a.recent,
                    ScopeFilter::Duplicates => !a.trashed && self.is_duplicate(a.sha256_tag),
                    ScopeFilter::Trash => a.trashed,
                    ScopeFilter::Folder(idx) => !a.trashed && a.folder_idx == Some(idx),
                    ScopeFilter::Smart(idx) => Self::matches_smart_folder(a, idx),
                };
                if !in_scope {
                    return false;
                }
                let in_format = match self.format_filter {
                    FormatFilter::All => true,
                    FormatFilter::Jpg => a.kind == AssetKind::Image,
                    FormatFilter::Cr3 => a.kind == AssetKind::Raw,
                    FormatFilter::Psd => a.ext == "psd",
                    FormatFilter::Mp4 => a.kind == AssetKind::Video,
                    FormatFilter::Wav => a.kind == AssetKind::Audio,
                    FormatFilter::Glb => a.kind == AssetKind::Model3d,
                    FormatFilter::Ttf => a.kind == AssetKind::Font,
                    FormatFilter::Csv => a.kind == AssetKind::Spreadsheet,
                    FormatFilter::Pdf => a.kind == AssetKind::Pdf,
                    FormatFilter::Md => a.kind == AssetKind::Markdown,
                    FormatFilter::Epub => a.kind == AssetKind::Ebook,
                    FormatFilter::Post => a.kind == AssetKind::Web,
                };
                in_format && matches_query(a, &self.search_query)
            })
            .cloned()
            .collect();

        match self.sort_mode {
            SortMode::Recent => {}
            SortMode::Rating => {
                items.sort_by_key(|a| (std::cmp::Reverse(a.rating), a.name.to_ascii_lowercase()));
            }
            SortMode::Size => items.sort_by_key(|a| std::cmp::Reverse(a.size_kb)),
            SortMode::Name => items.sort_by_key(|a| a.name.to_ascii_lowercase()),
        }
        items
    }

    fn render_sidebar(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let hover_bg = p.hover_bg;
        let scopes: Vec<(ScopeFilter, &str)> = vec![
            (ScopeFilter::All, if fr { "Tout" } else { "All" }),
            (
                ScopeFilter::Unsorted,
                if fr { "Non triés" } else { "Unsorted" },
            ),
            (
                ScopeFilter::Recent,
                if fr {
                    "Utilisés récemment"
                } else {
                    "Recently Used"
                },
            ),
            (
                ScopeFilter::Duplicates,
                if fr { "Doublons" } else { "Duplicates" },
            ),
            (ScopeFilter::Trash, if fr { "Corbeille" } else { "Trash" }),
        ];

        let mut scope_list = div().flex().flex_col().gap(px(2.0)).pt(px(8.0));
        for (idx, (scope, label)) in scopes.into_iter().enumerate() {
            let active = self.nav == NavSection::Library && self.scope == scope;
            let count = self.scope_count(scope);
            scope_list = scope_list.child(
                div()
                    .id(("scope-btn", idx))
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(6.0))
                    .px(px(10.0))
                    .py(px(6.0))
                    .rounded_md()
                    .cursor_pointer()
                    .bg(rgb(if active { p.active_bg } else { p.sidebar_bg }))
                    .text_color(rgb(if active { p.fg } else { p.muted }))
                    .hover(move |s| s.bg(rgb(hover_bg)))
                    .text_sm()
                    .font_weight(if active {
                        FontWeight::MEDIUM
                    } else {
                        FontWeight::NORMAL
                    })
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.nav = NavSection::Library;
                        this.scope = scope;
                        cx.notify();
                    }))
                    .child(div().flex_1().min_w_0().child(label))
                    .child(
                        div()
                            .text_xs()
                            .text_color(rgb(p.muted))
                            .child(count.to_string()),
                    ),
            );
        }

        let mut folder_list = div().flex().flex_col().gap(px(2.0)).pt(px(4.0));
        for (idx, (fr_name, en_name)) in FOLDERS.iter().enumerate() {
            let scope = ScopeFilter::Folder(idx);
            let active = self.nav == NavSection::Library && self.scope == scope;
            let count = self.scope_count(scope);
            let label = if fr { *fr_name } else { *en_name };
            folder_list = folder_list.child(
                div()
                    .id(("folder-btn", idx))
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(6.0))
                    .px(px(10.0))
                    .py(px(6.0))
                    .rounded_md()
                    .cursor_pointer()
                    .bg(rgb(if active { p.active_bg } else { p.sidebar_bg }))
                    .text_color(rgb(if active { p.fg } else { p.muted }))
                    .hover(move |s| s.bg(rgb(hover_bg)))
                    .text_sm()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.nav = NavSection::Library;
                        this.scope = scope;
                        cx.notify();
                    }))
                    .child(
                        svg()
                            .path("icons/folder.svg")
                            .size(px(13.0))
                            .flex_shrink_0()
                            .text_color(rgb(if active { p.accent } else { p.muted })),
                    )
                    .child(div().flex_1().min_w_0().child(label))
                    .child(
                        div()
                            .text_xs()
                            .text_color(rgb(p.muted))
                            .child(count.to_string()),
                    ),
            );
        }

        let mut smart_list = div().flex().flex_col().gap(px(2.0)).pt(px(4.0));
        for (idx, (fr_name, en_name)) in SMART_FOLDERS.iter().enumerate() {
            let scope = ScopeFilter::Smart(idx);
            let active = self.nav == NavSection::Library && self.scope == scope;
            let count = self.scope_count(scope);
            let label = if fr { *fr_name } else { *en_name };
            smart_list = smart_list.child(
                div()
                    .id(("smart-btn", idx))
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(6.0))
                    .px(px(10.0))
                    .py(px(6.0))
                    .rounded_md()
                    .cursor_pointer()
                    .bg(rgb(if active { p.active_bg } else { p.sidebar_bg }))
                    .text_color(rgb(if active { p.fg } else { p.muted }))
                    .hover(move |s| s.bg(rgb(hover_bg)))
                    .text_sm()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.nav = NavSection::Library;
                        this.scope = scope;
                        cx.notify();
                    }))
                    .child(div().text_xs().text_color(rgb(p.muted)).child(">"))
                    .child(div().flex_1().min_w_0().child(label))
                    .child(
                        div()
                            .text_xs()
                            .text_color(rgb(p.muted))
                            .child(count.to_string()),
                    ),
            );
        }

        let bottom_items: Vec<(NavSection, &str)> = vec![
            (
                NavSection::Stats,
                if fr { "Statistiques" } else { "Statistics" },
            ),
            (NavSection::Help, if fr { "Aide" } else { "Help" }),
            (
                NavSection::Settings,
                if fr { "Réglages" } else { "Settings" },
            ),
        ];

        let mut bottom_nav = div().flex().flex_col().gap(px(2.0));
        for (idx, (section, label)) in bottom_items.into_iter().enumerate() {
            let active = self.nav == section;
            bottom_nav = bottom_nav.child(
                div()
                    .id(("bottom-nav", idx))
                    .flex()
                    .items_center()
                    .px(px(10.0))
                    .py(px(6.0))
                    .rounded_md()
                    .cursor_pointer()
                    .bg(rgb(if active { p.active_bg } else { p.sidebar_bg }))
                    .text_color(rgb(if active { p.fg } else { p.muted }))
                    .hover(move |s| s.bg(rgb(hover_bg)))
                    .text_sm()
                    .font_weight(if active {
                        FontWeight::MEDIUM
                    } else {
                        FontWeight::NORMAL
                    })
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.nav = section;
                        this.settings_saved_note = false;
                        cx.notify();
                    }))
                    .child(label),
            );
        }

        div()
            .flex()
            .flex_col()
            .w(px(236.0))
            .h_full()
            .flex_shrink_0()
            .bg(rgb(p.sidebar_bg))
            .border_r_1()
            .border_color(rgb(p.border))
            .p(px(14.0))
            .gap(px(10.0))
            .child(
                div()
                    .id("brand-home")
                    .flex()
                    .flex_col()
                    .gap(px(1.0))
                    .px(px(6.0))
                    .cursor_pointer()
                    .on_click(cx.listener(|this, _, _, cx| {
                        this.nav = NavSection::Library;
                        this.scope = ScopeFilter::All;
                        this.format_filter = FormatFilter::All;
                        cx.notify();
                    }))
                    .child(
                        div()
                            .text_lg()
                            .font_weight(FontWeight::BOLD)
                            .text_color(rgb(p.fg))
                            .child("optimal acuity"),
                    )
                    .child(div().text_xs().text_color(rgb(p.accent)).child(if fr {
                        "Natif Rust · GPUI"
                    } else {
                        "Native Rust · GPUI"
                    })),
            )
            .child(
                div()
                    .id("nav-library")
                    .flex()
                    .items_center()
                    .gap(px(8.0))
                    .px(px(10.0))
                    .py(px(7.0))
                    .rounded_md()
                    .cursor_pointer()
                    .bg(rgb(if self.nav == NavSection::Library {
                        p.active_bg
                    } else {
                        p.sidebar_bg
                    }))
                    .text_color(rgb(p.fg))
                    .hover(move |s| s.bg(rgb(hover_bg)))
                    .text_sm()
                    .font_weight(FontWeight::SEMIBOLD)
                    .on_click(cx.listener(|this, _, _, cx| {
                        this.nav = NavSection::Library;
                        cx.notify();
                    }))
                    .child(
                        svg()
                            .path("icons/grid.svg")
                            .size(px(14.0))
                            .text_color(rgb(p.fg)),
                    )
                    .child(if fr { "Bibliothèque" } else { "Library" }),
            )
            .child(
                div()
                    .id("sidebar-scroll")
                    .flex()
                    .flex_col()
                    .flex_1()
                    .min_h_0()
                    .overflow_y_scroll()
                    .gap(px(10.0))
                    .child(
                        div()
                            .border_t_1()
                            .border_color(rgb(p.border))
                            .child(scope_list),
                    )
                    .child(
                        div()
                            .border_t_1()
                            .border_color(rgb(p.border))
                            .pt(px(10.0))
                            .flex()
                            .flex_col()
                            .gap(px(4.0))
                            .child(
                                div()
                                    .px(px(10.0))
                                    .text_xs()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.muted))
                                    .child(if fr { "Dossiers" } else { "Folders" }),
                            )
                            .child(folder_list),
                    )
                    .child(
                        div()
                            .border_t_1()
                            .border_color(rgb(p.border))
                            .pt(px(10.0))
                            .flex()
                            .flex_col()
                            .gap(px(4.0))
                            .child(
                                div()
                                    .px(px(10.0))
                                    .text_xs()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.muted))
                                    .child(if fr {
                                        "Dossiers intelligents"
                                    } else {
                                        "Smart Folders"
                                    }),
                            )
                            .child(smart_list),
                    ),
            )
            .child(
                div()
                    .border_t_1()
                    .border_color(rgb(p.border))
                    .pt(px(10.0))
                    .flex()
                    .flex_col()
                    .gap(px(8.0))
                    .child(bottom_nav)
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .gap(px(6.0))
                            .pt(px(2.0))
                            .child(
                                div()
                                    .id("toggle-theme")
                                    .px(px(10.0))
                                    .py(px(5.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .bg(rgb(p.card_bg))
                                    .text_xs()
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .hover(move |s| s.bg(rgb(hover_bg)))
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.dark_mode = !this.dark_mode;
                                        cx.notify();
                                    }))
                                    .child(if self.dark_mode {
                                        if fr { "Clair" } else { "Light" }
                                    } else if fr {
                                        "Sombre"
                                    } else {
                                        "Dark"
                                    }),
                            )
                            .child(
                                div()
                                    .id("toggle-locale")
                                    .px(px(10.0))
                                    .py(px(5.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .bg(rgb(p.card_bg))
                                    .text_xs()
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .hover(move |s| s.bg(rgb(hover_bg)))
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.is_fr = !this.is_fr;
                                        cx.notify();
                                    }))
                                    .child(if fr { "Français" } else { "English" }),
                            ),
                    ),
            )
            .into_any_element()
    }

    fn render_top_bar(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let hover_bg = p.hover_bg;
        let query_empty = self.search_query.is_empty();
        let display_query = if query_empty {
            if fr {
                "Rechercher (ex. rating:>=4 size:<5mb -tag:brouillon)..."
            } else {
                "Search (e.g. rating:>=4 size:<5mb -tag:brouillon)..."
            }
            .to_string()
        } else {
            self.search_query.clone()
        };

        let mut search_box = div()
            .id("search-input")
            .flex()
            .items_center()
            .gap(px(8.0))
            .flex_1()
            .min_w_0()
            .h(px(36.0))
            .px(px(12.0))
            .rounded_lg()
            .border_1()
            .border_color(rgb(if self.search_focused {
                p.accent
            } else {
                p.border
            }))
            .bg(rgb(p.card_bg))
            .cursor_pointer()
            .on_click(cx.listener(|this, _, window, cx| {
                this.search_focused = true;
                let handle = this.focus_handle.clone();
                window.focus(&handle, cx);
                cx.notify();
            }))
            .child(
                svg()
                    .path("icons/search.svg")
                    .size(px(14.0))
                    .flex_shrink_0()
                    .text_color(rgb(p.muted)),
            )
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .overflow_hidden()
                    .text_sm()
                    .text_color(rgb(if query_empty { p.muted } else { p.fg }))
                    .child(display_query),
            );

        if !query_empty {
            search_box = search_box.child(
                div()
                    .id("search-clear")
                    .px(px(6.0))
                    .py(px(1.0))
                    .rounded_md()
                    .text_xs()
                    .text_color(rgb(p.muted))
                    .cursor_pointer()
                    .hover(move |s| s.bg(rgb(hover_bg)))
                    .on_click(cx.listener(|this, _, _, cx| {
                        this.search_query.clear();
                        cx.stop_propagation();
                        cx.notify();
                    }))
                    .child("×"),
            );
        }

        div()
            .flex()
            .flex_row()
            .items_center()
            .justify_between()
            .gap(px(12.0))
            .w_full()
            .px(px(22.0))
            .py(px(12.0))
            .border_b_1()
            .border_color(rgb(p.border))
            .bg(rgb(p.bg))
            .child(search_box)
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(8.0))
                    .flex_shrink_0()
                    .child(
                        div()
                            .id("top-theme-btn")
                            .flex()
                            .items_center()
                            .gap(px(6.0))
                            .px(px(11.0))
                            .py(px(7.0))
                            .rounded_lg()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(rgb(p.card_bg))
                            .text_xs()
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(rgb(p.fg))
                            .cursor_pointer()
                            .hover(move |s| s.bg(rgb(hover_bg)))
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.dark_mode = !this.dark_mode;
                                cx.notify();
                            }))
                            .child(
                                div()
                                    .w(px(10.0))
                                    .h(px(10.0))
                                    .rounded_md()
                                    .bg(rgb(p.accent)),
                            )
                            .child(if fr { "Thèmes" } else { "Themes" }),
                    )
                    .child(
                        div()
                            .id("top-vault-btn")
                            .px(px(12.0))
                            .py(px(7.0))
                            .rounded_lg()
                            .bg(rgb(p.accent))
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.accent_fg))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.nav = NavSection::Settings;
                                this.settings_tab = SettingsTab::Vault;
                                cx.notify();
                            }))
                            .child(if fr { "Coffre" } else { "Vault" }),
                    ),
            )
            .into_any_element()
    }

    fn render_audio_deck(
        &self,
        asset: &LibraryAsset,
        height: f32,
        toggle_id: &'static str,
        cx: &mut Context<Self>,
    ) -> AnyElement {
        let playing = self.audio_playing;
        let bar_zone = if height > 190.0 { 108.0 } else { 78.0 };
        let mirror_zone = if height > 190.0 { 22.0 } else { 15.0 };

        let mut top_bars = div()
            .flex()
            .flex_row()
            .items_end()
            .gap(px(2.0))
            .w_full()
            .h(px(bar_zone));
        let mut mirror_bars = div()
            .flex()
            .flex_row()
            .gap(px(2.0))
            .w_full()
            .h(px(mirror_zone))
            .border_t_1()
            .border_color(rgba(0xFFFFFF2A));

        for (i, amp) in AUDIO_SPECTRUM.iter().enumerate() {
            let boost = if playing && i % 2 == 0 { 1.06 } else { 1.0 };
            let clamped = (*amp * boost).min(0.98);
            let bar_h = (clamped * (bar_zone - 6.0)).max(5.0);
            let mir_h = (bar_h * 0.24).max(2.0);
            let bright = playing || i < 16;
            let bar_col = if bright {
                if clamped > 0.72 { 0x89CFC0 } else { 0x5BA394 }
            } else {
                0x36544F
            };
            let mir_col = if bright { 0x6CB3A440 } else { 0x6CB3A41C };
            let cap_col = if bright { 0xF4F4F5CC } else { 0xE4E4E755 };

            top_bars = top_bars.child(
                div()
                    .flex()
                    .flex_col()
                    .items_center()
                    .justify_end()
                    .flex_1()
                    .gap(px(2.0))
                    .child(div().w_full().h(px(1.5)).rounded_md().bg(rgba(cap_col)))
                    .child(div().w_full().h(px(bar_h)).rounded_md().bg(rgb(bar_col))),
            );
            mirror_bars = mirror_bars
                .child(div().flex_1().h(px(mir_h)).rounded_md().bg(rgba(mir_col)));
        }

        div()
            .relative()
            .flex()
            .flex_col()
            .justify_between()
            .w_full()
            .h(px(height))
            .p(px(11.0))
            .bg(rgb(0x0E1318))
            .child(
                div()
                    .flex()
                    .flex_row()
                    .items_center()
                    .justify_between()
                    .gap(px(6.0))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(6.0))
                            .child(
                                div()
                                    .px(px(6.0))
                                    .py(px(1.0))
                                    .rounded_md()
                                    .bg(rgba(0xFFFFFF1C))
                                    .text_size(px(10.0))
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(0xF4F4F5))
                                    .child(asset.ext.to_ascii_uppercase()),
                            )
                            .child(
                                div()
                                    .text_size(px(10.0))
                                    .text_color(rgb(0xD4D4D8))
                                    .child("0:29 · 48 kHz / 24-bit"),
                            ),
                    )
                    .child(
                        div()
                            .id(toggle_id)
                            .flex()
                            .items_center()
                            .justify_center()
                            .w(px(24.0))
                            .h(px(24.0))
                            .rounded_xl()
                            .border_1()
                            .border_color(rgba(if playing { 0x6CB3A4CC } else { 0xFFFFFF33 }))
                            .bg(rgba(if playing { 0x2B5F56CC } else { 0x00000066 }))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.audio_playing = !this.audio_playing;
                                cx.stop_propagation();
                                cx.notify();
                            }))
                            .child(
                                svg()
                                    .path(if playing {
                                        "icons/pause.svg"
                                    } else {
                                        "icons/play.svg"
                                    })
                                    .size(px(11.0))
                                    .text_color(rgb(0xFFFFFF)),
                            ),
                    ),
            )
            .child(div().flex().flex_col().w_full().child(top_bars).child(mirror_bars))
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(4.0))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .text_size(px(9.0))
                            .text_color(rgb(0x71717A))
                            .child("60Hz")
                            .child("250Hz")
                            .child("1kHz")
                            .child("4kHz")
                            .child("16kHz"),
                    )
                    .child(
                        div()
                            .pt(px(4.0))
                            .border_t_1()
                            .border_color(rgba(0xFFFFFF18))
                            .text_size(px(9.5))
                            .text_color(rgb(0xD4D4D8))
                            .child("124 BPM · la mineur · Stéréo · 2.46 Mbps"),
                    ),
            )
            .into_any_element()
    }

    fn render_asset_preview(
        &self,
        asset: &LibraryAsset,
        p: &Palette,
        tall: bool,
        cx: &mut Context<Self>,
    ) -> AnyElement {
        let h = if tall { 224.0 } else { 176.0 };

        match asset.kind {
            AssetKind::Image | AssetKind::Raw => {
                if let Some(path) = asset.image_path {
                    div()
                        .w_full()
                        .h(px(h))
                        .overflow_hidden()
                        .bg(rgb(p.surface_alt))
                        .child(img(path).size_full().object_fit(ObjectFit::Cover))
                        .into_any_element()
                } else {
                    div().w_full().h(px(h)).bg(rgb(p.surface_alt)).into_any_element()
                }
            }
            AssetKind::Video => {
                let path = asset.image_path.unwrap_or("images/dusk_sea.jpg");
                div()
                    .relative()
                    .w_full()
                    .h(px(h))
                    .overflow_hidden()
                    .bg(rgb(0x11161C))
                    .child(img(path).size_full().object_fit(ObjectFit::Cover))
                    .child(
                        div()
                            .absolute()
                            .top(px(10.0))
                            .right(px(10.0))
                            .flex()
                            .items_center()
                            .justify_center()
                            .w(px(30.0))
                            .h(px(30.0))
                            .rounded_xl()
                            .border_1()
                            .border_color(rgba(0xFFFFFF44))
                            .bg(rgba(0x00000088))
                            .child(
                                svg()
                                    .path("icons/play.svg")
                                    .size(px(13.0))
                                    .text_color(rgb(0xFFFFFF)),
                            ),
                    )
                    .child(
                        div()
                            .absolute()
                            .bottom_0()
                            .left_0()
                            .right_0()
                            .flex()
                            .flex_col()
                            .gap(px(5.0))
                            .px(px(10.0))
                            .py(px(8.0))
                            .bg(rgba(0x000000AA))
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .justify_between()
                                    .text_size(px(10.5))
                                    .text_color(rgb(0xFFFFFF))
                                    .child("0:00 / 0:42")
                                    .child("4K"),
                            )
                            .child(
                                div()
                                    .w_full()
                                    .h(px(4.0))
                                    .rounded_md()
                                    .bg(rgba(0xFFFFFF40))
                                    .child(
                                        div()
                                            .w(px(if tall { 108.0 } else { 88.0 }))
                                            .h(px(4.0))
                                            .rounded_md()
                                            .bg(rgb(0xFFFFFF)),
                                    ),
                            ),
                    )
                    .into_any_element()
            }
            AssetKind::Audio => {
                let toggle_id = if tall {
                    "audio-play-inspector"
                } else {
                    "audio-play-card"
                };
                self.render_audio_deck(asset, h, toggle_id, cx)
            }
            AssetKind::Model3d => div()
                .flex()
                .flex_col()
                .justify_between()
                .w_full()
                .h(px(h))
                .p(px(13.0))
                .bg(rgb(0x18181B))
                .child(
                    div()
                        .text_size(px(10.5))
                        .text_color(rgb(0xA1A1AA))
                        .child("2 081 664 faces"),
                )
                .child(
                    div().flex().items_center().justify_center().flex_1().child(
                        img("icons/cube3d.svg")
                            .w(px(if tall { 148.0 } else { 122.0 }))
                            .h(px(if tall { 104.0 } else { 86.0 }))
                            .object_fit(ObjectFit::Contain),
                    ),
                )
                .child(
                    div()
                        .text_size(px(10.5))
                        .text_color(rgb(0xA1A1AA))
                        .child("GLB · PBR / Clay / Normals"),
                )
                .into_any_element(),
            AssetKind::Font => div()
                .flex()
                .flex_col()
                .justify_between()
                .w_full()
                .h(px(h))
                .p(px(14.0))
                .bg(rgb(if self.dark_mode { 0x1D2128 } else { 0xFCFCFA }))
                .child(
                    div()
                        .flex()
                        .items_center()
                        .justify_between()
                        .text_size(px(10.5))
                        .text_color(rgb(p.muted))
                        .child("WOFF2")
                        .child("200–800"),
                )
                .child(
                    div()
                        .flex()
                        .items_center()
                        .justify_center()
                        .flex_1()
                        .text_size(px(if tall { 56.0 } else { 46.0 }))
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.fg))
                        .child("Aa"),
                )
                .child(
                    div()
                        .flex()
                        .items_center()
                        .justify_center()
                        .gap(px(12.0))
                        .text_xs()
                        .text_color(rgb(p.muted))
                        .child("A")
                        .child("g")
                        .child("Q")
                        .child("8")
                        .child("&")
                        .child("?")
                        .child("r"),
                )
                .into_any_element(),
            AssetKind::Spreadsheet => {
                let mut rows = div().flex().flex_col().gap(px(4.0)).pt(px(4.0));
                for (cat, col, qty) in CSV_PREVIEW_ROWS {
                    rows = rows.child(
                        div()
                            .flex()
                            .flex_row()
                            .items_center()
                            .justify_between()
                            .gap(px(6.0))
                            .pt(px(2.0))
                            .border_t_1()
                            .border_color(rgb(p.border))
                            .text_size(px(10.0))
                            .child(
                                div()
                                    .w(px(74.0))
                                    .overflow_hidden()
                                    .text_color(rgb(p.fg))
                                    .child(*cat),
                            )
                            .child(
                                div()
                                    .flex_1()
                                    .min_w_0()
                                    .overflow_hidden()
                                    .text_color(rgb(p.muted))
                                    .child(*col),
                            )
                            .child(div().text_color(rgb(p.fg)).child(*qty)),
                    );
                }
                div()
                    .flex()
                    .flex_col()
                    .justify_between()
                    .w_full()
                    .h(px(h))
                    .p(px(11.0))
                    .bg(rgb(if self.dark_mode { 0x1D2128 } else { 0xFCFCFA }))
                    .child(
                        div()
                            .flex()
                            .flex_col()
                            .gap(px(4.0))
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .justify_between()
                                    .text_size(px(10.0))
                                    .text_color(rgb(p.muted))
                                    .child("D406")
                                    .child("=SUM(D2:D405)"),
                            )
                            .child(rows),
                    )
                    .child(
                        div()
                            .text_size(px(9.5))
                            .text_color(rgb(p.muted))
                            .child("CSV · 128k rows"),
                    )
                    .into_any_element()
            }
            AssetKind::Pdf => div()
                .flex()
                .flex_col()
                .justify_between()
                .w_full()
                .h(px(h))
                .p(px(14.0))
                .bg(rgb(p.paper_bg))
                .child(
                    div()
                        .text_size(px(10.5))
                        .text_color(rgb(p.muted))
                        .child("PDF · 3 / 7"),
                )
                .child(
                    div()
                        .flex()
                        .flex_col()
                        .gap(px(5.0))
                        .child(
                            div()
                                .text_xs()
                                .font_weight(FontWeight::SEMIBOLD)
                                .text_color(rgb(p.fg))
                                .child("Line Study"),
                        )
                        .child(
                            div()
                                .flex()
                                .flex_wrap()
                                .items_center()
                                .gap(px(3.0))
                                .text_size(px(11.0))
                                .text_color(rgb(p.muted))
                                .child("Notes on")
                                .child(
                                    div()
                                        .px(px(4.0))
                                        .rounded_md()
                                        .bg(rgb(p.selected_bg))
                                        .text_color(rgb(p.accent))
                                        .font_weight(FontWeight::MEDIUM)
                                        .child("contour"),
                                )
                                .child(
                                    "drawing: follow the edge slowly, let the line describe the form.",
                                ),
                        ),
                )
                .child(
                    div()
                        .text_size(px(10.0))
                        .text_color(rgb(p.muted))
                        .child("Full-text indexed"),
                )
                .into_any_element(),
            AssetKind::Markdown => div()
                .flex()
                .flex_col()
                .justify_between()
                .w_full()
                .h(px(h))
                .p(px(14.0))
                .bg(rgb(if self.dark_mode { 0x1D2128 } else { 0xFCFCFA }))
                .child(
                    div()
                        .flex()
                        .items_center()
                        .justify_between()
                        .text_size(px(10.5))
                        .text_color(rgb(p.muted))
                        .child("MD")
                        .child("3 versions"),
                )
                .child(
                    div()
                        .flex()
                        .flex_col()
                        .gap(px(4.0))
                        .text_xs()
                        .child(
                            div()
                                .font_weight(FontWeight::SEMIBOLD)
                                .text_color(rgb(p.fg))
                                .child("# idées"),
                        )
                        .child(
                            div()
                                .text_color(rgb(p.muted))
                                .child("- La sieste de Charbon"),
                        )
                        .child(
                            div()
                                .text_color(rgb(p.muted))
                                .child("- L’enseigne du bouquiniste"),
                        )
                        .child(div().text_color(rgb(p.muted)).child("- La mer en hiver")),
                )
                .child(
                    div()
                        .text_size(px(10.0))
                        .text_color(rgb(p.muted))
                        .child("Press E to edit"),
                )
                .into_any_element(),
            AssetKind::Ebook => div()
                .flex()
                .flex_col()
                .justify_between()
                .w_full()
                .h(px(h))
                .p(px(14.0))
                .bg(rgb(p.ebook_bg))
                .child(
                    div()
                        .flex()
                        .items_center()
                        .justify_between()
                        .text_size(px(10.0))
                        .text_color(rgb(p.muted))
                        .child("Floating World")
                        .child("26%"),
                )
                .child(
                    div()
                        .flex()
                        .flex_col()
                        .gap(px(4.0))
                        .child(
                            div()
                                .text_sm()
                                .font_weight(FontWeight::SEMIBOLD)
                                .text_color(rgb(p.fg))
                                .child("The Wave"),
                        )
                        .child(div().text_size(px(11.0)).text_color(rgb(p.muted)).child(
                            "Hokusai was about seventy when he began the series. Every sheet keeps the same mountain.",
                        )),
                )
                .child(
                    div()
                        .text_size(px(10.0))
                        .text_color(rgb(p.muted))
                        .child("EPUB · Serif / Sans"),
                )
                .into_any_element(),
            AssetKind::Web => div()
                .flex()
                .flex_col()
                .justify_between()
                .w_full()
                .h(px(h))
                .p(px(14.0))
                .bg(rgb(if self.dark_mode { 0x1B2026 } else { 0xF8F7F4 }))
                .child(
                    div()
                        .text_size(px(10.5))
                        .text_color(rgb(p.muted))
                        .child("halden.atelier"),
                )
                .child(
                    div()
                        .flex()
                        .flex_col()
                        .gap(px(4.0))
                        .child(
                            div()
                                .text_sm()
                                .font_weight(FontWeight::SEMIBOLD)
                                .text_color(rgb(p.fg))
                                .child("Halden, design studio — Oslo & Paris"),
                        )
                        .child(div().text_size(px(11.0)).text_color(rgb(p.muted)).child(
                            "Identités typographiques, catalogues de musée et objets numériques durables.",
                        )),
                )
                .child(
                    div()
                        .text_size(px(10.0))
                        .text_color(rgb(p.muted))
                        .child("Source URL preserved"),
                )
                .into_any_element(),
        }
    }

    fn render_library_view(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let hover_bg = p.hover_bg;
        let surface_alt = p.surface_alt;
        let items = self.filtered_assets();
        let filters: Vec<(FormatFilter, &str)> = vec![
            (FormatFilter::All, "ALL"),
            (FormatFilter::Jpg, "JPG"),
            (FormatFilter::Cr3, "CR3"),
            (FormatFilter::Psd, "PSD"),
            (FormatFilter::Mp4, "MP4"),
            (FormatFilter::Wav, "WAV"),
            (FormatFilter::Glb, "GLB"),
            (FormatFilter::Ttf, "TTF"),
            (FormatFilter::Csv, "CSV"),
            (FormatFilter::Pdf, "PDF"),
            (FormatFilter::Md, "MD"),
            (FormatFilter::Epub, "EPUB"),
            (FormatFilter::Post, "POST"),
        ];

        let mut filter_bar = div().flex().flex_wrap().items_center().gap(px(5.0));
        for (idx, (filter, label)) in filters.into_iter().enumerate() {
            let active = self.format_filter == filter;
            filter_bar = filter_bar.child(
                div()
                    .id(("fmt-filter", idx))
                    .px(px(9.0))
                    .py(px(4.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(if active { p.accent } else { p.border }))
                    .bg(rgb(if active { p.accent } else { p.card_bg }))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .text_size(px(11.0))
                    .font_weight(FontWeight::MEDIUM)
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.format_filter = filter;
                        cx.notify();
                    }))
                    .child(label),
            );
        }

        let sort_label = match (self.sort_mode, fr) {
            (SortMode::Recent, true) => "Récents",
            (SortMode::Recent, false) => "Recent",
            (SortMode::Rating, true) => "Note",
            (SortMode::Rating, false) => "Rating",
            (SortMode::Size, true) => "Taille",
            (SortMode::Size, false) => "Size",
            (SortMode::Name, true) => "Nom",
            (SortMode::Name, false) => "Name",
        };

        let content_area: AnyElement = match self.view_mode {
            ViewMode::Grid => {
                let mut grid = div().flex().flex_wrap().gap(px(14.0));
                for (idx, asset) in items.iter().enumerate() {
                    let asset_id = asset.id;
                    let selected = self.selected_asset_id == Some(asset_id);
                    let is_dup = !asset.trashed && self.is_duplicate(asset.sha256_tag);

                    let mut meta_row = div()
                        .flex()
                        .flex_row()
                        .flex_wrap()
                        .items_center()
                        .gap(px(5.0))
                        .text_size(px(11.0))
                        .text_color(rgb(p.muted))
                        .child(asset.ext.to_ascii_uppercase())
                        .child("·")
                        .child(format_size(asset.size_kb));
                    if let Some(dim) = asset.dimensions {
                        meta_row = meta_row.child("·").child(dim);
                    }
                    if is_dup {
                        meta_row = meta_row.child("·").child(
                            div()
                                .text_color(rgb(p.warn))
                                .font_weight(FontWeight::MEDIUM)
                                .child(if fr { "doublon" } else { "duplicate" }),
                        );
                    }

                    grid = grid.child(
                        div()
                            .id(("asset-card", idx))
                            .flex()
                            .flex_col()
                            .w(px(238.0))
                            .rounded_xl()
                            .overflow_hidden()
                            .border_1()
                            .border_color(rgb(if selected { p.accent } else { p.border }))
                            .bg(rgb(if selected { p.selected_bg } else { p.card_bg }))
                            .cursor_pointer()
                            .hover(move |s| s.border_color(rgb(surface_alt)))
                            .on_click(cx.listener(move |this, _, _, cx| {
                                this.selected_asset_id = Some(asset_id);
                                cx.notify();
                            }))
                            .child(self.render_asset_preview(asset, p, false, cx))
                            .child(
                                div()
                                    .flex()
                                    .flex_col()
                                    .gap(px(3.0))
                                    .p(px(11.0))
                                    .border_t_1()
                                    .border_color(rgb(p.border))
                                    .child(
                                        div()
                                            .flex()
                                            .flex_row()
                                            .items_center()
                                            .justify_between()
                                            .gap(px(6.0))
                                            .child(
                                                div()
                                                    .flex_1()
                                                    .min_w_0()
                                                    .overflow_hidden()
                                                    .text_size(px(12.5))
                                                    .font_weight(FontWeight::SEMIBOLD)
                                                    .text_color(rgb(p.fg))
                                                    .child(asset.name),
                                            )
                                            .child(
                                                div()
                                                    .flex_shrink_0()
                                                    .text_size(px(11.0))
                                                    .font_weight(FontWeight::MEDIUM)
                                                    .text_color(rgb(p.accent))
                                                    .child(format!("★ {}", asset.rating)),
                                            ),
                                    )
                                    .child(meta_row),
                            ),
                    );
                }
                grid.into_any_element()
            }
            ViewMode::List => {
                let mut rows = div().flex().flex_col().gap(px(6.0)).w_full();
                for (idx, asset) in items.iter().enumerate() {
                    let asset_id = asset.id;
                    let selected = self.selected_asset_id == Some(asset_id);
                    let is_dup = !asset.trashed && self.is_duplicate(asset.sha256_tag);
                    let folder_name = match asset.folder_idx {
                        Some(f_idx) => {
                            if fr {
                                FOLDERS[f_idx].0
                            } else {
                                FOLDERS[f_idx].1
                            }
                        }
                        None => {
                            if fr {
                                "Non trié"
                            } else {
                                "Unsorted"
                            }
                        }
                    };
                    let thumb: AnyElement = if let Some(path) = asset.image_path {
                        div()
                            .w(px(40.0))
                            .h(px(30.0))
                            .rounded_md()
                            .overflow_hidden()
                            .flex_shrink_0()
                            .child(img(path).size_full().object_fit(ObjectFit::Cover))
                            .into_any_element()
                    } else {
                        div()
                            .w(px(40.0))
                            .h(px(30.0))
                            .rounded_md()
                            .flex()
                            .items_center()
                            .justify_center()
                            .flex_shrink_0()
                            .bg(rgb(asset.kind.badge_color()))
                            .text_size(px(9.5))
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(0xFFFFFF))
                            .child(asset.kind.label())
                            .into_any_element()
                    };

                    rows = rows.child(
                        div()
                            .id(("asset-row", idx))
                            .flex()
                            .flex_row()
                            .items_center()
                            .justify_between()
                            .gap(px(12.0))
                            .w_full()
                            .px(px(12.0))
                            .py(px(8.0))
                            .rounded_lg()
                            .border_1()
                            .border_color(rgb(if selected { p.accent } else { p.border }))
                            .bg(rgb(if selected { p.selected_bg } else { p.card_bg }))
                            .cursor_pointer()
                            .hover(move |s| s.bg(rgb(surface_alt)))
                            .on_click(cx.listener(move |this, _, _, cx| {
                                this.selected_asset_id = Some(asset_id);
                                cx.notify();
                            }))
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .gap(px(10.0))
                                    .flex_1()
                                    .min_w_0()
                                    .child(thumb)
                                    .child(
                                        div()
                                            .text_sm()
                                            .font_weight(FontWeight::SEMIBOLD)
                                            .text_color(rgb(p.fg))
                                            .child(asset.name),
                                    )
                                    .child(if is_dup {
                                        div()
                                            .px(px(6.0))
                                            .py(px(1.0))
                                            .rounded_md()
                                            .bg(rgb(p.surface_alt))
                                            .text_xs()
                                            .text_color(rgb(p.warn))
                                            .child(if fr { "doublon" } else { "dup" })
                                            .into_any_element()
                                    } else {
                                        div().into_any_element()
                                    }),
                            )
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .gap(px(14.0))
                                    .flex_shrink_0()
                                    .text_xs()
                                    .text_color(rgb(p.muted))
                                    .child(folder_name)
                                    .child(format!("★ {}", asset.rating))
                                    .child(format_size(asset.size_kb)),
                            ),
                    );
                }
                rows.into_any_element()
            }
        };

        let grid_active = self.view_mode == ViewMode::Grid;
        let list_active = self.view_mode == ViewMode::List;
        let main_col = div()
            .id("library-scroll")
            .flex()
            .flex_col()
            .flex_1()
            .min_h_0()
            .w_full()
            .overflow_y_scroll()
            .px(px(22.0))
            .py(px(16.0))
            .gap(px(14.0))
            .child(
                div()
                    .flex()
                    .flex_wrap()
                    .items_center()
                    .justify_between()
                    .gap(px(8.0))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(4.0))
                            .text_xs()
                            .child(
                                div()
                                    .text_color(rgb(p.muted))
                                    .child(if fr {
                                        "Votre inspiration,"
                                    } else {
                                        "Your inspiration,"
                                    }),
                            )
                            .child(
                                div()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.fg))
                                    .child(if fr {
                                        "toujours en ordre"
                                    } else {
                                        "always in order"
                                    }),
                            ),
                    )
                    .child(div().text_xs().text_color(rgb(p.muted)).child(if fr {
                        "Local-first · Zéro-connaissance"
                    } else {
                        "Local-first · Zero-knowledge"
                    })),
            )
            .child(filter_bar)
            .child(
                div()
                    .flex()
                    .flex_wrap()
                    .items_center()
                    .justify_between()
                    .gap(px(12.0))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(10.0))
                            .child(
                                div()
                                    .text_xl()
                                    .font_weight(FontWeight::BOLD)
                                    .text_color(rgb(p.fg))
                                    .child(self.scope_title()),
                            )
                            .child(div().text_xs().text_color(rgb(p.muted)).child(format!(
                                "{} {}",
                                items.len(),
                                if fr { "éléments" } else { "items" }
                            ))),
                    )
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(8.0))
                            .child(
                                div()
                                    .id("sort-cycle")
                                    .px(px(11.0))
                                    .py(px(6.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .bg(rgb(p.card_bg))
                                    .text_xs()
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .hover(move |s| s.bg(rgb(hover_bg)))
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.sort_mode = match this.sort_mode {
                                            SortMode::Recent => SortMode::Rating,
                                            SortMode::Rating => SortMode::Size,
                                            SortMode::Size => SortMode::Name,
                                            SortMode::Name => SortMode::Recent,
                                        };
                                        cx.notify();
                                    }))
                                    .child(sort_label),
                            )
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .p(px(2.0))
                                    .gap(px(2.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .bg(rgb(p.card_bg))
                                    .child(
                                        div()
                                            .id("view-grid")
                                            .flex()
                                            .items_center()
                                            .justify_center()
                                            .p(px(5.0))
                                            .rounded_md()
                                            .bg(rgb(if grid_active {
                                                p.accent
                                            } else {
                                                p.card_bg
                                            }))
                                            .cursor_pointer()
                                            .on_click(cx.listener(|this, _, _, cx| {
                                                this.view_mode = ViewMode::Grid;
                                                cx.notify();
                                            }))
                                            .child(
                                                svg()
                                                    .path("icons/grid.svg")
                                                    .size(px(14.0))
                                                    .text_color(rgb(if grid_active {
                                                        p.accent_fg
                                                    } else {
                                                        p.muted
                                                    })),
                                            ),
                                    )
                                    .child(
                                        div()
                                            .id("view-list")
                                            .flex()
                                            .items_center()
                                            .justify_center()
                                            .p(px(5.0))
                                            .rounded_md()
                                            .bg(rgb(if list_active {
                                                p.accent
                                            } else {
                                                p.card_bg
                                            }))
                                            .cursor_pointer()
                                            .on_click(cx.listener(|this, _, _, cx| {
                                                this.view_mode = ViewMode::List;
                                                cx.notify();
                                            }))
                                            .child(
                                                svg()
                                                    .path("icons/list.svg")
                                                    .size(px(14.0))
                                                    .text_color(rgb(if list_active {
                                                        p.accent_fg
                                                    } else {
                                                        p.muted
                                                    })),
                                            ),
                                    ),
                            ),
                    ),
            )
            .child(if items.is_empty() {
                div()
                    .p(px(28.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.card_bg))
                    .text_sm()
                    .text_color(rgb(p.muted))
                    .child(if fr {
                        "Aucun fichier dans ce filtre."
                    } else {
                        "No items match this filter."
                    })
                    .into_any_element()
            } else {
                content_area
            });

        let main_wrapper = div()
            .flex()
            .flex_col()
            .flex_1()
            .min_w_0()
            .h_full()
            .overflow_hidden()
            .child(self.render_top_bar(p, cx))
            .child(main_col);

        let mut layout = div()
            .flex()
            .flex_row()
            .flex_1()
            .min_w_0()
            .h_full()
            .overflow_hidden()
            .child(main_wrapper);

        if let Some(sel_id) = self.selected_asset_id {
            if let Some(asset) = self.assets.iter().find(|a| a.id == sel_id).cloned() {
                layout = layout.child(self.render_inspector(p, &asset, cx));
            }
        }
        layout.into_any_element()
    }

    fn render_inspector(
        &self,
        p: &Palette,
        asset: &LibraryAsset,
        cx: &mut Context<Self>,
    ) -> AnyElement {
        let fr = self.is_fr;
        let hover_bg = p.hover_bg;
        let folder_name = match asset.folder_idx {
            Some(idx) => {
                if fr {
                    FOLDERS[idx].0
                } else {
                    FOLDERS[idx].1
                }
            }
            None => {
                if fr {
                    "Non trié"
                } else {
                    "Unsorted"
                }
            }
        };

        let mut rating_row = div().flex().items_center().gap(px(4.0));
        for star in 1u8..=5u8 {
            let filled = star <= asset.rating;
            let asset_id = asset.id;
            rating_row = rating_row.child(
                div()
                    .id(("rate-star", star as usize))
                    .px(px(7.0))
                    .py(px(3.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(if filled { p.accent } else { p.border }))
                    .bg(rgb(if filled { p.accent } else { p.surface_alt }))
                    .text_color(rgb(if filled { p.accent_fg } else { p.muted }))
                    .text_xs()
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        if let Some(target) = this.assets.iter_mut().find(|a| a.id == asset_id) {
                            target.rating = star;
                        }
                        cx.notify();
                    }))
                    .child(format!("{star}★")),
            );
        }

        let asset_id = asset.id;
        let mut folder_btns = div().flex().flex_wrap().gap(px(6.0)).child(
            div()
                .id("move-unsorted")
                .px(px(8.0))
                .py(px(3.0))
                .rounded_md()
                .border_1()
                .border_color(rgb(if asset.folder_idx.is_none() {
                    p.accent
                } else {
                    p.border
                }))
                .bg(rgb(if asset.folder_idx.is_none() {
                    p.accent
                } else {
                    p.surface_alt
                }))
                .text_color(rgb(if asset.folder_idx.is_none() {
                    p.accent_fg
                } else {
                    p.muted
                }))
                .text_xs()
                .cursor_pointer()
                .on_click(cx.listener(move |this, _, _, cx| {
                    if let Some(target) = this.assets.iter_mut().find(|a| a.id == asset_id) {
                        target.folder_idx = None;
                    }
                    cx.notify();
                }))
                .child(if fr { "Non trié" } else { "Unsorted" }),
        );
        for (idx, (fr_name, en_name)) in FOLDERS.iter().enumerate() {
            let active = asset.folder_idx == Some(idx);
            let label = if fr { *fr_name } else { *en_name };
            folder_btns = folder_btns.child(
                div()
                    .id(("move-folder", idx))
                    .px(px(8.0))
                    .py(px(3.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(if active { p.accent } else { p.border }))
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .text_xs()
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        if let Some(target) = this.assets.iter_mut().find(|a| a.id == asset_id) {
                            target.folder_idx = Some(idx);
                        }
                        cx.notify();
                    }))
                    .child(label),
            );
        }

        let mut tags_row = div().flex().flex_wrap().gap(px(6.0));
        for tag in asset.tags {
            tags_row = tags_row.child(
                div()
                    .px(px(8.0))
                    .py(px(2.0))
                    .rounded_md()
                    .bg(rgb(p.surface_alt))
                    .text_xs()
                    .text_color(rgb(p.fg))
                    .child(format!("#{tag}")),
            );
        }

        let mut meta_col = div()
            .flex()
            .flex_col()
            .gap(px(4.0))
            .text_xs()
            .text_color(rgb(p.muted))
            .child(format!("Format: {} ({})", asset.kind.label(), asset.ext))
            .child(format!(
                "{}: {}",
                if fr { "Taille" } else { "Size" },
                format_size(asset.size_kb)
            ))
            .child(format!(
                "{}: {}",
                if fr { "Dossier" } else { "Folder" },
                folder_name
            ))
            .child(asset.meta);
        if let Some(exif) = asset.exif {
            meta_col = meta_col.child(exif);
        }

        let trashed = asset.trashed;
        let mut inner = div()
            .id("inspector-scroll")
            .flex()
            .flex_col()
            .flex_1()
            .min_h_0()
            .w_full()
            .overflow_y_scroll()
            .p(px(16.0))
            .gap(px(14.0))
            .child(
                div()
                    .flex()
                    .items_center()
                    .justify_between()
                    .child(
                        div()
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.muted))
                            .child(if fr { "INSPECTEUR" } else { "INSPECTOR" }),
                    )
                    .child(
                        div()
                            .id("close-inspector")
                            .px(px(8.0))
                            .py(px(2.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(p.border))
                            .text_xs()
                            .text_color(rgb(p.muted))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.selected_asset_id = None;
                                cx.notify();
                            }))
                            .child("×"),
                    ),
            )
            .child(
                div()
                    .w_full()
                    .rounded_xl()
                    .overflow_hidden()
                    .border_1()
                    .border_color(rgb(p.border))
                    .child(self.render_asset_preview(asset, p, true, cx)),
            )
            .child(
                div()
                    .w_full()
                    .text_base()
                    .font_weight(FontWeight::BOLD)
                    .text_color(rgb(p.fg))
                    .child(asset.name),
            )
            .child(meta_col)
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(6.0))
                    .child(
                        div()
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.muted))
                            .child(if fr { "NOTE" } else { "RATING" }),
                    )
                    .child(rating_row),
            )
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(6.0))
                    .child(
                        div()
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.muted))
                            .child(if fr { "DOSSIER" } else { "FOLDER" }),
                    )
                    .child(folder_btns),
            )
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(6.0))
                    .child(
                        div()
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.muted))
                            .child("TAGS"),
                    )
                    .child(tags_row),
            )
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(6.0))
                    .child(
                        div()
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.muted))
                            .child("NOTES"),
                    )
                    .child(
                        div()
                            .p(px(10.0))
                            .rounded_lg()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(rgb(p.card_bg))
                            .text_xs()
                            .text_color(rgb(p.fg))
                            .child(asset.notes),
                    ),
            );

        if asset.kind.supports_palette() && !asset.palette.is_empty() {
            let mut swatches = div().flex().items_center().gap(px(8.0));
            for hex in asset.palette {
                swatches = swatches.child(
                    div()
                        .flex()
                        .flex_col()
                        .items_center()
                        .gap(px(2.0))
                        .child(
                            div()
                                .w(px(36.0))
                                .h(px(24.0))
                                .rounded_md()
                                .bg(rgb(*hex))
                                .border_1()
                                .border_color(rgb(p.border)),
                        )
                        .child(
                            div()
                                .text_xs()
                                .text_color(rgb(p.muted))
                                .child(format!("#{hex:06X}")),
                        ),
                );
            }
            inner = inner.child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(6.0))
                    .child(
                        div()
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.muted))
                            .child("PALETTE"),
                    )
                    .child(swatches),
            );
        }

        inner = inner.child(
            div()
                .id("toggle-trash")
                .mt_auto()
                .flex()
                .justify_center()
                .py(px(8.0))
                .rounded_lg()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(p.card_bg))
                .text_xs()
                .font_weight(FontWeight::MEDIUM)
                .text_color(rgb(if trashed { p.accent } else { p.warn }))
                .cursor_pointer()
                .hover(move |s| s.bg(rgb(hover_bg)))
                .on_click(cx.listener(move |this, _, _, cx| {
                    if let Some(target) = this.assets.iter_mut().find(|a| a.id == asset_id) {
                        target.trashed = !target.trashed;
                    }
                    cx.notify();
                }))
                .child(if trashed {
                    if fr {
                        "Restaurer"
                    } else {
                        "Restore from Trash"
                    }
                } else if fr {
                    "Mettre à la corbeille"
                } else {
                    "Move to Trash"
                }),
        );

        div()
            .flex()
            .flex_col()
            .w(px(308.0))
            .flex_shrink_0()
            .h_full()
            .overflow_hidden()
            .bg(rgb(p.sidebar_bg))
            .border_l_1()
            .border_color(rgb(p.border))
            .child(inner)
            .into_any_element()
    }

    fn render_stats_view(&self, p: &Palette) -> AnyElement {
        let fr = self.is_fr;
        let active: Vec<&LibraryAsset> = self.assets.iter().filter(|a| !a.trashed).collect();
        let total_kb: u64 = active.iter().map(|a| a.size_kb).sum();
        let avg_rating = if active.is_empty() {
            0.0
        } else {
            active.iter().map(|a| f64::from(a.rating)).sum::<f64>() / (active.len() as f64)
        };
        let dups = self.duplicate_count();
        let trashed = self.assets.iter().filter(|a| a.trashed).count();

        let kpis = vec![
            (
                if fr {
                    "Fichiers actifs"
                } else {
                    "Active files"
                },
                active.len().to_string(),
            ),
            (
                if fr { "Volume total" } else { "Total size" },
                format_size(total_kb),
            ),
            (
                if fr { "Note moyenne" } else { "Average rating" },
                format!("{avg_rating:.1} / 5"),
            ),
            (if fr { "Doublons" } else { "Duplicates" }, dups.to_string()),
            (if fr { "Corbeille" } else { "Trash" }, trashed.to_string()),
        ];

        let mut kpi_row = div().flex().flex_wrap().gap(px(12.0));
        for (label, value) in kpis {
            kpi_row = kpi_row.child(
                div()
                    .flex()
                    .flex_col()
                    .w(px(176.0))
                    .p(px(16.0))
                    .gap(px(4.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.card_bg))
                    .child(div().text_xs().text_color(rgb(p.muted)).child(label))
                    .child(
                        div()
                            .text_xl()
                            .font_weight(FontWeight::BOLD)
                            .text_color(rgb(p.fg))
                            .child(value),
                    ),
            );
        }

        let kinds = [
            AssetKind::Image,
            AssetKind::Raw,
            AssetKind::Video,
            AssetKind::Audio,
            AssetKind::Model3d,
            AssetKind::Font,
            AssetKind::Spreadsheet,
            AssetKind::Pdf,
            AssetKind::Markdown,
            AssetKind::Ebook,
            AssetKind::Web,
        ];
        let mut format_rows = div().flex().flex_col().gap(px(8.0));
        for kind in kinds {
            let count = active.iter().filter(|a| a.kind == kind).count();
            if count == 0 {
                continue;
            }
            let bar_w = ((count as f32) / (active.len().max(1) as f32)) * 280.0;
            format_rows = format_rows.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(12.0))
                    .child(
                        div()
                            .w(px(64.0))
                            .text_xs()
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(rgb(p.fg))
                            .child(kind.label()),
                    )
                    .child(
                        div()
                            .w(px(280.0))
                            .h(px(10.0))
                            .rounded_md()
                            .bg(rgb(p.surface_alt))
                            .child(
                                div()
                                    .w(px(bar_w.max(10.0)))
                                    .h(px(10.0))
                                    .rounded_md()
                                    .bg(rgb(kind.badge_color())),
                            ),
                    )
                    .child(
                        div()
                            .text_xs()
                            .text_color(rgb(p.muted))
                            .child(count.to_string()),
                    ),
            );
        }

        div()
            .id("stats-scroll")
            .flex()
            .flex_col()
            .flex_1()
            .min_w_0()
            .h_full()
            .overflow_y_scroll()
            .p(px(26.0))
            .gap(px(18.0))
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(4.0))
                    .child(
                        div()
                            .text_2xl()
                            .font_weight(FontWeight::BOLD)
                            .text_color(rgb(p.fg))
                            .child(if fr { "Statistiques" } else { "Statistics" }),
                    )
                    .child(div().text_sm().text_color(rgb(p.muted)).child(if fr {
                        "Vue d’ensemble et répartition de tous vos fichiers locaux."
                    } else {
                        "Live overview and distribution across your local library."
                    })),
            )
            .child(kpi_row)
            .child(
                div()
                    .flex()
                    .flex_col()
                    .p(px(18.0))
                    .gap(px(12.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.card_bg))
                    .child(
                        div()
                            .text_sm()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.fg))
                            .child(if fr {
                                "Répartition par format"
                            } else {
                                "Breakdown by format"
                            }),
                    )
                    .child(format_rows),
            )
            .into_any_element()
    }

    fn render_help_view(&self, p: &Palette) -> AnyElement {
        let fr = self.is_fr;
        let sections: Vec<(&str, &str)> = if fr {
            vec![
                (
                    "Bibliothèque & recherche structurée",
                    "Parcourez vos 15 fichiers intégrés par portée, dossier ou dossier intelligent. Cliquez sur la barre de recherche pour filtrer avec rating:>=4, size:<5mb, -tag:brouillon, bpm:>110 ou ocr:paris.",
                ),
                (
                    "Inspecteur, aperçus & notes étoilées",
                    "Cliquez sur une carte pour ouvrir l’Inspecteur à droite : photo HD, spectre audio interactif, vidéo 4K, wireframe 3D, spécimen de police, CSV, PDF, Markdown, EPUB et web.",
                ),
                (
                    "Statistiques",
                    "Consultez instantanément le nombre de fichiers actifs, le volume total, la note moyenne, les doublons détectés et la répartition par format.",
                ),
                (
                    "Coffre chiffré & SQLCipher",
                    "Dans Réglages → Coffre, exécutez l’auto-test natif combinant Argon2id, le schéma hybride X25519 + ML-KEM-1024, AES-256-GCM et une base SQLCipher WAL.",
                ),
                (
                    "Application native sans terminal",
                    "Compilée avec windows_subsystem = \"windows\" et toutes les images embarquées : optimal-acuity.exe se lance directement sans ouvrir de fenêtre console.",
                ),
            ]
        } else {
            vec![
                (
                    "Library & Structured Search",
                    "Browse all 15 bundled assets by scope, folder, or smart folder. Click the search bar to filter with rating:>=4, size:<5mb, -tag:brouillon, bpm:>110, or ocr:paris.",
                ),
                (
                    "Inspector, Rich Previews & Ratings",
                    "Click any card to open the right-side Inspector with HD photos, interactive audio spectrum, 4K video frame, 3D wireframe, font specimen, CSV, PDF, Markdown, EPUB, and web previews.",
                ),
                (
                    "Statistics",
                    "Track active file count, combined size, average rating, duplicate groups, and format distribution updated live from your library.",
                ),
                (
                    "Encrypted Vault & SQLCipher",
                    "Open Settings → Vault to run the live native self-test exercising Argon2id, hybrid X25519 + ML-KEM-1024 key derivation, AES-256-GCM sealing, and SQLCipher WAL storage.",
                ),
                (
                    "GUI Executable (No Console)",
                    "Built with windows_subsystem = \"windows\" and embedded photo/SVG assets so optimal-acuity.exe launches directly without opening a shell window.",
                ),
            ]
        };

        let mut list = div().flex().flex_col().gap(px(12.0));
        for (title, body) in sections {
            list = list.child(
                div()
                    .flex()
                    .flex_col()
                    .p(px(18.0))
                    .gap(px(6.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.card_bg))
                    .child(
                        div()
                            .text_sm()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.fg))
                            .child(title),
                    )
                    .child(div().text_sm().text_color(rgb(p.muted)).child(body)),
            );
        }

        div()
            .id("help-scroll")
            .flex()
            .flex_col()
            .flex_1()
            .min_w_0()
            .h_full()
            .overflow_y_scroll()
            .p(px(26.0))
            .gap(px(16.0))
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(4.0))
                    .child(
                        div()
                            .text_2xl()
                            .font_weight(FontWeight::BOLD)
                            .text_color(rgb(p.fg))
                            .child(if fr {
                                "Aide & guide d’utilisation"
                            } else {
                                "Help & User Guide"
                            }),
                    )
                    .child(div().text_sm().text_color(rgb(p.muted)).child(if fr {
                        "Documentation complète de chaque section d’optimal acuity."
                    } else {
                        "Overview of every feature available inside optimal acuity."
                    })),
            )
            .child(list)
            .into_any_element()
    }

    fn render_settings_view(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let tabs: Vec<(SettingsTab, &str)> = vec![
            (SettingsTab::General, if fr { "Général" } else { "General" }),
            (SettingsTab::AiMcp, "AI & MCP"),
            (SettingsTab::Plugins, "Plugins"),
            (SettingsTab::Vault, if fr { "Coffre" } else { "Vault" }),
            (SettingsTab::Build, "Rust & Build"),
        ];

        let mut tab_bar = div().flex().flex_wrap().gap(px(6.0));
        for (idx, (tab, label)) in tabs.into_iter().enumerate() {
            let active = self.settings_tab == tab;
            tab_bar = tab_bar.child(
                div()
                    .id(("settings-tab", idx))
                    .px(px(12.0))
                    .py(px(6.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(if active { p.accent } else { p.border }))
                    .bg(rgb(if active { p.accent } else { p.card_bg }))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .text_xs()
                    .font_weight(FontWeight::MEDIUM)
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.settings_tab = tab;
                        cx.notify();
                    }))
                    .child(label),
            );
        }

        let body: AnyElement = match self.settings_tab {
            SettingsTab::General => div()
                .flex()
                .flex_col()
                .p(px(18.0))
                .gap(px(12.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(p.card_bg))
                .child(
                    div()
                        .text_sm()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.fg))
                        .child(if fr {
                            "Préférences d’affichage"
                        } else {
                            "Display preferences"
                        }),
                )
                .child(
                    div()
                        .flex()
                        .items_center()
                        .gap(px(10.0))
                        .child(
                            div()
                                .id("settings-save")
                                .px(px(14.0))
                                .py(px(7.0))
                                .rounded_lg()
                                .bg(rgb(p.accent))
                                .text_color(rgb(p.accent_fg))
                                .text_xs()
                                .font_weight(FontWeight::SEMIBOLD)
                                .cursor_pointer()
                                .on_click(cx.listener(|this, _, _, cx| {
                                    this.settings_saved_note = true;
                                    cx.notify();
                                }))
                                .child(if fr {
                                    "Enregistrer les réglages"
                                } else {
                                    "Save settings"
                                }),
                        )
                        .child(if self.settings_saved_note {
                            div()
                                .text_xs()
                                .text_color(rgb(p.accent_soft))
                                .child(if fr { "Enregistré." } else { "Saved." })
                                .into_any_element()
                        } else {
                            div().into_any_element()
                        }),
                )
                .into_any_element(),
            SettingsTab::AiMcp => div()
                .flex()
                .flex_col()
                .p(px(18.0))
                .gap(px(12.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(p.card_bg))
                .child(
                    div()
                        .text_sm()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.fg))
                        .child(if fr {
                            "Recherche IA locale & MCP"
                        } else {
                            "On-device AI search & MCP"
                        }),
                )
                .child(
                    div()
                        .id("toggle-local-ai")
                        .w(px(220.0))
                        .px(px(12.0))
                        .py(px(7.0))
                        .rounded_md()
                        .border_1()
                        .border_color(rgb(p.border))
                        .bg(rgb(p.surface_alt))
                        .text_xs()
                        .text_color(rgb(p.fg))
                        .cursor_pointer()
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.local_ai_enabled = !this.local_ai_enabled;
                            cx.notify();
                        }))
                        .child(if self.local_ai_enabled {
                            if fr {
                                "IA locale : Activée"
                            } else {
                                "Local AI: Enabled"
                            }
                        } else if fr {
                            "IA locale : Désactivée"
                        } else {
                            "Local AI: Disabled"
                        }),
                )
                .into_any_element(),
            SettingsTab::Plugins => div()
                .flex()
                .flex_col()
                .p(px(18.0))
                .gap(px(8.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(p.card_bg))
                .child(
                    div()
                        .text_sm()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.fg))
                        .child(if fr {
                            "Plugins isolés (sandbox)"
                        } else {
                            "Sandboxed Plugins"
                        }),
                )
                .child(div().text_xs().text_color(rgb(p.muted)).child(if fr {
                    "Accès limité aux fichiers assignés, réseau bloqué par défaut et mémoire plafonnée."
                } else {
                    "Assigned-files-only access, network blocked by default, and enforced memory limits."
                }))
                .into_any_element(),
            SettingsTab::Vault => div()
                .flex()
                .flex_col()
                .p(px(18.0))
                .gap(px(12.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(p.card_bg))
                .child(
                    div()
                        .text_sm()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.fg))
                        .child(if fr {
                            "Coffre chiffré zéro-connaissance"
                        } else {
                            "Zero-Knowledge Encrypted Vault"
                        }),
                )
                .child(div().text_xs().text_color(rgb(p.muted)).child(
                    "Argon2id · Hybrid X25519 + ML-KEM-1024 · AES-256-GCM · SQLCipher WAL",
                ))
                .child(
                    div()
                        .id("run-vault-test")
                        .w(px(230.0))
                        .flex()
                        .justify_center()
                        .px(px(14.0))
                        .py(px(8.0))
                        .rounded_lg()
                        .bg(rgb(p.accent))
                        .text_color(rgb(p.accent_fg))
                        .text_xs()
                        .font_weight(FontWeight::SEMIBOLD)
                        .cursor_pointer()
                        .on_click(cx.listener(|this, _, _, cx| {
                            match run_vault_self_test() {
                                Ok(msg) => {
                                    this.vault_status = Some(msg);
                                    this.vault_error = None;
                                }
                                Err(err) => {
                                    this.vault_status = None;
                                    this.vault_error = Some(err);
                                }
                            }
                            cx.notify();
                        }))
                        .child(if fr {
                            "Lancer l’auto-test du coffre"
                        } else {
                            "Run Vault Self-Test"
                        }),
                )
                .child(if let Some(msg) = &self.vault_status {
                    div()
                        .text_xs()
                        .text_color(rgb(p.accent))
                        .child(msg.clone())
                        .into_any_element()
                } else if let Some(err) = &self.vault_error {
                    div()
                        .text_xs()
                        .text_color(rgb(p.warn))
                        .child(err.clone())
                        .into_any_element()
                } else {
                    div().into_any_element()
                })
                .into_any_element(),
            SettingsTab::Build => div()
                .flex()
                .flex_col()
                .p(px(18.0))
                .gap(px(8.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(p.card_bg))
                .child(
                    div()
                        .text_sm()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.fg))
                        .child("optimal-acuity · v0.1.0"),
                )
                .child(div().text_xs().text_color(rgb(p.muted)).child(format!(
                    "OS: {} · Arch: {} · Renderer: GPUI 0.2 · GUI subsystem",
                    std::env::consts::OS,
                    std::env::consts::ARCH
                )))
                .child(div().text_xs().text_color(rgb(p.muted)).child(if fr {
                    "Médias et icônes SVG embarqués dans l’exécutable, lancement sans fenêtre console."
                } else {
                    "Embedded photos & SVG icons, launches directly with no console shell window."
                }))
                .into_any_element(),
        };

        div()
            .id("settings-scroll")
            .flex()
            .flex_col()
            .flex_1()
            .min_w_0()
            .h_full()
            .overflow_y_scroll()
            .p(px(26.0))
            .gap(px(16.0))
            .child(
                div()
                    .text_2xl()
                    .font_weight(FontWeight::BOLD)
                    .text_color(rgb(p.fg))
                    .child(if fr { "Réglages" } else { "Settings" }),
            )
            .child(tab_bar)
            .child(body)
            .into_any_element()
    }
}

impl Render for SootyApp {
    fn render(&mut self, _window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let p = self.palette();
        let content = match self.nav {
            NavSection::Library => self.render_library_view(&p, cx),
            NavSection::Stats => self.render_stats_view(&p),
            NavSection::Help => self.render_help_view(&p),
            NavSection::Settings => self.render_settings_view(&p, cx),
        };

        div()
            .track_focus(&self.focus_handle)
            .on_key_down(cx.listener(|this, event: &KeyDownEvent, _window, cx| {
                this.handle_key_down(event, cx);
            }))
            .flex()
            .flex_row()
            .size_full()
            .overflow_hidden()
            .bg(rgb(p.bg))
            .text_color(rgb(p.fg))
            .child(self.render_sidebar(&p, cx))
            .child(content)
    }
}

fn main() {
    let _ = tracing_subscriber::fmt::try_init();
    Application::new()
        .with_assets(EmbeddedAssets)
        .run(|cx: &mut App| {
            let bounds = Bounds::centered(None, size(px(1360.0), px(840.0)), cx);
            let options = WindowOptions {
                window_bounds: Some(WindowBounds::Windowed(bounds)),
                window_min_size: Some(size(px(900.0), px(560.0))),
                titlebar: Some(TitlebarOptions {
                    title: Some(SharedString::from("optimal acuity")),
                    ..Default::default()
                }),
                focus: true,
                show: true,
                ..Default::default()
            };
            cx.open_window(options, |_window, cx| cx.new(SootyApp::new))
                .expect("Failed to open optimal acuity window");
            cx.activate(true);
            tracing::info!("optimal acuity UI initialized (1360x840)");
        });
}
