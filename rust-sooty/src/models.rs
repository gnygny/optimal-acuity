use crate::themes::{get_theme, rgb_distance, tint_hex};

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum NavSection {
    Library,
    Stats,
    Help,
    Settings,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum ScopeFilter {
    All,
    Unsorted,
    Recent,
    Duplicates,
    Trash,
    Folder(usize),
    Smart(usize),
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum FormatFilter {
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
pub enum ViewLayout {
    Masonry,
    Grid,
    Contact,
    Timeline,
    Table,
}

impl ViewLayout {
    pub fn as_id(self) -> &'static str {
        match self {
            Self::Masonry => "masonry",
            Self::Grid => "grid",
            Self::Contact => "contact",
            Self::Timeline => "timeline",
            Self::Table => "table",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "masonry" => Self::Masonry,
            "contact" => Self::Contact,
            "timeline" => Self::Timeline,
            "table" => Self::Table,
            _ => Self::Grid,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum MasonryStyle {
    Editorial,
    Justified,
    Compact,
    Gallery,
    Polaroid,
    Ribbon,
    Spotlight,
    Staggered,
    Minimal,
    Mosaic,
}

impl MasonryStyle {
    pub const ALL: [Self; 10] = [
        Self::Editorial,
        Self::Justified,
        Self::Compact,
        Self::Gallery,
        Self::Polaroid,
        Self::Ribbon,
        Self::Spotlight,
        Self::Staggered,
        Self::Minimal,
        Self::Mosaic,
    ];

    pub fn as_id(self) -> &'static str {
        match self {
            Self::Editorial => "editorial",
            Self::Justified => "justified",
            Self::Compact => "compact",
            Self::Gallery => "gallery",
            Self::Polaroid => "polaroid",
            Self::Ribbon => "ribbon",
            Self::Spotlight => "spotlight",
            Self::Staggered => "staggered",
            Self::Minimal => "minimal",
            Self::Mosaic => "mosaic",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "justified" => Self::Justified,
            "compact" => Self::Compact,
            "gallery" => Self::Gallery,
            "polaroid" => Self::Polaroid,
            "ribbon" => Self::Ribbon,
            "spotlight" => Self::Spotlight,
            "staggered" => Self::Staggered,
            "minimal" => Self::Minimal,
            "mosaic" => Self::Mosaic,
            _ => Self::Editorial,
        }
    }

    pub fn label(self, fr: bool) -> &'static str {
        match (self, fr) {
            (Self::Editorial, true) => "Éditorial",
            (Self::Editorial, false) => "Editorial",
            (Self::Justified, true) => "Flex Justifié",
            (Self::Justified, false) => "Justified Flex",
            (Self::Compact, true) => "Mur Compact",
            (Self::Compact, false) => "Compact Wall",
            (Self::Gallery, true) => "Cadre Galerie",
            (Self::Gallery, false) => "Gallery Frame",
            (Self::Polaroid, true) => "Pile Polaroid",
            (Self::Polaroid, false) => "Polaroid Stack",
            (Self::Ribbon, true) => "Ruban Large",
            (Self::Ribbon, false) => "Wide Ribbon",
            (Self::Spotlight, true) => "Mise en Avant",
            (Self::Spotlight, false) => "Spotlight Hero",
            (Self::Staggered, true) => "Vague Décalée",
            (Self::Staggered, false) => "Staggered Wave",
            (Self::Minimal, true) => "Sans Bordure",
            (Self::Minimal, false) => "Borderless",
            (Self::Mosaic, true) => "Mosaïque Mix",
            (Self::Mosaic, false) => "Mosaic Mix",
        }
    }

    pub fn gap(self) -> f32 {
        match self {
            Self::Editorial => 16.0,
            Self::Justified => 10.0,
            Self::Compact => 6.0,
            Self::Gallery => 22.0,
            Self::Polaroid => 18.0,
            Self::Ribbon => 12.0,
            Self::Spotlight => 14.0,
            Self::Staggered => 16.0,
            Self::Minimal => 4.0,
            Self::Mosaic => 10.0,
        }
    }

    pub fn card_pad(self) -> f32 {
        match self {
            Self::Gallery => 10.0,
            Self::Polaroid => 8.0,
            _ => 0.0,
        }
    }

    pub fn width_for(self, base_w: f32, idx: usize) -> f32 {
        let mult = match self {
            Self::Editorial => [1.14, 0.94, 1.0, 1.24, 0.92][idx % 5],
            Self::Justified => [1.22, 0.88, 1.06, 1.32, 0.96][idx % 5],
            Self::Compact => 0.78,
            Self::Gallery => 1.12,
            Self::Polaroid => 0.96,
            Self::Ribbon => {
                if idx.is_multiple_of(3) {
                    1.65
                } else {
                    1.28
                }
            }
            Self::Spotlight => {
                if idx == 0 {
                    1.92
                } else {
                    0.96
                }
            }
            Self::Staggered => 0.98,
            Self::Minimal => 0.92,
            Self::Mosaic => [1.46, 0.82, 0.98, 0.86, 1.38, 0.94][idx % 6],
        };
        (base_w * mult).max(156.0)
    }

    pub fn height_for(self, base_h: f32, idx: usize) -> f32 {
        match self {
            Self::Ribbon => (base_h * 0.68).max(110.0),
            Self::Spotlight if idx == 0 => base_h * 1.28,
            Self::Mosaic => base_h * [0.95, 1.28, 1.02, 1.2, 0.88, 1.05][idx % 6],
            Self::Compact => base_h * 0.82,
            _ => base_h,
        }
    }

    pub fn preview_bars(self) -> &'static [(f32, f32)] {
        match self {
            Self::Editorial => &[
                (28.0, 18.0),
                (28.0, 12.0),
                (28.0, 16.0),
                (44.0, 12.0),
                (44.0, 14.0),
            ],
            Self::Justified => &[
                (36.0, 14.0),
                (24.0, 14.0),
                (26.0, 14.0),
                (50.0, 14.0),
                (38.0, 14.0),
            ],
            Self::Compact => &[
                (20.0, 14.0),
                (20.0, 10.0),
                (20.0, 14.0),
                (20.0, 12.0),
                (20.0, 12.0),
                (20.0, 12.0),
                (20.0, 12.0),
                (20.0, 12.0),
            ],
            Self::Gallery => &[(42.0, 15.0), (42.0, 15.0), (42.0, 15.0), (42.0, 15.0)],
            Self::Polaroid => &[
                (27.0, 17.0),
                (27.0, 17.0),
                (27.0, 17.0),
                (27.0, 13.0),
                (27.0, 13.0),
            ],
            Self::Ribbon => &[
                (44.0, 11.0),
                (44.0, 11.0),
                (92.0, 10.0),
                (44.0, 10.0),
                (44.0, 10.0),
            ],
            Self::Spotlight => &[
                (58.0, 18.0),
                (32.0, 18.0),
                (28.0, 12.0),
                (28.0, 12.0),
                (28.0, 12.0),
            ],
            Self::Staggered => &[
                (28.0, 16.0),
                (28.0, 12.0),
                (28.0, 16.0),
                (28.0, 12.0),
                (28.0, 16.0),
                (28.0, 12.0),
            ],
            Self::Minimal => &[
                (29.0, 15.0),
                (29.0, 15.0),
                (29.0, 15.0),
                (46.0, 15.0),
                (46.0, 15.0),
            ],
            Self::Mosaic => &[
                (48.0, 14.0),
                (20.0, 14.0),
                (18.0, 14.0),
                (22.0, 14.0),
                (44.0, 14.0),
                (20.0, 14.0),
            ],
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum TileSize {
    Compact,
    Normal,
    Large,
}

impl TileSize {
    pub fn as_id(self) -> &'static str {
        match self {
            Self::Compact => "compact",
            Self::Normal => "normal",
            Self::Large => "large",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "compact" => Self::Compact,
            "large" => Self::Large,
            _ => Self::Normal,
        }
    }

    pub fn card_width(self) -> f32 {
        match self {
            Self::Compact => 196.0,
            Self::Normal => 238.0,
            Self::Large => 292.0,
        }
    }

    pub fn base_height(self) -> f32 {
        match self {
            Self::Compact => 142.0,
            Self::Normal => 176.0,
            Self::Large => 214.0,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum CardAspect {
    Auto,
    FourThree,
    Square,
    SixteenTen,
}

impl CardAspect {
    pub fn as_id(self) -> &'static str {
        match self {
            Self::Auto => "auto",
            Self::FourThree => "4:3",
            Self::Square => "1:1",
            Self::SixteenTen => "16:10",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "4:3" => Self::FourThree,
            "1:1" => Self::Square,
            "16:10" => Self::SixteenTen,
            _ => Self::Auto,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum SortMode {
    Recent,
    Rating,
    Size,
    Name,
    Color,
}

impl SortMode {
    pub fn as_id(self) -> &'static str {
        match self {
            Self::Recent => "recent",
            Self::Rating => "rating",
            Self::Size => "size",
            Self::Name => "name",
            Self::Color => "color",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "rating" => Self::Rating,
            "size" => Self::Size,
            "name" => Self::Name,
            "color" => Self::Color,
            _ => Self::Recent,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum SettingsTab {
    General,
    AiMcp,
    Plugins,
    Vault,
    Build,
}

impl SettingsTab {
    pub fn as_id(self) -> &'static str {
        match self {
            Self::General => "general",
            Self::AiMcp => "ai_mcp",
            Self::Plugins => "plugins",
            Self::Vault => "vault",
            Self::Build => "build",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "ai_mcp" => Self::AiMcp,
            "plugins" => Self::Plugins,
            "vault" => Self::Vault,
            "build" => Self::Build,
            _ => Self::General,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum SpectrumMode {
    Hybrid,
    Fft,
    Waveform,
}

impl SpectrumMode {
    pub fn as_id(self) -> &'static str {
        match self {
            Self::Hybrid => "hybrid",
            Self::Fft => "fft",
            Self::Waveform => "waveform",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "fft" => Self::Fft,
            "waveform" => Self::Waveform,
            _ => Self::Hybrid,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Model3dMode {
    Material,
    Clay,
    Normals,
}

impl Model3dMode {
    pub fn as_id(self) -> &'static str {
        match self {
            Self::Material => "material",
            Self::Clay => "clay",
            Self::Normals => "normals",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "clay" => Self::Clay,
            "normals" => Self::Normals,
            _ => Self::Material,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum EbookTheme {
    Paper,
    Sepia,
    Obsidian,
}

impl EbookTheme {
    pub fn as_id(self) -> &'static str {
        match self {
            Self::Paper => "paper",
            Self::Sepia => "sepia",
            Self::Obsidian => "obsidian",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "sepia" => Self::Sepia,
            "obsidian" => Self::Obsidian,
            _ => Self::Paper,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum CropMode {
    Off,
    Free,
    Square,
    FourThree,
    SixteenNine,
}

impl CropMode {
    pub fn as_id(self) -> &'static str {
        match self {
            Self::Off => "off",
            Self::Free => "free",
            Self::Square => "square",
            Self::FourThree => "4:3",
            Self::SixteenNine => "16:9",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "free" => Self::Free,
            "square" => Self::Square,
            "4:3" => Self::FourThree,
            "16:9" => Self::SixteenNine,
            _ => Self::Off,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum RenameMode {
    Number,
    Replace,
    Affix,
    Fields,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum ModalKind {
    None,
    QuickWall,
    SaveUrl,
    Shortcuts,
    EagleImport,
    Compare,
    BatchRename,
    Lightbox,
    FolderEditor,
    SmartFolderEditor,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AssetKind {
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
    pub fn as_id(self) -> &'static str {
        match self {
            Self::Image => "image",
            Self::Raw => "raw",
            Self::Audio => "audio",
            Self::Video => "video",
            Self::Model3d => "model3d",
            Self::Font => "font",
            Self::Spreadsheet => "spreadsheet",
            Self::Pdf => "pdf",
            Self::Markdown => "markdown",
            Self::Ebook => "ebook",
            Self::Web => "web",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "raw" => Self::Raw,
            "audio" => Self::Audio,
            "video" => Self::Video,
            "model3d" => Self::Model3d,
            "font" => Self::Font,
            "spreadsheet" => Self::Spreadsheet,
            "pdf" => Self::Pdf,
            "markdown" => Self::Markdown,
            "ebook" => Self::Ebook,
            "web" => Self::Web,
            _ => Self::Image,
        }
    }

    pub fn label(self) -> &'static str {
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

    pub fn badge_color(self) -> u32 {
        match self {
            Self::Image => 0x2B5F56,
            Self::Raw => 0x4B7B70,
            Self::Audio => 0x7C5C8A,
            Self::Video => 0x2B4257,
            Self::Model3d => 0x8E6D4B,
            Self::Font => 0x5B6B68,
            Self::Spreadsheet => 0x3D7A5E,
            Self::Pdf => 0xB35D4B,
            Self::Markdown => 0x7A7263,
            Self::Ebook => 0x9E7858,
            Self::Web => 0x4C7A8A,
        }
    }

    pub fn label_full(self, fr: bool) -> &'static str {
        match (self, fr) {
            (Self::Image, _) => "Images",
            (Self::Raw, true) => "Photos RAW",
            (Self::Raw, false) => "RAW Photos",
            (Self::Audio, _) => "Audio",
            (Self::Video, true) => "Vidéos",
            (Self::Video, false) => "Videos",
            (Self::Model3d, true) => "Modèles 3D",
            (Self::Model3d, false) => "3D Models",
            (Self::Font, true) => "Polices",
            (Self::Font, false) => "Fonts",
            (Self::Spreadsheet, true) => "Tableurs",
            (Self::Spreadsheet, false) => "Spreadsheets",
            (Self::Pdf, _) => "PDF",
            (Self::Markdown, _) => "Markdown",
            (Self::Ebook, _) => "E-books",
            (Self::Web, true) => "Captures web",
            (Self::Web, false) => "Web clips",
        }
    }

    pub fn supports_palette(self) -> bool {
        !matches!(self, Self::Audio | Self::Video)
    }
}

pub fn format_total_duration(total_seconds: f32) -> String {
    let safe = total_seconds.round().max(0.0) as u32;
    let hours = safe / 3600;
    let mins = (safe % 3600) / 60;
    let secs = safe % 60;
    if hours > 0 {
        format!("{hours}h {mins:02}m")
    } else if mins > 0 {
        format!("{mins}m {secs:02}s")
    } else {
        format!("{secs}s")
    }
}

#[derive(Clone)]
pub struct FolderItem {
    pub name_fr: String,
    pub name_en: String,
}

#[derive(Clone)]
pub struct SmartFolderItem {
    pub name_fr: String,
    pub name_en: String,
    pub query: String,
}

#[derive(Clone)]
pub struct PluginItem {
    #[allow(dead_code)]
    pub id: &'static str,
    pub name_fr: &'static str,
    pub name_en: &'static str,
    pub desc_fr: &'static str,
    pub desc_en: &'static str,
    pub version: &'static str,
    pub installed: bool,
    pub cmd_fr: &'static str,
    pub cmd_en: &'static str,
    pub memory_mb: u16,
}

#[derive(Clone)]
pub struct LibraryAsset {
    pub id: String,
    pub name: String,
    pub original_name: String,
    pub ext: String,
    pub kind: AssetKind,
    pub size_kb: u64,
    pub rating: u8,
    pub folder_idx: Option<usize>,
    pub trashed: bool,
    pub recent: bool,
    pub age_days: u16,
    pub sha256_tag: String,
    pub dimensions: Option<String>,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub duration_sec: Option<f32>,
    pub bpm: Option<u16>,
    pub musical_key: Option<&'static str>,
    pub sample_rate: Option<&'static str>,
    pub channels: Option<&'static str>,
    pub codec: Option<&'static str>,
    pub fps: Option<u16>,
    pub faces_count: Option<u32>,
    pub ocr_text: &'static str,
    pub ai_desc: &'static str,
    pub image_path: Option<&'static str>,
    pub file_path: Option<std::path::PathBuf>,
    #[allow(dead_code)]
    pub meta: &'static str,
    pub exif: Option<&'static str>,
    pub source_url: Option<String>,
    pub tags: Vec<String>,
    pub notes: String,
    pub stack_id: Option<u32>,
    pub crop_mode: CropMode,
    pub annotations: u8,
    #[allow(dead_code)]
    pub markdown_body: String,
    pub markdown_versions: Vec<String>,
    /// Exact dominant color swatches `(hex_rgb, coverage_pct)`.
    /// Always empty for Audio & Video assets to match the web preview.
    pub palette: &'static [(u32, u8)],
}

pub struct Palette {
    pub bg: u32,
    pub sidebar_bg: u32,
    pub card_bg: u32,
    pub surface_alt: u32,
    pub border: u32,
    pub fg: u32,
    pub muted: u32,
    pub accent: u32,
    pub accent_fg: u32,
    pub hover_bg: u32,
    pub active_bg: u32,
    pub selected_bg: u32,
    pub warn: u32,
    pub paper_bg: u32,
}

impl Palette {
    pub fn build(theme_id: &str, dark_mode: bool, plasma_enabled: bool, intensity: u8) -> Self {
        let th = get_theme(theme_id);
        let accent = if dark_mode {
            th.dark_accent
        } else {
            th.light_accent
        };
        let plasma_tint = if dark_mode {
            th.plasma_dark[0]
        } else {
            th.plasma_light[0]
        };
        let mix_amt = if plasma_enabled {
            (intensity as f32 / 100.0) * if dark_mode { 0.22 } else { 0.16 }
        } else {
            0.0
        };
        let accent_fg = crate::themes::contrast_fg(accent);
        if dark_mode {
            let base_bg = tint_hex(0x0F1114, plasma_tint, mix_amt);
            Self {
                bg: base_bg,
                sidebar_bg: tint_hex(0x14171B, plasma_tint, mix_amt * 0.7),
                card_bg: tint_hex(0x191D23, plasma_tint, mix_amt * 0.35),
                surface_alt: tint_hex(0x20252C, plasma_tint, mix_amt * 0.45),
                border: 0x2A2F38,
                fg: 0xF4F4F5,
                muted: 0x9CA3AF,
                accent,
                accent_fg,
                hover_bg: 0x22272F,
                active_bg: 0x262D36,
                selected_bg: tint_hex(0x191D23, accent, 0.22),
                warn: 0xE3B478,
                paper_bg: 0x1B1E24,
            }
        } else {
            let base_bg = tint_hex(0xF4F2EC, plasma_tint, mix_amt);
            Self {
                bg: base_bg,
                sidebar_bg: tint_hex(0xECEAE3, plasma_tint, mix_amt * 0.6),
                card_bg: 0xFFFFFF,
                surface_alt: tint_hex(0xF3F1EB, plasma_tint, mix_amt * 0.35),
                border: 0xE1DDD4,
                fg: 0x1C1B18,
                muted: 0x6B675E,
                accent,
                accent_fg,
                hover_bg: 0xE4E0D6,
                active_bg: 0xDFDBD0,
                selected_bg: tint_hex(0xFFFFFF, accent, 0.12),
                warn: 0xB35D4B,
                paper_bg: 0xF7F6F2,
            }
        }
    }
}

pub const AUDIO_SPECTRUM: [f32; 36] = [
    0.26, 0.34, 0.48, 0.54, 0.62, 0.50, 0.68, 0.78, 0.64, 0.58, 0.72, 0.84, 0.70, 0.60, 0.82, 0.92,
    0.76, 0.66, 0.80, 0.70, 0.56, 0.64, 0.52, 0.44, 0.50, 0.42, 0.36, 0.46, 0.38, 0.30, 0.36, 0.28,
    0.24, 0.32, 0.26, 0.20,
];

pub const CSV_PREVIEW_ROWS: &[(&str, &str, &str, &str)] = &[
    ("Affiches", "Celadon", "1 280", "18.50"),
    ("Couvertures", "Quiet Forms", "960", "24.00"),
    ("Affiches", "Atelier Nord", "2 400", "14.20"),
    ("Références", "Tabby", "640", "31.00"),
    ("Couvertures", "Material", "1 120", "22.40"),
];

pub const FONT_GLYPHS: &[&str] = &["A", "g", "Q", "8", "&", "?", "r", "é"];

pub const SEARCH_SYNTAX_EXAMPLES: &[(&str, &str, &str)] = &[
    ("rating:>=4", "Note ≥ 4 étoiles", "Rating ≥ 4 stars"),
    (
        "tag:editorial -tag:brouillon",
        "Inclure / exclure tags",
        "Include / exclude tags",
    ),
    (
        "type:raw OR ext:cr3",
        "Fichiers RAW / CR3",
        "RAW / CR3 files",
    ),
    ("size:<5mb", "Moins de 5 Mo", "Smaller than 5 MB"),
    ("bpm:>110", "Audio > 110 BPM", "Audio > 110 BPM"),
    ("ocr:contour", "Texte indexé OCR", "Indexed OCR text"),
];

pub const ROTATING_PHRASES_FR: &[&str] = &[
    "toujours en ordre",
    "retrouvée en un instant",
    "chiffrée en local",
    "prête pour l’impression",
];

pub const ROTATING_PHRASES_EN: &[&str] = &[
    "always in order",
    "found in an instant",
    "encrypted locally",
    "ready for print",
];

pub fn seed_folders() -> Vec<FolderItem> {
    vec![
        FolderItem {
            name_fr: "Éditorial & Print".to_string(),
            name_en: "Editorial & Print".to_string(),
        },
        FolderItem {
            name_fr: "Photographie & RAW".to_string(),
            name_en: "Photography & RAW".to_string(),
        },
        FolderItem {
            name_fr: "Audio & 3D".to_string(),
            name_en: "Audio & 3D".to_string(),
        },
        FolderItem {
            name_fr: "Notes & Références".to_string(),
            name_en: "Notes & References".to_string(),
        },
    ]
}

pub fn seed_smart_folders() -> Vec<SmartFolderItem> {
    vec![
        SmartFolderItem {
            name_fr: "Cette semaine".to_string(),
            name_en: "This Week".to_string(),
            query: "rating:>=3".to_string(),
        },
        SmartFolderItem {
            name_fr: "Petits, bien notés".to_string(),
            name_en: "Small & Top Rated".to_string(),
            query: "rating:>=4 size:<5mb -tag:brouillon".to_string(),
        },
        SmartFolderItem {
            name_fr: "Bruts & RAW".to_string(),
            name_en: "Unprocessed & RAW".to_string(),
            query: "type:raw".to_string(),
        },
        SmartFolderItem {
            name_fr: "Audio > 110 BPM".to_string(),
            name_en: "Audio > 110 BPM".to_string(),
            query: "type:audio bpm:>110".to_string(),
        },
        SmartFolderItem {
            name_fr: "Texte OCR « Paris »".to_string(),
            name_en: "OCR Text “Paris”".to_string(),
            query: "ocr:paris".to_string(),
        },
    ]
}

pub fn seed_plugins() -> Vec<PluginItem> {
    vec![
        PluginItem {
            id: "pl-compress",
            name_fr: "Compression d’images",
            name_en: "Image Compression",
            desc_fr: "Estime le gain lossless WebP/AVIF sans modifier l’original.",
            desc_en: "Estimates lossless WebP/AVIF savings without altering originals.",
            version: "1.2.0",
            installed: true,
            cmd_fr: "Analyser compression",
            cmd_en: "Analyze compression",
            memory_mb: 256,
        },
        PluginItem {
            id: "pl-bpm",
            name_fr: "Détection BPM & tonalité",
            name_en: "BPM & Key Detection",
            desc_fr: "Indexe tempo et tonalité WAV, FLAC et MP3 en local.",
            desc_en: "Indexes WAV, FLAC, and MP3 tempo and key locally.",
            version: "0.9.4",
            installed: true,
            cmd_fr: "Détecter BPM",
            cmd_en: "Detect BPM",
            memory_mb: 128,
        },
        PluginItem {
            id: "pl-ocr",
            name_fr: "Texte des images (OCR)",
            name_en: "Image OCR",
            desc_fr: "Rend le texte des captures, affiches et maquettes consultable.",
            desc_en: "Makes text inside screenshots and posters searchable.",
            version: "1.4.1",
            installed: false,
            cmd_fr: "Indexer le texte",
            cmd_en: "Index text",
            memory_mb: 512,
        },
        PluginItem {
            id: "pl-size-tag",
            name_fr: "Tags de taille",
            name_en: "Size Tagger",
            desc_fr: "Ajoute automatiquement le tag « gros » aux fichiers ≥ 5 Mo.",
            desc_en: "Automatically adds a “large” tag to files ≥ 5 MB.",
            version: "0.3.0",
            installed: true,
            cmd_fr: "Taguer les gros fichiers",
            cmd_en: "Tag large files",
            memory_mb: 64,
        },
        PluginItem {
            id: "pl-exif",
            name_fr: "Audit métadonnées EXIF",
            name_en: "EXIF Privacy Audit",
            desc_fr: "Vérifie la présence de coordonnées GPS avant partage.",
            desc_en: "Checks for sensitive GPS coordinates before sharing.",
            version: "0.6.2",
            installed: false,
            cmd_fr: "Vérifier vie privée EXIF",
            cmd_en: "Audit EXIF privacy",
            memory_mb: 128,
        },
    ]
}

fn s(v: &str) -> String {
    v.to_string()
}

fn tags(list: &[&str]) -> Vec<String> {
    list.iter().map(|t| (*t).to_string()).collect()
}

pub fn seed_assets() -> Vec<LibraryAsset> {
    vec![
        LibraryAsset {
            id: s("a-md-ideas"),
            name: s("idées.md"),
            original_name: s("idées.md"),
            ext: s("md"),
            kind: AssetKind::Markdown,
            size_kb: 14,
            rating: 5,
            folder_idx: Some(3),
            trashed: false,
            recent: true,
            age_days: 2,
            sha256_tag: s("356a192b7913"),
            dimensions: None,
            width: None,
            height: None,
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "paris sieste charbon bouquiniste mer en hiver",
            ai_desc: "markdown notes ideas paris winter sea draft",
            image_path: None,
            file_path: None,
            meta: "3 versions · Markdown",
            exif: None,
            source_url: None,
            tags: tags(&["notes", "markdown", "idées"]),
            notes: s("Appuyez sur E dans l’aperçu pour éditer et conserver l’historique."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: s(
                "# idées\n\n- La sieste de Charbon\n- L’enseigne du bouquiniste\n- La mer en hiver (lumière de Paris)\n- Prototype coffre SQLite + ML-KEM-1024",
            ),
            markdown_versions: vec![
                s("v1 · Initial — La sieste de Charbon"),
                s("v2 · Mer en hiver (lumière de Paris)"),
                s("v3 · Vault PQ (SQLite + ML-KEM-1024)"),
            ],
            palette: &[(0xF4F4F5, 70), (0x2B5F56, 30)],
        },
        LibraryAsset {
            id: s("a-dusk-sea"),
            name: s("dusk-by-the-sea.jpg"),
            original_name: s("dusk-by-the-sea.jpg"),
            ext: s("jpg"),
            kind: AssetKind::Image,
            size_kb: 3_420,
            rating: 5,
            folder_idx: Some(1),
            trashed: false,
            recent: true,
            age_days: 1,
            sha256_tag: s("e3b0c44298fc"),
            dimensions: Some(s("4000×3000")),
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
            ai_desc: "dusk by the sea misty coastline calm slate blue ocean warm amber horizon",
            image_path: Some("images/dusk_sea.jpg"),
            file_path: None,
            meta: "Display P3 · 35mm",
            exif: Some("Leica M11 · ISO 400 · 1/125 · f/4 · 35mm"),
            source_url: Some(s("https://sooty.app/fr/")),
            tags: tags(&["mer", "crépuscule", "côte", "photo"]),
            notes: s("Lumière rase sur l’atlantique, référence étalonnage froid/ambre."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 1,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0x2B4257, 48), (0x1E252B, 28), (0xE3B478, 24)],
        },
        LibraryAsset {
            id: s("a-celadon-poster"),
            name: s("celadon-atelier-nord.png"),
            original_name: s("celadon-atelier-nord.png"),
            ext: s("png"),
            kind: AssetKind::Image,
            size_kb: 2_180,
            rating: 5,
            folder_idx: Some(0),
            trashed: false,
            recent: true,
            age_days: 2,
            sha256_tag: s("4a7d1ed41447"),
            dimensions: Some(s("2400×3200")),
            width: Some(2400),
            height: Some(3200),
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "celadon exhibition modernist form space atelier nord paris",
            ai_desc: "minimalist sage green swiss exhibition poster dark typography paris",
            image_path: Some("images/celadon_poster.jpg"),
            file_path: None,
            meta: "A1 Offset mat 170g",
            exif: None,
            source_url: Some(s("https://ateliernord.example/celadon")),
            tags: tags(&["affiche", "editorial", "paris", "celadon"]),
            notes: s("Affiche exposition octobre, typographie néo-grotesque sur papier mat."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 1,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0x95A696, 56), (0xE6E2D8, 28), (0x2B2D2A, 16)],
        },
        LibraryAsset {
            id: s("a-raw-pavilion"),
            name: s("pavilion-skylight.cr3"),
            original_name: s("pavilion-skylight.cr3"),
            ext: s("cr3"),
            kind: AssetKind::Raw,
            size_kb: 28_640,
            rating: 4,
            folder_idx: Some(1),
            trashed: false,
            recent: true,
            age_days: 3,
            sha256_tag: s("9f86d081884c"),
            dimensions: Some(s("6000×4000")),
            width: Some(6000),
            height: Some(4000),
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "",
            ai_desc: "concrete museum pavilion skylight shaft daylight limestone floor",
            image_path: Some("images/raw_pavilion.jpg"),
            file_path: None,
            meta: "14-bit CR3 · 24mm",
            exif: Some("Canon EOS R5 · ISO 200 · 1/250 · f/8 · 24mm"),
            source_url: None,
            tags: tags(&["architecture", "béton", "lumière", "raw"]),
            notes: s("RAW non développé, forte dynamique dans la fente zénithale."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0x6F6E6A, 46), (0x262522, 32), (0xEAE5DA, 22)],
        },
        LibraryAsset {
            id: s("a-audio-rain"),
            name: s("rain-on-tin.wav"),
            original_name: s("rain-on-tin.wav"),
            ext: s("wav"),
            kind: AssetKind::Audio,
            size_kb: 8_920,
            rating: 4,
            folder_idx: Some(2),
            trashed: false,
            recent: true,
            age_days: 6,
            sha256_tag: s("b10a8db164e0"),
            dimensions: None,
            width: None,
            height: None,
            duration_sec: Some(29.0),
            bpm: Some(124),
            musical_key: Some("la mineur"),
            sample_rate: Some("48 kHz / 24-bit"),
            channels: Some("2 canaux (Stéréo)"),
            codec: Some("WAV (RIFF / PCM)"),
            fps: None,
            faces_count: None,
            ocr_text: "",
            ai_desc: "ambient rain on tin roof stereo field recording loop",
            image_path: None,
            file_path: None,
            meta: "0:29 · 48 kHz / 24-bit · 124 BPM",
            exif: None,
            source_url: None,
            tags: tags(&["audio", "ambiance", "pluie", "loop"]),
            notes: s("Enregistrement de terrain stéréo 24-bit / 48 kHz, boucle propre."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[],
        },
        LibraryAsset {
            id: s("a-font-specimen"),
            name: s("PlusJakartaSans-Variable.woff2"),
            original_name: s("PlusJakartaSans-Variable.woff2"),
            ext: s("woff2"),
            kind: AssetKind::Font,
            size_kb: 184,
            rating: 5,
            folder_idx: Some(0),
            trashed: false,
            recent: true,
            age_days: 9,
            sha256_tag: s("2fd4e1c67a2d"),
            dimensions: None,
            width: None,
            height: None,
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "",
            ai_desc: "variable sans serif font typography weights 200 800",
            image_path: None,
            file_path: None,
            meta: "Weights 200–800 · OFL 1.1",
            exif: None,
            source_url: None,
            tags: tags(&["police", "variable", "ui", "sans"]),
            notes: s("Graisses 200 à 800, excellente lisibilité pour interfaces denses."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0x18181B, 50), (0xF4F4F5, 50)],
        },
        LibraryAsset {
            id: s("a-csv-inventory"),
            name: s("atelier-catalogue-2026.csv"),
            original_name: s("atelier-catalogue-2026.csv"),
            ext: s("csv"),
            kind: AssetKind::Spreadsheet,
            size_kb: 642,
            rating: 4,
            folder_idx: Some(3),
            trashed: false,
            recent: true,
            age_days: 4,
            sha256_tag: s("a94a8fe5ccb1"),
            dimensions: None,
            width: None,
            height: None,
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "",
            ai_desc: "csv spreadsheet studio inventory catalogue budget table",
            image_path: None,
            file_path: None,
            meta: "128 406 lignes indexées",
            exif: None,
            source_url: None,
            tags: tags(&["tableur", "catalogue", "budget"]),
            notes: s("Inventaire studio, défilement rapide et aperçu formule."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0x2B5F56, 20), (0xE4E4E7, 80)],
        },
        LibraryAsset {
            id: s("a-eucalyptus"),
            name: s("eucalyptus-celadon-vase.heic"),
            original_name: s("eucalyptus-celadon-vase.heic"),
            ext: s("heic"),
            kind: AssetKind::Image,
            size_kb: 1_940,
            rating: 4,
            folder_idx: Some(0),
            trashed: false,
            recent: true,
            age_days: 4,
            sha256_tag: s("5e884898da28"),
            dimensions: Some(s("3024×3024")),
            width: Some(3024),
            height: Some(3024),
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "",
            ai_desc: "eucalyptus stems matte celadon bud vase honed travertine natural window light",
            image_path: Some("images/eucalyptus_vase.jpg"),
            file_path: None,
            meta: "Adobe RGB · 80mm",
            exif: Some("Fujifilm GFX 100S · ISO 160 · 1/160 · f/5.6 · 80mm"),
            source_url: None,
            tags: tags(&["nature", "céladon", "céramique", "plage-matières"]),
            notes: s("Harmonie verte douce + travertin brut pour direction artistique."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0x9E9384, 42), (0x94A694, 34), (0xD8D1C7, 24)],
        },
        LibraryAsset {
            id: s("a-ceramic-vessel"),
            name: s("stoneware-plinth-04.tif"),
            original_name: s("stoneware-plinth-04.tif"),
            ext: s("tif"),
            kind: AssetKind::Image,
            size_kb: 4_850,
            rating: 5,
            folder_idx: Some(0),
            trashed: false,
            recent: true,
            age_days: 5,
            sha256_tag: s("c4ca4238a0b9"),
            dimensions: Some(s("3800×2850")),
            width: Some(3800),
            height: Some(2850),
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "",
            ai_desc: "organic matte ivory stoneware vessel on dark slate plinth rim light",
            image_path: Some("images/stoneware_plinth.jpg"),
            file_path: None,
            meta: "Grès mat non émaillé",
            exif: None,
            source_url: None,
            tags: tags(&["sculpture", "céramique", "matière", "studio"]),
            notes: s("Référence grain grès ivoire sur socle en ardoise."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0x383B3D, 38), (0xD5CFC3, 31), (0x867A6E, 31)],
        },
        LibraryAsset {
            id: s("a-video-cliff"),
            name: s("cliff-tide-timelapse.mp4"),
            original_name: s("cliff-tide-timelapse.mp4"),
            ext: s("mp4"),
            kind: AssetKind::Video,
            size_kb: 18_450,
            rating: 4,
            folder_idx: Some(1),
            trashed: false,
            recent: true,
            age_days: 7,
            sha256_tag: s("d8578edf8458"),
            dimensions: Some(s("3840×2160")),
            width: Some(3840),
            height: Some(2160),
            duration_sec: Some(42.0),
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: Some("2 canaux (Stéréo)"),
            codec: Some("H.265 · 4K · 60 fps"),
            fps: Some(60),
            faces_count: None,
            ocr_text: "",
            ai_desc: "4k cliff tide timelapse ocean dusk coastline video",
            image_path: Some("images/dusk_sea.jpg"),
            file_path: None,
            meta: "0:42 · 4K 60 fps · H.265",
            exif: None,
            source_url: None,
            tags: tags(&["vidéo", "4k", "côte", "plage-matières"]),
            notes: s("Timelapse 4K 60 ips — marée descendante sur la falaise."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[],
        },
        LibraryAsset {
            id: s("a-dusk-sea-dup"),
            name: s("dusk-by-the-sea-copy.jpg"),
            original_name: s("dusk-by-the-sea-copy.jpg"),
            ext: s("jpg"),
            kind: AssetKind::Image,
            size_kb: 3_420,
            rating: 2,
            folder_idx: None,
            trashed: false,
            recent: false,
            age_days: 1,
            sha256_tag: s("e3b0c44298fc"),
            dimensions: Some(s("4000×3000")),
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
            ai_desc: "dusk by the sea misty coastline calm slate blue ocean",
            image_path: Some("images/dusk_sea.jpg"),
            file_path: None,
            meta: "Doublon SHA-256",
            exif: None,
            source_url: None,
            tags: tags(&["mer", "brouillon", "côte"]),
            notes: s("Doublon détecté via empreinte SHA-256 identique à dusk-by-the-sea.jpg."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0x2B4257, 48), (0x1E252B, 28), (0xE3B478, 24)],
        },
        LibraryAsset {
            id: s("a-model-scan"),
            name: s("amphora-scan-lod0.glb"),
            original_name: s("amphora-scan-lod0.glb"),
            ext: s("glb"),
            kind: AssetKind::Model3d,
            size_kb: 42_300,
            rating: 5,
            folder_idx: Some(2),
            trashed: false,
            recent: false,
            age_days: 8,
            sha256_tag: s("7c4a8d09ca37"),
            dimensions: None,
            width: None,
            height: None,
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: Some(2_081_664),
            ocr_text: "",
            ai_desc: "3d amphora ceramic photogrammetry scan mesh glb pbr",
            image_path: None,
            file_path: None,
            meta: "2 081 664 faces · PBR / Clay / Normals",
            exif: None,
            source_url: None,
            tags: tags(&["3d", "scan", "céramique", "photogrammétrie"]),
            notes: s("Scan photogrammétrique complet — basculer matériau, argile et normales."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0x8A8F98, 55), (0x2B5F56, 25), (0xD4D4D8, 20)],
        },
        LibraryAsset {
            id: s("a-pdf-drawing"),
            name: s("drawing-notes.pdf"),
            original_name: s("drawing-notes.pdf"),
            ext: s("pdf"),
            kind: AssetKind::Pdf,
            size_kb: 1_240,
            rating: 4,
            folder_idx: Some(3),
            trashed: false,
            recent: false,
            age_days: 10,
            sha256_tag: s("86f7e437faa5"),
            dimensions: None,
            width: None,
            height: None,
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "line study contour drawing blind contour volume cross-contour lines",
            ai_desc: "pdf line study contour drawing sketchbook reference notes",
            image_path: None,
            file_path: None,
            meta: "7 pages · Full-text indexed",
            exif: None,
            source_url: None,
            tags: tags(&["pdf", "dessin", "carnet", "référence"]),
            notes: s("Notes d’étude de trait et de contour, recherche plein texte active."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0xFAFAFA, 78), (0x3F3F46, 22)],
        },
        LibraryAsset {
            id: s("a-epub-wave"),
            name: s("floating-world.epub"),
            original_name: s("floating-world.epub"),
            ext: s("epub"),
            kind: AssetKind::Ebook,
            size_kb: 2_610,
            rating: 4,
            folder_idx: Some(3),
            trashed: false,
            recent: false,
            age_days: 12,
            sha256_tag: s("da4b9237bacc"),
            dimensions: None,
            width: None,
            height: None,
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "hokusai wave floating world",
            ai_desc: "epub book hokusai woodblock print wave blue",
            image_path: None,
            file_path: None,
            meta: "26% · Serif / Sans",
            exif: None,
            source_url: None,
            tags: tags(&["livre", "epub", "estampes", "lecture"]),
            notes: s("Lecture EPUB intégrée avec contrôle de taille et police Serif/Sans."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0xF5F2EB, 64), (0x2B4C7E, 36)],
        },
        LibraryAsset {
            id: s("a-web-halden"),
            name: s("halden-design-studio.post"),
            original_name: s("halden-design-studio.post"),
            ext: s("post"),
            kind: AssetKind::Web,
            size_kb: 412,
            rating: 3,
            folder_idx: None,
            trashed: false,
            recent: false,
            age_days: 5,
            sha256_tag: s("77de68daecd8"),
            dimensions: None,
            width: None,
            height: None,
            duration_sec: None,
            bpm: None,
            musical_key: None,
            sample_rate: None,
            channels: None,
            codec: None,
            fps: None,
            faces_count: None,
            ocr_text: "halden atelier oslo paris typographiques",
            ai_desc: "web bookmark halden design studio oslo paris typography",
            image_path: None,
            file_path: None,
            meta: "Source URL preserved",
            exif: None,
            source_url: Some(s("https://halden.atelier")),
            tags: tags(&["web", "studio", "typographie", "brouillon"]),
            notes: s("Site web archivé avec titre, domaine et URL source d’origine."),
            stack_id: None,
            crop_mode: CropMode::Off,
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
            palette: &[(0xE4E4E7, 58), (0x18181B, 42)],
        },
    ]
}

pub fn format_size(kb: u64) -> String {
    if kb >= 1_000 {
        format!("{:.1} MB", kb as f64 / 1_000.0)
    } else {
        format!("{kb} KB")
    }
}

pub fn format_time(sec: f32) -> String {
    let clamped = sec.max(0.0).round() as u32;
    let m = clamped / 60;
    let s = clamped % 60;
    format!("{m}:{s:02}")
}

pub fn format_bitrate(size_kb: u64, duration_sec: Option<f32>) -> Option<String> {
    let dur = duration_sec?;
    if dur <= 0.0 {
        return None;
    }
    let bps = (size_kb as f64 * 1000.0 * 8.0) / dur as f64;
    if bps >= 1_000_000.0 {
        Some(format!("{:.2} Mbps", bps / 1_000_000.0))
    } else {
        Some(format!("{:.0} kbps", bps / 1_000.0))
    }
}

pub fn format_matches(asset: &LibraryAsset, f: FormatFilter) -> bool {
    match f {
        FormatFilter::All => true,
        FormatFilter::Jpg => asset.kind == AssetKind::Image,
        FormatFilter::Cr3 => asset.kind == AssetKind::Raw,
        FormatFilter::Psd => {
            asset.ext.eq_ignore_ascii_case("psd") || asset.ext.eq_ignore_ascii_case("png")
        }
        FormatFilter::Mp4 => asset.kind == AssetKind::Video,
        FormatFilter::Wav => asset.kind == AssetKind::Audio,
        FormatFilter::Glb => asset.kind == AssetKind::Model3d,
        FormatFilter::Ttf => asset.kind == AssetKind::Font,
        FormatFilter::Csv => asset.kind == AssetKind::Spreadsheet,
        FormatFilter::Pdf => asset.kind == AssetKind::Pdf,
        FormatFilter::Md => asset.kind == AssetKind::Markdown,
        FormatFilter::Epub => asset.kind == AssetKind::Ebook,
        FormatFilter::Post => asset.kind == AssetKind::Web,
    }
}

pub fn matches_color(asset: &LibraryAsset, target_hex: u32, min_coverage: u8) -> bool {
    if !asset.kind.supports_palette() {
        return false;
    }
    asset
        .palette
        .iter()
        .any(|(hex, cov)| *cov >= min_coverage && rgb_distance(*hex, target_hex) <= 135)
}

pub fn best_color_distance(asset: &LibraryAsset, target_hex: u32) -> u32 {
    if !asset.kind.supports_palette() || asset.palette.is_empty() {
        return u32::MAX;
    }
    asset
        .palette
        .iter()
        .map(|(hex, _)| rgb_distance(*hex, target_hex))
        .min()
        .unwrap_or(u32::MAX)
}

pub fn matches_query(asset: &LibraryAsset, raw_query: &str, ai_describe: bool) -> bool {
    let q = raw_query.trim().to_ascii_lowercase();
    if q.is_empty() {
        return true;
    }
    if ai_describe {
        let hay = format!(
            "{} {} {} {}",
            asset.ai_desc,
            asset.name.to_ascii_lowercase(),
            asset.notes.to_ascii_lowercase(),
            asset.tags.join(" ").to_ascii_lowercase()
        );
        return q.split_whitespace().all(|tok| hay.contains(tok));
    }

    for token in q.split_whitespace() {
        if let Some(val) = token.strip_prefix("rating:") {
            let ok = if let Some(n) = val.strip_prefix(">=") {
                n.parse::<u8>().map(|m| asset.rating >= m).unwrap_or(true)
            } else if let Some(n) = val.strip_prefix("<=") {
                n.parse::<u8>().map(|m| asset.rating <= m).unwrap_or(true)
            } else if let Some(n) = val.strip_prefix('>') {
                n.parse::<u8>().map(|m| asset.rating > m).unwrap_or(true)
            } else if let Some(n) = val.strip_prefix('<') {
                n.parse::<u8>().map(|m| asset.rating < m).unwrap_or(true)
            } else {
                val.parse::<u8>().map(|m| asset.rating == m).unwrap_or(true)
            };
            if !ok {
                return false;
            }
            continue;
        }
        if let Some(val) = token.strip_prefix("size:") {
            let (op, rest) = if let Some(r) = val.strip_prefix('<') {
                ('<', r)
            } else if let Some(r) = val.strip_prefix('>') {
                ('>', r)
            } else {
                ('=', val)
            };
            let limit_kb = if let Some(mb) = rest.strip_suffix("mb") {
                mb.parse::<u64>().unwrap_or(0) * 1_000
            } else if let Some(kb) = rest.strip_suffix("kb") {
                kb.parse::<u64>().unwrap_or(0)
            } else {
                rest.parse::<u64>().unwrap_or(0)
            };
            let ok = match op {
                '<' => asset.size_kb < limit_kb,
                '>' => asset.size_kb > limit_kb,
                _ => asset.size_kb == limit_kb,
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
            if !asset
                .tags
                .iter()
                .any(|t| t.to_ascii_lowercase().contains(val))
            {
                return false;
            }
            continue;
        }
        if let Some(val) = token.strip_prefix("ext:") {
            if !asset.ext.eq_ignore_ascii_case(val) {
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
                "csv" | "spreadsheet" => asset.kind == AssetKind::Spreadsheet,
                "pdf" => asset.kind == AssetKind::Pdf,
                "md" | "markdown" => asset.kind == AssetKind::Markdown,
                "epub" | "ebook" => asset.kind == AssetKind::Ebook,
                "web" | "post" => asset.kind == AssetKind::Web,
                _ => false,
            };
            if !kind_match {
                return false;
            }
            continue;
        }
        if let Some(val) = token.strip_prefix("bpm:>") {
            let min = val.parse::<u16>().unwrap_or(0);
            if asset.bpm.unwrap_or(0) <= min {
                return false;
            }
            continue;
        }
        if let Some(val) = token.strip_prefix("ocr:") {
            let needle = val.trim_matches('"');
            if !asset.ocr_text.contains(needle) {
                return false;
            }
            continue;
        }

        let name_hit = asset.name.to_ascii_lowercase().contains(token);
        let ext_hit = asset.ext.to_ascii_lowercase().contains(token);
        let notes_hit = asset.notes.to_ascii_lowercase().contains(token);
        let ocr_hit = asset.ocr_text.contains(token);
        let tag_hit = asset
            .tags
            .iter()
            .any(|t| t.to_ascii_lowercase().contains(token));
        if !name_hit && !ext_hit && !notes_hit && !ocr_hit && !tag_hit {
            return false;
        }
    }
    true
}

pub fn build_media_specs(
    asset: &LibraryAsset,
    fr: bool,
    folder_name: &str,
) -> Vec<(&'static str, String)> {
    let mut rows = Vec::new();
    if asset.kind == AssetKind::Audio {
        rows.push((
            if fr { "Conteneur" } else { "Container" },
            asset.codec.unwrap_or("WAV (RIFF / PCM)").to_string(),
        ));
        rows.push((
            if fr { "Durée" } else { "Duration" },
            asset
                .duration_sec
                .map(|d| format!("{} ({d:.1} s)", format_time(d)))
                .unwrap_or_else(|| "—".to_string()),
        ));
        rows.push((
            if fr { "Taille" } else { "File size" },
            format_size(asset.size_kb),
        ));
        if let Some(br) = format_bitrate(asset.size_kb, asset.duration_sec) {
            rows.push((if fr { "Débit estimé" } else { "Est. bitrate" }, br));
        }
        if let Some(sr) = asset.sample_rate {
            rows.push((
                if fr {
                    "Échantillonnage"
                } else {
                    "Sample rate"
                },
                sr.to_string(),
            ));
        }
        if let Some(ch) = asset.channels {
            rows.push((if fr { "Canaux" } else { "Channels" }, ch.to_string()));
        }
        if let Some(bpm) = asset.bpm {
            rows.push(("Tempo", format!("{bpm} BPM")));
        }
        if let Some(key) = asset.musical_key {
            rows.push((if fr { "Tonalité" } else { "Key" }, key.to_string()));
        }
    } else if asset.kind == AssetKind::Video {
        rows.push((
            if fr { "Conteneur" } else { "Container" },
            "MP4 (ISO BMFF)".to_string(),
        ));
        if let Some(codec) = asset.codec {
            rows.push(("Codec", codec.to_string()));
        }
        if let (Some(w), Some(h)) = (asset.width, asset.height) {
            let mp = (w as f64 * h as f64) / 1_000_000.0;
            rows.push((
                if fr { "Résolution" } else { "Resolution" },
                format!("{w} × {h} px (4K UHD)"),
            ));
            rows.push((
                if fr { "Définition" } else { "Frame pixels" },
                format!("{mp:.2} MP"),
            ));
        }
        if let Some(fps) = asset.fps {
            rows.push((
                if fr { "Cadence" } else { "Frame rate" },
                format!("{fps} fps"),
            ));
        }
        rows.push((
            if fr { "Durée" } else { "Duration" },
            asset
                .duration_sec
                .map(|d| format!("{} ({d:.1} s)", format_time(d)))
                .unwrap_or_else(|| "—".to_string()),
        ));
        if let (Some(fps), Some(dur)) = (asset.fps, asset.duration_sec) {
            let frames = (fps as f32 * dur).round() as u32;
            rows.push((
                if fr { "Images (est.)" } else { "Est. frames" },
                format!("{frames}"),
            ));
        }
        rows.push((
            if fr { "Taille" } else { "File size" },
            format_size(asset.size_kb),
        ));
        if let Some(br) = format_bitrate(asset.size_kb, asset.duration_sec) {
            rows.push((if fr { "Débit estimé" } else { "Est. bitrate" }, br));
        }
        if let Some(ch) = asset.channels {
            rows.push((
                if fr { "Piste audio" } else { "Audio track" },
                ch.to_string(),
            ));
        }
    }
    if let Some(faces) = asset.faces_count {
        rows.push((if fr { "Polygones" } else { "Faces" }, faces.to_string()));
    }
    if let Some(url) = &asset.source_url {
        rows.push((if fr { "Source" } else { "Source URL" }, url.clone()));
    }
    if asset.original_name != asset.name {
        rows.push((
            if fr {
                "Nom d’origine"
            } else {
                "Original name"
            },
            asset.original_name.clone(),
        ));
    }
    rows.push((
        if fr { "Dossier" } else { "Folder" },
        folder_name.to_string(),
    ));
    rows.push((
        if fr { "Note" } else { "Rating" },
        if asset.rating > 0 {
            format!("{} / 5", asset.rating)
        } else if fr {
            "Non noté".to_string()
        } else {
            "Unrated".to_string()
        },
    ));
    rows
}

pub fn apply_rename_rule(
    asset: &LibraryAsset,
    mode: RenameMode,
    index: usize,
    base_or_find: &str,
    with_or_suffix: &str,
) -> String {
    let ext = &asset.ext;
    let stem = asset
        .name
        .strip_suffix(&format!(".{ext}"))
        .unwrap_or(&asset.name);
    let new_stem = match mode {
        RenameMode::Number => {
            let base = if base_or_find.trim().is_empty() {
                "asset"
            } else {
                base_or_find.trim()
            };
            format!("{base}-{:02}", index + 1)
        }
        RenameMode::Replace => {
            if base_or_find.is_empty() {
                stem.to_string()
            } else {
                stem.replace(base_or_find, with_or_suffix)
            }
        }
        RenameMode::Affix => format!("{base_or_find}{stem}{with_or_suffix}"),
        RenameMode::Fields => {
            let size = format_size(asset.size_kb).replace(' ', "");
            format!("2026-{stem}-{size}-{:02}", index + 1)
        }
    };
    format!("{new_stem}.{ext}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seed_has_fifteen_items_and_no_audio_video_palette() {
        let items = seed_assets();
        assert_eq!(items.len(), 15);
        for item in &items {
            if matches!(item.kind, AssetKind::Audio | AssetKind::Video) {
                assert!(item.palette.is_empty());
            }
        }
    }

    #[test]
    fn structured_search_filters_correctly() {
        let items = seed_assets();
        let rain = items.iter().find(|a| a.id == "a-audio-rain").unwrap();
        assert!(matches_query(rain, "type:audio bpm:>110", false));
        assert!(!matches_query(rain, "type:audio bpm:>140", false));
    }

    #[test]
    fn color_filter_excludes_audio_and_video() {
        let items = seed_assets();
        let rain = items.iter().find(|a| a.id == "a-audio-rain").unwrap();
        let dusk = items.iter().find(|a| a.id == "a-dusk-sea").unwrap();
        assert!(!matches_color(rain, 0x2B5F56, 0));
        assert!(matches_color(dusk, 0x2B4257, 30));
    }

    #[test]
    fn batch_rename_number_preserves_ext() {
        let items = seed_assets();
        let dusk = items.iter().find(|a| a.id == "a-dusk-sea").unwrap();
        assert_eq!(
            apply_rename_rule(dusk, RenameMode::Number, 0, "coast", ""),
            "coast-01.jpg"
        );
    }

    #[test]
    fn formats_time_cleanly() {
        assert_eq!(format_time(0.0), "0:00");
        assert_eq!(format_time(29.0), "0:29");
        assert_eq!(format_time(75.0), "1:15");
    }
}
