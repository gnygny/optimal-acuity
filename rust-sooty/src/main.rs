mod crypto;
mod vault_db;

use gpui::{
    AnyElement, App, Application, Bounds, Context, FontWeight, SharedString, TitlebarOptions,
    Window, WindowBounds, WindowOptions, div, prelude::*, px, rgb, size,
};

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
    Image,
    Raw,
    Video,
    Audio,
    Model3d,
    Font,
    Doc,
    Web,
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
    Doc,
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
            Self::Doc => "DOC",
            Self::Web => "WEB",
        }
    }

    fn badge_color(self) -> u32 {
        match self {
            Self::Image => 0x2B5F56,
            Self::Raw => 0x4B7B70,
            Self::Audio => 0x7C5C8A,
            Self::Video => 0x2B4257,
            Self::Model3d => 0x8E6D4B,
            Self::Font => 0x5B6B68,
            Self::Doc => 0xB35D4B,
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
    meta: &'static str,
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
    accent_fg: u32,
    hover_bg: u32,
    active_bg: u32,
    selected_bg: u32,
    warn: u32,
}

const FOLDERS: &[(&str, &str)] = &[
    ("Éditorial & Print", "Editorial & Print"),
    ("Photographie & RAW", "Photography & RAW"),
    ("Audio & 3D", "Audio & 3D"),
    ("Notes & Références", "Notes & References"),
];

const SMART_FOLDERS: &[(&str, &str)] = &[
    ("Cette semaine", "This Week"),
    ("Bien notés (5★)", "Top Rated (5★)"),
    ("RAW & 3D", "RAW & 3D"),
    ("Audio", "Audio"),
    ("Avec notes", "With Notes"),
];

const AUDIO_WAVEFORM: [f32; 18] = [
    0.28, 0.52, 0.78, 0.44, 0.92, 0.65, 0.36, 0.84, 0.58, 0.74, 0.40, 0.96, 0.62, 0.48, 0.80, 0.34,
    0.68, 0.46,
];

fn seed_assets() -> Vec<LibraryAsset> {
    vec![
        LibraryAsset {
            id: "a1",
            name: "celadon-atelier-nord.png",
            ext: "png",
            kind: AssetKind::Image,
            size_kb: 2150,
            rating: 5,
            folder_idx: Some(0),
            trashed: false,
            recent: true,
            sha256_tag: "sha-celadon-01",
            meta: "2400×3200 · sRGB",
            tags: &["editorial", "minimal", "celadon"],
            notes: "Reference lighting and warm paper tone for monograph cover.",
            palette: &[0x2B5F56, 0x95A696, 0xE6E1D6],
        },
        LibraryAsset {
            id: "a2",
            name: "dusk-by-the-sea.jpg",
            ext: "jpg",
            kind: AssetKind::Image,
            size_kb: 3380,
            rating: 5,
            folder_idx: Some(1),
            trashed: false,
            recent: true,
            sha256_tag: "sha-dusk-dup",
            meta: "4000×2667 · 35mm",
            tags: &["coast", "dusk", "print"],
            notes: "Primary master scan kept at full quality.",
            palette: &[0x2B4257, 0x6F7E8A, 0xE3B478],
        },
        LibraryAsset {
            id: "a3",
            name: "dusk-by-the-sea-copy.jpg",
            ext: "jpg",
            kind: AssetKind::Image,
            size_kb: 3380,
            rating: 2,
            folder_idx: None,
            trashed: false,
            recent: false,
            sha256_tag: "sha-dusk-dup",
            meta: "4000×2667 · 35mm",
            tags: &["coast", "backup"],
            notes: "Duplicate SHA-256 copy detected automatically.",
            palette: &[0x2B4257, 0x6F7E8A, 0xE3B478],
        },
        LibraryAsset {
            id: "a4",
            name: "pavilion-skylight.cr3",
            ext: "cr3",
            kind: AssetKind::Raw,
            size_kb: 27955,
            rating: 4,
            folder_idx: Some(1),
            trashed: false,
            recent: true,
            sha256_tag: "sha-skylight-04",
            meta: "6000×4000 · ISO 200 · 50mm",
            tags: &["architecture", "raw", "daylight"],
            notes: "Uncompressed camera RAW with clean highlight recovery.",
            palette: &[0x9E9384, 0xC8C2B8, 0x383B3D],
        },
        LibraryAsset {
            id: "a5",
            name: "rain-on-tin.wav",
            ext: "wav",
            kind: AssetKind::Audio,
            size_kb: 8704,
            rating: 4,
            folder_idx: Some(2),
            trashed: false,
            recent: true,
            sha256_tag: "sha-rain-05",
            meta: "0:29 · 48 kHz / 24-bit · 124 BPM · Am",
            tags: &["field-recording", "rain", "loop"],
            notes: "Clean stereo ambience recorded under studio awning.",
            palette: &[],
        },
        LibraryAsset {
            id: "a6",
            name: "amphora-scan-lod0.glb",
            ext: "glb",
            kind: AssetKind::Model3d,
            size_kb: 41267,
            rating: 5,
            folder_idx: Some(2),
            trashed: false,
            recent: true,
            sha256_tag: "sha-amphora-06",
            meta: "2 081 664 faces · PBR / Clay / Normals",
            tags: &["3d", "ceramic", "scan"],
            notes: "High-density photogrammetry mesh with baked normal map.",
            palette: &[0x8E6D4B, 0xC4AD93, 0x4A3A2A],
        },
        LibraryAsset {
            id: "a7",
            name: "cliff-tide-timelapse.mp4",
            ext: "mp4",
            kind: AssetKind::Video,
            size_kb: 18022,
            rating: 4,
            folder_idx: Some(1),
            trashed: false,
            recent: true,
            sha256_tag: "sha-cliff-07",
            meta: "0:42 · 3840×2160 · 4K 24fps",
            tags: &["motion", "timelapse", "coast"],
            notes: "Tripod sequence captured over 90 minutes.",
            palette: &[],
        },
        LibraryAsset {
            id: "a8",
            name: "PlusJakartaSans-Variable.woff2",
            ext: "woff2",
            kind: AssetKind::Font,
            size_kb: 184,
            rating: 5,
            folder_idx: Some(0),
            trashed: false,
            recent: true,
            sha256_tag: "sha-font-08",
            meta: "Weights 200–800 · Latin Ext",
            tags: &["typography", "sans", "ui"],
            notes: "Primary geometric grotesk tested for body & display.",
            palette: &[0x1C1B18, 0x6B675E, 0xECE9E1],
        },
        LibraryAsset {
            id: "a9",
            name: "drawing-notes.pdf",
            ext: "pdf",
            kind: AssetKind::Doc,
            size_kb: 1229,
            rating: 4,
            folder_idx: Some(3),
            trashed: false,
            recent: true,
            sha256_tag: "sha-pdf-09",
            meta: "7 pages · Full-text indexed",
            tags: &["notes", "contour", "study"],
            notes: "OCR & full-text index match for 'contour' on page 3.",
            palette: &[0xF6F5F1, 0xB35D4B, 0x2F2D29],
        },
        LibraryAsset {
            id: "a10",
            name: "idees.md",
            ext: "md",
            kind: AssetKind::Doc,
            size_kb: 14,
            rating: 5,
            folder_idx: Some(3),
            trashed: false,
            recent: true,
            sha256_tag: "sha-md-10",
            meta: "3 versions · Markdown",
            tags: &["notes", "draft", "editorial"],
            notes: "Working outline for seasonal catalogue and color studies.",
            palette: &[0x7A7263, 0xE4E0D7, 0x24231F],
        },
        LibraryAsset {
            id: "a11",
            name: "atelier-catalogue-2026.csv",
            ext: "csv",
            kind: AssetKind::Doc,
            size_kb: 642,
            rating: 4,
            folder_idx: Some(3),
            trashed: false,
            recent: false,
            sha256_tag: "sha-csv-11",
            meta: "128k rows · =SUM(D2:D405)",
            tags: &["data", "catalogue", "print"],
            notes: "Structured inventory export for annual print editions.",
            palette: &[0x3D7A5E, 0xDCE8E2, 0x2B3A33],
        },
        LibraryAsset {
            id: "a12",
            name: "floating-world.epub",
            ext: "epub",
            kind: AssetKind::Doc,
            size_kb: 2560,
            rating: 4,
            folder_idx: Some(0),
            trashed: false,
            recent: false,
            sha256_tag: "sha-epub-12",
            meta: "26% read · Paper / Sepia / Obsidian",
            tags: &["book", "ukiyo-e", "reference"],
            notes: "Reference edition with annotated chapter notes.",
            palette: &[0x9E7858, 0xEDE4D8, 0x3D3127],
        },
        LibraryAsset {
            id: "a13",
            name: "halden-design-studio.post",
            ext: "post",
            kind: AssetKind::Web,
            size_kb: 412,
            rating: 3,
            folder_idx: None,
            trashed: false,
            recent: false,
            sha256_tag: "sha-web-13",
            meta: "Source URL preserved · Oslo & Paris",
            tags: &["web", "studio", "identity"],
            notes: "Saved bookmark for museum catalogue typography inspiration.",
            palette: &[0x4C7A8A, 0xE6EEF1, 0x223238],
        },
        LibraryAsset {
            id: "a14",
            name: "stoneware-plinth-04.tif",
            ext: "tif",
            kind: AssetKind::Image,
            size_kb: 4710,
            rating: 5,
            folder_idx: Some(0),
            trashed: false,
            recent: true,
            sha256_tag: "sha-tif-14",
            meta: "3800×2850 · 16-bit TIFF",
            tags: &["ceramic", "print", "studio"],
            notes: "Press-ready master for oversized poster edition.",
            palette: &[0x8D887F, 0xD8D3CA, 0x3B3833],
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
        size_bytes: 3_461_120,
        rating: 5,
        folder_id: Some("photo".to_string()),
        trashed: false,
        sha256: "abc123".to_string(),
        tags_json: "[\"coast\"]".to_string(),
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
    nav: NavSection,
    scope: ScopeFilter,
    format_filter: FormatFilter,
    view_mode: ViewMode,
    sort_mode: SortMode,
    settings_tab: SettingsTab,
    dark_mode: bool,
    is_fr: bool,
    assets: Vec<LibraryAsset>,
    selected_asset_id: Option<&'static str>,
    settings_saved_note: bool,
    local_ai_enabled: bool,
    vault_status: Option<String>,
    vault_error: Option<String>,
}

impl SootyApp {
    fn new(_cx: &mut Context<Self>) -> Self {
        Self {
            nav: NavSection::Library,
            scope: ScopeFilter::All,
            format_filter: FormatFilter::All,
            view_mode: ViewMode::Grid,
            sort_mode: SortMode::Recent,
            settings_tab: SettingsTab::General,
            dark_mode: false,
            is_fr: true,
            assets: seed_assets(),
            selected_asset_id: Some("a1"),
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
                accent_fg: 0x0D1715,
                hover_bg: 0x22272F,
                active_bg: 0x262D36,
                selected_bg: 0x1B2B28,
                warn: 0xE3B478,
            }
        } else {
            Palette {
                bg: 0xF6F5F1,
                sidebar_bg: 0xEFECE4,
                card_bg: 0xFFFFFF,
                surface_alt: 0xF3F0E8,
                border: 0xE1DCD2,
                fg: 0x1C1B18,
                muted: 0x6B675E,
                accent: 0x2B5F56,
                accent_fg: 0xFFFFFF,
                hover_bg: 0xE7E3DA,
                active_bg: 0xE2DDD2,
                selected_bg: 0xEBF3F1,
                warn: 0xB35D4B,
            }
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
            0 => asset.recent,
            1 => asset.rating == 5,
            2 => matches!(asset.kind, AssetKind::Raw | AssetKind::Model3d),
            3 => asset.kind == AssetKind::Audio,
            4 => !asset.notes.is_empty(),
            _ => false,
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
                match self.format_filter {
                    FormatFilter::All => true,
                    FormatFilter::Image => a.kind == AssetKind::Image,
                    FormatFilter::Raw => a.kind == AssetKind::Raw,
                    FormatFilter::Video => a.kind == AssetKind::Video,
                    FormatFilter::Audio => a.kind == AssetKind::Audio,
                    FormatFilter::Model3d => a.kind == AssetKind::Model3d,
                    FormatFilter::Font => a.kind == AssetKind::Font,
                    FormatFilter::Doc => a.kind == AssetKind::Doc,
                    FormatFilter::Web => a.kind == AssetKind::Web,
                }
            })
            .cloned()
            .collect();

        match self.sort_mode {
            SortMode::Recent => items.sort_by_key(|a| (!a.recent, a.name.to_ascii_lowercase())),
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
            (ScopeFilter::Recent, if fr { "Récents" } else { "Recent" }),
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
                    .child(label)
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
                    .py(px(7.0))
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
            .gap(px(12.0))
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(2.0))
                    .px(px(6.0))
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
                    .gap(px(12.0))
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
                                    .child(if fr { "DOSSIERS" } else { "FOLDERS" }),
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
                                        "DOSSIERS INTELLIGENTS"
                                    } else {
                                        "SMART FOLDERS"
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
                            .pt(px(4.0))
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
                                    .child(if fr { "FR" } else { "EN" }),
                            ),
                    ),
            )
            .into_any_element()
    }

    fn render_asset_preview(&self, asset: &LibraryAsset, p: &Palette, tall: bool) -> AnyElement {
        let preview_h = if tall { 92.0 } else { 64.0 };
        let bar_zone = if tall { 56.0 } else { 36.0 };

        match asset.kind {
            AssetKind::Image | AssetKind::Raw => {
                let mut bands = div()
                    .flex()
                    .flex_row()
                    .w_full()
                    .h(px(preview_h))
                    .rounded_lg()
                    .overflow_hidden()
                    .border_1()
                    .border_color(rgb(p.border));
                for hex in asset.palette {
                    bands = bands.child(div().flex_1().h_full().bg(rgb(*hex)));
                }
                bands.into_any_element()
            }
            AssetKind::Audio => {
                let mut wave = div()
                    .flex()
                    .flex_row()
                    .items_end()
                    .justify_between()
                    .gap(px(2.0))
                    .w_full()
                    .h(px(bar_zone));
                for amp in AUDIO_WAVEFORM {
                    let bar_h = (amp * bar_zone).max(6.0);
                    wave = wave.child(
                        div()
                            .flex_1()
                            .h(px(bar_h))
                            .rounded_md()
                            .bg(rgb(asset.kind.badge_color())),
                    );
                }
                div()
                    .flex()
                    .flex_col()
                    .justify_between()
                    .w_full()
                    .h(px(preview_h))
                    .p(px(8.0))
                    .rounded_lg()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.surface_alt))
                    .child(wave)
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .text_xs()
                            .text_color(rgb(p.muted))
                            .child("60Hz · 1kHz · 16kHz")
                            .child("0:29"),
                    )
                    .into_any_element()
            }
            AssetKind::Video => div()
                .flex()
                .flex_col()
                .justify_between()
                .w_full()
                .h(px(preview_h))
                .p(px(8.0))
                .rounded_lg()
                .bg(rgb(0x1E2630))
                .child(
                    div()
                        .flex()
                        .items_center()
                        .justify_center()
                        .flex_1()
                        .text_sm()
                        .font_weight(FontWeight::BOLD)
                        .text_color(rgb(0xF4F4F5))
                        .child("▶  0:42 · 4K"),
                )
                .child(
                    div()
                        .w_full()
                        .h(px(4.0))
                        .rounded_md()
                        .bg(rgb(0x3A4654))
                        .child(div().w(px(72.0)).h(px(4.0)).rounded_md().bg(rgb(0x6CB3A4))),
                )
                .into_any_element(),
            AssetKind::Font => div()
                .flex()
                .flex_row()
                .items_center()
                .justify_between()
                .w_full()
                .h(px(preview_h))
                .px(px(12.0))
                .rounded_lg()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(p.surface_alt))
                .child(
                    div()
                        .text_2xl()
                        .font_weight(FontWeight::BOLD)
                        .text_color(rgb(p.fg))
                        .child("Aa"),
                )
                .child(
                    div()
                        .text_xs()
                        .text_color(rgb(p.muted))
                        .child("A g Q 8 & ? r"),
                )
                .into_any_element(),
            AssetKind::Model3d => div()
                .flex()
                .flex_col()
                .items_center()
                .justify_center()
                .gap(px(2.0))
                .w_full()
                .h(px(preview_h))
                .rounded_lg()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(if self.dark_mode { 0x24211D } else { 0xEFEBE4 }))
                .child(
                    div()
                        .text_lg()
                        .font_weight(FontWeight::BOLD)
                        .text_color(rgb(asset.kind.badge_color()))
                        .child("◇ 3D"),
                )
                .child(
                    div()
                        .text_xs()
                        .text_color(rgb(p.muted))
                        .child("LOD0 · PBR / Clay"),
                )
                .into_any_element(),
            AssetKind::Doc => {
                let (badge, line_a, line_b) = match asset.ext {
                    "pdf" => ("PDF", "p.3 · \"contour\" indexed", "7 pages · OCR ok"),
                    "md" => ("MD", "# Seasonal Catalogue", "## Color & paper notes"),
                    "csv" => ("CSV", "col D · =SUM(D2:D405)", "128,420 structured rows"),
                    "epub" => ("EPUB", "Ch. 4 · Floating World", "26% reading progress"),
                    _ => ("DOC", "Indexed document", "Local metadata ready"),
                };
                div()
                    .flex()
                    .flex_col()
                    .justify_center()
                    .gap(px(2.0))
                    .w_full()
                    .h(px(preview_h))
                    .px(px(10.0))
                    .rounded_lg()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.surface_alt))
                    .child(
                        div()
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(asset.kind.badge_color()))
                            .child(badge),
                    )
                    .child(div().text_xs().text_color(rgb(p.fg)).child(line_a))
                    .child(div().text_xs().text_color(rgb(p.muted)).child(line_b))
                    .into_any_element()
            }
            AssetKind::Web => div()
                .flex()
                .flex_col()
                .justify_center()
                .gap(px(4.0))
                .w_full()
                .h(px(preview_h))
                .px(px(10.0))
                .rounded_lg()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(if self.dark_mode { 0x1D282D } else { 0xEAF0F2 }))
                .child(
                    div()
                        .text_xs()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(asset.kind.badge_color()))
                        .child("● ● ●  halden.studio"),
                )
                .child(
                    div()
                        .text_xs()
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
            (FormatFilter::Image, "IMG"),
            (FormatFilter::Raw, "RAW"),
            (FormatFilter::Video, "VIDEO"),
            (FormatFilter::Audio, "AUDIO"),
            (FormatFilter::Model3d, "3D"),
            (FormatFilter::Font, "FONT"),
            (FormatFilter::Doc, "DOC"),
            (FormatFilter::Web, "WEB"),
        ];

        let mut filter_bar = div().flex().flex_wrap().items_center().gap(px(6.0));
        for (idx, (filter, label)) in filters.into_iter().enumerate() {
            let active = self.format_filter == filter;
            filter_bar = filter_bar.child(
                div()
                    .id(("fmt-filter", idx))
                    .px(px(10.0))
                    .py(px(4.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(if active { p.accent } else { p.border }))
                    .bg(rgb(if active { p.accent } else { p.card_bg }))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .text_xs()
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
            (SortMode::Recent, true) => "Tri : Récents",
            (SortMode::Recent, false) => "Sort: Recent",
            (SortMode::Rating, true) => "Tri : Note",
            (SortMode::Rating, false) => "Sort: Rating",
            (SortMode::Size, true) => "Tri : Taille",
            (SortMode::Size, false) => "Sort: Size",
            (SortMode::Name, true) => "Tri : Nom",
            (SortMode::Name, false) => "Sort: Name",
        };

        let content_area: AnyElement = match self.view_mode {
            ViewMode::Grid => {
                let mut grid = div().flex().flex_wrap().gap(px(12.0));
                for (idx, asset) in items.iter().enumerate() {
                    let asset_id = asset.id;
                    let selected = self.selected_asset_id == Some(asset_id);
                    let is_dup = !asset.trashed && self.is_duplicate(asset.sha256_tag);

                    let mut swatch_row = div().flex().items_center().gap(px(4.0));
                    if asset.kind.supports_palette() {
                        for hex in asset.palette {
                            swatch_row = swatch_row.child(
                                div()
                                    .w(px(12.0))
                                    .h(px(10.0))
                                    .rounded_md()
                                    .bg(rgb(*hex))
                                    .border_1()
                                    .border_color(rgb(p.border)),
                            );
                        }
                    }

                    let stars = format!("{}/5 ★", asset.rating);
                    let mut badges = div().flex().items_center().gap(px(6.0)).child(
                        div()
                            .px(px(7.0))
                            .py(px(2.0))
                            .rounded_md()
                            .bg(rgb(asset.kind.badge_color()))
                            .text_color(rgb(0xFFFFFF))
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .child(asset.kind.label()),
                    );
                    if is_dup {
                        badges = badges.child(
                            div()
                                .px(px(6.0))
                                .py(px(2.0))
                                .rounded_md()
                                .bg(rgb(p.surface_alt))
                                .text_color(rgb(p.warn))
                                .text_xs()
                                .child(if fr { "doublon" } else { "dup" }),
                        );
                    }

                    let mut tag_row = div().flex().flex_wrap().gap(px(4.0));
                    for tag in asset.tags.iter().take(3) {
                        tag_row = tag_row.child(
                            div()
                                .px(px(6.0))
                                .py(px(1.0))
                                .rounded_md()
                                .bg(rgb(p.surface_alt))
                                .text_xs()
                                .text_color(rgb(p.muted))
                                .child(format!("#{tag}")),
                        );
                    }

                    grid = grid.child(
                        div()
                            .id(("asset-card", idx))
                            .flex()
                            .flex_col()
                            .w(px(220.0))
                            .p(px(12.0))
                            .gap(px(8.0))
                            .rounded_xl()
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
                                    .justify_between()
                                    .child(badges)
                                    .child(div().text_xs().text_color(rgb(p.muted)).child(stars)),
                            )
                            .child(self.render_asset_preview(asset, p, false))
                            .child(
                                div()
                                    .w_full()
                                    .overflow_hidden()
                                    .text_sm()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.fg))
                                    .child(asset.name),
                            )
                            .child(div().text_xs().text_color(rgb(p.muted)).child(asset.meta))
                            .child(tag_row)
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .justify_between()
                                    .pt(px(2.0))
                                    .child(div().text_xs().text_color(rgb(p.muted)).child(format!(
                                        "{} · {}",
                                        asset.ext,
                                        format_size(asset.size_kb)
                                    )))
                                    .child(swatch_row),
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
                    rows = rows.child(
                        div()
                            .id(("asset-row", idx))
                            .flex()
                            .flex_row()
                            .items_center()
                            .justify_between()
                            .gap(px(12.0))
                            .w_full()
                            .px(px(14.0))
                            .py(px(10.0))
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
                                    .child(
                                        div()
                                            .px(px(7.0))
                                            .py(px(2.0))
                                            .rounded_md()
                                            .bg(rgb(asset.kind.badge_color()))
                                            .text_color(rgb(0xFFFFFF))
                                            .text_xs()
                                            .font_weight(FontWeight::SEMIBOLD)
                                            .child(asset.kind.label()),
                                    )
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
                                    .child(format!("{}/5 ★", asset.rating))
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
            .p(px(22.0))
            .gap(px(16.0))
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
                            .flex_col()
                            .gap(px(2.0))
                            .child(
                                div()
                                    .text_xl()
                                    .font_weight(FontWeight::BOLD)
                                    .text_color(rgb(p.fg))
                                    .child(if fr { "Bibliothèque" } else { "Library" }),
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
                                    .id("view-grid")
                                    .px(px(10.0))
                                    .py(px(6.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(if grid_active {
                                        p.accent
                                    } else {
                                        p.border
                                    }))
                                    .bg(rgb(if grid_active { p.accent } else { p.card_bg }))
                                    .text_xs()
                                    .text_color(rgb(if grid_active {
                                        p.accent_fg
                                    } else {
                                        p.muted
                                    }))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.view_mode = ViewMode::Grid;
                                        cx.notify();
                                    }))
                                    .child(if fr { "Grille" } else { "Grid" }),
                            )
                            .child(
                                div()
                                    .id("view-list")
                                    .px(px(10.0))
                                    .py(px(6.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(if list_active {
                                        p.accent
                                    } else {
                                        p.border
                                    }))
                                    .bg(rgb(if list_active { p.accent } else { p.card_bg }))
                                    .text_xs()
                                    .text_color(rgb(if list_active {
                                        p.accent_fg
                                    } else {
                                        p.muted
                                    }))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.view_mode = ViewMode::List;
                                        cx.notify();
                                    }))
                                    .child(if fr { "Liste" } else { "List" }),
                            )
                            .child(
                                div()
                                    .id("sort-cycle")
                                    .px(px(12.0))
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
                            ),
                    ),
            )
            .child(filter_bar)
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

        let trashed = asset.trashed;
        let mut inner = div()
            .id("inspector-scroll")
            .flex()
            .flex_col()
            .flex_1()
            .min_h_0()
            .w_full()
            .overflow_y_scroll()
            .p(px(18.0))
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
            .child(self.render_asset_preview(asset, p, true))
            .child(
                div()
                    .w_full()
                    .text_base()
                    .font_weight(FontWeight::BOLD)
                    .text_color(rgb(p.fg))
                    .child(asset.name),
            )
            .child(
                div()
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
                    .child(asset.meta),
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
            .w(px(300.0))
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
            AssetKind::Audio,
            AssetKind::Video,
            AssetKind::Model3d,
            AssetKind::Font,
            AssetKind::Doc,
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
                    "Bibliothèque & navigation",
                    "Parcourez vos fichiers par portée (Tout, Non triés, Récents, Doublons, Corbeille) ou par dossier. Filtrez par format en haut et cliquez sur une carte pour ouvrir l’Inspecteur.",
                ),
                (
                    "Inspecteur & notes étoilées",
                    "Modifiez la note (1 à 5 ★), consultez les tags, les notes contextuelles et la palette chromatique (médias visuels uniquement, hors audio et vidéo). Déplacez ou restaurez depuis la corbeille.",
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
                    "IA, MCP, API locale & plugins",
                    "Dans la version web complète et les réglages natifs, gérez les assistants IA via MCP, l’API HTTP locale (127.0.0.1:41590/api/v1) et les plugins isolés.",
                ),
            ]
        } else {
            vec![
                (
                    "Library & Navigation",
                    "Browse files by scope (All, Unsorted, Recent, Duplicates, Trash) or folder. Filter by media type in the header and click any card to inspect its details.",
                ),
                (
                    "Inspector & Star Ratings",
                    "Update 1–5 star ratings, review tags, contextual notes, and dominant colors (visual assets only; audio and video are excluded). Move items to Trash or restore them.",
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
                    "AI, MCP, Local API & Plugins",
                    "Manage local AI search preferences, MCP assistant permissions, the Eagle-compatible local HTTP API (127.0.0.1:41590/api/v1), and sandboxed plugins.",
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
                                .text_color(rgb(p.accent))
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
                    "OS: {} · Arch: {} · Renderer: GPUI 0.2",
                    std::env::consts::OS,
                    std::env::consts::ARCH
                )))
                .child(div().text_xs().text_color(rgb(p.muted)).child(if fr {
                    "Rendu Direct3D 11 / Vulkan sans fondu bloquant au démarrage pour compatibilité Adreno X1-45."
                } else {
                    "Direct3D 11 / Vulkan opaque first frame for reliable Qualcomm Adreno X1-45 startup."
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
    tracing_subscriber::fmt::init();
    Application::new().run(|cx: &mut App| {
        let bounds = Bounds::centered(None, size(px(1280.0), px(800.0)), cx);
        let options = WindowOptions {
            window_bounds: Some(WindowBounds::Windowed(bounds)),
            window_min_size: Some(size(px(880.0), px(560.0))),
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
        tracing::info!("optimal acuity UI initialized (1280x800)");
    });
}
