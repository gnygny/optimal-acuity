#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

mod analyzer;
mod audio_synth;
mod crypto;
mod eagle;
mod mesh3d;
mod models;
mod settings;
mod themes;
mod vault_db;

use std::borrow::Cow;
use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::time::Duration;

use gpui::{
    AnyElement, App, Application, AssetSource, AsyncApp, Bounds, ClickEvent, ColorSpace, Context,
    ExternalPaths, FocusHandle, Focusable, FontWeight, KeyDownEvent, MouseButton, MouseDownEvent,
    MouseMoveEvent, MouseUpEvent, ObjectFit, PathBuilder, Result as GpuiResult, Rgba,
    ScrollWheelEvent, SharedString, Task, TitlebarOptions, WeakEntity, Window,
    WindowBackgroundAppearance, WindowBounds, WindowOptions, canvas, div, img, linear_color_stop,
    linear_gradient, point, prelude::*, px, rgb, rgba, size, svg,
};

use analyzer::{FileAnalysisReportItem, analyze_dropped_paths};
use audio_synth::NativeAudioPlayer;
use eagle::{
    open_external_native, pick_eagle_folder_native, pick_files_native, sample_eagle_assets,
    scan_eagle_library_dir,
};
use mesh3d::{build_amphora_faces, build_rgb_histogram, build_spectrum_64};
use models::{
    AUDIO_SPECTRUM, AssetKind, CSV_PREVIEW_ROWS, CardAspect, CropMode, EbookTheme, FONT_GLYPHS,
    FolderItem, FormatFilter, LibraryAsset, MasonryStyle, ModalKind, Model3dMode, NavSection,
    Palette, PluginItem, ROTATING_PHRASES_EN, ROTATING_PHRASES_FR, RenameMode,
    SEARCH_SYNTAX_EXAMPLES, ScopeFilter, SettingsTab, SmartFolderItem, SortMode, SpectrumMode,
    TileSize, ViewLayout, apply_rename_rule, best_color_distance, build_media_specs,
    format_matches, format_size, format_time, format_total_duration, matches_color, matches_query,
    seed_assets, seed_folders, seed_plugins, seed_smart_folders,
};
use settings::{
    PersistedAsset, PersistedAssetOverride, PersistedFolder, PersistedLibrary, PersistedSettings,
    PersistedSmartFolder, load_library, load_settings, save_library, save_settings,
};
use themes::{
    COLOR_FILTER_PRESETS, COLOR_THEMES, PlasmaStyle, ThemeFamily, TransparencyPreset, get_theme,
    tint_hex, with_alpha,
};

#[derive(Clone)]
struct CardDragPayload {
    ids: Vec<String>,
    label: String,
    accent: u32,
    accent_fg: u32,
}

struct DraggedCardPreview {
    label: String,
    accent: u32,
    accent_fg: u32,
}

impl Render for DraggedCardPreview {
    fn render(&mut self, _window: &mut Window, _cx: &mut Context<Self>) -> impl IntoElement {
        div()
            .px(px(12.0))
            .py(px(7.0))
            .rounded_md()
            .bg(rgb(self.accent))
            .text_xs()
            .font_weight(FontWeight::SEMIBOLD)
            .text_color(rgb(self.accent_fg))
            .child(self.label.clone())
    }
}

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
            "icons/check.svg" => Some(include_bytes!("../assets/icons/check.svg")),
            "icons/palette.svg" => Some(include_bytes!("../assets/icons/palette.svg")),
            "icons/sliders.svg" => Some(include_bytes!("../assets/icons/sliders.svg")),
            "icons/sparkles.svg" => Some(include_bytes!("../assets/icons/sparkles.svg")),
            "icons/help.svg" => Some(include_bytes!("../assets/icons/help.svg")),
            "icons/masonry.svg" => Some(include_bytes!("../assets/icons/masonry.svg")),
            "icons/contact.svg" => Some(include_bytes!("../assets/icons/contact.svg")),
            "icons/timeline.svg" => Some(include_bytes!("../assets/icons/timeline.svg")),
            "icons/repeat.svg" => Some(include_bytes!("../assets/icons/repeat.svg")),
            "icons/volume.svg" => Some(include_bytes!("../assets/icons/volume.svg")),
            "icons/mute.svg" => Some(include_bytes!("../assets/icons/mute.svg")),
            "icons/maximize.svg" => Some(include_bytes!("../assets/icons/maximize.svg")),
            "icons/eye.svg" => Some(include_bytes!("../assets/icons/eye.svg")),
            "icons/globe.svg" => Some(include_bytes!("../assets/icons/globe.svg")),
            "icons/keyboard.svg" => Some(include_bytes!("../assets/icons/keyboard.svg")),
            "icons/x.svg" => Some(include_bytes!("../assets/icons/x.svg")),
            "icons/layers.svg" => Some(include_bytes!("../assets/icons/layers.svg")),
            "icons/columns.svg" => Some(include_bytes!("../assets/icons/columns.svg")),
            "icons/app_icon.png" => Some(include_bytes!("../assets/icons/app_icon.png")),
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
                "icons/check.svg",
                "icons/palette.svg",
                "icons/sliders.svg",
                "icons/sparkles.svg",
                "icons/help.svg",
                "icons/masonry.svg",
                "icons/contact.svg",
                "icons/timeline.svg",
                "icons/repeat.svg",
                "icons/volume.svg",
                "icons/mute.svg",
                "icons/maximize.svg",
                "icons/eye.svg",
                "icons/globe.svg",
                "icons/keyboard.svg",
                "icons/x.svg",
                "icons/layers.svg",
                "icons/columns.svg",
                "icons/app_icon.png",
            ],
            _ => &[],
        };
        Ok(items.iter().map(|s| SharedString::from(*s)).collect())
    }
}

fn run_vault_self_test() -> Result<String, String> {
    let salt = [0x42u8; 32];
    let master = crypto::MasterKey::derive_argon2id("sooty-native-self-test", &salt)
        .map_err(|e| e.to_string())?;
    let x25519_ss = [0x11u8; 32];
    let mlkem_ss = [0x22u8; 32];
    let hybrid_key = crypto::MasterKey::combine_hybrid_kem(&x25519_ss, &mlkem_ss);
    let sealed = crypto::seal_aead(&hybrid_key, b"sooty-vault-ok").map_err(|e| e.to_string())?;
    let opened = crypto::open_aead(&hybrid_key, &sealed).map_err(|e| e.to_string())?;
    if opened != b"sooty-vault-ok" {
        return Err("AEAD round-trip payload mismatch".to_string());
    }
    let mut key_hex = String::with_capacity(64);
    for byte in master.as_bytes() {
        let _ = std::fmt::Write::write_fmt(&mut key_hex, format_args!("{byte:02x}"));
    }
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
    ai_describe_mode: bool,
    show_search_help: bool,
    nav: NavSection,
    scope: ScopeFilter,
    format_filter: FormatFilter,
    layout: ViewLayout,
    masonry_style: MasonryStyle,
    custom_order: Vec<String>,
    analysis_report: Vec<FileAnalysisReportItem>,
    tile_size: TileSize,
    card_aspect: CardAspect,
    show_captions: bool,
    show_meta: bool,
    show_tags: bool,
    show_palette_bar: bool,
    show_display_popover: bool,
    show_color_bar: bool,
    color_filter_hex: Option<u32>,
    min_coverage: u8,
    sort_mode: SortMode,
    select_mode: bool,
    selected_ids: HashSet<String>,
    undo_snapshot: Option<Vec<LibraryAsset>>,
    similar_source_id: Option<String>,
    settings_tab: SettingsTab,
    dark_mode: bool,
    theme_id: &'static str,
    theme_family: ThemeFamily,
    plasma_enabled: bool,
    plasma_style: PlasmaStyle,
    plasma_intensity: u8,
    plasma_speed: u8,
    plasma_paused: bool,
    plasma_phase: f32,
    transparency_preset: TransparencyPreset,
    show_theme_drawer: bool,
    is_fr: bool,
    phrase_idx: usize,
    // Interactive media & playback state
    audio_player: NativeAudioPlayer,
    audio_playing: bool,
    audio_time_sec: f32,
    audio_loop: bool,
    audio_speed: f32,
    audio_muted: bool,
    audio_volume: f32,
    spectrum_mode: SpectrumMode,
    video_playing: bool,
    video_time_sec: f32,
    video_loop: bool,
    video_speed: f32,
    video_muted: bool,
    model3d_mode: Model3dMode,
    model3d_spin: bool,
    model3d_yaw: f32,
    model3d_pitch: f32,
    model3d_dragging: bool,
    model3d_last_x: f32,
    model3d_last_y: f32,
    media_task: Option<Task<()>>,
    // Responsive layout & hover state
    viewport_w: f32,
    viewport_h: f32,
    sidebar_open: bool,
    hovered_palette_hex: Option<u32>,
    hovered_color_preset_idx: Option<usize>,
    hovered_stat_hex: Option<u32>,
    // Eagle import state
    eagle_status: Option<String>,
    eagle_error: Option<String>,
    // Inspector interactive controls
    font_weight_val: u16,
    ebook_size: f32,
    ebook_serif: bool,
    ebook_theme: EbookTheme,
    pdf_highlight: bool,
    active_palette_hex: Option<u32>,
    confirm_delete_id: Option<String>,
    next_stack_id: u32,
    // Batch rename & modals
    modal: ModalKind,
    lightbox_scroll_acc: f32,
    lightbox_fullscreen: bool,
    lightbox_w: f32,
    lightbox_h: f32,
    lightbox_resizing: bool,
    qw_fullscreen: bool,
    qw_w: f32,
    qw_h: f32,
    qw_scroll: f32,
    qw_resizing: bool,
    qw_slider_dragging: bool,
    resize_last_x: f32,
    resize_last_y: f32,
    rename_mode: RenameMode,
    rename_counter: usize,
    folder_editor_idx: Option<usize>,
    folder_editor_name: String,
    smart_editor_idx: Option<usize>,
    smart_editor_name: String,
    smart_editor_query: String,
    smart_editor_focus: usize,
    // Data
    assets: Vec<LibraryAsset>,
    folders: Vec<FolderItem>,
    smart_folders: Vec<SmartFolderItem>,
    plugins: Vec<PluginItem>,
    selected_asset_id: Option<String>,
    last_selected_id: Option<String>,
    toast: Option<String>,
    local_ai_enabled: bool,
    vault_status: Option<String>,
    vault_error: Option<String>,
    import_seq: u32,
}

impl Focusable for SootyApp {
    fn focus_handle(&self, _cx: &App) -> FocusHandle {
        self.focus_handle.clone()
    }
}

impl Drop for SootyApp {
    fn drop(&mut self) {
        let _ = save_settings(&self.build_settings_snapshot());
        let _ = save_library(&self.build_library_snapshot());
    }
}

fn known_bundled_image(path: &str) -> Option<&'static str> {
    match path {
        "images/dusk_sea.jpg" => Some("images/dusk_sea.jpg"),
        "images/stoneware_plinth.jpg" => Some("images/stoneware_plinth.jpg"),
        "images/celadon_poster.jpg" => Some("images/celadon_poster.jpg"),
        "images/eucalyptus_vase.jpg" => Some("images/eucalyptus_vase.jpg"),
        "images/raw_pavilion.jpg" => Some("images/raw_pavilion.jpg"),
        "images/cliff_timelapse.jpg" => Some("images/cliff_timelapse.jpg"),
        _ => None,
    }
}

fn asset_to_persisted(a: &LibraryAsset) -> PersistedAsset {
    PersistedAsset {
        id: a.id.clone(),
        name: a.name.clone(),
        original_name: a.original_name.clone(),
        ext: a.ext.clone(),
        kind: a.kind.as_id().to_string(),
        size_kb: a.size_kb,
        rating: a.rating,
        folder_idx: a.folder_idx,
        trashed: a.trashed,
        recent: a.recent,
        age_days: a.age_days,
        sha256_tag: a.sha256_tag.clone(),
        dimensions: a.dimensions.clone(),
        width: a.width,
        height: a.height,
        duration_sec: a.duration_sec,
        bpm: a.bpm,
        fps: a.fps,
        faces_count: a.faces_count,
        image_path: a.image_path.map(str::to_string),
        file_path: a.file_path.clone(),
        source_url: a.source_url.clone(),
        tags: a.tags.clone(),
        notes: a.notes.clone(),
        stack_id: a.stack_id,
        crop_mode: a.crop_mode.as_id().to_string(),
        annotations: a.annotations,
        markdown_body: a.markdown_body.clone(),
        markdown_versions: a.markdown_versions.clone(),
    }
}

fn persisted_to_asset(pa: PersistedAsset) -> LibraryAsset {
    let image_path = pa.image_path.as_deref().and_then(known_bundled_image);
    LibraryAsset {
        id: pa.id,
        name: pa.name,
        original_name: pa.original_name,
        ext: pa.ext,
        kind: AssetKind::from_id(&pa.kind),
        size_kb: pa.size_kb,
        rating: pa.rating,
        folder_idx: pa.folder_idx,
        trashed: pa.trashed,
        recent: pa.recent,
        age_days: pa.age_days,
        sha256_tag: pa.sha256_tag,
        dimensions: pa.dimensions,
        width: pa.width,
        height: pa.height,
        duration_sec: pa.duration_sec,
        bpm: pa.bpm,
        musical_key: None,
        sample_rate: None,
        channels: None,
        codec: None,
        fps: pa.fps,
        faces_count: pa.faces_count,
        ocr_text: "",
        ai_desc: "",
        image_path,
        file_path: pa.file_path,
        meta: "Local file",
        exif: None,
        source_url: pa.source_url,
        tags: pa.tags,
        notes: pa.notes,
        stack_id: pa.stack_id,
        crop_mode: CropMode::from_id(&pa.crop_mode),
        annotations: pa.annotations,
        markdown_body: pa.markdown_body,
        markdown_versions: pa.markdown_versions,
        palette: &[],
    }
}

impl SootyApp {
    fn new(cx: &mut Context<Self>) -> Self {
        let saved = load_settings();
        let saved_lib = load_library();
        let deleted_seeds: HashSet<String> = saved_lib.deleted_seed_ids.into_iter().collect();
        let override_map: HashMap<String, PersistedAssetOverride> = saved_lib
            .asset_overrides
            .into_iter()
            .map(|o| (o.id.clone(), o))
            .collect();
        let mut initial_assets: Vec<LibraryAsset> = saved_lib
            .added_assets
            .into_iter()
            .map(persisted_to_asset)
            .collect();
        for mut seed in seed_assets() {
            if deleted_seeds.contains(&seed.id) {
                continue;
            }
            if let Some(ov) = override_map.get(&seed.id) {
                if !ov.name.is_empty() {
                    seed.name = ov.name.clone();
                }
                seed.rating = ov.rating.min(5);
                seed.folder_idx = ov.folder_idx;
                seed.trashed = ov.trashed;
                seed.tags = ov.tags.clone();
                seed.notes = ov.notes.clone();
                seed.crop_mode = CropMode::from_id(&ov.crop_mode);
            }
            initial_assets.push(seed);
        }
        let initial_folders: Vec<FolderItem> = match saved_lib.folders {
            Some(list) => list
                .into_iter()
                .map(|f| FolderItem {
                    name_fr: f.name_fr,
                    name_en: f.name_en,
                })
                .collect(),
            None => seed_folders(),
        };
        let initial_smart_folders: Vec<SmartFolderItem> = match saved_lib.smart_folders {
            Some(list) => list
                .into_iter()
                .map(|sf| SmartFolderItem {
                    name_fr: sf.name_fr,
                    name_en: sf.name_en,
                    query: sf.query,
                })
                .collect(),
            None => seed_smart_folders(),
        };
        let theme_id = get_theme(&saved.theme_id).id;
        let mut app = Self {
            focus_handle: cx.focus_handle(),
            search_query: String::new(),
            search_focused: false,
            ai_describe_mode: false,
            show_search_help: false,
            nav: NavSection::Library,
            scope: ScopeFilter::All,
            format_filter: FormatFilter::All,
            layout: ViewLayout::from_id(&saved.layout),
            masonry_style: MasonryStyle::from_id(&saved.masonry_style),
            custom_order: saved.asset_order,
            analysis_report: Vec::new(),
            tile_size: TileSize::from_id(&saved.tile_size),
            card_aspect: CardAspect::from_id(&saved.card_aspect),
            show_captions: saved.show_captions,
            show_meta: saved.show_meta,
            show_tags: saved.show_tags,
            show_palette_bar: saved.show_palette_bar,
            show_display_popover: false,
            show_color_bar: false,
            color_filter_hex: None,
            min_coverage: 0,
            sort_mode: SortMode::from_id(&saved.sort_mode),
            select_mode: false,
            selected_ids: HashSet::new(),
            undo_snapshot: None,
            similar_source_id: None,
            settings_tab: SettingsTab::from_id(&saved.settings_tab),
            dark_mode: saved.dark_mode,
            theme_id,
            theme_family: ThemeFamily::from_id(&saved.theme_family),
            plasma_enabled: saved.plasma_enabled,
            plasma_style: PlasmaStyle::from_id(&saved.plasma_style),
            plasma_intensity: saved.plasma_intensity.clamp(10, 100),
            plasma_speed: saved.plasma_speed.clamp(15, 100),
            plasma_paused: saved.plasma_paused,
            plasma_phase: 0.0,
            transparency_preset: TransparencyPreset::from_id(&saved.transparency_preset),
            show_theme_drawer: false,
            is_fr: saved.is_fr,
            phrase_idx: 0,
            audio_player: NativeAudioPlayer::default(),
            audio_playing: false,
            audio_time_sec: 0.0,
            audio_loop: saved.audio_loop,
            audio_speed: saved.audio_speed.clamp(0.5, 2.0),
            audio_muted: saved.audio_muted,
            audio_volume: saved.audio_volume.clamp(0.0, 1.0),
            spectrum_mode: SpectrumMode::from_id(&saved.spectrum_mode),
            video_playing: false,
            video_time_sec: 0.0,
            video_loop: saved.video_loop,
            video_speed: saved.video_speed.clamp(0.5, 2.0),
            video_muted: saved.video_muted,
            model3d_mode: Model3dMode::from_id(&saved.model3d_mode),
            model3d_spin: saved.model3d_spin,
            model3d_yaw: 0.55,
            model3d_pitch: 0.32,
            model3d_dragging: false,
            model3d_last_x: 0.0,
            model3d_last_y: 0.0,
            media_task: None,
            viewport_w: 1280.0,
            viewport_h: 800.0,
            sidebar_open: saved.sidebar_open,
            hovered_palette_hex: None,
            hovered_color_preset_idx: None,
            hovered_stat_hex: None,
            eagle_status: None,
            eagle_error: None,
            font_weight_val: saved.font_weight_val.clamp(400, 800),
            ebook_size: saved.ebook_size.clamp(11.0, 20.0),
            ebook_serif: saved.ebook_serif,
            ebook_theme: EbookTheme::from_id(&saved.ebook_theme),
            pdf_highlight: saved.pdf_highlight,
            active_palette_hex: None,
            confirm_delete_id: None,
            next_stack_id: 1,
            modal: ModalKind::None,
            lightbox_scroll_acc: 0.0,
            lightbox_fullscreen: false,
            lightbox_w: 1040.0,
            lightbox_h: 720.0,
            lightbox_resizing: false,
            qw_fullscreen: false,
            qw_w: 760.0,
            qw_h: 540.0,
            qw_scroll: 0.0,
            qw_resizing: false,
            qw_slider_dragging: false,
            resize_last_x: 0.0,
            resize_last_y: 0.0,
            rename_mode: RenameMode::Number,
            rename_counter: 1,
            folder_editor_idx: None,
            folder_editor_name: String::new(),
            smart_editor_idx: None,
            smart_editor_name: String::new(),
            smart_editor_query: String::new(),
            smart_editor_focus: 0,
            assets: initial_assets,
            folders: initial_folders,
            smart_folders: initial_smart_folders,
            plugins: seed_plugins(),
            selected_asset_id: None,
            last_selected_id: None,
            toast: None,
            local_ai_enabled: saved.local_ai_enabled,
            vault_status: None,
            vault_error: None,
            import_seq: saved_lib.import_seq.max(1),
        };
        if app.plasma_enabled && !app.plasma_paused {
            app.ensure_media_loop(cx);
        }
        app
    }

    fn build_settings_snapshot(&self) -> PersistedSettings {
        PersistedSettings {
            dark_mode: self.dark_mode,
            is_fr: self.is_fr,
            theme_id: self.theme_id.to_string(),
            theme_family: self.theme_family.as_id().to_string(),
            plasma_enabled: self.plasma_enabled,
            plasma_style: self.plasma_style.as_id().to_string(),
            plasma_intensity: self.plasma_intensity,
            plasma_speed: self.plasma_speed,
            plasma_paused: self.plasma_paused,
            transparency_preset: self.transparency_preset.as_id().to_string(),
            layout: self.layout.as_id().to_string(),
            masonry_style: self.masonry_style.as_id().to_string(),
            asset_order: self.custom_order.clone(),
            tile_size: self.tile_size.as_id().to_string(),
            card_aspect: self.card_aspect.as_id().to_string(),
            sort_mode: self.sort_mode.as_id().to_string(),
            show_captions: self.show_captions,
            show_meta: self.show_meta,
            show_tags: self.show_tags,
            show_palette_bar: self.show_palette_bar,
            sidebar_open: self.sidebar_open,
            local_ai_enabled: self.local_ai_enabled,
            settings_tab: self.settings_tab.as_id().to_string(),
            audio_loop: self.audio_loop,
            audio_speed: self.audio_speed,
            audio_muted: self.audio_muted,
            audio_volume: self.audio_volume,
            spectrum_mode: self.spectrum_mode.as_id().to_string(),
            video_loop: self.video_loop,
            video_speed: self.video_speed,
            video_muted: self.video_muted,
            model3d_mode: self.model3d_mode.as_id().to_string(),
            model3d_spin: self.model3d_spin,
            font_weight_val: self.font_weight_val,
            ebook_size: self.ebook_size,
            ebook_serif: self.ebook_serif,
            ebook_theme: self.ebook_theme.as_id().to_string(),
            pdf_highlight: self.pdf_highlight,
        }
    }

    fn persist_settings(&self) {
        if let Err(err) = save_settings(&self.build_settings_snapshot()) {
            tracing::warn!("Failed to persist settings: {err}");
        }
    }

    fn build_library_snapshot(&self) -> PersistedLibrary {
        let seed_ids: HashSet<String> = seed_assets().into_iter().map(|a| a.id).collect();
        let current_ids: HashSet<&str> = self.assets.iter().map(|a| a.id.as_str()).collect();
        let added_assets = self
            .assets
            .iter()
            .filter(|a| !seed_ids.contains(&a.id))
            .map(asset_to_persisted)
            .collect();
        let asset_overrides = self
            .assets
            .iter()
            .filter(|a| seed_ids.contains(&a.id))
            .map(|a| PersistedAssetOverride {
                id: a.id.clone(),
                name: a.name.clone(),
                rating: a.rating,
                folder_idx: a.folder_idx,
                trashed: a.trashed,
                tags: a.tags.clone(),
                notes: a.notes.clone(),
                crop_mode: a.crop_mode.as_id().to_string(),
            })
            .collect();
        let deleted_seed_ids = seed_ids
            .into_iter()
            .filter(|id| !current_ids.contains(id.as_str()))
            .collect();
        let folders = Some(
            self.folders
                .iter()
                .map(|f| PersistedFolder {
                    name_fr: f.name_fr.clone(),
                    name_en: f.name_en.clone(),
                })
                .collect(),
        );
        let smart_folders = Some(
            self.smart_folders
                .iter()
                .map(|sf| PersistedSmartFolder {
                    name_fr: sf.name_fr.clone(),
                    name_en: sf.name_en.clone(),
                    query: sf.query.clone(),
                })
                .collect(),
        );
        PersistedLibrary {
            import_seq: self.import_seq.max(1),
            added_assets,
            deleted_seed_ids,
            asset_overrides,
            folders,
            smart_folders,
        }
    }

    fn persist_library(&self) {
        if let Err(err) = save_library(&self.build_library_snapshot()) {
            tracing::warn!("Failed to persist library: {err}");
        }
    }

    fn root_bg(&self, p: &Palette) -> Rgba {
        rgba(with_alpha(
            p.bg,
            self.transparency_preset.root_alpha(self.plasma_enabled),
        ))
    }

    fn sidebar_bg(&self, p: &Palette) -> Rgba {
        rgba(with_alpha(
            p.sidebar_bg,
            self.transparency_preset.sidebar_alpha(self.plasma_enabled),
        ))
    }

    fn card_bg(&self, p: &Palette) -> Rgba {
        rgba(with_alpha(
            p.card_bg,
            self.transparency_preset.card_alpha(self.plasma_enabled),
        ))
    }

    fn reset_appearance(&mut self, cx: &mut Context<Self>) {
        let def = PersistedSettings::default();
        self.theme_id = get_theme(&def.theme_id).id;
        self.theme_family = ThemeFamily::from_id(&def.theme_family);
        self.plasma_enabled = def.plasma_enabled;
        self.plasma_style = PlasmaStyle::from_id(&def.plasma_style);
        self.plasma_intensity = def.plasma_intensity;
        self.plasma_speed = def.plasma_speed;
        self.plasma_paused = def.plasma_paused;
        self.transparency_preset = TransparencyPreset::from_id(&def.transparency_preset);
        self.persist_settings();
        if self.plasma_enabled && !self.plasma_paused {
            self.ensure_media_loop(cx);
        }
        cx.notify();
    }

    fn render_plasma_backdrop(&self, p: &Palette) -> AnyElement {
        if !self.plasma_enabled {
            return div().into_any_element();
        }
        let th = get_theme(self.theme_id);
        let dark = self.dark_mode;
        let style = self.plasma_style;
        let phase = self.plasma_phase;
        let intensity = (self.plasma_intensity as f32 / 100.0).clamp(0.0, 1.0);
        let stops = if dark {
            th.plasma_dark
        } else {
            th.plasma_light
        };
        let [c1, c2, c3, c4] = stops;
        let accent = p.accent;
        let base_hex = if dark {
            tint_hex(0x090C10, c4, 0.62 * intensity)
        } else {
            tint_hex(0xF5F1E8, c4, 0.66 * intensity)
        };
        let base_alpha = match self.transparency_preset {
            TransparencyPreset::Solid => 0xF8,
            TransparencyPreset::Frosted => 0xDA,
            TransparencyPreset::Crystal => 0xB2,
            TransparencyPreset::Clear => 0x86,
        };
        let glow_scale = intensity
            * match self.transparency_preset {
                TransparencyPreset::Solid => 0.90,
                TransparencyPreset::Frosted => 1.0,
                TransparencyPreset::Crystal => 1.0,
                TransparencyPreset::Clear => 1.0,
            };
        let wash_a = (glow_scale * if dark { 232.0 } else { 216.0 }).round() as u32;
        let wash_b = (glow_scale * if dark { 176.0 } else { 158.0 }).round() as u32;
        let wash_c = (glow_scale * if dark { 132.0 } else { 112.0 }).round() as u32;
        let angle_a = (135.0 + phase.sin() * 24.0).rem_euclid(360.0);
        let angle_b = (225.0 + (phase * 0.65).cos() * 28.0).rem_euclid(360.0);
        let angle_c = (315.0 + (phase * 0.42).sin() * 32.0).rem_euclid(360.0);

        let bg_canvas = canvas(
            |_, _, _| (),
            move |bounds, (), window, _| {
                fn fill_ellipse(
                    window: &mut Window,
                    cx_pt: f32,
                    cy_pt: f32,
                    rx: f32,
                    ry: f32,
                    col: u32,
                    alpha: u32,
                ) {
                    let steps = 40usize;
                    let mut pb = PathBuilder::fill();
                    for i in 0..steps {
                        let ang = (i as f32 / steps as f32) * std::f32::consts::TAU;
                        let x = cx_pt + ang.cos() * rx;
                        let y = cy_pt + ang.sin() * ry;
                        if i == 0 {
                            pb.move_to(point(px(x), px(y)));
                        } else {
                            pb.line_to(point(px(x), px(y)));
                        }
                    }
                    pb.close();
                    if let Ok(path) = pb.build() {
                        window.paint_path(path, rgba(with_alpha(col, alpha.min(0xFF))));
                    }
                }

                let ox = f32::from(bounds.origin.x);
                let oy = f32::from(bounds.origin.y);
                let w = f32::from(bounds.size.width).max(64.0);
                let h = f32::from(bounds.size.height).max(64.0);

                // 34 concentric ultra-fine Gaussian-feathered rings for dense, silky radial blooms
                let paint_orb = |win: &mut Window,
                                 cx_f: f32,
                                 cy_f: f32,
                                 rx_f: f32,
                                 ry_f: f32,
                                 col: u32,
                                 peak: f32| {
                    let cx_p = ox + w * cx_f;
                    let cy_p = oy + h * cy_f;
                    let rx_p = w * rx_f;
                    let ry_p = h * ry_f;
                    let layers = 34usize;
                    for i in 0..layers {
                        let t = i as f32 / (layers - 1) as f32;
                        let scale = 1.0 - t * 0.90;
                        let bell = 0.34 + 1.65 * (1.0 - (1.0 - t) * (1.0 - t));
                        let a_f = (peak * glow_scale / layers as f32) * bell * 255.0;
                        let a = a_f.round().clamp(1.0, 64.0) as u32;
                        if a >= 1 {
                            fill_ellipse(win, cx_p, cy_p, rx_p * scale, ry_p * scale, col, a);
                        }
                    }
                };

                match style {
                    PlasmaStyle::Aurora => {
                        let d1 = phase.sin() * 0.08;
                        let d2 = (phase * 0.72 + 1.4).cos() * 0.07;
                        let d3 = (phase * 0.54 + 2.6).sin() * 0.09;
                        paint_orb(window, 0.16 + d1, 0.20 + d2, 0.58, 0.52, c1, 0.98);
                        paint_orb(window, 0.82 - d2, 0.28 + d3, 0.56, 0.48, c2, 0.94);
                        paint_orb(window, 0.48 + d3, 0.86 - d1, 0.66, 0.50, c3, 0.88);
                        paint_orb(window, 0.22 - d3, 0.76 + d2, 0.50, 0.44, c4, 0.78);
                        paint_orb(window, 0.86 - d1, 0.82 - d2, 0.48, 0.46, accent, 0.70);
                    }
                    PlasmaStyle::Drift => {
                        let a = phase * 0.65;
                        paint_orb(
                            window,
                            0.24 + a.cos() * 0.16,
                            0.32 + a.sin() * 0.14,
                            0.52,
                            0.56,
                            c1,
                            0.96,
                        );
                        paint_orb(
                            window,
                            0.74 + (a + 2.1).cos() * 0.16,
                            0.64 + (a + 2.1).sin() * 0.14,
                            0.54,
                            0.52,
                            c2,
                            0.90,
                        );
                        paint_orb(
                            window,
                            0.50 + (a + 4.2).cos() * 0.14,
                            0.20 + (a + 4.2).sin() * 0.12,
                            0.48,
                            0.44,
                            c3,
                            0.84,
                        );
                        paint_orb(
                            window,
                            0.78 + (a + 1.0).sin() * 0.12,
                            0.22 + (a + 1.0).cos() * 0.12,
                            0.42,
                            0.42,
                            accent,
                            0.72,
                        );
                    }
                    PlasmaStyle::Prism => {
                        let rot = phase * 0.45;
                        let cx_m = ox + w * 0.52;
                        let cy_m = oy + h * 0.48;
                        let radius = w.max(h) * 0.96;
                        let rays = [
                            (0.0_f32, c1, 0.48_f32),
                            (1.25, c2, 0.44),
                            (2.55, c3, 0.42),
                            (3.85, c4, 0.38),
                            (5.05, accent, 0.34),
                        ];
                        for (offset, col, peak) in rays {
                            for sub in 0..8 {
                                let sf = sub as f32 / 7.0;
                                let half_w = 0.72 * (1.0 - sf * 0.72);
                                let center = rot + offset + 0.45;
                                let a0 = center - half_w;
                                let a1 = center + half_w;
                                let mut wedge = PathBuilder::fill();
                                wedge.move_to(point(px(cx_m), px(cy_m)));
                                for s in 0..=10 {
                                    let ang = a0 + (a1 - a0) * (s as f32 / 10.0);
                                    wedge.line_to(point(
                                        px(cx_m + ang.cos() * radius),
                                        px(cy_m + ang.sin() * radius),
                                    ));
                                }
                                wedge.close();
                                let alpha = (peak * glow_scale / 8.0 * 255.0).round() as u32;
                                if alpha >= 1
                                    && let Ok(path) = wedge.build()
                                {
                                    window.paint_path(path, rgba(with_alpha(col, alpha.min(0xFF))));
                                }
                            }
                        }
                        paint_orb(window, 0.52, 0.48, 0.46, 0.46, accent, 0.68);
                        paint_orb(window, 0.26, 0.24, 0.44, 0.44, c2, 0.62);
                        paint_orb(window, 0.78, 0.76, 0.44, 0.44, c3, 0.62);
                    }
                }
            },
        )
        .size_full();

        // Combine continuous hardware-interpolated Oklab GPU linear gradients with radial blooms
        div()
            .absolute()
            .inset_0()
            .overflow_hidden()
            .bg(linear_gradient(
                angle_a,
                linear_color_stop(rgba(with_alpha(base_hex, base_alpha)), 0.0),
                linear_color_stop(rgba(with_alpha(c4, wash_a)), 1.0),
            )
            .color_space(ColorSpace::Oklab))
            .child(
                div().absolute().inset_0().bg(linear_gradient(
                    angle_b,
                    linear_color_stop(rgba(with_alpha(c1, wash_a)), 0.0),
                    linear_color_stop(rgba(with_alpha(c2, 0x00)), 1.0),
                )
                .color_space(ColorSpace::Oklab)),
            )
            .child(
                div().absolute().inset_0().bg(linear_gradient(
                    angle_c,
                    linear_color_stop(rgba(with_alpha(c3, wash_b)), 0.0),
                    linear_color_stop(rgba(with_alpha(c1, 0x00)), 1.0),
                )
                .color_space(ColorSpace::Oklab)),
            )
            .child(
                div().absolute().inset_0().bg(linear_gradient(
                    (angle_a + 90.0).rem_euclid(360.0),
                    linear_color_stop(rgba(with_alpha(accent, wash_c)), 0.0),
                    linear_color_stop(rgba(with_alpha(c2, 0x00)), 1.0),
                )
                .color_space(ColorSpace::Oklab)),
            )
            .child(bg_canvas)
            .into_any_element()
    }

    fn sidebar_visible(&self) -> bool {
        self.sidebar_open && self.viewport_w >= 640.0
    }

    fn sidebar_width(&self) -> f32 {
        if !self.sidebar_visible() {
            return 0.0;
        }
        if self.viewport_w < 1040.0 {
            196.0
        } else if self.viewport_w < 1400.0 {
            220.0
        } else {
            242.0
        }
    }

    fn right_panel_width(&self) -> f32 {
        if self.nav != NavSection::Library {
            return 0.0;
        }
        if !self.show_theme_drawer && self.selected_asset_id.is_none() {
            return 0.0;
        }
        if self.viewport_w < 1060.0 {
            290.0
        } else if self.viewport_w < 1400.0 {
            336.0
        } else if self.viewport_w < 1850.0 {
            372.0
        } else {
            416.0
        }
    }

    fn content_area_width(&self) -> f32 {
        let pad = if self.viewport_w < 980.0 { 28.0 } else { 44.0 };
        (self.viewport_w - self.sidebar_width() - self.right_panel_width() - pad).max(260.0)
    }

    fn reactive_card_width(&self) -> f32 {
        let avail = self.content_area_width();
        let gap = if self.layout == ViewLayout::Contact {
            8.0
        } else {
            14.0
        };
        let target = if self.layout == ViewLayout::Contact {
            self.tile_size.card_width() * 0.72
        } else {
            self.tile_size.card_width()
        };
        let cols = ((avail + gap) / (target + gap)).floor().max(1.0);
        let computed = (avail - gap * (cols - 1.0)) / cols;
        computed.max(150.0)
    }

    fn modal_max_width(&self, desired: f32) -> f32 {
        (self.viewport_w - 32.0).max(280.0).min(desired)
    }

    fn palette(&self) -> Palette {
        Palette::build(
            self.theme_id,
            self.dark_mode,
            self.plasma_enabled,
            self.plasma_intensity,
        )
    }

    fn ensure_media_loop(&mut self, cx: &mut Context<Self>) {
        if self.media_task.is_some() {
            return;
        }
        let executor = cx.background_executor().clone();
        self.media_task = Some(
            cx.spawn(async move |this: WeakEntity<Self>, cx: &mut AsyncApp| {
                loop {
                    executor.timer(Duration::from_millis(50)).await;
                    let keep = this
                        .update(cx, |app, cx| app.tick_media(cx))
                        .unwrap_or(false);
                    if !keep {
                        break;
                    }
                }
            }),
        );
    }

    fn tick_media(&mut self, cx: &mut Context<Self>) -> bool {
        let mut active = false;
        if self.audio_playing {
            active = true;
            let dur = 29.0_f32;
            let next = self.audio_time_sec + 0.05 * self.audio_speed;
            if next >= dur {
                if self.audio_loop {
                    self.audio_time_sec = next - dur;
                } else {
                    self.audio_time_sec = dur;
                    self.audio_playing = false;
                    self.audio_player.stop();
                }
            } else {
                self.audio_time_sec = next;
            }
        }
        if self.video_playing {
            active = true;
            let dur = 42.0_f32;
            let next = self.video_time_sec + 0.05 * self.video_speed;
            if next >= dur {
                if self.video_loop {
                    self.video_time_sec = next - dur;
                } else {
                    self.video_time_sec = dur;
                    self.video_playing = false;
                    if !self.audio_playing {
                        self.audio_player.stop();
                    }
                }
            } else {
                self.video_time_sec = next;
            }
        }
        if self.model3d_spin && !self.model3d_dragging {
            active = true;
            self.model3d_yaw += 0.022;
        }
        if self.plasma_enabled && !self.plasma_paused && self.plasma_intensity > 0 {
            active = true;
            let rate = 0.008 + (self.plasma_speed as f32 / 100.0) * 0.032;
            self.plasma_phase = (self.plasma_phase + rate) % (std::f32::consts::TAU * 16.0);
        }
        if !active {
            self.media_task = None;
        }
        cx.notify();
        active
    }

    fn toggle_audio_play(&mut self, cx: &mut Context<Self>) {
        self.audio_playing = !self.audio_playing;
        if self.audio_playing {
            let eff_vol = if self.audio_muted {
                0.0
            } else {
                self.audio_volume
            };
            self.audio_player.play(124, eff_vol);
            self.ensure_media_loop(cx);
        } else {
            self.audio_player.stop();
        }
        cx.notify();
    }

    fn sync_audio_volume(&mut self) {
        if self.audio_playing {
            let eff_vol = if self.audio_muted {
                0.0
            } else {
                self.audio_volume
            };
            self.audio_player.play(124, eff_vol);
        }
    }

    fn toggle_video_play(&mut self, cx: &mut Context<Self>) {
        self.video_playing = !self.video_playing;
        if self.video_playing {
            if !self.video_muted && !self.audio_playing {
                self.audio_player.play(84, 0.22);
            }
            self.ensure_media_loop(cx);
        } else if !self.audio_playing {
            self.audio_player.stop();
        }
        cx.notify();
    }

    fn toggle_select_id(&mut self, id: &str) {
        if self.selected_ids.contains(id) {
            self.selected_ids.remove(id);
        } else {
            self.selected_ids.insert(id.to_string());
        }
        self.last_selected_id = Some(id.to_string());
    }

    fn select_range_to(&mut self, target_id: &str) {
        let visible_ids: Vec<String> = self.filtered_assets().into_iter().map(|a| a.id).collect();
        let anchor = self
            .last_selected_id
            .as_deref()
            .or(self.selected_asset_id.as_deref());
        let anchor_idx = anchor.and_then(|aid| visible_ids.iter().position(|x| x == aid));
        let target_idx = visible_ids.iter().position(|x| x == target_id);
        if let (Some(a), Some(t)) = (anchor_idx, target_idx) {
            let (lo, hi) = if a <= t { (a, t) } else { (t, a) };
            for id in &visible_ids[lo..=hi] {
                self.selected_ids.insert(id.clone());
            }
            self.select_mode = true;
            self.selected_asset_id = Some(target_id.to_string());
        } else {
            self.toggle_select_id(target_id);
            self.select_mode = !self.selected_ids.is_empty();
        }
    }

    fn handle_item_click(&mut self, id: &str, ev: &ClickEvent) {
        let mods = ev.modifiers();
        if ev.click_count() >= 2 {
            self.show_theme_drawer = false;
            self.selected_asset_id = Some(id.to_string());
            self.last_selected_id = Some(id.to_string());
            self.active_palette_hex = None;
            self.confirm_delete_id = None;
            self.modal = ModalKind::Lightbox;
        } else if mods.shift {
            self.show_theme_drawer = false;
            self.select_range_to(id);
        } else if mods.control || mods.platform {
            self.show_theme_drawer = false;
            self.toggle_select_id(id);
            self.select_mode = !self.selected_ids.is_empty();
            self.selected_asset_id = Some(id.to_string());
        } else if self.select_mode {
            self.toggle_select_id(id);
        } else {
            self.show_theme_drawer = false;
            self.selected_asset_id = Some(id.to_string());
            self.last_selected_id = Some(id.to_string());
            self.selected_ids.clear();
            self.active_palette_hex = None;
            self.confirm_delete_id = None;
        }
    }

    fn delete_asset_and_file(&mut self, id: &str) {
        let file_path = self
            .assets
            .iter()
            .find(|a| a.id == id)
            .and_then(|a| a.file_path.clone());
        let mut disk_err: Option<String> = None;
        let mut deleted_from_disk = false;
        if let Some(fp) = file_path
            && fp.exists()
        {
            match std::fs::remove_file(&fp) {
                Ok(()) => deleted_from_disk = true,
                Err(e) => disk_err = Some(e.to_string()),
            }
        }
        self.push_undo();
        self.assets.retain(|x| x.id != id);
        self.custom_order.retain(|x| x != id);
        self.selected_ids.remove(id);
        self.analysis_report.retain(|r| r.asset_id != id);
        if self.selected_asset_id.as_deref() == Some(id) {
            self.selected_asset_id = None;
        }
        if self.last_selected_id.as_deref() == Some(id) {
            self.last_selected_id = None;
        }
        self.confirm_delete_id = None;
        self.persist_library();
        self.persist_settings();
        self.set_toast(if let Some(err) = disk_err {
            if self.is_fr {
                format!("Retiré · erreur suppression disque : {err}")
            } else {
                format!("Removed · disk delete error: {err}")
            }
        } else if deleted_from_disk {
            if self.is_fr {
                "Fichier supprimé du disque et de l’interface."
            } else {
                "File deleted from disk and interface."
            }
            .to_string()
        } else if self.is_fr {
            "Élément supprimé de l’interface.".to_string()
        } else {
            "Item deleted from interface.".to_string()
        });
    }

    fn delete_selected_assets(&mut self) {
        let mut doomed: HashSet<String> = self.selected_ids.clone();
        if doomed.is_empty()
            && let Some(id) = self.selected_asset_id.clone()
        {
            doomed.insert(id);
        }
        if doomed.is_empty() {
            return;
        }
        self.push_undo();
        let mut deleted_files: usize = 0;
        let mut disk_errors: usize = 0;
        for a in &self.assets {
            if doomed.contains(&a.id)
                && let Some(fp) = &a.file_path
                && fp.exists()
            {
                match std::fs::remove_file(fp) {
                    Ok(()) => deleted_files += 1,
                    Err(_) => disk_errors += 1,
                }
            }
        }
        self.assets.retain(|a| !doomed.contains(&a.id));
        self.custom_order.retain(|id| !doomed.contains(id));
        self.analysis_report
            .retain(|r| !doomed.contains(&r.asset_id));
        if self
            .selected_asset_id
            .as_ref()
            .is_some_and(|id| doomed.contains(id))
        {
            self.selected_asset_id = None;
        }
        if self
            .last_selected_id
            .as_ref()
            .is_some_and(|id| doomed.contains(id))
        {
            self.last_selected_id = None;
        }
        self.selected_ids.clear();
        self.select_mode = false;
        self.confirm_delete_id = None;
        self.persist_library();
        self.persist_settings();
        self.set_toast(if disk_errors > 0 {
            if self.is_fr {
                format!(
                    "{deleted_files} fichier(s) supprimé(s) · \
                     {disk_errors} erreur(s) disque"
                )
            } else {
                format!(
                    "{deleted_files} file(s) deleted · \
                     {disk_errors} disk error(s)"
                )
            }
        } else if deleted_files > 0 {
            if self.is_fr {
                format!("{deleted_files} fichier(s) supprimé(s) du disque.")
            } else {
                format!("{deleted_files} file(s) deleted from disk.")
            }
        } else if self.is_fr {
            "Élément(s) supprimé(s) de l’interface.".to_string()
        } else {
            "Item(s) deleted from interface.".to_string()
        });
    }

    fn save_folder_editor(&mut self) {
        let name = self.folder_editor_name.trim().to_string();
        if name.is_empty() {
            return;
        }
        if let Some(idx) = self.folder_editor_idx {
            if let Some(f) = self.folders.get_mut(idx) {
                f.name_fr = name.clone();
                f.name_en = name.clone();
            }
            self.set_toast(if self.is_fr {
                format!("Dossier renommé « {name} ».")
            } else {
                format!("Folder renamed “{name}”.")
            });
        } else {
            self.folders.push(FolderItem {
                name_fr: name.clone(),
                name_en: name.clone(),
            });
            self.scope = ScopeFilter::Folder(self.folders.len() - 1);
            self.set_toast(if self.is_fr {
                format!("Dossier « {name} » créé.")
            } else {
                format!("Folder “{name}” created.")
            });
        }
        self.folder_editor_idx = None;
        self.folder_editor_name.clear();
        self.modal = ModalKind::None;
        self.persist_library();
    }

    fn delete_folder(&mut self, idx: usize) {
        if idx >= self.folders.len() {
            return;
        }
        let removed = self.folders.remove(idx);
        for a in &mut self.assets {
            match a.folder_idx {
                Some(i) if i == idx => a.folder_idx = None,
                Some(i) if i > idx => a.folder_idx = Some(i - 1),
                _ => {}
            }
        }
        self.scope = match self.scope {
            ScopeFilter::Folder(i) if i == idx => ScopeFilter::All,
            ScopeFilter::Folder(i) if i > idx => ScopeFilter::Folder(i - 1),
            other => other,
        };
        self.persist_library();
        let name = if self.is_fr {
            removed.name_fr
        } else {
            removed.name_en
        };
        self.set_toast(if self.is_fr {
            format!("Dossier « {name} » supprimé.")
        } else {
            format!("Folder “{name}” deleted.")
        });
    }

    fn save_smart_editor(&mut self) {
        let name = self.smart_editor_name.trim().to_string();
        let query = self.smart_editor_query.trim().to_string();
        if name.is_empty() || query.is_empty() {
            return;
        }
        if let Some(idx) = self.smart_editor_idx {
            if let Some(sf) = self.smart_folders.get_mut(idx) {
                sf.name_fr = name.clone();
                sf.name_en = name.clone();
                sf.query = query;
            }
            self.set_toast(if self.is_fr {
                format!("Dossier intelligent « {name} » modifié.")
            } else {
                format!("Smart folder “{name}” updated.")
            });
        } else {
            self.smart_folders.push(SmartFolderItem {
                name_fr: name.clone(),
                name_en: name.clone(),
                query,
            });
            self.scope = ScopeFilter::Smart(self.smart_folders.len() - 1);
            self.set_toast(if self.is_fr {
                format!("Dossier intelligent « {name} » créé.")
            } else {
                format!("Smart folder “{name}” created.")
            });
        }
        self.smart_editor_idx = None;
        self.smart_editor_name.clear();
        self.smart_editor_query.clear();
        self.modal = ModalKind::None;
        self.persist_library();
    }

    fn delete_smart_folder(&mut self, idx: usize) {
        if idx >= self.smart_folders.len() {
            return;
        }
        let removed = self.smart_folders.remove(idx);
        self.scope = match self.scope {
            ScopeFilter::Smart(i) if i == idx => ScopeFilter::All,
            ScopeFilter::Smart(i) if i > idx => ScopeFilter::Smart(i - 1),
            other => other,
        };
        self.persist_library();
        let name = if self.is_fr {
            removed.name_fr
        } else {
            removed.name_en
        };
        self.set_toast(if self.is_fr {
            format!("Dossier intelligent « {name} » supprimé.")
        } else {
            format!("Smart folder “{name}” deleted.")
        });
    }

    fn open_asset_external(&mut self, id: &str) {
        let target = self.assets.iter().find(|a| a.id == id).and_then(|a| {
            a.file_path
                .as_ref()
                .map(|p| p.to_string_lossy().to_string())
                .or_else(|| a.source_url.clone())
        });
        let Some(path_or_url) = target else {
            self.set_toast(if self.is_fr {
                "Aucun fichier disque ou URL externe pour cet exemple."
            } else {
                "No disk file or external URL for this sample item."
            });
            return;
        };
        if let Err(err) = open_external_native(&path_or_url) {
            self.set_toast(if self.is_fr {
                format!("Impossible d’ouvrir : {err}")
            } else {
                format!("Failed to open: {err}")
            });
        }
    }

    fn lightbox_gallery(&self) -> Vec<LibraryAsset> {
        let filtered = self.filtered_assets();
        if !filtered.is_empty() {
            return filtered;
        }
        self.assets.iter().filter(|a| !a.trashed).cloned().collect()
    }

    fn step_lightbox(&mut self, delta: isize) {
        let gallery = self.lightbox_gallery();
        if gallery.len() < 2 {
            return;
        }
        let cur = self
            .selected_asset_id
            .as_deref()
            .and_then(|id| gallery.iter().position(|a| a.id == id))
            .unwrap_or(0);
        let len = gallery.len() as isize;
        let next = (cur as isize + delta).rem_euclid(len) as usize;
        let next_id = gallery[next].id.clone();
        self.selected_asset_id = Some(next_id.clone());
        self.last_selected_id = Some(next_id);
        self.active_palette_hex = None;
        self.confirm_delete_id = None;
    }

    fn qw_metrics(&self, item_count: usize) -> (f32, f32, usize, f32, f32, f32) {
        let mw = if self.qw_fullscreen {
            self.viewport_w
        } else {
            self.qw_w.clamp(420.0, (self.viewport_w - 16.0).max(420.0))
        };
        let mh = if self.qw_fullscreen {
            self.viewport_h
        } else {
            self.qw_h.clamp(300.0, (self.viewport_h - 16.0).max(300.0))
        };
        let inner_w = (mw - 32.0).max(200.0);
        let cols = ((inner_w + 8.0) / 148.0).floor().max(2.0) as usize;
        let tile_w = ((inner_w - ((cols - 1) as f32) * 8.0) / (cols as f32)).max(100.0);
        let rows = item_count.div_ceil(cols);
        let total_h = (rows as f32) * 124.0;
        let view_h = (mh - 102.0).max(120.0);
        let max_scroll = (total_h - view_h).max(0.0);
        (mw, mh, cols, tile_w, view_h, max_scroll)
    }

    fn push_undo(&mut self) {
        self.undo_snapshot = Some(self.assets.clone());
    }

    fn set_toast(&mut self, msg: impl Into<String>) {
        self.toast = Some(msg.into());
    }

    fn duplicate_count(&self) -> usize {
        self.assets
            .iter()
            .filter(|a| !a.trashed && self.is_duplicate(a))
            .count()
    }

    fn is_duplicate(&self, target: &LibraryAsset) -> bool {
        self.assets
            .iter()
            .filter(|a| !a.trashed && a.sha256_tag == target.sha256_tag)
            .count()
            > 1
    }

    fn stack_count(&self, stack_id: Option<u32>) -> usize {
        let Some(sid) = stack_id else { return 0 };
        self.assets
            .iter()
            .filter(|a| !a.trashed && a.stack_id == Some(sid))
            .count()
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
            ScopeFilter::Smart(idx) => {
                let Some(sf) = self.smart_folders.get(idx) else {
                    return 0;
                };
                self.assets
                    .iter()
                    .filter(|a| !a.trashed && matches_query(a, &sf.query, false))
                    .count()
            }
        }
    }

    fn scope_title(&self) -> String {
        if let Some(src) = self
            .similar_source_id
            .as_deref()
            .and_then(|sim_id| self.assets.iter().find(|a| a.id == sim_id))
        {
            return if self.is_fr {
                format!("Similaires à « {} »", src.name)
            } else {
                format!("Similar to “{}”", src.name)
            };
        }
        let fr = self.is_fr;
        match self.scope {
            ScopeFilter::All => if fr { "Tout" } else { "All Items" }.to_string(),
            ScopeFilter::Unsorted => if fr { "Non triés" } else { "Unsorted" }.to_string(),
            ScopeFilter::Recent => if fr { "Récents" } else { "Recent" }.to_string(),
            ScopeFilter::Duplicates => if fr { "Doublons" } else { "Duplicates" }.to_string(),
            ScopeFilter::Trash => if fr { "Corbeille" } else { "Trash" }.to_string(),
            ScopeFilter::Folder(idx) => self
                .folders
                .get(idx)
                .map(|f| if fr { &f.name_fr } else { &f.name_en }.to_string())
                .unwrap_or_default(),
            ScopeFilter::Smart(idx) => self
                .smart_folders
                .get(idx)
                .map(|f| if fr { &f.name_fr } else { &f.name_en }.to_string())
                .unwrap_or_default(),
        }
    }

    fn filtered_assets(&self) -> Vec<LibraryAsset> {
        let mut items: Vec<LibraryAsset> = if let Some(sim_id) = &self.similar_source_id {
            let src = self.assets.iter().find(|a| &a.id == sim_id);
            match src {
                Some(target) => self
                    .assets
                    .iter()
                    .filter(|a| !a.trashed && a.id != target.id)
                    .filter(|a| {
                        a.kind == target.kind || a.tags.iter().any(|t| target.tags.contains(t))
                    })
                    .cloned()
                    .collect(),
                None => Vec::new(),
            }
        } else {
            self.assets
                .iter()
                .filter(|a| match self.scope {
                    ScopeFilter::All => !a.trashed,
                    ScopeFilter::Unsorted => !a.trashed && a.folder_idx.is_none(),
                    ScopeFilter::Recent => !a.trashed && a.recent,
                    ScopeFilter::Duplicates => !a.trashed && self.is_duplicate(a),
                    ScopeFilter::Trash => a.trashed,
                    ScopeFilter::Folder(idx) => !a.trashed && a.folder_idx == Some(idx),
                    ScopeFilter::Smart(idx) => {
                        if a.trashed {
                            return false;
                        }
                        self.smart_folders
                            .get(idx)
                            .map(|sf| matches_query(a, &sf.query, false))
                            .unwrap_or(false)
                    }
                })
                .filter(|a| format_matches(a, self.format_filter))
                .filter(|a| matches_query(a, &self.search_query, self.ai_describe_mode))
                .filter(|a| match self.color_filter_hex {
                    Some(hex) => matches_color(a, hex, self.min_coverage),
                    None => true,
                })
                .cloned()
                .collect()
        };

        let target_col = self.color_filter_hex.unwrap_or(0x2B5F56);
        match self.sort_mode {
            SortMode::Recent => {}
            SortMode::Rating => items.sort_by_key(|a| std::cmp::Reverse(a.rating)),
            SortMode::Size => items.sort_by_key(|a| std::cmp::Reverse(a.size_kb)),
            SortMode::Name => items.sort_by_key(|a| a.name.to_ascii_lowercase()),
            SortMode::Color => items.sort_by_key(|a| best_color_distance(a, target_col)),
        }
        if self.layout == ViewLayout::Masonry && !self.custom_order.is_empty() {
            let mut rank: HashMap<&str, usize> = HashMap::new();
            for (i, id) in self.custom_order.iter().enumerate() {
                rank.insert(id.as_str(), i);
            }
            items.sort_by_key(|a| rank.get(a.id.as_str()).copied().unwrap_or(usize::MAX));
        }
        items
    }

    fn handle_dropped_paths(&mut self, paths: &[std::path::PathBuf], cx: &mut Context<Self>) {
        let existing: HashSet<String> = self.assets.iter().map(|a| a.sha256_tag.clone()).collect();
        let res = analyze_dropped_paths(paths, &existing, self.import_seq);
        if res.assets.is_empty() {
            return;
        }
        self.import_seq = self.import_seq.saturating_add(res.assets.len() as u32);
        let first_id = res.assets[0].id.clone();
        let count = res.assets.len();
        let dups = res.report.iter().filter(|r| r.is_duplicate).count();
        for asset in res.assets.into_iter().rev() {
            self.assets.insert(0, asset);
        }
        self.persist_library();
        self.analysis_report = res.report;
        self.selected_asset_id = Some(first_id);
        self.show_theme_drawer = false;
        self.nav = NavSection::Library;
        self.toast = Some(if self.is_fr {
            if dups > 0 {
                format!("{count} fichier(s) analysé(s) · {dups} doublon(s)")
            } else {
                format!("{count} fichier(s) analysé(s)")
            }
        } else if dups > 0 {
            format!("{count} file(s) analyzed · {dups} duplicate(s)")
        } else {
            format!("{count} file(s) analyzed")
        });
        cx.notify();
    }

    fn reorder_assets(&mut self, moving: &[String], target_id: &str) {
        if moving.is_empty() || moving.iter().any(|id| id == target_id) {
            return;
        }
        let current_ids: Vec<String> = self.filtered_assets().into_iter().map(|a| a.id).collect();
        let moving_set: HashSet<&str> = moving.iter().map(String::as_str).collect();
        let ordered_moving: Vec<String> = current_ids
            .iter()
            .filter(|id| moving_set.contains(id.as_str()))
            .cloned()
            .collect();
        if ordered_moving.is_empty() {
            return;
        }
        let remaining: Vec<String> = current_ids
            .into_iter()
            .filter(|id| !moving_set.contains(id.as_str()))
            .collect();
        let Some(pos) = remaining.iter().position(|id| id == target_id) else {
            return;
        };
        let mut next: Vec<String> = Vec::with_capacity(self.assets.len());
        next.extend_from_slice(&remaining[..pos]);
        next.extend(ordered_moving.iter().cloned());
        next.extend_from_slice(&remaining[pos..]);
        let seen: HashSet<String> = next.iter().cloned().collect();
        for a in &self.assets {
            if !seen.contains(&a.id) {
                next.push(a.id.clone());
            }
        }
        self.custom_order = next;
        self.persist_settings();
        let moved_n = ordered_moving.len();
        self.toast = Some(if self.is_fr {
            if moved_n > 1 {
                format!("{moved_n} cartes déplacées ensemble")
            } else {
                "Carte déplacée".to_string()
            }
        } else if moved_n > 1 {
            format!("Moved {moved_n} cards together")
        } else {
            "Card moved".to_string()
        });
    }

    fn clear_filters(&mut self) {
        self.search_query.clear();
        self.color_filter_hex = None;
        self.similar_source_id = None;
        self.format_filter = FormatFilter::All;
        self.ai_describe_mode = false;
    }

    fn card_height_for(&self, asset: &LibraryAsset) -> f32 {
        let base = self.tile_size.base_height();
        if self.layout == ViewLayout::Contact {
            return (base * 0.72).max(112.0);
        }
        let card_w = self.reactive_card_width();
        match self.card_aspect {
            CardAspect::FourThree => base,
            CardAspect::Square => card_w,
            CardAspect::SixteenTen => card_w * 0.625,
            CardAspect::Auto => {
                if self.layout == ViewLayout::Masonry {
                    match asset.id.as_str() {
                        "a-celadon-poster" => base * 1.38,
                        "a-eucalyptus" => base * 1.18,
                        "a-dusk-sea" | "a-raw-pavilion" => base * 0.92,
                        "a-ceramic-vessel" => base * 1.1,
                        "a-md-ideas" | "a-web-halden" => base * 0.84,
                        _ => base,
                    }
                } else {
                    base
                }
            }
        }
    }

    fn handle_key_down(&mut self, event: &KeyDownEvent, cx: &mut Context<Self>) {
        let key = event.keystroke.key.as_str();
        let mods = event.keystroke.modifiers;

        if key == "escape" {
            if self.modal != ModalKind::None {
                self.modal = ModalKind::None;
            } else if self.show_search_help {
                self.show_search_help = false;
            } else if self.show_display_popover {
                self.show_display_popover = false;
            } else if self.show_theme_drawer {
                self.show_theme_drawer = false;
            } else if self.selected_asset_id.is_some() {
                self.selected_asset_id = None;
            } else if self.search_focused {
                self.search_focused = false;
            } else if self.select_mode {
                self.select_mode = false;
                self.selected_ids.clear();
            }
            cx.notify();
            return;
        }
        if (mods.control || mods.platform) && key == "k" {
            self.modal = if self.modal == ModalKind::QuickWall {
                ModalKind::None
            } else {
                ModalKind::QuickWall
            };
            cx.notify();
            return;
        }
        if (mods.control || mods.platform) && key == "f" {
            self.search_focused = true;
            cx.notify();
            return;
        }
        if !self.search_focused && key == "?" {
            self.modal = ModalKind::Shortcuts;
            cx.notify();
            return;
        }
        if !self.search_focused
            && key == "space"
            && let Some(asset) = self
                .selected_asset_id
                .as_deref()
                .and_then(|id| self.assets.iter().find(|a| a.id == id))
        {
            match asset.kind {
                AssetKind::Audio => {
                    self.toggle_audio_play(cx);
                    return;
                }
                AssetKind::Video => {
                    self.toggle_video_play(cx);
                    return;
                }
                _ => {}
            }
        }
        if self.modal == ModalKind::Lightbox {
            if key == "left" {
                self.step_lightbox(-1);
                cx.notify();
                return;
            }
            if key == "right" {
                self.step_lightbox(1);
                cx.notify();
                return;
            }
            if key == "f" {
                self.lightbox_fullscreen = !self.lightbox_fullscreen;
                cx.notify();
                return;
            }
        }
        if self.modal == ModalKind::QuickWall && key == "f" {
            self.qw_fullscreen = !self.qw_fullscreen;
            cx.notify();
            return;
        }
        if self.modal == ModalKind::FolderEditor {
            if key == "backspace" {
                self.folder_editor_name.pop();
                cx.notify();
                return;
            }
            if key == "enter" {
                self.save_folder_editor();
                cx.notify();
                return;
            }
            if let Some(ch) = &event.keystroke.key_char
                && !mods.control
                && !mods.platform
                && !ch.chars().any(char::is_control)
            {
                self.folder_editor_name.push_str(ch);
                cx.notify();
            }
            return;
        }
        if self.modal == ModalKind::SmartFolderEditor {
            if key == "tab" {
                self.smart_editor_focus = 1 - self.smart_editor_focus;
                cx.notify();
                return;
            }
            if key == "backspace" {
                if self.smart_editor_focus == 0 {
                    self.smart_editor_name.pop();
                } else {
                    self.smart_editor_query.pop();
                }
                cx.notify();
                return;
            }
            if key == "enter" {
                self.save_smart_editor();
                cx.notify();
                return;
            }
            if let Some(ch) = &event.keystroke.key_char
                && !mods.control
                && !mods.platform
                && !ch.chars().any(char::is_control)
            {
                if self.smart_editor_focus == 0 {
                    self.smart_editor_name.push_str(ch);
                } else {
                    self.smart_editor_query.push_str(ch);
                }
                cx.notify();
            }
            return;
        }
        if !self.search_focused
            && self.modal == ModalKind::None
            && (key == "delete" || key == "backspace")
        {
            if !self.selected_ids.is_empty() || self.selected_asset_id.is_some() {
                self.delete_selected_assets();
                cx.notify();
                return;
            }
            if let ScopeFilter::Folder(idx) = self.scope {
                self.delete_folder(idx);
                cx.notify();
                return;
            }
            if let ScopeFilter::Smart(idx) = self.scope {
                self.delete_smart_folder(idx);
                cx.notify();
                return;
            }
        }
        if !self.search_focused {
            return;
        }
        if key == "backspace" {
            self.search_query.pop();
            self.nav = NavSection::Library;
            cx.notify();
            return;
        }
        if key == "enter" {
            self.nav = NavSection::Library;
            self.search_focused = false;
            cx.notify();
            return;
        }
        if let Some(ch) = &event.keystroke.key_char
            && !mods.control
            && !mods.platform
            && !ch.chars().any(char::is_control)
        {
            self.search_query.push_str(ch);
            self.nav = NavSection::Library;
            cx.notify();
        }
    }

    fn render_sidebar(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let scopes: Vec<(ScopeFilter, &'static str, &'static str)> = vec![
            (ScopeFilter::All, "Tout", "All"),
            (ScopeFilter::Unsorted, "Non triés", "Unsorted"),
            (ScopeFilter::Recent, "Récents", "Recent"),
            (ScopeFilter::Duplicates, "Doublons", "Duplicates"),
            (ScopeFilter::Trash, "Corbeille", "Trash"),
        ];

        let mut scope_list = div().flex().flex_col().gap(px(2.0));
        for (idx, (sc, fr_l, en_l)) in scopes.into_iter().enumerate() {
            let active = self.nav == NavSection::Library && self.scope == sc;
            let count = self.scope_count(sc);
            let hover_bg = p.hover_bg;
            scope_list = scope_list.child(
                div()
                    .id(("scope", idx))
                    .flex()
                    .items_center()
                    .justify_between()
                    .px(px(10.0))
                    .py(px(6.0))
                    .rounded_md()
                    .bg(if active {
                        rgba(with_alpha(p.selected_bg, 0xCC))
                    } else {
                        rgba(0x00000000)
                    })
                    .text_sm()
                    .text_color(rgb(if active { p.accent } else { p.fg }))
                    .cursor_pointer()
                    .hover(move |s| s.bg(rgb(hover_bg)))
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.nav = NavSection::Library;
                        this.scope = sc;
                        this.similar_source_id = None;
                        cx.notify();
                    }))
                    .child(if fr { fr_l } else { en_l })
                    .child(
                        div()
                            .text_xs()
                            .text_color(rgb(p.muted))
                            .child(count.to_string()),
                    ),
            );
        }

        let mut folder_list = div().flex().flex_col().gap(px(2.0));
        for (idx, f) in self.folders.iter().enumerate() {
            let sc = ScopeFilter::Folder(idx);
            let active = self.nav == NavSection::Library && self.scope == sc;
            let count = self.scope_count(sc);
            let hover_bg = p.hover_bg;
            let label = if fr {
                f.name_fr.clone()
            } else {
                f.name_en.clone()
            };
            let edit_name = label.clone();
            folder_list = folder_list.child(
                div()
                    .id(("folder", idx))
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(4.0))
                    .px(px(10.0))
                    .py(px(6.0))
                    .rounded_md()
                    .bg(if active {
                        rgba(with_alpha(p.selected_bg, 0xCC))
                    } else {
                        rgba(0x00000000)
                    })
                    .text_sm()
                    .text_color(rgb(if active { p.accent } else { p.fg }))
                    .cursor_pointer()
                    .hover(move |s| s.bg(rgb(hover_bg)))
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.nav = NavSection::Library;
                        this.scope = sc;
                        this.selected_asset_id = None;
                        this.selected_ids.clear();
                        this.select_mode = false;
                        this.similar_source_id = None;
                        cx.notify();
                    }))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(7.0))
                            .flex_1()
                            .min_w_0()
                            .child(
                                svg()
                                    .path("icons/folder.svg")
                                    .size(px(14.0))
                                    .flex_shrink_0()
                                    .text_color(rgb(if active { p.accent } else { p.muted })),
                            )
                            .child(div().min_w_0().child(label)),
                    )
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(4.0))
                            .flex_shrink_0()
                            .child(
                                div()
                                    .id(("folder-edit", idx))
                                    .px(px(3.0))
                                    .text_xs()
                                    .text_color(rgb(p.muted))
                                    .cursor_pointer()
                                    .on_click(cx.listener(move |this, _, _, cx| {
                                        cx.stop_propagation();
                                        this.folder_editor_idx = Some(idx);
                                        this.folder_editor_name = edit_name.clone();
                                        this.modal = ModalKind::FolderEditor;
                                        cx.notify();
                                    }))
                                    .child("✎"),
                            )
                            .child(
                                div()
                                    .id(("folder-del", idx))
                                    .px(px(3.0))
                                    .text_xs()
                                    .text_color(rgb(p.warn))
                                    .cursor_pointer()
                                    .on_click(cx.listener(move |this, _, _, cx| {
                                        cx.stop_propagation();
                                        this.delete_folder(idx);
                                        cx.notify();
                                    }))
                                    .child("×"),
                            )
                            .child(
                                div()
                                    .text_xs()
                                    .text_color(rgb(p.muted))
                                    .child(count.to_string()),
                            ),
                    ),
            );
        }

        let mut smart_list = div().flex().flex_col().gap(px(2.0));
        for (idx, sf) in self.smart_folders.iter().enumerate() {
            let sc = ScopeFilter::Smart(idx);
            let active = self.nav == NavSection::Library && self.scope == sc;
            let count = self.scope_count(sc);
            let hover_bg = p.hover_bg;
            let label = if fr {
                sf.name_fr.clone()
            } else {
                sf.name_en.clone()
            };
            let edit_name = label.clone();
            let edit_query = sf.query.clone();
            smart_list = smart_list.child(
                div()
                    .id(("smart", idx))
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(4.0))
                    .px(px(10.0))
                    .py(px(5.0))
                    .rounded_md()
                    .bg(if active {
                        rgba(with_alpha(p.selected_bg, 0xCC))
                    } else {
                        rgba(0x00000000)
                    })
                    .text_xs()
                    .text_color(rgb(if active { p.accent } else { p.fg }))
                    .cursor_pointer()
                    .hover(move |s| s.bg(rgb(hover_bg)))
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.nav = NavSection::Library;
                        this.scope = sc;
                        this.selected_asset_id = None;
                        this.selected_ids.clear();
                        this.select_mode = false;
                        this.similar_source_id = None;
                        cx.notify();
                    }))
                    .child(div().flex_1().min_w_0().child(format!("> {label}")))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(4.0))
                            .flex_shrink_0()
                            .child(
                                div()
                                    .id(("smart-edit", idx))
                                    .px(px(3.0))
                                    .text_xs()
                                    .text_color(rgb(p.muted))
                                    .cursor_pointer()
                                    .on_click(cx.listener(move |this, _, _, cx| {
                                        cx.stop_propagation();
                                        this.smart_editor_idx = Some(idx);
                                        this.smart_editor_name = edit_name.clone();
                                        this.smart_editor_query = edit_query.clone();
                                        this.smart_editor_focus = 0;
                                        this.modal = ModalKind::SmartFolderEditor;
                                        cx.notify();
                                    }))
                                    .child("✎"),
                            )
                            .child(
                                div()
                                    .id(("smart-del", idx))
                                    .px(px(3.0))
                                    .text_xs()
                                    .text_color(rgb(p.warn))
                                    .cursor_pointer()
                                    .on_click(cx.listener(move |this, _, _, cx| {
                                        cx.stop_propagation();
                                        this.delete_smart_folder(idx);
                                        cx.notify();
                                    }))
                                    .child("×"),
                            )
                            .child(
                                div()
                                    .text_xs()
                                    .text_color(rgb(p.muted))
                                    .child(count.to_string()),
                            ),
                    ),
            );
        }

        let bottom_nav = |id: &'static str, label: &'static str, target: NavSection| {
            let active = self.nav == target;
            let hover_bg = p.hover_bg;
            div()
                .id(id)
                .px(px(10.0))
                .py(px(7.0))
                .rounded_md()
                .bg(if active {
                    rgba(with_alpha(p.active_bg, 0xCC))
                } else {
                    rgba(0x00000000)
                })
                .text_sm()
                .font_weight(if active {
                    FontWeight::SEMIBOLD
                } else {
                    FontWeight::NORMAL
                })
                .text_color(rgb(p.fg))
                .cursor_pointer()
                .hover(move |s| s.bg(rgb(hover_bg)))
                .on_click(cx.listener(move |this, _, _, cx| {
                    this.nav = target;
                    cx.notify();
                }))
                .child(label)
        };

        div()
            .flex()
            .flex_col()
            .w(px(self.sidebar_width()))
            .h_full()
            .flex_shrink_0()
            .bg(self.sidebar_bg(p))
            .border_r_1()
            .border_color(rgb(p.border))
            .p(px(14.0))
            .gap(px(12.0))
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(10.0))
                    .child(
                        img("icons/app_icon.png")
                            .w(px(30.0))
                            .h(px(30.0))
                            .rounded_lg()
                            .object_fit(ObjectFit::Cover)
                            .flex_shrink_0(),
                    )
                    .child(
                        div()
                            .flex()
                            .flex_col()
                            .gap(px(1.0))
                            .min_w_0()
                            .child(
                                div()
                                    .text_base()
                                    .font_weight(FontWeight::BOLD)
                                    .text_color(rgb(p.fg))
                                    .child("optimal acuity"),
                            ),
                    ),
            )
            .child(bottom_nav(
                "nav-library",
                if fr { "Bibliothèque" } else { "Library" },
                NavSection::Library,
            ))
            .child(
                div()
                    .id("sidebar-scroll")
                    .flex()
                    .flex_col()
                    .flex_1()
                    .min_h_0()
                    .overflow_y_scroll()
                    .gap(px(14.0))
                    .child(scope_list)
                    .child(
                        div()
                            .flex()
                            .flex_col()
                            .gap(px(6.0))
                            .pt(px(8.0))
                            .border_t_1()
                            .border_color(rgb(p.border))
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .justify_between()
                                    .px(px(8.0))
                                    .child(
                                        div()
                                            .text_size(px(10.0))
                                            .font_weight(FontWeight::SEMIBOLD)
                                            .text_color(rgb(p.muted))
                                            .child(if fr { "DOSSIERS" } else { "FOLDERS" }),
                                    )
                                    .child(
                                        div()
                                            .id("add-folder-btn")
                                            .px(px(5.0))
                                            .py(px(1.0))
                                            .rounded_md()
                                            .text_xs()
                                            .text_color(rgb(p.accent))
                                            .cursor_pointer()
                                            .on_click(cx.listener(|this, _, _, cx| {
                                                this.folder_editor_idx = None;
                                                this.folder_editor_name.clear();
                                                this.modal = ModalKind::FolderEditor;
                                                cx.notify();
                                            }))
                                            .child("+"),
                                    ),
                            )
                            .child(folder_list),
                    )
                    .child(
                        div()
                            .flex()
                            .flex_col()
                            .gap(px(6.0))
                            .pt(px(8.0))
                            .border_t_1()
                            .border_color(rgb(p.border))
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .justify_between()
                                    .px(px(8.0))
                                    .child(
                                        div()
                                            .text_size(px(10.0))
                                            .font_weight(FontWeight::SEMIBOLD)
                                            .text_color(rgb(p.muted))
                                            .child(if fr {
                                                "DOSSIERS INTELLIGENTS"
                                            } else {
                                                "SMART FOLDERS"
                                            }),
                                    )
                                    .child(
                                        div()
                                            .id("add-smart-btn")
                                            .px(px(5.0))
                                            .py(px(1.0))
                                            .rounded_md()
                                            .text_xs()
                                            .text_color(rgb(p.accent))
                                            .cursor_pointer()
                                            .on_click(cx.listener(|this, _, _, cx| {
                                                let q = if this.search_query.trim().is_empty() {
                                                    "rating:>=4".to_string()
                                                } else {
                                                    this.search_query.trim().to_string()
                                                };
                                                this.smart_editor_idx = None;
                                                this.smart_editor_name.clear();
                                                this.smart_editor_query = q;
                                                this.smart_editor_focus = 0;
                                                this.modal = ModalKind::SmartFolderEditor;
                                                cx.notify();
                                            }))
                                            .child("+"),
                                    ),
                            )
                            .child(smart_list),
                    ),
            )
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(4.0))
                    .pt(px(10.0))
                    .border_t_1()
                    .border_color(rgb(p.border))
                    .child(bottom_nav(
                        "nav-stats",
                        if fr { "Statistiques" } else { "Statistics" },
                        NavSection::Stats,
                    ))
                    .child(bottom_nav(
                        "nav-help",
                        if fr { "Aide" } else { "Help" },
                        NavSection::Help,
                    ))
                    .child(bottom_nav(
                        "nav-settings",
                        if fr { "Réglages" } else { "Settings" },
                        NavSection::Settings,
                    ))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .pt(px(6.0))
                            .gap(px(6.0))
                            .child(
                                div()
                                    .id("toggle-dark")
                                    .px(px(10.0))
                                    .py(px(5.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .bg(self.card_bg(p))
                                    .text_xs()
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.dark_mode = !this.dark_mode;
                                        this.persist_settings();
                                        cx.notify();
                                    }))
                                    .child(match (self.dark_mode, fr) {
                                        (true, true) => "Clair",
                                        (true, false) => "Light",
                                        (false, true) => "Sombre",
                                        (false, false) => "Dark",
                                    }),
                            )
                            .child(
                                div()
                                    .id("toggle-lang")
                                    .px(px(10.0))
                                    .py(px(5.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .bg(self.card_bg(p))
                                    .text_xs()
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.is_fr = !this.is_fr;
                                        this.persist_settings();
                                        cx.notify();
                                    }))
                                    .child(if fr { "FR" } else { "EN" }),
                            ),
                    ),
            )
            .into_any_element()
    }

    fn render_top_bar(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let query_empty = self.search_query.is_empty();
        let placeholder = if self.ai_describe_mode {
            if fr {
                "Décrivez une image (ex. affiche bleue Paris)…"
            } else {
                "Describe an image (e.g. blue poster Paris)…"
            }
        } else if fr {
            "Rechercher : rating:>=4 tag:editorial -tag:brouillon…"
        } else {
            "Search: rating:>=4 tag:editorial -tag:draft…"
        };
        let search_text = if query_empty {
            placeholder.to_string()
        } else if self.search_focused {
            format!("{}|", self.search_query)
        } else {
            self.search_query.clone()
        };

        let icon_btn = |id: &'static str, icon_path: &'static str, active: bool| {
            div()
                .id(id)
                .flex()
                .items_center()
                .justify_center()
                .p(px(7.0))
                .rounded_lg()
                .border_1()
                .border_color(rgb(if active { p.accent } else { p.border }))
                .bg(rgb(if active { p.selected_bg } else { p.card_bg }))
                .cursor_pointer()
                .child(
                    svg()
                        .path(icon_path)
                        .size(px(14.0))
                        .text_color(rgb(if active { p.accent } else { p.fg })),
                )
        };

        let top_px = if self.viewport_w < 980.0 { 12.0 } else { 20.0 };
        div()
            .flex()
            .items_center()
            .justify_between()
            .gap(px(if self.viewport_w < 980.0 { 6.0 } else { 10.0 }))
            .w_full()
            .px(px(top_px))
            .py(px(10.0))
            .bg(self.sidebar_bg(p))
            .border_b_1()
            .border_color(rgb(p.border))
            .child(
                icon_btn("top-sidebar-btn", "icons/columns.svg", self.sidebar_open).on_click(
                    cx.listener(|this, _, _, cx| {
                        this.sidebar_open = !this.sidebar_open;
                        this.persist_settings();
                        cx.notify();
                    }),
                ),
            )
            .child(
                div()
                    .id("search-box")
                    .flex()
                    .items_center()
                    .flex_1()
                    .min_w_0()
                    .gap(px(8.0))
                    .px(px(11.0))
                    .py(px(6.0))
                    .rounded_lg()
                    .border_1()
                    .border_color(rgb(if self.search_focused {
                        p.accent
                    } else {
                        p.border
                    }))
                    .bg(self.card_bg(p))
                    .cursor_pointer()
                    .on_click(cx.listener(|this, _, window, cx| {
                        this.search_focused = true;
                        let handle = this.focus_handle.clone();
                        window.focus(&handle);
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
                            .text_sm()
                            .text_color(rgb(if query_empty { p.muted } else { p.fg }))
                            .child(search_text),
                    )
                    .child(
                        div()
                            .id("ai-describe-btn")
                            .p(px(3.0))
                            .rounded_md()
                            .bg(rgb(if self.ai_describe_mode {
                                p.accent
                            } else {
                                p.card_bg
                            }))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.ai_describe_mode = !this.ai_describe_mode;
                                cx.stop_propagation();
                                cx.notify();
                            }))
                            .child(svg().path("icons/sparkles.svg").size(px(13.0)).text_color(
                                rgb(if self.ai_describe_mode {
                                    p.accent_fg
                                } else {
                                    p.muted
                                }),
                            )),
                    )
                    .child(
                        div()
                            .id("search-help-btn")
                            .p(px(3.0))
                            .rounded_md()
                            .bg(rgb(if self.show_search_help {
                                p.selected_bg
                            } else {
                                p.card_bg
                            }))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.show_search_help = !this.show_search_help;
                                cx.stop_propagation();
                                cx.notify();
                            }))
                            .child(svg().path("icons/help.svg").size(px(13.0)).text_color(rgb(
                                if self.show_search_help {
                                    p.accent
                                } else {
                                    p.muted
                                },
                            ))),
                    ),
            )
            .child(
                div()
                    .flex()
                    .items_center()
                    .flex_shrink_0()
                    .gap(px(6.0))
                    .child(
                        div()
                            .id("top-themes-btn")
                            .flex()
                            .items_center()
                            .gap(px(6.0))
                            .px(px(10.0))
                            .py(px(6.0))
                            .rounded_lg()
                            .border_1()
                            .border_color(rgb(if self.show_theme_drawer {
                                p.accent
                            } else {
                                p.border
                            }))
                            .bg(rgb(if self.show_theme_drawer {
                                p.selected_bg
                            } else {
                                p.card_bg
                            }))
                            .text_xs()
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(rgb(if self.show_theme_drawer {
                                p.accent
                            } else {
                                p.fg
                            }))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.show_theme_drawer = !this.show_theme_drawer;
                                if this.show_theme_drawer {
                                    this.selected_asset_id = None;
                                }
                                cx.notify();
                            }))
                            .child(
                                div()
                                    .w(px(11.0))
                                    .h(px(11.0))
                                    .rounded_full()
                                    .bg(rgb(p.accent)),
                            )
                            .child(if fr { "Thèmes" } else { "Themes" }),
                    )
                    .child(
                        icon_btn(
                            "top-save-url",
                            "icons/globe.svg",
                            self.modal == ModalKind::SaveUrl,
                        )
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.modal = ModalKind::SaveUrl;
                            cx.notify();
                        })),
                    )
                    .child(
                        icon_btn(
                            "top-quick-wall",
                            "icons/grid.svg",
                            self.modal == ModalKind::QuickWall,
                        )
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.modal = ModalKind::QuickWall;
                            cx.notify();
                        })),
                    )
                    .child(
                        icon_btn(
                            "top-shortcuts",
                            "icons/keyboard.svg",
                            self.modal == ModalKind::Shortcuts,
                        )
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.modal = ModalKind::Shortcuts;
                            cx.notify();
                        })),
                    )
                    .child(
                        div()
                            .id("top-eagle-btn")
                            .px(px(10.0))
                            .py(px(6.0))
                            .rounded_lg()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(self.card_bg(p))
                            .text_xs()
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(rgb(p.fg))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.eagle_error = None;
                                this.eagle_status = None;
                                this.modal = ModalKind::EagleImport;
                                cx.notify();
                            }))
                            .child("Eagle"),
                    )
                    .child(
                        div()
                            .id("top-import-btn")
                            .px(px(11.0))
                            .py(px(6.0))
                            .rounded_lg()
                            .bg(rgb(p.accent))
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.accent_fg))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                let paths = pick_files_native();
                                if paths.is_empty() {
                                    return;
                                }
                                this.handle_dropped_paths(&paths, cx);
                                cx.notify();
                            }))
                            .child(if fr { "Importer" } else { "Import" }),
                    ),
            )
            .into_any_element()
    }

    fn render_search_help(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let mut grid = div().flex().flex_wrap().gap(px(8.0));
        for (i, (query, fr_lbl, en_lbl)) in SEARCH_SYNTAX_EXAMPLES.iter().enumerate() {
            let q = (*query).to_string();
            grid = grid.child(
                div()
                    .id(("syntax-ex", i))
                    .flex()
                    .flex_col()
                    .gap(px(2.0))
                    .px(px(10.0))
                    .py(px(6.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.surface_alt))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.search_query = q.clone();
                        this.ai_describe_mode = false;
                        this.show_search_help = false;
                        this.nav = NavSection::Library;
                        cx.notify();
                    }))
                    .child(
                        div()
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.accent))
                            .child(*query),
                    )
                    .child(
                        div()
                            .text_size(px(10.0))
                            .text_color(rgb(p.muted))
                            .child(if fr { *fr_lbl } else { *en_lbl }),
                    ),
            );
        }
        div()
            .flex()
            .flex_col()
            .gap(px(8.0))
            .p(px(12.0))
            .rounded_lg()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .flex()
                    .items_center()
                    .justify_between()
                    .child(
                        div()
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.fg))
                            .child(if fr {
                                "Syntaxe de recherche avancée — cliquez un exemple"
                            } else {
                                "Advanced search syntax — click an example"
                            }),
                    )
                    .child(
                        div()
                            .id("close-search-help")
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.show_search_help = false;
                                cx.notify();
                            }))
                            .child(
                                svg()
                                    .path("icons/x.svg")
                                    .size(px(13.0))
                                    .text_color(rgb(p.muted)),
                            ),
                    ),
            )
            .child(grid)
            .into_any_element()
    }

    fn render_audio_deck(
        &self,
        asset: &LibraryAsset,
        height: f32,
        toggle_id: SharedString,
        interactive_controls: bool,
        cx: &mut Context<Self>,
    ) -> AnyElement {
        let playing = self.audio_playing;
        let dur = asset.duration_sec.unwrap_or(29.0);
        let progress = (self.audio_time_sec / dur).clamp(0.0, 1.0);
        let bar_zone = if height > 190.0 { 102.0 } else { 76.0 };
        let mirror_zone = if height > 190.0 { 20.0 } else { 14.0 };
        let (env, fft, peaks) = build_spectrum_64(
            &AUDIO_SPECTRUM,
            self.audio_time_sec,
            playing,
            self.spectrum_mode,
        );
        let dark = self.dark_mode;
        let spec_zone = bar_zone + mirror_zone;
        let spec_canvas = canvas(
            |_, _, _| (),
            move |bounds, (), window, _| {
                let ox = f32::from(bounds.origin.x);
                let oy = f32::from(bounds.origin.y);
                let w = f32::from(bounds.size.width).max(16.0);
                let h = f32::from(bounds.size.height).max(24.0);
                let mid_y = oy + h * 0.78;
                let max_up = h * 0.72;
                let max_dn = h * 0.19;

                // Subtle dB reference hairlines
                for frac in [0.22_f32, 0.50, 0.78] {
                    let y = oy + h * frac;
                    let mut ln = PathBuilder::stroke(px(0.8));
                    ln.move_to(point(px(ox), px(y)));
                    ln.line_to(point(px(ox + w), px(y)));
                    if let Ok(path) = ln.build() {
                        window.paint_path(path, rgba(0xFFFFFF18));
                    }
                }
                // Quarter vertical frequency ticks
                for frac in [0.25_f32, 0.50, 0.75] {
                    let x = ox + w * frac;
                    let mut ln = PathBuilder::stroke(px(0.8));
                    ln.move_to(point(px(x), px(oy + 2.0)));
                    ln.line_to(point(px(x), px(mid_y)));
                    if let Ok(path) = ln.build() {
                        window.paint_path(path, rgba(0xFFFFFF14));
                    }
                }

                // Translucent spectral area curve under FFT envelope
                let n = 64usize;
                let step = w / n as f32;
                let mut area = PathBuilder::fill();
                area.move_to(point(px(ox), px(mid_y)));
                for (i, v) in env.iter().enumerate() {
                    let cx_pt = ox + (i as f32 + 0.5) * step;
                    let cy_pt = mid_y - (*v * max_up * 0.92);
                    area.line_to(point(px(cx_pt), px(cy_pt)));
                }
                area.line_to(point(px(ox + w), px(mid_y)));
                area.close();
                if let Ok(path) = area.build() {
                    window.paint_path(path, rgba(0x5BA3942A));
                }

                // 64 crisp FFT bars, mirrored envelope, and amber peak-hold caps
                let bar_w = (step * 0.68).max(1.2);
                let cap_rgba = if dark { 0xE3B478EE } else { 0xC27A3AEE };
                for i in 0..n {
                    let x = ox + i as f32 * step + (step - bar_w) * 0.5;
                    let ratio = i as f32 / n as f32;
                    let past = ratio <= progress || (playing && i < 16);
                    let bh = (fft[i] * max_up).max(3.0);
                    let bar_col = if past {
                        if fft[i] > 0.70 {
                            0x89CFC0F2
                        } else {
                            0x5BA394E8
                        }
                    } else {
                        0x3A555099
                    };
                    let mut bar = PathBuilder::fill();
                    bar.move_to(point(px(x), px(mid_y - bh)));
                    bar.line_to(point(px(x + bar_w), px(mid_y - bh)));
                    bar.line_to(point(px(x + bar_w), px(mid_y)));
                    bar.line_to(point(px(x), px(mid_y)));
                    bar.close();
                    if let Ok(path) = bar.build() {
                        window.paint_path(path, rgba(bar_col));
                    }

                    // Peak-hold cap
                    let py_cap = (mid_y - peaks[i] * max_up - 2.0).max(oy + 1.0);
                    let mut cap = PathBuilder::fill();
                    cap.move_to(point(px(x), px(py_cap)));
                    cap.line_to(point(px(x + bar_w), px(py_cap)));
                    cap.line_to(point(px(x + bar_w), px(py_cap + 1.6)));
                    cap.line_to(point(px(x), px(py_cap + 1.6)));
                    cap.close();
                    if let Ok(path) = cap.build() {
                        window.paint_path(path, rgba(if past { cap_rgba } else { 0xFFFFFF36 }));
                    }

                    // Mirrored lower waveform reflection
                    let mh = (env[i] * max_dn).max(1.5);
                    let mut mir = PathBuilder::fill();
                    mir.move_to(point(px(x), px(mid_y + 1.5)));
                    mir.line_to(point(px(x + bar_w), px(mid_y + 1.5)));
                    mir.line_to(point(px(x + bar_w), px(mid_y + 1.5 + mh)));
                    mir.line_to(point(px(x), px(mid_y + 1.5 + mh)));
                    mir.close();
                    if let Ok(path) = mir.build() {
                        window.paint_path(path, rgba(if past { 0x6CB3A458 } else { 0x6CB3A41E }));
                    }
                }

                // Vertical playhead marker
                let ph_x = ox + progress * w;
                let mut ph = PathBuilder::stroke(px(1.5));
                ph.move_to(point(px(ph_x), px(oy)));
                ph.line_to(point(px(ph_x), px(oy + h)));
                if let Ok(path) = ph.build() {
                    window.paint_path(path, rgba(0xFFFFFFCC));
                }
            },
        )
        .w_full()
        .h(px(spec_zone));

        let br = models::format_bitrate(asset.size_kb, asset.duration_sec)
            .unwrap_or_else(|| "2.46 Mbps".to_string());
        let mut deck = div()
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
                                    .bg(rgba(if playing { 0x6CB3A444 } else { 0xFFFFFF1C }))
                                    .text_size(px(10.0))
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(0xF4F4F5))
                                    .child(asset.ext.to_ascii_uppercase()),
                            )
                            .child(div().text_size(px(10.0)).text_color(rgb(0xD4D4D8)).child(
                                format!(
                                    "{} / {}",
                                    format_time(self.audio_time_sec),
                                    format_time(dur)
                                ),
                            )),
                    )
                    .child(
                        div()
                            .id(toggle_id)
                            .flex()
                            .items_center()
                            .justify_center()
                            .w(px(26.0))
                            .h(px(26.0))
                            .rounded_full()
                            .border_1()
                            .border_color(rgba(if playing { 0x6CB3A4DD } else { 0xFFFFFF38 }))
                            .bg(rgba(if playing { 0x2B5F56DD } else { 0x00000077 }))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                cx.stop_propagation();
                                this.toggle_audio_play(cx);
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
            .child(div().w_full().child(spec_canvas))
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
                            .child(format!(
                                "{} BPM · {} · Stéréo · {}",
                                asset.bpm.unwrap_or(124),
                                asset.musical_key.unwrap_or("la mineur"),
                                br
                            )),
                    ),
            );

        if interactive_controls {
            let mut mode_row = div().flex().items_center().gap(px(4.0));
            for (i, (m, lbl)) in [
                (SpectrumMode::Hybrid, "Mix"),
                (SpectrumMode::Fft, "FFT"),
                (SpectrumMode::Waveform, "Onde"),
            ]
            .iter()
            .enumerate()
            {
                let active = self.spectrum_mode == *m;
                let mode_val = *m;
                mode_row = mode_row.child(
                    div()
                        .id(("spec-mode", i))
                        .px(px(6.0))
                        .py(px(2.0))
                        .rounded_md()
                        .bg(rgba(if active { 0x6CB3A444 } else { 0xFFFFFF14 }))
                        .text_size(px(10.0))
                        .text_color(rgb(if active { 0x89CFC0 } else { 0x9CA3AF }))
                        .cursor_pointer()
                        .on_click(cx.listener(move |this, _, _, cx| {
                            this.spectrum_mode = mode_val;
                            cx.notify();
                        }))
                        .child(*lbl),
                );
            }
            deck = deck.child(
                div()
                    .flex()
                    .items_center()
                    .justify_between()
                    .pt(px(4.0))
                    .child(mode_row)
                    .child(
                        div()
                            .text_size(px(9.5))
                            .text_color(rgb(0x6CB3A4))
                            .child(if playing { "● LIVE" } else { "○ READY" }),
                    ),
            );
        }

        deck.into_any_element()
    }

    #[allow(clippy::too_many_arguments)]
    fn render_asset_preview(
        &self,
        asset: &LibraryAsset,
        p: &Palette,
        preview_w: f32,
        height: f32,
        toggle_prefix: &'static str,
        interactive_deck: bool,
        cx: &mut Context<Self>,
    ) -> AnyElement {
        let preview: AnyElement = match asset.kind {
            AssetKind::Image | AssetKind::Raw => {
                let crop_inset = match asset.crop_mode {
                    CropMode::Off => 0.0,
                    CropMode::Free => 10.0,
                    CropMode::Square => 14.0,
                    CropMode::FourThree => 6.0,
                    CropMode::SixteenNine => 18.0,
                };
                let body: AnyElement = if let Some(fp) = &asset.file_path {
                    img(fp.clone())
                        .w_full()
                        .h_full()
                        .object_fit(ObjectFit::Cover)
                        .into_any_element()
                } else if let Some(path) = asset.image_path {
                    img(path)
                        .w_full()
                        .h_full()
                        .object_fit(ObjectFit::Cover)
                        .into_any_element()
                } else {
                    div()
                        .flex()
                        .flex_col()
                        .items_center()
                        .justify_center()
                        .gap(px(4.0))
                        .size_full()
                        .p(px(12.0))
                        .child(
                            div()
                                .text_xs()
                                .font_weight(FontWeight::SEMIBOLD)
                                .text_color(rgb(p.muted))
                                .child(asset.ext.to_ascii_uppercase()),
                        )
                        .child(
                            div()
                                .text_size(px(10.5))
                                .text_color(rgb(p.fg))
                                .child(asset.name.clone()),
                        )
                        .into_any_element()
                };
                div()
                    .relative()
                    .w_full()
                    .h(px(height))
                    .overflow_hidden()
                    .bg(rgb(p.surface_alt))
                    .p(px(crop_inset))
                    .child(body)
                    .into_any_element()
            }
            AssetKind::Video => {
                let dur = asset.duration_sec.unwrap_or(0.0);
                let phase = if dur > 0.0 {
                    (self.video_time_sec / dur).clamp(0.0, 1.0)
                } else {
                    0.0
                };
                let play = self.video_playing;
                let t = self.video_time_sec;
                let scale = if play {
                    1.08 + (t * 0.45).sin() * 0.06
                } else {
                    1.04
                };
                let pan_x = if play { (t * 0.35).sin() * 0.04 } else { 0.0 };
                let pan_y = if play { (t * 0.25).cos() * 0.03 } else { 0.0 };
                let img_w = preview_w * scale;
                let img_h = height * scale;
                let off_x = -(preview_w * (scale - 1.0) * 0.5) + pan_x * preview_w;
                let off_y = -(height * (scale - 1.0) * 0.5) + pan_y * height;
                let tint_alpha = if play {
                    (0x18 + ((t * 0.9).sin().abs() * 24.0) as u32).min(0x40)
                } else {
                    0x22
                };
                let btn_sz = if height > 190.0 { 48.0 } else { 38.0 };
                let vid_id = SharedString::from(format!("{toggle_prefix}-vid-{}", asset.id));
                let mut bar_segs = div().flex().w_full().h(px(4.0)).gap(px(1.0));
                let filled = ((phase * 20.0).round() as usize).clamp(0, 20);
                for s_idx in 0..20 {
                    bar_segs =
                        bar_segs.child(div().flex_1().h_full().bg(rgba(if s_idx < filled {
                            0xFFFFFFFF
                        } else {
                            0xFFFFFF44
                        })));
                }
                let bg_media: AnyElement = if let Some(path) = asset.image_path {
                    div()
                        .absolute()
                        .left(px(off_x))
                        .top(px(off_y))
                        .w(px(img_w))
                        .h(px(img_h))
                        .child(img(path).w_full().h_full().object_fit(ObjectFit::Cover))
                        .into_any_element()
                } else {
                    div()
                        .absolute()
                        .inset_0()
                        .flex()
                        .flex_col()
                        .items_center()
                        .justify_start()
                        .pt(px(22.0))
                        .px(px(12.0))
                        .child(
                            div()
                                .text_size(px(10.5))
                                .text_color(rgba(0xFFFFFFAA))
                                .child(asset.name.clone()),
                        )
                        .into_any_element()
                };
                div()
                    .relative()
                    .w_full()
                    .h(px(height))
                    .overflow_hidden()
                    .bg(rgb(0x0B0E12))
                    .child(bg_media)
                    .child(
                        div()
                            .absolute()
                            .inset_0()
                            .bg(rgba(with_alpha(0x122638, tint_alpha))),
                    )
                    .child(
                        div()
                            .absolute()
                            .top(px(8.0))
                            .left(px(10.0))
                            .px(px(6.0))
                            .py(px(2.0))
                            .rounded_md()
                            .bg(rgba(if play { 0x2B5F56DD } else { 0x00000088 }))
                            .text_size(px(9.5))
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(0xFFFFFF))
                            .child(if play { "● LIVE" } else { "4K" }),
                    )
                    .child(
                        div()
                            .absolute()
                            .inset_0()
                            .flex()
                            .items_center()
                            .justify_center()
                            .child(
                                div()
                                    .id(vid_id)
                                    .flex()
                                    .items_center()
                                    .justify_center()
                                    .w(px(btn_sz))
                                    .h(px(btn_sz))
                                    .rounded_full()
                                    .bg(rgba(if play { 0x2B5F56CC } else { 0x00000099 }))
                                    .border_1()
                                    .border_color(rgba(0xFFFFFF66))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        cx.stop_propagation();
                                        this.toggle_video_play(cx);
                                    }))
                                    .child(
                                        svg()
                                            .path(if play {
                                                "icons/pause.svg"
                                            } else {
                                                "icons/play.svg"
                                            })
                                            .size(px(if height > 190.0 { 18.0 } else { 14.0 }))
                                            .text_color(rgb(0xFFFFFF)),
                                    ),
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
                            .bg(rgba(0x0B0E12CC))
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .justify_between()
                                    .text_size(px(10.0))
                                    .text_color(rgb(0xFFFFFF))
                                    .child(format!(
                                        "{} / {}",
                                        format_time(self.video_time_sec),
                                        if dur > 0.0 {
                                            format_time(dur)
                                        } else {
                                            "—:—".to_string()
                                        }
                                    ))
                                    .child(
                                        asset
                                            .dimensions
                                            .clone()
                                            .unwrap_or_else(|| asset.ext.to_ascii_uppercase()),
                                    ),
                            )
                            .child(bar_segs),
                    )
                    .into_any_element()
            }
            AssetKind::Audio => {
                let id = SharedString::from(format!("{toggle_prefix}-aud-{}", asset.id));
                self.render_audio_deck(asset, height, id, interactive_deck, cx)
            }
            AssetKind::Model3d => {
                let bg = match self.model3d_mode {
                    Model3dMode::Material => 0x16191E,
                    Model3dMode::Clay => 0x2F2D2A,
                    Model3dMode::Normals => 0x1A213D,
                };
                let mode_lbl = match self.model3d_mode {
                    Model3dMode::Material => "GLB · PBR Material",
                    Model3dMode::Clay => "GLB · Clay Shader",
                    Model3dMode::Normals => "GLB · Normals Map",
                };
                let yaw = self.model3d_yaw;
                let pitch = self.model3d_pitch;
                let mode = self.model3d_mode;
                let m3d_id = SharedString::from(format!("{toggle_prefix}-m3d-{}", asset.id));
                let faces = build_amphora_faces(yaw, pitch, mode);
                let mesh_canvas = canvas(
                    |_, _, _| (),
                    move |bounds, (), window, _| {
                        let ox = f32::from(bounds.origin.x);
                        let oy = f32::from(bounds.origin.y);
                        let w = f32::from(bounds.size.width).max(24.0);
                        let h = f32::from(bounds.size.height).max(24.0);
                        let cx_p = ox + w * 0.5;
                        let cy_p = oy + h * 0.5;
                        let scale = w.min(h) * 0.42;

                        // Subtle turntable ellipse base
                        let mut base = PathBuilder::stroke(px(1.0));
                        let ry = scale * 0.20;
                        let base_y = cy_p + scale * 0.80;
                        for k in 0..=28 {
                            let a = (k as f32 / 28.0) * std::f32::consts::TAU;
                            let px_x = cx_p + a.cos() * scale * 0.86;
                            let px_y = base_y + a.sin() * ry;
                            if k == 0 {
                                base.move_to(point(px(px_x), px(px_y)));
                            } else {
                                base.line_to(point(px(px_x), px(px_y)));
                            }
                        }
                        if let Ok(path) = base.build() {
                            window.paint_path(path, rgba(0xFFFFFF22));
                        }

                        for f in &faces {
                            let mut pb = PathBuilder::fill();
                            let mut st = PathBuilder::stroke(px(0.5));
                            for (idx, (nx, ny)) in f.pts.iter().enumerate() {
                                let sx = cx_p + nx * scale;
                                let sy = cy_p + ny * scale;
                                if idx == 0 {
                                    pb.move_to(point(px(sx), px(sy)));
                                    st.move_to(point(px(sx), px(sy)));
                                } else {
                                    pb.line_to(point(px(sx), px(sy)));
                                    st.line_to(point(px(sx), px(sy)));
                                }
                            }
                            pb.close();
                            st.close();
                            if let Ok(path) = pb.build() {
                                window.paint_path(path, rgba(f.fill_rgba));
                            }
                            if let Ok(path) = st.build() {
                                window.paint_path(path, rgba(f.stroke_rgba));
                            }
                        }
                    },
                )
                .size_full();
                let drag_hint = if self.is_fr {
                    "Glisser pour pivoter"
                } else {
                    "Drag to orbit"
                };
                div()
                    .id(m3d_id)
                    .relative()
                    .flex()
                    .flex_col()
                    .justify_between()
                    .w_full()
                    .h(px(height))
                    .p(px(10.0))
                    .bg(rgb(bg))
                    .cursor_pointer()
                    .on_mouse_down(
                        MouseButton::Left,
                        cx.listener(|this, ev: &MouseDownEvent, _, cx| {
                            cx.stop_propagation();
                            this.model3d_dragging = true;
                            this.model3d_last_x = f32::from(ev.position.x);
                            this.model3d_last_y = f32::from(ev.position.y);
                        }),
                    )
                    .on_mouse_move(cx.listener(|this, ev: &MouseMoveEvent, _, cx| {
                        if this.model3d_dragging {
                            let x = f32::from(ev.position.x);
                            let y = f32::from(ev.position.y);
                            let dx = x - this.model3d_last_x;
                            let dy = y - this.model3d_last_y;
                            this.model3d_last_x = x;
                            this.model3d_last_y = y;
                            this.model3d_yaw += dx * 0.014;
                            this.model3d_pitch = (this.model3d_pitch + dy * 0.011).clamp(-1.1, 1.1);
                            cx.notify();
                        }
                    }))
                    .on_mouse_up(
                        MouseButton::Left,
                        cx.listener(|this, _ev: &MouseUpEvent, _, _cx| {
                            this.model3d_dragging = false;
                        }),
                    )
                    .child(div().absolute().inset_0().child(mesh_canvas))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .text_size(px(10.0))
                            .text_color(rgb(0xA1A1AA))
                            .child(match asset.faces_count {
                                Some(n) => format!("{n} faces"),
                                None => asset.ext.to_ascii_uppercase(),
                            })
                            .child(if self.model3d_spin { "↻" } else { "3D" }),
                    )
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .text_size(px(9.5))
                            .text_color(rgb(0xA1A1AA))
                            .child(mode_lbl)
                            .child(drag_hint),
                    )
                    .into_any_element()
            }
            AssetKind::Font => div()
                .flex()
                .flex_col()
                .justify_between()
                .w_full()
                .h(px(height))
                .p(px(14.0))
                .bg(rgb(p.surface_alt))
                .child(
                    div()
                        .flex()
                        .items_center()
                        .justify_between()
                        .text_size(px(10.0))
                        .text_color(rgb(p.muted))
                        .child(asset.ext.to_ascii_uppercase())
                        .child(if asset.id == "a-font-specimen" {
                            "200–800"
                        } else {
                            "FONT"
                        }),
                )
                .child(
                    div()
                        .flex()
                        .items_center()
                        .justify_center()
                        .flex_1()
                        .text_size(px(if height > 190.0 { 58.0 } else { 46.0 }))
                        .font_weight(FontWeight::BOLD)
                        .text_color(rgb(p.fg))
                        .child("Aa"),
                )
                .child(
                    div()
                        .flex()
                        .items_center()
                        .justify_center()
                        .gap(px(10.0))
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
                let is_seed = asset.id == "a-csv-inventory";
                let mut rows_col = div().flex().flex_col().gap(px(3.0)).flex_1();
                if is_seed {
                    for (c0, c1, c2, _c3) in CSV_PREVIEW_ROWS {
                        rows_col = rows_col.child(
                            div()
                                .flex()
                                .items_center()
                                .justify_between()
                                .gap(px(6.0))
                                .pb(px(2.0))
                                .border_b_1()
                                .border_color(rgb(p.border))
                                .text_size(px(9.5))
                                .child(div().w(px(64.0)).text_color(rgb(p.fg)).child(*c0))
                                .child(div().flex_1().text_color(rgb(p.muted)).child(*c1))
                                .child(div().text_color(rgb(p.fg)).child(*c2)),
                        );
                    }
                } else {
                    for line in asset
                        .markdown_body
                        .lines()
                        .filter(|l| !l.trim().is_empty())
                        .take(5)
                    {
                        let snippet: String = line.chars().take(42).collect();
                        rows_col = rows_col.child(
                            div()
                                .pb(px(2.0))
                                .border_b_1()
                                .border_color(rgb(p.border))
                                .text_size(px(9.5))
                                .text_color(rgb(p.fg))
                                .child(snippet),
                        );
                    }
                }
                let row_count = asset.markdown_body.lines().count();
                div()
                    .flex()
                    .flex_col()
                    .justify_between()
                    .w_full()
                    .h(px(height))
                    .p(px(11.0))
                    .bg(self.card_bg(p))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .pb(px(4.0))
                            .mb(px(4.0))
                            .border_b_1()
                            .border_color(rgb(p.border))
                            .text_size(px(9.5))
                            .text_color(rgb(p.muted))
                            .child(if is_seed {
                                "D406".to_string()
                            } else {
                                asset.name.clone()
                            })
                            .child(if is_seed {
                                "=SUM(D2:D405)".to_string()
                            } else {
                                asset.ext.to_ascii_uppercase()
                            }),
                    )
                    .child(rows_col)
                    .child(
                        div()
                            .text_size(px(9.5))
                            .text_color(rgb(p.muted))
                            .child(if is_seed {
                                "CSV · 128k rows".to_string()
                            } else {
                                format!("{} · {row_count} rows", asset.ext.to_ascii_uppercase())
                            }),
                    )
                    .into_any_element()
            }
            AssetKind::Pdf => {
                let is_seed = asset.id == "a-pdf-drawing";
                let pdf_lbl = if is_seed { "PDF · 3 / 7" } else { "PDF" };
                div()
                    .flex()
                    .flex_col()
                    .justify_between()
                    .w_full()
                    .h(px(height))
                    .p(px(13.0))
                    .bg(rgb(p.paper_bg))
                    .child(
                        div()
                            .text_size(px(10.0))
                            .text_color(rgb(p.muted))
                            .child(pdf_lbl),
                    )
                    .child(if is_seed {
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
                                    .gap(px(3.0))
                                    .text_size(px(10.5))
                                    .text_color(rgb(p.muted))
                                    .child("Notes on")
                                    .child(
                                        div()
                                            .px(px(4.0))
                                            .rounded_md()
                                            .bg(rgb(if self.pdf_highlight {
                                                p.selected_bg
                                            } else {
                                                p.paper_bg
                                            }))
                                            .text_color(rgb(if self.pdf_highlight {
                                                p.accent
                                            } else {
                                                p.muted
                                            }))
                                            .font_weight(FontWeight::MEDIUM)
                                            .child("contour"),
                                    )
                                    .child(
                                        "drawing: follow the edge slowly, let the line describe form.",
                                    ),
                            )
                            .into_any_element()
                    } else {
                        div()
                            .flex()
                            .flex_col()
                            .gap(px(5.0))
                            .child(
                                div()
                                    .text_xs()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.fg))
                                    .child(asset.name.clone()),
                            )
                            .child(
                                div()
                                    .text_size(px(10.5))
                                    .text_color(rgb(p.muted))
                                    .child(format_size(asset.size_kb)),
                            )
                            .into_any_element()
                    })
                    .child(div().text_size(px(10.0)).text_color(rgb(p.muted)).child(
                        if is_seed {
                            "Full-text indexed".to_string()
                        } else {
                            asset.ext.to_ascii_uppercase()
                        },
                    ))
                    .into_any_element()
            }
            AssetKind::Markdown => {
                let mut lines = asset
                    .markdown_body
                    .lines()
                    .map(str::trim)
                    .filter(|l| !l.is_empty());
                let title: String = lines
                    .next()
                    .unwrap_or(asset.name.as_str())
                    .chars()
                    .take(36)
                    .collect();
                let mut body_col = div().flex().flex_col().gap(px(3.0)).child(
                    div()
                        .text_xs()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.fg))
                        .child(title),
                );
                for ln in lines.take(3) {
                    let clip: String = ln.chars().take(42).collect();
                    body_col = body_col.child(
                        div()
                            .text_size(px(10.5))
                            .text_color(rgb(p.muted))
                            .child(clip),
                    );
                }
                div()
                    .flex()
                    .flex_col()
                    .justify_between()
                    .w_full()
                    .h(px(height))
                    .p(px(13.0))
                    .bg(rgb(p.surface_alt))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .text_size(px(10.0))
                            .text_color(rgb(p.muted))
                            .child(asset.ext.to_ascii_uppercase())
                            .child(format!("{} versions", asset.markdown_versions.len().max(1))),
                    )
                    .child(body_col)
                    .child(
                        div()
                            .text_size(px(10.0))
                            .text_color(rgb(p.muted))
                            .child("Press E to edit"),
                    )
                    .into_any_element()
            }
            AssetKind::Ebook => {
                let is_seed = asset.id == "a-epub-wave";
                let (eb_bg, eb_fg, eb_muted) = match self.ebook_theme {
                    EbookTheme::Paper => (0xF4F1EA, 0x1C1B18, 0x6B675E),
                    EbookTheme::Sepia => (0xF2E7CF, 0x3B2E1E, 0x6E583D),
                    EbookTheme::Obsidian => (0x14171D, 0xF4F4F5, 0x9CA3AF),
                };
                div()
                    .flex()
                    .flex_col()
                    .justify_between()
                    .w_full()
                    .h(px(height))
                    .p(px(13.0))
                    .bg(rgb(eb_bg))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .text_size(px(10.0))
                            .text_color(rgb(eb_muted))
                            .child(if is_seed {
                                "Floating World".to_string()
                            } else {
                                asset.ext.to_ascii_uppercase()
                            })
                            .child(if is_seed {
                                "26%".to_string()
                            } else {
                                format_size(asset.size_kb)
                            }),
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
                                    .text_color(rgb(eb_fg))
                                    .child(if is_seed {
                                        "The Wave".to_string()
                                    } else {
                                        asset.name.clone()
                                    }),
                            )
                            .child(div().text_size(px(10.5)).text_color(rgb(eb_muted)).child(
                                if is_seed {
                                    "Hokusai was about seventy when he began the series."
                                        .to_string()
                                } else {
                                    format!(
                                        "{} · {}",
                                        asset.ext.to_ascii_uppercase(),
                                        format_size(asset.size_kb)
                                    )
                                },
                            )),
                    )
                    .child(
                        div()
                            .text_size(px(10.0))
                            .text_color(rgb(eb_muted))
                            .child(if is_seed {
                                "EPUB · Serif / Sans".to_string()
                            } else {
                                asset.ext.to_ascii_uppercase()
                            }),
                    )
                    .into_any_element()
            }
            AssetKind::Web => {
                let is_seed = asset.id == "a-web-halden";
                let url_label = asset
                    .source_url
                    .clone()
                    .unwrap_or_else(|| asset.ext.to_ascii_uppercase());
                div()
                    .flex()
                    .flex_col()
                    .justify_between()
                    .w_full()
                    .h(px(height))
                    .p(px(13.0))
                    .bg(rgb(p.surface_alt))
                    .child(
                        div()
                            .text_size(px(10.0))
                            .text_color(rgb(p.muted))
                            .child(if is_seed {
                                "halden.atelier".to_string()
                            } else {
                                url_label
                            }),
                    )
                    .child(
                        div()
                            .flex()
                            .flex_col()
                            .gap(px(4.0))
                            .child(
                                div()
                                    .text_xs()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.fg))
                                    .child(if is_seed {
                                        "Halden, design studio — Oslo & Paris".to_string()
                                    } else {
                                        asset.name.clone()
                                    }),
                            )
                            .child(div().text_size(px(10.0)).text_color(rgb(p.muted)).child(
                                if is_seed {
                                    "Identités typographiques, catalogues de musée et objets."
                                        .to_string()
                                } else {
                                    format_size(asset.size_kb)
                                },
                            )),
                    )
                    .child(div().text_size(px(10.0)).text_color(rgb(p.muted)).child(
                        if asset.source_url.is_some() {
                            "Source URL preserved"
                        } else {
                            "Local archive"
                        },
                    ))
                    .into_any_element()
            }
        };

        // Exact web-preview proportional 3px horizontal color bar along bottom edge
        // of thumbnail (images/RAW/docs/etc. ONLY — NEVER on Audio or Video).
        let show_strip =
            self.show_palette_bar && asset.kind.supports_palette() && !asset.palette.is_empty();
        if !show_strip {
            return preview;
        }
        let total_cov: f32 = asset
            .palette
            .iter()
            .map(|(_, c)| *c as f32)
            .sum::<f32>()
            .max(1.0);
        let mut strip = div()
            .absolute()
            .bottom_0()
            .left_0()
            .right_0()
            .flex()
            .w_full()
            .h(px(3.5));
        for (hex, cov) in asset.palette.iter().take(5) {
            let pct = (*cov as f32 / total_cov).clamp(0.05, 1.0);
            let w_px = (preview_w * pct).max(12.0);
            strip = strip.child(div().h_full().flex_1().w(px(w_px)).bg(rgb(*hex)));
        }
        div()
            .relative()
            .w_full()
            .h(px(height))
            .overflow_hidden()
            .child(preview)
            .child(strip)
            .into_any_element()
    }

    fn render_format_tabs(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let tabs: &[(FormatFilter, &str)] = &[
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
        let mut row = div().flex().flex_wrap().items_center().gap(px(4.0));
        for (idx, (ff, code)) in tabs.iter().enumerate() {
            let active = self.format_filter == *ff;
            let val = *ff;
            let hover_bg = p.hover_bg;
            row = row.child(
                div()
                    .id(("fmt", idx))
                    .px(px(9.0))
                    .py(px(4.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.bg }))
                    .text_size(px(11.0))
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .hover(move |s| s.bg(rgb(if active { p.accent } else { hover_bg })))
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.format_filter = val;
                        cx.notify();
                    }))
                    .child(*code),
            );
        }
        row.into_any_element()
    }

    fn render_color_filter_bar(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let preset_names: &[&str] = if fr {
            &[
                "Pin",
                "Sauge",
                "Marine",
                "Ambre",
                "Lin",
                "Ardoise",
                "Anthracite",
                "Cobalt",
            ]
        } else {
            &[
                "Pine", "Sage", "Navy", "Amber", "Linen", "Slate", "Charcoal", "Cobalt",
            ]
        };
        let mut swatches = div().flex().flex_wrap().items_center().gap(px(6.0));
        for (i, hex) in COLOR_FILTER_PRESETS.iter().enumerate() {
            let active = self.color_filter_hex == Some(*hex);
            let hovered = self.hovered_color_preset_idx == Some(i);
            let target = *hex;
            swatches = swatches.child(
                div()
                    .id(("cfilter-sw", i))
                    .w(px(24.0))
                    .h(px(24.0))
                    .rounded_full()
                    .border_2()
                    .border_color(rgb(if active || hovered {
                        p.accent
                    } else {
                        p.border
                    }))
                    .bg(rgb(*hex))
                    .cursor_pointer()
                    .on_hover(cx.listener(move |this, is_hov: &bool, _, cx| {
                        if *is_hov {
                            this.hovered_color_preset_idx = Some(i);
                        } else if this.hovered_color_preset_idx == Some(i) {
                            this.hovered_color_preset_idx = None;
                        }
                        cx.notify();
                    }))
                    .on_click(cx.listener(move |this, _, _, cx| {
                        if this.color_filter_hex == Some(target) {
                            this.color_filter_hex = None;
                        } else {
                            this.color_filter_hex = Some(target);
                        }
                        cx.notify();
                    })),
            );
        }
        let color_hint = if let Some(idx) = self.hovered_color_preset_idx {
            let hex = COLOR_FILTER_PRESETS.get(idx).copied().unwrap_or(0x2B5F56);
            let name = preset_names.get(idx).copied().unwrap_or("Color");
            Some(format!("{name} · #{hex:06X}"))
        } else {
            self.color_filter_hex.map(|h| format!("#{h:06X}"))
        };
        if let Some(hint) = color_hint {
            swatches = swatches.child(
                div()
                    .px(px(7.0))
                    .py(px(2.0))
                    .rounded_md()
                    .bg(rgb(p.surface_alt))
                    .text_size(px(10.5))
                    .text_color(rgb(p.fg))
                    .child(hint),
            );
        }
        if self.color_filter_hex.is_some() {
            swatches = swatches.child(
                div()
                    .id("cfilter-clear")
                    .px(px(8.0))
                    .py(px(4.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(p.border))
                    .text_xs()
                    .text_color(rgb(p.muted))
                    .cursor_pointer()
                    .on_click(cx.listener(|this, _, _, cx| {
                        this.color_filter_hex = None;
                        cx.notify();
                    }))
                    .child(if fr { "Effacer" } else { "Clear" }),
            );
        }

        let mut cov_row = div().flex().items_center().gap(px(4.0));
        for (i, pct) in [0u8, 20, 30, 40, 50, 60].iter().enumerate() {
            let active = self.min_coverage == *pct;
            let val = *pct;
            cov_row = cov_row.child(
                div()
                    .id(("cov-pct", i))
                    .px(px(7.0))
                    .py(px(3.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_size(px(10.5))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.min_coverage = val;
                        cx.notify();
                    }))
                    .child(format!("≥{pct}%")),
            );
        }

        div()
            .flex()
            .flex_wrap()
            .items_center()
            .justify_between()
            .gap(px(12.0))
            .px(px(14.0))
            .py(px(10.0))
            .rounded_lg()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(10.0))
                    .child(
                        div()
                            .text_xs()
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(rgb(p.muted))
                            .child(if fr { "Couleur :" } else { "Color:" }),
                    )
                    .child(swatches),
            )
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(8.0))
                    .child(div().text_xs().text_color(rgb(p.muted)).child(if fr {
                        "Couverture"
                    } else {
                        "Coverage"
                    }))
                    .child(cov_row),
            )
            .into_any_element()
    }

    fn render_display_popover(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let showcase = !self.show_captions && !self.show_meta && !self.show_tags;

        let mut sizes = div().flex().gap(px(4.0));
        for (i, (ts, lbl)) in [
            (TileSize::Compact, "S"),
            (TileSize::Normal, "M"),
            (TileSize::Large, "L"),
        ]
        .iter()
        .enumerate()
        {
            let active = self.tile_size == *ts;
            let val = *ts;
            sizes = sizes.child(
                div()
                    .id(("ts", i))
                    .px(px(10.0))
                    .py(px(4.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_xs()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.tile_size = val;
                        this.persist_settings();
                        cx.notify();
                    }))
                    .child(*lbl),
            );
        }

        let mut ratios = div().flex().gap(px(4.0));
        for (i, (ar, lbl)) in [
            (CardAspect::Auto, "Auto"),
            (CardAspect::FourThree, "4:3"),
            (CardAspect::Square, "1:1"),
            (CardAspect::SixteenTen, "16:10"),
        ]
        .iter()
        .enumerate()
        {
            let active = self.card_aspect == *ar;
            let val = *ar;
            ratios = ratios.child(
                div()
                    .id(("ar", i))
                    .px(px(8.0))
                    .py(px(4.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_xs()
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.card_aspect = val;
                        this.persist_settings();
                        cx.notify();
                    }))
                    .child(*lbl),
            );
        }

        let toggle_chip = |id: &'static str, lbl: &'static str, on: bool, p: &Palette| {
            div()
                .id(id)
                .flex()
                .items_center()
                .gap(px(6.0))
                .px(px(10.0))
                .py(px(5.0))
                .rounded_md()
                .border_1()
                .border_color(rgb(if on { p.accent } else { p.border }))
                .bg(rgb(if on { p.selected_bg } else { p.surface_alt }))
                .text_xs()
                .text_color(rgb(if on { p.accent } else { p.fg }))
                .cursor_pointer()
                .child(if on { "✓" } else { "○" })
                .child(lbl)
        };

        div()
            .flex()
            .flex_wrap()
            .items_center()
            .justify_between()
            .gap(px(12.0))
            .p(px(12.0))
            .rounded_lg()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(8.0))
                    .child(div().text_xs().text_color(rgb(p.muted)).child(if fr {
                        "Densité"
                    } else {
                        "Density"
                    }))
                    .child(sizes),
            )
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(8.0))
                    .child(div().text_xs().text_color(rgb(p.muted)).child(if fr {
                        "Cadre"
                    } else {
                        "Ratio"
                    }))
                    .child(ratios),
            )
            .child(
                div()
                    .flex()
                    .flex_wrap()
                    .items_center()
                    .gap(px(6.0))
                    .child(
                        toggle_chip(
                            "opt-cap",
                            if fr { "Nom" } else { "File name" },
                            self.show_captions,
                            p,
                        )
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.show_captions = !this.show_captions;
                            this.persist_settings();
                            cx.notify();
                        })),
                    )
                    .child(
                        toggle_chip(
                            "opt-meta",
                            if fr { "Méta & note" } else { "Meta & rating" },
                            self.show_meta,
                            p,
                        )
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.show_meta = !this.show_meta;
                            this.persist_settings();
                            cx.notify();
                        })),
                    )
                    .child(toggle_chip("opt-tags", "Tags", self.show_tags, p).on_click(
                        cx.listener(|this, _, _, cx| {
                            this.show_tags = !this.show_tags;
                            this.persist_settings();
                            cx.notify();
                        }),
                    ))
                    .child(
                        toggle_chip(
                            "opt-pal",
                            if fr { "Barre couleur" } else { "Color bar" },
                            self.show_palette_bar,
                            p,
                        )
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.show_palette_bar = !this.show_palette_bar;
                            this.persist_settings();
                            cx.notify();
                        })),
                    )
                    .child(
                        div()
                            .id("opt-showcase")
                            .flex()
                            .items_center()
                            .gap(px(5.0))
                            .px(px(10.0))
                            .py(px(5.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(if showcase { p.accent } else { p.border }))
                            .bg(rgb(if showcase { p.accent } else { p.card_bg }))
                            .text_xs()
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(rgb(if showcase { p.accent_fg } else { p.fg }))
                            .cursor_pointer()
                            .on_click(cx.listener(move |this, _, _, cx| {
                                if showcase {
                                    this.show_captions = true;
                                    this.show_meta = true;
                                } else {
                                    this.show_captions = false;
                                    this.show_meta = false;
                                    this.show_tags = false;
                                }
                                this.persist_settings();
                                cx.notify();
                            }))
                            .child(
                                svg()
                                    .path("icons/eye.svg")
                                    .size(px(12.0))
                                    .text_color(rgb(if showcase { p.accent_fg } else { p.fg })),
                            )
                            .child(if showcase {
                                if fr { "Légendes" } else { "Captions" }
                            } else if fr {
                                "Vitrine"
                            } else {
                                "Showcase"
                            }),
                    ),
            )
            .into_any_element()
    }

    fn render_card(
        &self,
        asset: &LibraryAsset,
        p: &Palette,
        masonry_idx: Option<usize>,
        cx: &mut Context<Self>,
    ) -> AnyElement {
        let is_selected = self.selected_asset_id.as_deref() == Some(asset.id.as_str());
        let is_checked = self.selected_ids.contains(&asset.id);
        let is_dup = self.is_duplicate(asset);
        let stack_cnt = self.stack_count(asset.stack_id);
        let asset_id = asset.id.clone();
        let base_w = self.reactive_card_width();
        let base_h = self.card_height_for(asset);
        let (card_w, preview_h, card_pad) = match masonry_idx {
            Some(idx) => (
                self.masonry_style.width_for(base_w, idx),
                self.masonry_style.height_for(base_h, idx),
                self.masonry_style.card_pad(),
            ),
            None => (base_w, base_h, 0.0),
        };
        let is_contact = self.layout == ViewLayout::Contact;
        let has_footer = !is_contact
            && (self.show_captions || self.show_meta || (self.show_tags && !asset.tags.is_empty()));

        let mut footer = div()
            .flex()
            .flex_col()
            .gap(px(3.0))
            .px(px(10.0))
            .py(px(8.0));
        if self.show_captions {
            footer = footer.child(
                div()
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(6.0))
                    .child(
                        div()
                            .flex_1()
                            .min_w_0()
                            .text_size(px(12.5))
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(rgb(p.fg))
                            .child(asset.name.clone()),
                    )
                    .child(if self.show_meta && asset.rating > 0 {
                        div()
                            .flex_shrink_0()
                            .text_size(px(11.0))
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.accent))
                            .child(format!("★ {}", asset.rating))
                    } else {
                        div()
                    }),
            );
        }
        if self.show_meta {
            let mut sub = asset.ext.to_ascii_uppercase();
            sub.push_str(" · ");
            sub.push_str(&format_size(asset.size_kb));
            if let Some(dim) = &asset.dimensions
                && !is_dup
            {
                sub.push_str(" · ");
                sub.push_str(dim);
            }
            footer = footer.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(5.0))
                    .text_size(px(10.5))
                    .text_color(rgb(p.muted))
                    .child(sub)
                    .child(if is_dup {
                        div().text_color(rgb(p.warn)).child("· doublon")
                    } else {
                        div()
                    }),
            );
        }
        if self.show_tags && !asset.tags.is_empty() {
            let mut tag_row = div().flex().flex_wrap().gap(px(4.0)).pt(px(2.0));
            for tg in asset.tags.iter().take(3) {
                tag_row = tag_row.child(
                    div()
                        .px(px(5.0))
                        .py(px(1.0))
                        .rounded_md()
                        .bg(rgb(p.surface_alt))
                        .text_size(px(9.5))
                        .text_color(rgb(p.muted))
                        .child(tg.clone()),
                );
            }
            footer = footer.child(tag_row);
        }

        let card_id = SharedString::from(format!("card-{}", asset.id));
        let sel_id = SharedString::from(format!("sel-{}", asset.id));
        let lb_id = SharedString::from(format!("lb-{}", asset.id));
        let check_target = asset.id.clone();
        let lb_target = asset.id.clone();

        let drop_target_id = asset.id.clone();
        let drag_ids = if is_checked && self.selected_ids.len() > 1 {
            self.selected_ids.iter().cloned().collect::<Vec<_>>()
        } else {
            vec![asset.id.clone()]
        };
        let drag_label = if drag_ids.len() > 1 {
            if self.is_fr {
                format!("{} cartes", drag_ids.len())
            } else {
                format!("{} cards", drag_ids.len())
            }
        } else {
            asset.name.clone()
        };
        let inner_w = (card_w - card_pad * 2.0).max(120.0);

        let mut card = div()
            .id(card_id)
            .relative()
            .flex()
            .flex_col()
            .w(px(card_w))
            .p(px(card_pad))
            .rounded_lg()
            .border_1()
            .border_color(rgb(if is_selected || is_checked {
                p.accent
            } else {
                p.border
            }))
            .bg(self.card_bg(p))
            .overflow_hidden()
            .cursor_pointer()
            .on_click(cx.listener(move |this, ev: &ClickEvent, _, cx| {
                cx.stop_propagation();
                this.handle_item_click(&asset_id, ev);
                cx.notify();
            }))
            .child(self.render_asset_preview(asset, p, inner_w, preview_h, "card", false, cx));

        if masonry_idx.is_some() {
            let payload = CardDragPayload {
                ids: drag_ids,
                label: drag_label,
                accent: p.accent,
                accent_fg: p.accent_fg,
            };
            card = card
                .on_drag(payload, |data, _pos, _window, cx| {
                    cx.new(|_| DraggedCardPreview {
                        label: data.label.clone(),
                        accent: data.accent,
                        accent_fg: data.accent_fg,
                    })
                })
                .on_drop(
                    cx.listener(move |this, dragged: &CardDragPayload, _window, cx| {
                        this.reorder_assets(&dragged.ids, &drop_target_id);
                        cx.notify();
                    }),
                );
        }

        if has_footer {
            card = card.child(footer);
        }

        // Checkbox overlay when in Select mode or already selected
        if self.select_mode || is_checked {
            card = card.child(
                div()
                    .id(sel_id)
                    .absolute()
                    .top(px(8.0))
                    .left(px(8.0))
                    .flex()
                    .items_center()
                    .justify_center()
                    .w(px(20.0))
                    .h(px(20.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(if is_checked { p.accent } else { 0xFFFFFF }))
                    .bg(rgba(if is_checked {
                        with_alpha(p.accent, 0xFF)
                    } else {
                        0x00000077
                    }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, ev: &ClickEvent, _, cx| {
                        cx.stop_propagation();
                        if ev.modifiers().shift {
                            this.select_range_to(&check_target);
                        } else {
                            this.toggle_select_id(&check_target);
                        }
                        cx.notify();
                    }))
                    .child(if is_checked {
                        svg()
                            .path("icons/check.svg")
                            .size(px(12.0))
                            .text_color(rgb(p.accent_fg))
                            .into_any_element()
                    } else {
                        div().into_any_element()
                    }),
            );
        }

        // Stack badge + quick lightbox button
        let mut top_right = div()
            .absolute()
            .top(px(8.0))
            .right(px(8.0))
            .flex()
            .items_center()
            .gap(px(4.0));
        if stack_cnt > 1 {
            top_right = top_right.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(3.0))
                    .px(px(5.0))
                    .py(px(2.0))
                    .rounded_md()
                    .bg(rgba(0x000000AA))
                    .text_size(px(10.0))
                    .text_color(rgb(0xFFFFFF))
                    .child(
                        svg()
                            .path("icons/layers.svg")
                            .size(px(10.0))
                            .text_color(rgb(0xFFFFFF)),
                    )
                    .child(stack_cnt.to_string()),
            );
        }
        top_right = top_right.child(
            div()
                .id(lb_id)
                .flex()
                .items_center()
                .justify_center()
                .w(px(22.0))
                .h(px(22.0))
                .rounded_full()
                .bg(rgba(0x00000066))
                .cursor_pointer()
                .on_click(cx.listener(move |this, _, _, cx| {
                    cx.stop_propagation();
                    this.selected_asset_id = Some(lb_target.clone());
                    this.modal = ModalKind::Lightbox;
                    cx.notify();
                }))
                .child(
                    svg()
                        .path("icons/maximize.svg")
                        .size(px(11.0))
                        .text_color(rgb(0xFFFFFF)),
                ),
        );
        card = card.child(top_right);
        card.into_any_element()
    }

    fn render_table_view(
        &self,
        items: &[LibraryAsset],
        p: &Palette,
        cx: &mut Context<Self>,
    ) -> AnyElement {
        let fr = self.is_fr;
        let mut list = div()
            .flex()
            .flex_col()
            .w_full()
            .rounded_lg()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .overflow_hidden()
            .child(
                div()
                    .flex()
                    .items_center()
                    .px(px(14.0))
                    .py(px(8.0))
                    .bg(rgb(p.surface_alt))
                    .border_b_1()
                    .border_color(rgb(p.border))
                    .text_size(px(11.0))
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(rgb(p.muted))
                    .child(div().flex_1().child(if fr { "Nom" } else { "Name" }))
                    .child(div().w(px(64.0)).child("Format"))
                    .child(div().w(px(86.0)).child("Palette"))
                    .child(div().w(px(64.0)).child(if fr { "Note" } else { "Rating" }))
                    .child(div().w(px(74.0)).child(if fr { "Taille" } else { "Size" })),
            );

        for asset in items {
            let is_sel = self.selected_asset_id.as_deref() == Some(asset.id.as_str());
            let is_chk = self.selected_ids.contains(&asset.id);
            let aid = asset.id.clone();
            let row_id = SharedString::from(format!("row-{}", asset.id));

            let mut pal_bar = div()
                .flex()
                .w(px(68.0))
                .h(px(7.0))
                .rounded_md()
                .overflow_hidden();
            if asset.kind.supports_palette() && !asset.palette.is_empty() {
                for (hex, _cov) in asset.palette.iter().take(4) {
                    pal_bar = pal_bar.child(div().flex_1().h_full().bg(rgb(*hex)));
                }
            }

            list = list.child(
                div()
                    .id(row_id)
                    .flex()
                    .items_center()
                    .px(px(14.0))
                    .py(px(9.0))
                    .border_b_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(if is_sel || is_chk {
                        p.selected_bg
                    } else {
                        p.card_bg
                    }))
                    .text_sm()
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, ev: &ClickEvent, _, cx| {
                        cx.stop_propagation();
                        this.handle_item_click(&aid, ev);
                        cx.notify();
                    }))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(8.0))
                            .flex_1()
                            .min_w_0()
                            .child(
                                div()
                                    .w(px(6.0))
                                    .h(px(18.0))
                                    .rounded_md()
                                    .bg(rgb(asset.kind.badge_color())),
                            )
                            .child(div().text_color(rgb(p.fg)).child(asset.name.clone())),
                    )
                    .child(
                        div()
                            .w(px(64.0))
                            .text_xs()
                            .text_color(rgb(p.muted))
                            .child(asset.ext.to_ascii_uppercase()),
                    )
                    .child(div().w(px(86.0)).child(pal_bar))
                    .child(
                        div()
                            .w(px(64.0))
                            .text_xs()
                            .text_color(rgb(p.accent))
                            .child(format!("★ {}", asset.rating)),
                    )
                    .child(
                        div()
                            .w(px(74.0))
                            .text_xs()
                            .text_color(rgb(p.muted))
                            .child(format_size(asset.size_kb)),
                    ),
            );
        }
        list.into_any_element()
    }

    fn render_timeline_view(
        &self,
        items: &[LibraryAsset],
        p: &Palette,
        cx: &mut Context<Self>,
    ) -> AnyElement {
        let fr = self.is_fr;
        let groups: &[(&str, &str, u16, u16)] = &[
            ("Cette semaine", "This week", 0, 3),
            ("Ce mois-ci", "This month", 4, 7),
            ("Archives", "Earlier", 8, 999),
        ];
        let mut wrap = div().flex().flex_col().gap(px(18.0));
        for (fr_t, en_t, lo, hi) in groups {
            let group_items: Vec<&LibraryAsset> = items
                .iter()
                .filter(|a| a.age_days >= *lo && a.age_days <= *hi)
                .collect();
            if group_items.is_empty() {
                continue;
            }
            let mut row = div().flex().flex_wrap().gap(px(12.0));
            for a in &group_items {
                row = row.child(self.render_card(a, p, None, cx));
            }
            wrap = wrap.child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(8.0))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(8.0))
                            .pb(px(4.0))
                            .border_b_1()
                            .border_color(rgb(p.border))
                            .child(
                                div()
                                    .text_sm()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.fg))
                                    .child(if fr { *fr_t } else { *en_t }),
                            )
                            .child(
                                div()
                                    .text_xs()
                                    .text_color(rgb(p.muted))
                                    .child(group_items.len().to_string()),
                            ),
                    )
                    .child(row),
            );
        }
        wrap.into_any_element()
    }

    fn render_batch_bar(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let count = self.selected_ids.len();
        let can_undo = self.undo_snapshot.is_some();
        if count == 0 && !can_undo {
            return div().into_any_element();
        }
        let fr = self.is_fr;
        let btn = |id: &'static str, lbl: &'static str, accent: bool| {
            div()
                .id(id)
                .px(px(9.0))
                .py(px(5.0))
                .rounded_md()
                .border_1()
                .border_color(rgb(if accent { p.accent } else { p.border }))
                .bg(rgb(if accent { p.accent } else { p.surface_alt }))
                .text_xs()
                .font_weight(FontWeight::MEDIUM)
                .text_color(rgb(if accent { p.accent_fg } else { p.fg }))
                .cursor_pointer()
                .child(lbl)
        };

        let mut bar = div()
            .flex()
            .flex_wrap()
            .items_center()
            .gap(px(6.0))
            .px(px(14.0))
            .py(px(8.0))
            .rounded_xl()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p));

        if count > 0 {
            bar = bar
                .child(
                    div()
                        .text_xs()
                        .font_weight(FontWeight::BOLD)
                        .text_color(rgb(p.accent))
                        .child(format!("{count} {}", if fr { "sél." } else { "sel." })),
                )
                .child(
                    btn("batch-tag", "+ Tag", false).on_click(cx.listener(|this, _, _, cx| {
                        this.push_undo();
                        let tag = "sélection".to_string();
                        for a in &mut this.assets {
                            if this.selected_ids.contains(&a.id) && !a.tags.contains(&tag) {
                                a.tags.push(tag.clone());
                            }
                        }
                        this.persist_library();
                        this.set_toast(if this.is_fr {
                            "Tag « sélection » ajouté."
                        } else {
                            "Tag “selection” added."
                        });
                        cx.notify();
                    })),
                )
                .child(
                    btn("batch-rate5", "★ 5", false).on_click(cx.listener(|this, _, _, cx| {
                        this.push_undo();
                        for a in &mut this.assets {
                            if this.selected_ids.contains(&a.id) {
                                a.rating = 5;
                            }
                        }
                        this.persist_library();
                        cx.notify();
                    })),
                )
                .child(
                    btn(
                        "batch-rename",
                        if fr { "Renommer" } else { "Rename" },
                        false,
                    )
                    .on_click(cx.listener(|this, _, _, cx| {
                        this.modal = ModalKind::BatchRename;
                        cx.notify();
                    })),
                );
            if count >= 2 {
                bar = bar
                    .child(
                        btn("batch-stack", if fr { "Empiler" } else { "Stack" }, false).on_click(
                            cx.listener(|this, _, _, cx| {
                                this.push_undo();
                                let sid = this.next_stack_id;
                                this.next_stack_id += 1;
                                for a in &mut this.assets {
                                    if this.selected_ids.contains(&a.id) {
                                        a.stack_id = Some(sid);
                                    }
                                }
                                this.set_toast(if this.is_fr {
                                    "Éléments empilés."
                                } else {
                                    "Items stacked."
                                });
                                cx.notify();
                            }),
                        ),
                    )
                    .child(
                        btn(
                            "batch-compare",
                            if fr { "Comparer" } else { "Compare" },
                            true,
                        )
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.modal = ModalKind::Compare;
                            cx.notify();
                        })),
                    );
            }
            bar = bar
                .child(
                    btn(
                        "batch-trash",
                        if fr { "Supprimer" } else { "Delete" },
                        false,
                    )
                    .on_click(cx.listener(|this, _, _, cx| {
                        this.push_undo();
                        let doomed = this.selected_ids.clone();
                        let mut deleted_files: usize = 0;
                        let mut disk_errors: usize = 0;
                        for a in &this.assets {
                            if doomed.contains(&a.id)
                                && let Some(fp) = &a.file_path
                                && fp.exists()
                            {
                                match std::fs::remove_file(fp) {
                                    Ok(()) => deleted_files += 1,
                                    Err(_) => disk_errors += 1,
                                }
                            }
                        }
                        this.assets.retain(|a| !doomed.contains(&a.id));
                        this.custom_order.retain(|id| !doomed.contains(id));
                        this.analysis_report
                            .retain(|r| !doomed.contains(&r.asset_id));
                        if this
                            .selected_asset_id
                            .as_ref()
                            .is_some_and(|id| doomed.contains(id))
                        {
                            this.selected_asset_id = None;
                        }
                        if this
                            .last_selected_id
                            .as_ref()
                            .is_some_and(|id| doomed.contains(id))
                        {
                            this.last_selected_id = None;
                        }
                        this.selected_ids.clear();
                        this.select_mode = false;
                        this.confirm_delete_id = None;
                        this.persist_library();
                        this.persist_settings();
                        this.set_toast(if disk_errors > 0 {
                            if this.is_fr {
                                format!(
                                    "{deleted_files} fichier(s) supprimé(s) · \
                                         {disk_errors} erreur(s) disque"
                                )
                            } else {
                                format!(
                                    "{deleted_files} file(s) deleted · \
                                         {disk_errors} disk error(s)"
                                )
                            }
                        } else if deleted_files > 0 {
                            if this.is_fr {
                                format!("{deleted_files} fichier(s) supprimé(s) du disque.")
                            } else {
                                format!("{deleted_files} file(s) deleted from disk.")
                            }
                        } else if this.is_fr {
                            "Éléments supprimés de l’interface.".to_string()
                        } else {
                            "Items deleted from interface.".to_string()
                        });
                        cx.notify();
                    })),
                )
                .child(
                    btn("batch-clear", "×", false).on_click(cx.listener(|this, _, _, cx| {
                        this.selected_ids.clear();
                        this.select_mode = false;
                        cx.notify();
                    })),
                );
        }

        if can_undo {
            bar = bar.child(
                btn("batch-undo", if fr { "Annuler" } else { "Undo" }, true).on_click(cx.listener(
                    |this, _, _, cx| {
                        if let Some(prev) = this.undo_snapshot.take() {
                            this.assets = prev;
                        }
                        this.set_toast(if this.is_fr {
                            "Action annulée."
                        } else {
                            "Action undone."
                        });
                        cx.notify();
                    },
                )),
            );
        }

        bar.into_any_element()
    }

    fn render_plasma_appearance_controls(
        &self,
        prefix: &'static str,
        p: &Palette,
        cx: &mut Context<Self>,
    ) -> AnyElement {
        let fr = self.is_fr;
        let th = get_theme(self.theme_id);
        let swatch_stops = if self.dark_mode {
            th.plasma_dark
        } else {
            th.plasma_light
        };
        let [sw1, sw2, sw3, sw4] = swatch_stops;
        let swatch_acc = p.accent;

        let mut style_row = div().flex().flex_wrap().gap(px(4.0));
        for (i, st) in PlasmaStyle::ALL.iter().enumerate() {
            let active = self.plasma_style == *st;
            let val = *st;
            let cid = format!("{prefix}-pstyle-{i}");
            style_row = style_row.child(
                div()
                    .id(SharedString::from(cid))
                    .px(px(9.0))
                    .py(px(4.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_size(px(10.5))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.plasma_style = val;
                        this.persist_settings();
                        cx.notify();
                    }))
                    .child(st.label(fr)),
            );
        }

        let mut intensity_row = div().flex().flex_wrap().gap(px(4.0));
        for (i, pct) in [20u8, 40, 60, 80, 100].iter().enumerate() {
            let active = self.plasma_intensity.abs_diff(*pct) <= 9;
            let val = *pct;
            let cid = format!("{prefix}-pint-{i}");
            intensity_row = intensity_row.child(
                div()
                    .id(SharedString::from(cid))
                    .px(px(7.0))
                    .py(px(3.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_size(px(10.0))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.plasma_intensity = val;
                        this.persist_settings();
                        cx.notify();
                    }))
                    .child(format!("{val}%")),
            );
        }

        let mut speed_row = div().flex().flex_wrap().gap(px(4.0));
        for (i, (spd, lbl)) in [(25u8, "0.5×"), (50u8, "1×"), (75u8, "1.5×"), (100u8, "2×")]
            .iter()
            .enumerate()
        {
            let active = self.plasma_speed.abs_diff(*spd) <= 12;
            let val = *spd;
            let cid = format!("{prefix}-pspd-{i}");
            speed_row = speed_row.child(
                div()
                    .id(SharedString::from(cid))
                    .px(px(7.0))
                    .py(px(3.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_size(px(10.0))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.plasma_speed = val;
                        this.persist_settings();
                        if this.plasma_enabled && !this.plasma_paused {
                            this.ensure_media_loop(cx);
                        }
                        cx.notify();
                    }))
                    .child(*lbl),
            );
        }

        let mut trans_row = div().flex().flex_wrap().gap(px(4.0));
        for (i, tr) in TransparencyPreset::ALL.iter().enumerate() {
            let active = self.transparency_preset == *tr;
            let val = *tr;
            let cid = format!("{prefix}-tpres-{i}");
            trans_row = trans_row.child(
                div()
                    .id(SharedString::from(cid))
                    .px(px(9.0))
                    .py(px(4.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_size(px(10.5))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.transparency_preset = val;
                        this.persist_settings();
                        cx.notify();
                    }))
                    .child(tr.label(fr)),
            );
        }

        let id_dark = SharedString::from(format!("{prefix}-dark-toggle"));
        let id_plasma = SharedString::from(format!("{prefix}-plasma-toggle"));
        let id_pause = SharedString::from(format!("{prefix}-plasma-pause"));
        let id_random = SharedString::from(format!("{prefix}-random-theme"));
        let id_reset = SharedString::from(format!("{prefix}-reset-appearance"));

        div()
            .flex()
            .flex_col()
            .gap(px(8.0))
            .child(
                div()
                    .relative()
                    .w_full()
                    .h(px(64.0))
                    .rounded_lg()
                    .overflow_hidden()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(linear_gradient(
                        125.0,
                        linear_color_stop(rgba(with_alpha(sw4, 0xFF)), 0.0),
                        linear_color_stop(rgba(with_alpha(sw2, 0xFF)), 1.0),
                    )
                    .color_space(ColorSpace::Oklab))
                    .child(
                        div().absolute().inset_0().bg(linear_gradient(
                            42.0,
                            linear_color_stop(rgba(with_alpha(sw1, 0xDC)), 0.0),
                            linear_color_stop(rgba(with_alpha(sw3, 0x00)), 1.0),
                        )
                        .color_space(ColorSpace::Oklab)),
                    )
                    .child(
                        div().absolute().inset_0().bg(linear_gradient(
                            218.0,
                            linear_color_stop(rgba(with_alpha(swatch_acc, 0xAA)), 0.0),
                            linear_color_stop(rgba(with_alpha(sw4, 0x00)), 1.0),
                        )
                        .color_space(ColorSpace::Oklab)),
                    )
                    .child(
                        div().absolute().inset_0().bg(linear_gradient(
                            310.0,
                            linear_color_stop(rgba(with_alpha(sw3, 0xA8)), 0.0),
                            linear_color_stop(rgba(with_alpha(sw2, 0x00)), 1.0),
                        )
                        .color_space(ColorSpace::Oklab)),
                    )
                    .child(div().absolute().inset_0().bg(linear_gradient(
                        0.0,
                        linear_color_stop(rgba(0x00000072), 0.0),
                        linear_color_stop(rgba(0x00000000), 0.72),
                    )))
                    .child(
                        div()
                            .absolute()
                            .bottom(px(8.0))
                            .left(px(10.0))
                            .right(px(10.0))
                            .flex()
                            .items_center()
                            .justify_between()
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .gap(px(8.0))
                                    .child(
                                        div()
                                            .w(px(12.0))
                                            .h(px(12.0))
                                            .rounded_full()
                                            .bg(rgb(swatch_acc))
                                            .border_1()
                                            .border_color(rgba(0xFFFFFF88)),
                                    )
                                    .child(
                                        div()
                                            .text_xs()
                                            .font_weight(FontWeight::SEMIBOLD)
                                            .text_color(rgb(0xFFFFFF))
                                            .child(format!("{} · #{:06X}", th.name, swatch_acc)),
                                    ),
                            )
                            .child(div().flex().items_center().gap(px(4.0)).children(
                                [sw1, sw2, sw3, sw4].into_iter().map(|c| {
                                    div()
                                        .w(px(11.0))
                                        .h(px(11.0))
                                        .rounded_full()
                                        .bg(rgb(c))
                                        .border_1()
                                        .border_color(rgba(0xFFFFFF80))
                                }),
                            )),
                    ),
            )
            .child(
                div()
                    .flex()
                    .flex_wrap()
                    .items_center()
                    .gap(px(5.0))
                    .child(
                        div()
                            .id(id_dark)
                            .px(px(9.0))
                            .py(px(4.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(rgb(p.surface_alt))
                            .text_xs()
                            .text_color(rgb(p.fg))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.dark_mode = !this.dark_mode;
                                this.persist_settings();
                                cx.notify();
                            }))
                            .child(match (self.dark_mode, fr) {
                                (true, true) => "Clair",
                                (true, false) => "Light",
                                (false, true) => "Sombre",
                                (false, false) => "Dark",
                            }),
                    )
                    .child(
                        div()
                            .id(id_plasma)
                            .px(px(9.0))
                            .py(px(4.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(if self.plasma_enabled {
                                p.accent
                            } else {
                                p.border
                            }))
                            .bg(rgb(if self.plasma_enabled {
                                p.selected_bg
                            } else {
                                p.surface_alt
                            }))
                            .text_xs()
                            .text_color(rgb(if self.plasma_enabled {
                                p.accent
                            } else {
                                p.muted
                            }))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.plasma_enabled = !this.plasma_enabled;
                                this.persist_settings();
                                if this.plasma_enabled && !this.plasma_paused {
                                    this.ensure_media_loop(cx);
                                }
                                cx.notify();
                            }))
                            .child(if self.plasma_enabled {
                                "✓ Plasma"
                            } else {
                                "○ Plasma"
                            }),
                    )
                    .child(
                        div()
                            .id(id_pause)
                            .px(px(9.0))
                            .py(px(4.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(rgb(p.surface_alt))
                            .text_xs()
                            .text_color(rgb(p.fg))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.plasma_paused = !this.plasma_paused;
                                this.persist_settings();
                                if this.plasma_enabled && !this.plasma_paused {
                                    this.ensure_media_loop(cx);
                                }
                                cx.notify();
                            }))
                            .child(match (self.plasma_paused, fr) {
                                (true, true) => "▶ Animer",
                                (true, false) => "▶ Animate",
                                (false, _) => "⏸ Pause",
                            }),
                    )
                    .child(
                        div()
                            .id(id_random)
                            .px(px(9.0))
                            .py(px(4.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(rgb(p.surface_alt))
                            .text_xs()
                            .text_color(rgb(p.fg))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                let cur = COLOR_THEMES
                                    .iter()
                                    .position(|t| t.id == this.theme_id)
                                    .unwrap_or(0);
                                let next = (cur + 7) % COLOR_THEMES.len();
                                this.theme_id = COLOR_THEMES[next].id;
                                this.persist_settings();
                                cx.notify();
                            }))
                            .child(if fr { "Aléatoire" } else { "Random" }),
                    )
                    .child(
                        div()
                            .id(id_reset)
                            .px(px(9.0))
                            .py(px(4.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(rgb(p.surface_alt))
                            .text_xs()
                            .text_color(rgb(p.muted))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.reset_appearance(cx);
                            }))
                            .child(if fr { "Réinit." } else { "Reset" }),
                    ),
            )
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(4.0))
                    .child(
                        div()
                            .text_size(px(10.0))
                            .text_color(rgb(p.muted))
                            .child(if fr { "Style plasma" } else { "Plasma style" }),
                    )
                    .child(style_row),
            )
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(4.0))
                    .child(
                        div()
                            .text_size(px(10.0))
                            .text_color(rgb(p.muted))
                            .child(if fr {
                                format!("Intensité · {}%", self.plasma_intensity)
                            } else {
                                format!("Intensity · {}%", self.plasma_intensity)
                            }),
                    )
                    .child(intensity_row),
            )
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(4.0))
                    .child(
                        div()
                            .text_size(px(10.0))
                            .text_color(rgb(p.muted))
                            .child(if fr { "Vitesse" } else { "Speed" }),
                    )
                    .child(speed_row),
            )
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(4.0))
                    .child(
                        div()
                            .text_size(px(10.0))
                            .text_color(rgb(p.muted))
                            .child(if fr {
                                "Transparence de la fenêtre"
                            } else {
                                "Window transparency"
                            }),
                    )
                    .child(trans_row),
            )
            .into_any_element()
    }

    fn render_theme_drawer(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let mut fam_row = div().flex().flex_wrap().gap(px(4.0));
        for (i, fam) in ThemeFamily::ALL.iter().enumerate() {
            let active = self.theme_family == *fam;
            let val = *fam;
            fam_row = fam_row.child(
                div()
                    .id(("tfam", i))
                    .px(px(8.0))
                    .py(px(3.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_size(px(10.5))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.theme_family = val;
                        this.persist_settings();
                        cx.notify();
                    }))
                    .child(fam.label(fr)),
            );
        }

        let mut grid = div().flex().flex_wrap().gap(px(8.0));
        for (i, th) in COLOR_THEMES
            .iter()
            .filter(|t| self.theme_family == ThemeFamily::All || t.family == self.theme_family)
            .enumerate()
        {
            let active = self.theme_id == th.id;
            let acc = if self.dark_mode {
                th.dark_accent
            } else {
                th.light_accent
            };
            let [c1, c2, c3, c4] = if self.dark_mode {
                th.plasma_dark
            } else {
                th.plasma_light
            };
            let tid = th.id;
            grid = grid.child(
                div()
                    .id(("theme-card", i))
                    .flex()
                    .flex_col()
                    .w(px(138.0))
                    .rounded_lg()
                    .border_1()
                    .border_color(rgb(if active { p.accent } else { p.border }))
                    .bg(self.card_bg(p))
                    .overflow_hidden()
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.theme_id = tid;
                        this.persist_settings();
                        cx.notify();
                    }))
                    .child(
                        div()
                            .relative()
                            .w_full()
                            .h(px(40.0))
                            .overflow_hidden()
                            .bg(linear_gradient(
                                130.0,
                                linear_color_stop(rgba(with_alpha(c4, 0xFF)), 0.0),
                                linear_color_stop(rgba(with_alpha(c2, 0xFF)), 1.0),
                            )
                            .color_space(ColorSpace::Oklab))
                            .child(
                                div().absolute().inset_0().bg(linear_gradient(
                                    40.0,
                                    linear_color_stop(rgba(with_alpha(c1, 0xD8)), 0.0),
                                    linear_color_stop(rgba(with_alpha(c3, 0x00)), 1.0),
                                )
                                .color_space(ColorSpace::Oklab)),
                            )
                            .child(
                                div().absolute().inset_0().bg(linear_gradient(
                                    215.0,
                                    linear_color_stop(rgba(with_alpha(acc, 0x99)), 0.0),
                                    linear_color_stop(rgba(with_alpha(c4, 0x00)), 1.0),
                                )
                                .color_space(ColorSpace::Oklab)),
                            )
                            .child(
                                div()
                                    .absolute()
                                    .bottom(px(5.0))
                                    .left(px(6.0))
                                    .w(px(26.0))
                                    .h(px(7.0))
                                    .rounded_full()
                                    .bg(rgb(acc)),
                            ),
                    )
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .px(px(8.0))
                            .py(px(5.0))
                            .text_size(px(11.0))
                            .text_color(rgb(p.fg))
                            .child(th.name)
                            .child(if active { "✓" } else { "" }),
                    ),
            );
        }

        div()
            .id("theme-drawer-scroll")
            .flex()
            .flex_col()
            .w(px(self.right_panel_width()))
            .h_full()
            .flex_shrink_0()
            .overflow_y_scroll()
            .bg(self.card_bg(p))
            .border_l_1()
            .border_color(rgb(p.border))
            .p(px(16.0))
            .gap(px(12.0))
            .child(
                div()
                    .flex()
                    .items_center()
                    .justify_between()
                    .child(
                        div()
                            .text_sm()
                            .font_weight(FontWeight::BOLD)
                            .text_color(rgb(p.fg))
                            .child(if fr {
                                "60 thèmes & plasma"
                            } else {
                                "60 themes & plasma"
                            }),
                    )
                    .child(
                        div()
                            .id("close-theme-drawer")
                            .p(px(4.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(p.border))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.show_theme_drawer = false;
                                cx.notify();
                            }))
                            .child(
                                svg()
                                    .path("icons/x.svg")
                                    .size(px(12.0))
                                    .text_color(rgb(p.fg)),
                            ),
                    ),
            )
            .child(
                div()
                    .pb(px(10.0))
                    .border_b_1()
                    .border_color(rgb(p.border))
                    .child(self.render_plasma_appearance_controls("drawer", p, cx)),
            )
            .child(fam_row)
            .child(grid)
            .into_any_element()
    }

    fn render_inspector(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let Some(sel_id) = &self.selected_asset_id else {
            return div().into_any_element();
        };
        let Some(asset) = self.assets.iter().find(|a| &a.id == sel_id).cloned() else {
            return div().into_any_element();
        };

        let insp_w = self.right_panel_width();
        let mut panel = div()
            .id("inspector-scroll")
            .flex()
            .flex_col()
            .w(px(insp_w))
            .h_full()
            .flex_shrink_0()
            .overflow_y_scroll()
            .bg(self.card_bg(p))
            .border_l_1()
            .border_color(rgb(p.border))
            .p(px(16.0))
            .gap(px(12.0));

        panel = panel.child(
            div()
                .flex()
                .items_center()
                .justify_between()
                .gap(px(8.0))
                .child(
                    div()
                        .text_size(px(11.0))
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.muted))
                        .child(if fr { "INSPECTEUR" } else { "INSPECTOR" }),
                )
                .child(
                    div()
                        .flex()
                        .items_center()
                        .gap(px(6.0))
                        .child(
                            div()
                                .id("insp-lightbox")
                                .p(px(4.0))
                                .rounded_md()
                                .border_1()
                                .border_color(rgb(p.border))
                                .cursor_pointer()
                                .on_click(cx.listener(|this, _, _, cx| {
                                    this.modal = ModalKind::Lightbox;
                                    cx.notify();
                                }))
                                .child(
                                    svg()
                                        .path("icons/maximize.svg")
                                        .size(px(12.0))
                                        .text_color(rgb(p.fg)),
                                ),
                        )
                        .child(
                            div()
                                .id("close-inspector")
                                .p(px(4.0))
                                .rounded_md()
                                .border_1()
                                .border_color(rgb(p.border))
                                .cursor_pointer()
                                .on_click(cx.listener(|this, _, _, cx| {
                                    this.selected_asset_id = None;
                                    cx.notify();
                                }))
                                .child(
                                    svg()
                                        .path("icons/x.svg")
                                        .size(px(12.0))
                                        .text_color(rgb(p.fg)),
                                ),
                        ),
                ),
        );

        panel = panel.child(
            div()
                .w_full()
                .rounded_lg()
                .overflow_hidden()
                .border_1()
                .border_color(rgb(p.border))
                .child(self.render_asset_preview(
                    &asset,
                    p,
                    (insp_w - 32.0).max(160.0),
                    210.0,
                    "insp",
                    true,
                    cx,
                )),
        );

        // Format-specific interactive inspector controls
        match asset.kind {
            AssetKind::Audio => {
                let speed_lbl = format!("{:.2}×", self.audio_speed);
                let vol_pct = (self.audio_volume * 100.0).round() as u32;
                let mut scrub = div()
                    .flex()
                    .w_full()
                    .h(px(12.0))
                    .items_center()
                    .gap(px(2.0));
                let dur = asset.duration_sec.unwrap_or(29.0);
                let cur_seg = ((self.audio_time_sec / dur) * 20.0).floor() as usize;
                for s_idx in 0..20 {
                    let frac = s_idx as f32 / 20.0;
                    scrub = scrub.child(
                        div()
                            .id(("aud-scrub", s_idx))
                            .flex_1()
                            .h(px(6.0))
                            .rounded_md()
                            .bg(rgb(if s_idx <= cur_seg {
                                p.accent
                            } else {
                                p.surface_alt
                            }))
                            .cursor_pointer()
                            .on_click(cx.listener(move |this, _, _, cx| {
                                this.audio_time_sec = dur * frac;
                                cx.notify();
                            })),
                    );
                }
                panel = panel.child(scrub).child(
                    div()
                        .flex()
                        .flex_wrap()
                        .items_center()
                        .justify_between()
                        .gap(px(6.0))
                        .child(
                            div()
                                .id("aud-loop")
                                .px(px(7.0))
                                .py(px(4.0))
                                .rounded_md()
                                .border_1()
                                .border_color(rgb(if self.audio_loop {
                                    p.accent
                                } else {
                                    p.border
                                }))
                                .cursor_pointer()
                                .on_click(cx.listener(|this, _, _, cx| {
                                    this.audio_loop = !this.audio_loop;
                                    cx.notify();
                                }))
                                .child(svg().path("icons/repeat.svg").size(px(12.0)).text_color(
                                    rgb(if self.audio_loop { p.accent } else { p.muted }),
                                )),
                        )
                        .child(
                            div()
                                .id("aud-speed")
                                .px(px(8.0))
                                .py(px(4.0))
                                .rounded_md()
                                .border_1()
                                .border_color(rgb(p.border))
                                .text_xs()
                                .text_color(rgb(p.fg))
                                .cursor_pointer()
                                .on_click(cx.listener(|this, _, _, cx| {
                                    this.audio_speed = match this.audio_speed {
                                        s if s < 0.9 => 1.0,
                                        s if s < 1.2 => 1.25,
                                        s if s < 1.4 => 1.5,
                                        s if s < 1.8 => 2.0,
                                        _ => 0.75,
                                    };
                                    cx.notify();
                                }))
                                .child(speed_lbl),
                        )
                        .child(
                            div()
                                .flex()
                                .items_center()
                                .gap(px(4.0))
                                .child(
                                    div()
                                        .id("aud-mute")
                                        .p(px(4.0))
                                        .rounded_md()
                                        .border_1()
                                        .border_color(rgb(p.border))
                                        .cursor_pointer()
                                        .on_click(cx.listener(|this, _, _, cx| {
                                            this.audio_muted = !this.audio_muted;
                                            this.sync_audio_volume();
                                            cx.notify();
                                        }))
                                        .child(
                                            svg()
                                                .path(if self.audio_muted {
                                                    "icons/mute.svg"
                                                } else {
                                                    "icons/volume.svg"
                                                })
                                                .size(px(12.0))
                                                .text_color(rgb(p.fg)),
                                        ),
                                )
                                .child(
                                    div()
                                        .id("aud-vol-down")
                                        .px(px(6.0))
                                        .py(px(2.0))
                                        .rounded_md()
                                        .border_1()
                                        .border_color(rgb(p.border))
                                        .text_xs()
                                        .cursor_pointer()
                                        .on_click(cx.listener(|this, _, _, cx| {
                                            this.audio_volume = (this.audio_volume - 0.15).max(0.0);
                                            this.sync_audio_volume();
                                            cx.notify();
                                        }))
                                        .child("−"),
                                )
                                .child(
                                    div()
                                        .text_size(px(10.0))
                                        .text_color(rgb(p.muted))
                                        .child(format!("{vol_pct}%")),
                                )
                                .child(
                                    div()
                                        .id("aud-vol-up")
                                        .px(px(6.0))
                                        .py(px(2.0))
                                        .rounded_md()
                                        .border_1()
                                        .border_color(rgb(p.border))
                                        .text_xs()
                                        .cursor_pointer()
                                        .on_click(cx.listener(|this, _, _, cx| {
                                            this.audio_volume = (this.audio_volume + 0.15).min(1.0);
                                            this.audio_muted = false;
                                            this.sync_audio_volume();
                                            cx.notify();
                                        }))
                                        .child("+"),
                                ),
                        ),
                );
            }
            AssetKind::Video => {
                let dur = asset.duration_sec.unwrap_or(42.0);
                let cur_seg = ((self.video_time_sec / dur) * 20.0).floor() as usize;
                let mut scrub = div()
                    .flex()
                    .w_full()
                    .h(px(12.0))
                    .items_center()
                    .gap(px(2.0));
                for s_idx in 0..20 {
                    let frac = s_idx as f32 / 20.0;
                    scrub = scrub.child(
                        div()
                            .id(("vid-scrub", s_idx))
                            .flex_1()
                            .h(px(6.0))
                            .rounded_md()
                            .bg(rgb(if s_idx <= cur_seg {
                                p.accent
                            } else {
                                p.surface_alt
                            }))
                            .cursor_pointer()
                            .on_click(cx.listener(move |this, _, _, cx| {
                                this.video_time_sec = dur * frac;
                                cx.notify();
                            })),
                    );
                }
                panel = panel.child(scrub).child(
                    div()
                        .flex()
                        .items_center()
                        .justify_between()
                        .gap(px(6.0))
                        .child(
                            div()
                                .id("vid-play-btn")
                                .flex()
                                .items_center()
                                .gap(px(6.0))
                                .px(px(11.0))
                                .py(px(5.0))
                                .rounded_md()
                                .bg(rgb(p.accent))
                                .text_xs()
                                .font_weight(FontWeight::SEMIBOLD)
                                .text_color(rgb(p.accent_fg))
                                .cursor_pointer()
                                .on_click(cx.listener(|this, _, _, cx| {
                                    this.toggle_video_play(cx);
                                }))
                                .child(if self.video_playing {
                                    "Pause"
                                } else if fr {
                                    "Lire"
                                } else {
                                    "Play"
                                }),
                        )
                        .child(
                            div()
                                .id("vid-loop")
                                .px(px(7.0))
                                .py(px(4.0))
                                .rounded_md()
                                .border_1()
                                .border_color(rgb(if self.video_loop {
                                    p.accent
                                } else {
                                    p.border
                                }))
                                .cursor_pointer()
                                .on_click(cx.listener(|this, _, _, cx| {
                                    this.video_loop = !this.video_loop;
                                    cx.notify();
                                }))
                                .child(svg().path("icons/repeat.svg").size(px(12.0)).text_color(
                                    rgb(if self.video_loop { p.accent } else { p.muted }),
                                )),
                        )
                        .child(
                            div()
                                .id("vid-speed")
                                .px(px(8.0))
                                .py(px(4.0))
                                .rounded_md()
                                .border_1()
                                .border_color(rgb(p.border))
                                .text_xs()
                                .text_color(rgb(p.fg))
                                .cursor_pointer()
                                .on_click(cx.listener(|this, _, _, cx| {
                                    this.video_speed = match this.video_speed {
                                        s if s < 0.9 => 1.0,
                                        s if s < 1.3 => 1.5,
                                        s if s < 1.8 => 2.0,
                                        _ => 0.5,
                                    };
                                    cx.notify();
                                }))
                                .child(format!("{:.1}×", self.video_speed)),
                        )
                        .child(
                            div()
                                .id("vid-mute")
                                .p(px(4.0))
                                .rounded_md()
                                .border_1()
                                .border_color(rgb(p.border))
                                .cursor_pointer()
                                .on_click(cx.listener(|this, _, _, cx| {
                                    this.video_muted = !this.video_muted;
                                    cx.notify();
                                }))
                                .child(
                                    svg()
                                        .path(if self.video_muted {
                                            "icons/mute.svg"
                                        } else {
                                            "icons/volume.svg"
                                        })
                                        .size(px(12.0))
                                        .text_color(rgb(p.fg)),
                                ),
                        ),
                );
            }
            AssetKind::Image | AssetKind::Raw => {
                let target_id = asset.id.clone();
                let mut crop_row = div().flex().flex_wrap().gap(px(4.0));
                for (i, (cm, lbl)) in [
                    (CropMode::Off, "Off"),
                    (CropMode::Free, if fr { "Libre" } else { "Free" }),
                    (CropMode::Square, "1:1"),
                    (CropMode::FourThree, "4:3"),
                    (CropMode::SixteenNine, "16:9"),
                ]
                .iter()
                .enumerate()
                {
                    let active = asset.crop_mode == *cm;
                    let val = *cm;
                    let tid = target_id.clone();
                    crop_row = crop_row.child(
                        div()
                            .id(("crop-m", i))
                            .px(px(7.0))
                            .py(px(3.0))
                            .rounded_md()
                            .bg(rgb(if active { p.accent } else { p.surface_alt }))
                            .text_size(px(10.5))
                            .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                            .cursor_pointer()
                            .on_click(cx.listener(move |this, _, _, cx| {
                                if let Some(a) = this.assets.iter_mut().find(|x| x.id == tid) {
                                    a.crop_mode = val;
                                }
                                cx.notify();
                            }))
                            .child(*lbl),
                    );
                }
                let ann_id = asset.id.clone();
                panel = panel.child(
                    div()
                        .flex()
                        .items_center()
                        .justify_between()
                        .gap(px(6.0))
                        .child(crop_row)
                        .child(
                            div()
                                .id("add-pin")
                                .px(px(7.0))
                                .py(px(3.0))
                                .rounded_md()
                                .border_1()
                                .border_color(rgb(p.border))
                                .text_size(px(10.5))
                                .text_color(rgb(p.fg))
                                .cursor_pointer()
                                .on_click(cx.listener(move |this, _, _, cx| {
                                    if let Some(a) = this.assets.iter_mut().find(|x| x.id == ann_id)
                                    {
                                        a.annotations += 1;
                                    }
                                    cx.notify();
                                }))
                                .child(format!("+{} pin", asset.annotations)),
                        ),
                );
                // Smooth 48-bin GPU-rendered RGB Histogram curves derived from palette
                let (r_bins, g_bins, b_bins) = build_rgb_histogram(asset.palette);
                let hist_canvas = canvas(
                    |_, _, _| (),
                    move |bounds, (), window, _| {
                        let ox = f32::from(bounds.origin.x);
                        let oy = f32::from(bounds.origin.y);
                        let w = f32::from(bounds.size.width).max(24.0);
                        let h = f32::from(bounds.size.height).max(20.0);
                        let base_y = oy + h - 1.0;
                        let amp_h = (h - 6.0).max(8.0);

                        // Subtle horizontal and vertical grid lines
                        for frac in [0.33_f32, 0.66] {
                            let gy = oy + h * frac;
                            let mut gl = PathBuilder::stroke(px(0.6));
                            gl.move_to(point(px(ox), px(gy)));
                            gl.line_to(point(px(ox + w), px(gy)));
                            if let Ok(path) = gl.build() {
                                window.paint_path(path, rgba(0x88888824));
                            }
                            let gx = ox + w * frac;
                            let mut vl = PathBuilder::stroke(px(0.6));
                            vl.move_to(point(px(gx), px(oy)));
                            vl.line_to(point(px(gx), px(base_y)));
                            if let Ok(path) = vl.build() {
                                window.paint_path(path, rgba(0x88888820));
                            }
                        }

                        let channels: [(&[f32; 48], u32, u32); 3] = [
                            (&r_bins, 0xDC26265E, 0xEF4444CC),
                            (&g_bins, 0x16A34A5E, 0x22C55ECC),
                            (&b_bins, 0x2563EB5E, 0x3B82F6CC),
                        ];
                        for (bins, fill_col, stroke_col) in channels {
                            let mut area = PathBuilder::fill();
                            let mut line = PathBuilder::stroke(px(1.2));
                            area.move_to(point(px(ox), px(base_y)));
                            for (i, val) in bins.iter().enumerate() {
                                let x = ox + (i as f32 / 47.0) * w;
                                let y = base_y - (*val * amp_h);
                                area.line_to(point(px(x), px(y)));
                                if i == 0 {
                                    line.move_to(point(px(x), px(y)));
                                } else {
                                    line.line_to(point(px(x), px(y)));
                                }
                            }
                            area.line_to(point(px(ox + w), px(base_y)));
                            area.close();
                            if let Ok(path) = area.build() {
                                window.paint_path(path, rgba(fill_col));
                            }
                            if let Ok(path) = line.build() {
                                window.paint_path(path, rgba(stroke_col));
                            }
                        }
                    },
                )
                .w_full()
                .h(px(62.0));
                panel = panel.child(
                    div()
                        .flex()
                        .flex_col()
                        .gap(px(4.0))
                        .p(px(8.0))
                        .rounded_lg()
                        .border_1()
                        .border_color(rgb(p.border))
                        .bg(rgb(p.surface_alt))
                        .child(
                            div()
                                .flex()
                                .items_center()
                                .justify_between()
                                .text_size(px(9.5))
                                .text_color(rgb(p.muted))
                                .child(if fr {
                                    "Histogramme RVB"
                                } else {
                                    "RGB Histogram"
                                })
                                .child("R · G · B"),
                        )
                        .child(hist_canvas),
                );
            }
            AssetKind::Model3d => {
                let mut modes = div().flex().gap(px(4.0));
                for (i, (m, lbl)) in [
                    (Model3dMode::Material, "Material"),
                    (Model3dMode::Clay, "Clay"),
                    (Model3dMode::Normals, "Normals"),
                ]
                .iter()
                .enumerate()
                {
                    let active = self.model3d_mode == *m;
                    let val = *m;
                    modes = modes.child(
                        div()
                            .id(("m3d", i))
                            .flex_1()
                            .flex()
                            .justify_center()
                            .py(px(4.0))
                            .rounded_md()
                            .bg(rgb(if active { p.accent } else { p.surface_alt }))
                            .text_xs()
                            .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                            .cursor_pointer()
                            .on_click(cx.listener(move |this, _, _, cx| {
                                this.model3d_mode = val;
                                cx.notify();
                            }))
                            .child(*lbl),
                    );
                }
                panel = panel.child(modes).child(
                    div()
                        .id("m3d-spin")
                        .px(px(10.0))
                        .py(px(4.0))
                        .rounded_md()
                        .border_1()
                        .border_color(rgb(if self.model3d_spin {
                            p.accent
                        } else {
                            p.border
                        }))
                        .text_xs()
                        .text_color(rgb(if self.model3d_spin { p.accent } else { p.fg }))
                        .cursor_pointer()
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.model3d_spin = !this.model3d_spin;
                            if this.model3d_spin {
                                this.ensure_media_loop(cx);
                            }
                            cx.notify();
                        }))
                        .child(if self.model3d_spin {
                            "⏸ Pause rotation"
                        } else {
                            "↻ Rotation 3D"
                        }),
                );
            }
            AssetKind::Font => {
                let mut glyphs = div().flex().flex_wrap().gap(px(4.0));
                for (i, g) in FONT_GLYPHS.iter().enumerate() {
                    glyphs = glyphs.child(
                        div()
                            .id(("gl", i))
                            .flex()
                            .items_center()
                            .justify_center()
                            .w(px(28.0))
                            .h(px(28.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(rgb(p.surface_alt))
                            .text_sm()
                            .text_color(rgb(p.fg))
                            .child(*g),
                    );
                }
                panel = panel
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .text_xs()
                            .text_color(rgb(p.muted))
                            .child(format!("Graisse {}", self.font_weight_val))
                            .child(
                                div()
                                    .flex()
                                    .gap(px(4.0))
                                    .child(
                                        div()
                                            .id("fw-dn")
                                            .px(px(7.0))
                                            .py(px(2.0))
                                            .rounded_md()
                                            .border_1()
                                            .border_color(rgb(p.border))
                                            .cursor_pointer()
                                            .on_click(cx.listener(|this, _, _, cx| {
                                                this.font_weight_val = this
                                                    .font_weight_val
                                                    .saturating_sub(100)
                                                    .max(200);
                                                cx.notify();
                                            }))
                                            .child("−"),
                                    )
                                    .child(
                                        div()
                                            .id("fw-up")
                                            .px(px(7.0))
                                            .py(px(2.0))
                                            .rounded_md()
                                            .border_1()
                                            .border_color(rgb(p.border))
                                            .cursor_pointer()
                                            .on_click(cx.listener(|this, _, _, cx| {
                                                this.font_weight_val =
                                                    (this.font_weight_val + 100).min(800);
                                                cx.notify();
                                            }))
                                            .child("+"),
                                    ),
                            ),
                    )
                    .child(glyphs);
            }
            AssetKind::Ebook => {
                panel = panel.child(
                    div()
                        .flex()
                        .items_center()
                        .justify_between()
                        .gap(px(6.0))
                        .child(
                            div()
                                .flex()
                                .gap(px(4.0))
                                .child(
                                    div()
                                        .id("eb-minus")
                                        .px(px(7.0))
                                        .py(px(3.0))
                                        .rounded_md()
                                        .border_1()
                                        .border_color(rgb(p.border))
                                        .text_xs()
                                        .cursor_pointer()
                                        .on_click(cx.listener(|this, _, _, cx| {
                                            this.ebook_size = (this.ebook_size - 1.0).max(11.0);
                                            cx.notify();
                                        }))
                                        .child("A-"),
                                )
                                .child(
                                    div()
                                        .id("eb-plus")
                                        .px(px(7.0))
                                        .py(px(3.0))
                                        .rounded_md()
                                        .border_1()
                                        .border_color(rgb(p.border))
                                        .text_xs()
                                        .cursor_pointer()
                                        .on_click(cx.listener(|this, _, _, cx| {
                                            this.ebook_size = (this.ebook_size + 1.0).min(20.0);
                                            cx.notify();
                                        }))
                                        .child("A+"),
                                )
                                .child(
                                    div()
                                        .id("eb-serif")
                                        .px(px(7.0))
                                        .py(px(3.0))
                                        .rounded_md()
                                        .border_1()
                                        .border_color(rgb(p.border))
                                        .text_xs()
                                        .cursor_pointer()
                                        .on_click(cx.listener(|this, _, _, cx| {
                                            this.ebook_serif = !this.ebook_serif;
                                            cx.notify();
                                        }))
                                        .child(if self.ebook_serif { "Serif" } else { "Sans" }),
                                ),
                        )
                        .child(
                            div()
                                .flex()
                                .gap(px(4.0))
                                .child(
                                    div()
                                        .id("eb-paper")
                                        .w(px(16.0))
                                        .h(px(16.0))
                                        .rounded_full()
                                        .border_1()
                                        .border_color(rgb(
                                            if self.ebook_theme == EbookTheme::Paper {
                                                p.accent
                                            } else {
                                                p.border
                                            },
                                        ))
                                        .bg(rgb(0xF4F1EA))
                                        .cursor_pointer()
                                        .on_click(cx.listener(|this, _, _, cx| {
                                            this.ebook_theme = EbookTheme::Paper;
                                            cx.notify();
                                        })),
                                )
                                .child(
                                    div()
                                        .id("eb-sepia")
                                        .w(px(16.0))
                                        .h(px(16.0))
                                        .rounded_full()
                                        .border_1()
                                        .border_color(rgb(
                                            if self.ebook_theme == EbookTheme::Sepia {
                                                p.accent
                                            } else {
                                                p.border
                                            },
                                        ))
                                        .bg(rgb(0xF2E7CF))
                                        .cursor_pointer()
                                        .on_click(cx.listener(|this, _, _, cx| {
                                            this.ebook_theme = EbookTheme::Sepia;
                                            cx.notify();
                                        })),
                                )
                                .child(
                                    div()
                                        .id("eb-obs")
                                        .w(px(16.0))
                                        .h(px(16.0))
                                        .rounded_full()
                                        .border_1()
                                        .border_color(rgb(
                                            if self.ebook_theme == EbookTheme::Obsidian {
                                                p.accent
                                            } else {
                                                p.border
                                            },
                                        ))
                                        .bg(rgb(0x14171D))
                                        .cursor_pointer()
                                        .on_click(cx.listener(|this, _, _, cx| {
                                            this.ebook_theme = EbookTheme::Obsidian;
                                            cx.notify();
                                        })),
                                ),
                        ),
                );
            }
            AssetKind::Pdf => {
                panel = panel.child(
                    div()
                        .id("pdf-hl")
                        .px(px(9.0))
                        .py(px(4.0))
                        .rounded_md()
                        .border_1()
                        .border_color(rgb(if self.pdf_highlight {
                            p.accent
                        } else {
                            p.border
                        }))
                        .text_xs()
                        .text_color(rgb(if self.pdf_highlight {
                            p.accent
                        } else {
                            p.muted
                        }))
                        .cursor_pointer()
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.pdf_highlight = !this.pdf_highlight;
                            cx.notify();
                        }))
                        .child(if self.pdf_highlight {
                            "✓ Surbrillance « contour »"
                        } else {
                            "○ Surbrillance « contour »"
                        }),
                );
            }
            AssetKind::Markdown => {
                let mid = asset.id.clone();
                let ver_cnt = asset.markdown_versions.len();
                panel = panel.child(
                    div()
                        .flex()
                        .items_center()
                        .justify_between()
                        .text_xs()
                        .child(
                            div()
                                .text_color(rgb(p.muted))
                                .child(format!("{ver_cnt} versions")),
                        )
                        .child(
                            div()
                                .id("md-snap")
                                .px(px(8.0))
                                .py(px(4.0))
                                .rounded_md()
                                .bg(rgb(p.accent))
                                .text_color(rgb(p.accent_fg))
                                .cursor_pointer()
                                .on_click(cx.listener(move |this, _, _, cx| {
                                    if let Some(a) = this.assets.iter_mut().find(|x| x.id == mid) {
                                        let v = a.markdown_versions.len() + 1;
                                        a.markdown_versions.push(format!("v{v} · Snapshot"));
                                    }
                                    cx.notify();
                                }))
                                .child(if fr { "+ Révision" } else { "+ Revision" }),
                        ),
                );
            }
            _ => {}
        }

        // Title & metadata
        let folder_name = asset
            .folder_idx
            .and_then(|i| self.folders.get(i))
            .map(|f| {
                if fr {
                    f.name_fr.clone()
                } else {
                    f.name_en.clone()
                }
            })
            .unwrap_or_else(|| if fr { "Non trié" } else { "Unsorted" }.to_string());

        panel = panel.child(
            div()
                .flex()
                .flex_col()
                .gap(px(4.0))
                .child(
                    div()
                        .text_base()
                        .font_weight(FontWeight::BOLD)
                        .text_color(rgb(p.fg))
                        .child(asset.name.clone()),
                )
                .child(div().text_xs().text_color(rgb(p.muted)).child(format!(
                    "{} · {} · {}",
                    asset.kind.label(),
                    asset.ext.to_ascii_uppercase(),
                    format_size(asset.size_kb)
                ))),
        );

        // Star Rating
        let mut stars = div().flex().gap(px(4.0));
        for st in 1u8..=5 {
            let aid = asset.id.clone();
            let active = st <= asset.rating;
            stars = stars.child(
                div()
                    .id(("star", st as usize))
                    .px(px(8.0))
                    .py(px(4.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(if active { p.accent } else { p.border }))
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_xs()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        if let Some(a) = this.assets.iter_mut().find(|x| x.id == aid) {
                            a.rating = if a.rating == st { 0 } else { st };
                        }
                        this.persist_library();
                        cx.notify();
                    }))
                    .child(format!("{st}★")),
            );
        }
        panel = panel.child(stars);

        // Folder chips
        let mut f_chips = div().flex().flex_wrap().gap(px(4.0));
        let aid_u = asset.id.clone();
        f_chips = f_chips.child(
            div()
                .id("insp-f-none")
                .px(px(7.0))
                .py(px(3.0))
                .rounded_md()
                .bg(rgb(if asset.folder_idx.is_none() {
                    p.accent
                } else {
                    p.surface_alt
                }))
                .text_size(px(10.5))
                .text_color(rgb(if asset.folder_idx.is_none() {
                    p.accent_fg
                } else {
                    p.muted
                }))
                .cursor_pointer()
                .on_click(cx.listener(move |this, _, _, cx| {
                    if let Some(a) = this.assets.iter_mut().find(|x| x.id == aid_u) {
                        a.folder_idx = None;
                    }
                    cx.notify();
                }))
                .child(if fr { "Non trié" } else { "Unsorted" }),
        );
        for (i, f) in self.folders.iter().enumerate() {
            let active = asset.folder_idx == Some(i);
            let aid_f = asset.id.clone();
            let lbl = if fr {
                f.name_fr.clone()
            } else {
                f.name_en.clone()
            };
            f_chips = f_chips.child(
                div()
                    .id(("insp-f", i))
                    .px(px(7.0))
                    .py(px(3.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_size(px(10.5))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        if let Some(a) = this.assets.iter_mut().find(|x| x.id == aid_f) {
                            a.folder_idx = Some(i);
                        }
                        cx.notify();
                    }))
                    .child(lbl),
            );
        }
        panel = panel.child(f_chips);

        // Audio / Video Technical Specs Table vs EXACT Web-Preview Overlapping Palette Stack
        if !asset.kind.supports_palette() {
            let specs = build_media_specs(&asset, fr, &folder_name);
            let mut dl = div()
                .flex()
                .flex_col()
                .rounded_lg()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(p.surface_alt))
                .overflow_hidden();
            for (k, v) in &specs {
                dl = dl.child(
                    div()
                        .flex()
                        .items_center()
                        .justify_between()
                        .gap(px(8.0))
                        .px(px(10.0))
                        .py(px(6.0))
                        .border_b_1()
                        .border_color(rgb(p.border))
                        .text_xs()
                        .child(div().text_color(rgb(p.muted)).child(*k))
                        .child(div().text_color(rgb(p.fg)).child(v.clone())),
                );
            }
            panel = panel
                .child(
                    div()
                        .text_xs()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.muted))
                        .child(if asset.kind == AssetKind::Audio {
                            if fr {
                                "Informations audio"
                            } else {
                                "Audio information"
                            }
                        } else if fr {
                            "Informations vidéo"
                        } else {
                            "Video information"
                        }),
                )
                .child(dl);
        } else if !asset.palette.is_empty() {
            let shown_hex = self.hovered_palette_hex.or(self.active_palette_hex);
            let (display_hex, display_cov) = match shown_hex {
                Some(h) => asset
                    .palette
                    .iter()
                    .find(|(c, _)| *c == h)
                    .copied()
                    .unwrap_or(asset.palette[0]),
                None => asset.palette[0],
            };
            let mut stack = div().flex().items_center().py(px(2.0));
            for (i, (hex, _cov)) in asset.palette.iter().enumerate() {
                let target = *hex;
                let ring_col = if self.dark_mode { 0x191D23 } else { 0xFFFFFF };
                let is_act = self.active_palette_hex == Some(target);
                let is_hov = self.hovered_palette_hex == Some(target);
                let mut dot = div()
                    .id(("insp-pal", i))
                    .w(px(if is_hov { 34.0 } else { 32.0 }))
                    .h(px(if is_hov { 34.0 } else { 32.0 }))
                    .rounded_full()
                    .border_2()
                    .border_color(rgb(if is_act || is_hov { p.accent } else { ring_col }))
                    .bg(rgb(target))
                    .cursor_pointer()
                    .on_hover(cx.listener(move |this, hovered: &bool, _, cx| {
                        if *hovered {
                            this.hovered_palette_hex = Some(target);
                        } else if this.hovered_palette_hex == Some(target) {
                            this.hovered_palette_hex = None;
                        }
                        cx.notify();
                    }))
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.active_palette_hex = Some(target);
                        this.color_filter_hex = Some(target);
                        this.show_color_bar = true;
                        this.nav = NavSection::Library;
                        cx.notify();
                    }));
                if i > 0 {
                    dot = dot.ml(px(-8.0));
                }
                stack = stack.child(dot);
            }
            let n = asset.palette.len();
            let mut pal_box = div()
                .flex()
                .flex_col()
                .gap(px(8.0))
                .pt(px(4.0))
                .child(
                    div()
                        .flex()
                        .items_center()
                        .justify_between()
                        .child(
                            div()
                                .text_xs()
                                .font_weight(FontWeight::MEDIUM)
                                .text_color(rgb(p.muted))
                                .child(if fr {
                                    "Palette dominante"
                                } else {
                                    "Dominant palette"
                                }),
                        )
                        .child(
                            div()
                                .text_xs()
                                .text_color(rgb(if self.hovered_palette_hex.is_some() {
                                    p.accent
                                } else {
                                    p.muted
                                }))
                                .child(format!("#{display_hex:06X} · {display_cov}%")),
                        ),
                )
                .child(
                    div()
                        .flex()
                        .items_center()
                        .gap(px(12.0))
                        .child(stack)
                        .child(div().text_xs().text_color(rgb(p.muted)).child(format!(
                            "{n} {}",
                            if fr {
                                if n > 1 { "teintes" } else { "teinte" }
                            } else if n > 1 {
                                "swatches"
                            } else {
                                "swatch"
                            }
                        ))),
                );
            if let Some(hov_hex) = self.hovered_palette_hex {
                let cov = asset
                    .palette
                    .iter()
                    .find(|(c, _)| *c == hov_hex)
                    .map(|(_, c)| *c)
                    .unwrap_or(0);
                pal_box =
                    pal_box.child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(7.0))
                            .px(px(9.0))
                            .py(px(4.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(rgb(p.surface_alt))
                            .child(
                                div()
                                    .w(px(11.0))
                                    .h(px(11.0))
                                    .rounded_full()
                                    .bg(rgb(hov_hex)),
                            )
                            .child(
                                div()
                                    .text_xs()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.fg))
                                    .child(format!("#{hov_hex:06X} · {cov}%")),
                            )
                            .child(div().text_size(px(10.0)).text_color(rgb(p.muted)).child(
                                if fr {
                                    "Cliquer pour filtrer"
                                } else {
                                    "Click to filter"
                                },
                            )),
                    );
            }
            panel = panel.child(pal_box);
        }

        // Tags
        let mut tag_row = div().flex().flex_wrap().gap(px(4.0));
        for (i, tg) in asset.tags.iter().enumerate() {
            let aid_t = asset.id.clone();
            let tname = tg.clone();
            tag_row = tag_row.child(
                div()
                    .id(("insp-tag", i))
                    .flex()
                    .items_center()
                    .gap(px(4.0))
                    .px(px(7.0))
                    .py(px(3.0))
                    .rounded_md()
                    .bg(rgb(p.surface_alt))
                    .text_xs()
                    .text_color(rgb(p.fg))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        if let Some(a) = this.assets.iter_mut().find(|x| x.id == aid_t) {
                            a.tags.retain(|x| x != &tname);
                        }
                        this.persist_library();
                        cx.notify();
                    }))
                    .child(format!("#{tg} ×")),
            );
        }
        panel = panel.child(
            div()
                .flex()
                .flex_col()
                .gap(px(6.0))
                .child(
                    div()
                        .text_xs()
                        .font_weight(FontWeight::MEDIUM)
                        .text_color(rgb(p.muted))
                        .child("Tags"),
                )
                .child(tag_row),
        );

        // Notes & EXIF
        if !asset.notes.is_empty() {
            panel = panel.child(
                div()
                    .p(px(10.0))
                    .rounded_lg()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.surface_alt))
                    .text_xs()
                    .text_color(rgb(p.fg))
                    .child(asset.notes.clone()),
            );
        }
        if let Some(exif) = asset.exif {
            panel = panel.child(
                div()
                    .text_size(px(11.0))
                    .text_color(rgb(p.muted))
                    .child(exif),
            );
        }
        panel = panel.child(
            div()
                .text_size(px(10.5))
                .text_color(rgb(p.muted))
                .child(format!("SHA-256: {}…", asset.sha256_tag)),
        );

        // Find Similar + Plugins
        let sim_id = asset.id.clone();
        panel = panel.child(
            div()
                .id("insp-similar")
                .flex()
                .items_center()
                .justify_center()
                .gap(px(6.0))
                .py(px(7.0))
                .rounded_md()
                .border_1()
                .border_color(rgb(p.border))
                .text_xs()
                .font_weight(FontWeight::MEDIUM)
                .text_color(rgb(p.fg))
                .cursor_pointer()
                .on_click(cx.listener(move |this, _, _, cx| {
                    this.similar_source_id = Some(sim_id.clone());
                    this.nav = NavSection::Library;
                    cx.notify();
                }))
                .child(
                    svg()
                        .path("icons/sparkles.svg")
                        .size(px(12.0))
                        .text_color(rgb(p.accent)),
                )
                .child(if fr {
                    "Trouver similaires"
                } else {
                    "Find similar"
                }),
        );

        let installed: Vec<PluginItem> = self
            .plugins
            .iter()
            .filter(|pl| pl.installed)
            .cloned()
            .collect();
        if !installed.is_empty() {
            let mut pl_col = div().flex().flex_col().gap(px(4.0));
            for (i, pl) in installed.iter().enumerate() {
                let lbl = if fr { pl.cmd_fr } else { pl.cmd_en };
                let pname = if fr { pl.name_fr } else { pl.name_en };
                pl_col = pl_col.child(
                    div()
                        .id(("insp-pl", i))
                        .flex()
                        .items_center()
                        .justify_between()
                        .px(px(9.0))
                        .py(px(5.0))
                        .rounded_md()
                        .bg(rgb(p.surface_alt))
                        .text_xs()
                        .text_color(rgb(p.fg))
                        .cursor_pointer()
                        .on_click(cx.listener(move |this, _, _, cx| {
                            this.set_toast(format!("{pname} · OK"));
                            cx.notify();
                        }))
                        .child(lbl)
                        .child(
                            div()
                                .text_size(px(9.5))
                                .text_color(rgb(p.muted))
                                .child("Plug-in"),
                        ),
                );
            }
            panel = panel.child(pl_col);
        }

        // Trash / Restore / Delete Forever
        let aid_tr = asset.id.clone();
        let aid_del = asset.id.clone();
        let is_confirm = self.confirm_delete_id.as_deref() == Some(asset.id.as_str());
        panel = panel.child(
            div()
                .flex()
                .gap(px(8.0))
                .pt(px(8.0))
                .border_t_1()
                .border_color(rgb(p.border))
                .child(
                    div()
                        .id("insp-trash")
                        .flex_1()
                        .flex()
                        .justify_center()
                        .py(px(7.0))
                        .rounded_md()
                        .border_1()
                        .border_color(rgb(p.border))
                        .text_xs()
                        .text_color(rgb(if asset.trashed { p.accent } else { p.warn }))
                        .cursor_pointer()
                        .on_click(cx.listener(move |this, _, _, cx| {
                            if let Some(a) = this.assets.iter_mut().find(|x| x.id == aid_tr) {
                                a.trashed = !a.trashed;
                            }
                            this.persist_library();
                            cx.notify();
                        }))
                        .child(if asset.trashed {
                            if fr { "Restaurer" } else { "Restore" }
                        } else if fr {
                            "Corbeille"
                        } else {
                            "Trash"
                        }),
                )
                .child(
                    div()
                        .id("insp-del-forever")
                        .px(px(10.0))
                        .py(px(7.0))
                        .rounded_md()
                        .bg(rgb(p.warn))
                        .text_xs()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(0xFFFFFF))
                        .cursor_pointer()
                        .on_click(cx.listener(move |this, _, _, cx| {
                            if this.confirm_delete_id.as_deref() == Some(aid_del.as_str()) {
                                this.delete_asset_and_file(&aid_del);
                            } else {
                                this.confirm_delete_id = Some(aid_del.clone());
                            }
                            cx.notify();
                        }))
                        .child(if is_confirm {
                            if fr {
                                "Confirmer · suppr. fichier"
                            } else {
                                "Confirm · delete file"
                            }
                        } else if fr {
                            "Supprimer"
                        } else {
                            "Delete"
                        }),
                ),
        );

        panel.into_any_element()
    }

    fn render_modal(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        if self.modal == ModalKind::None {
            return div().into_any_element();
        }
        let fr = self.is_fr;
        let close_btn = |p: &Palette, cx: &mut Context<Self>| {
            div()
                .id("modal-close")
                .p(px(5.0))
                .rounded_md()
                .border_1()
                .border_color(rgb(p.border))
                .cursor_pointer()
                .on_click(cx.listener(|this, _, _, cx| {
                    this.modal = ModalKind::None;
                    cx.notify();
                }))
                .child(
                    svg()
                        .path("icons/x.svg")
                        .size(px(13.0))
                        .text_color(rgb(p.fg)),
                )
        };

        let body: AnyElement = match self.modal {
            ModalKind::None => div().into_any_element(),
            ModalKind::Lightbox => {
                let gallery = self.lightbox_gallery();
                if gallery.is_empty() {
                    div().into_any_element()
                } else {
                    let active_idx = self
                        .selected_asset_id
                        .as_deref()
                        .and_then(|id| gallery.iter().position(|a| a.id == id))
                        .unwrap_or(0);
                    let total = gallery.len();
                    let a = &gallery[active_idx];
                    let has_prev_next = total > 1;
                    let mw = if self.lightbox_fullscreen {
                        self.viewport_w
                    } else {
                        self.lightbox_w.clamp(480.0, (self.viewport_w - 16.0).max(480.0))
                    };
                    let mh = if self.lightbox_fullscreen {
                        self.viewport_h
                    } else {
                        self.lightbox_h.clamp(360.0, (self.viewport_h - 16.0).max(360.0))
                    };
                    let stage_w = (mw - if has_prev_next { 128.0 } else { 44.0 }).max(240.0);
                    let stage_h = (mh - if has_prev_next { 176.0 } else { 104.0 }).max(200.0);
                    let is_playable = matches!(a.kind, AssetKind::Audio | AssetKind::Video);
                    let is_audio = a.kind == AssetKind::Audio;
                    let is_playing = if is_audio {
                        self.audio_playing
                    } else {
                        self.video_playing
                    };

                    let mut meta_parts = vec![a.ext.to_ascii_uppercase(), format_size(a.size_kb)];
                    if let (Some(w), Some(h)) = (a.width, a.height) {
                        meta_parts.push(format!("{w}×{h}"));
                    }
                    if a.rating > 0 {
                        meta_parts.push(format!("★ {}/5", a.rating));
                    }
                    let meta_line = meta_parts.join(" · ");

                    let mut actions = div().flex().items_center().gap(px(8.0)).flex_shrink_0();
                    if is_playable {
                        actions = actions.child(
                            div()
                                .id("lbx-play")
                                .px(px(10.0))
                                .py(px(5.0))
                                .rounded_md()
                                .bg(rgb(p.accent))
                                .text_xs()
                                .font_weight(FontWeight::MEDIUM)
                                .text_color(rgb(p.accent_fg))
                                .cursor_pointer()
                                .on_click(cx.listener(move |this, _, _, cx| {
                                    cx.stop_propagation();
                                    if is_audio {
                                        this.toggle_audio_play(cx);
                                    } else {
                                        this.toggle_video_play(cx);
                                    }
                                    cx.notify();
                                }))
                                .child(if is_playing {
                                    if fr { "Arrêter" } else { "Stop" }
                                } else if fr {
                                    "Lire"
                                } else {
                                    "Play"
                                }),
                        );
                    }
                    if a.file_path.is_some() || a.source_url.is_some() {
                        let ext_id = a.id.clone();
                        actions = actions.child(
                            div()
                                .id("lbx-open-ext")
                                .px(px(10.0))
                                .py(px(5.0))
                                .rounded_md()
                                .border_1()
                                .border_color(rgb(p.border))
                                .bg(rgb(p.surface_alt))
                                .text_xs()
                                .text_color(rgb(p.fg))
                                .cursor_pointer()
                                .on_click(cx.listener(move |this, _, _, cx| {
                                    cx.stop_propagation();
                                    this.open_asset_external(&ext_id);
                                    cx.notify();
                                }))
                                .child(if fr { "Ouvrir ↗" } else { "Open ↗" }),
                        );
                    }
                    let inspect_id = a.id.clone();
                    actions = actions
                        .child(
                            div()
                                .id("lbx-inspect")
                                .px(px(10.0))
                                .py(px(5.0))
                                .rounded_md()
                                .border_1()
                                .border_color(rgb(p.accent))
                                .bg(rgb(p.selected_bg))
                                .text_xs()
                                .font_weight(FontWeight::MEDIUM)
                                .text_color(rgb(p.fg))
                                .cursor_pointer()
                                .on_click(cx.listener(move |this, _, _, cx| {
                                    cx.stop_propagation();
                                    this.show_theme_drawer = false;
                                    this.selected_asset_id = Some(inspect_id.clone());
                                    this.last_selected_id = Some(inspect_id.clone());
                                    this.modal = ModalKind::None;
                                    cx.notify();
                                }))
                                .child(if fr { "Inspecter" } else { "Inspect" }),
                        )
                        .child(
                            div()
                                .id("lbx-fullscreen")
                                .px(px(9.0))
                                .py(px(5.0))
                                .rounded_md()
                                .border_1()
                                .border_color(rgb(p.border))
                                .bg(rgb(p.surface_alt))
                                .text_xs()
                                .text_color(rgb(p.fg))
                                .cursor_pointer()
                                .on_click(cx.listener(|this, _, _, cx| {
                                    cx.stop_propagation();
                                    this.lightbox_fullscreen = !this.lightbox_fullscreen;
                                    cx.notify();
                                }))
                                .child(if self.lightbox_fullscreen {
                                    if fr { "Fenêtré" } else { "Restore" }
                                } else if fr {
                                    "Plein écran"
                                } else {
                                    "Fullscreen"
                                }),
                        )
                        .child(close_btn(p, cx));

                    let header = div()
                        .flex()
                        .items_center()
                        .justify_between()
                        .gap(px(12.0))
                        .px(px(18.0))
                        .py(px(12.0))
                        .border_b_1()
                        .border_color(rgb(p.border))
                        .child(
                            div()
                                .flex()
                                .flex_col()
                                .min_w_0()
                                .gap(px(2.0))
                                .child(
                                    div()
                                        .flex()
                                        .items_center()
                                        .gap(px(8.0))
                                        .min_w_0()
                                        .child(
                                            div()
                                                .text_sm()
                                                .font_weight(FontWeight::BOLD)
                                                .text_color(rgb(p.fg))
                                                .child(a.name.clone()),
                                        )
                                        .child(
                                            div()
                                                .text_xs()
                                                .text_color(rgb(p.muted))
                                                .child(format!("{} / {}", active_idx + 1, total)),
                                        ),
                                )
                                .child(div().text_xs().text_color(rgb(p.muted)).child(meta_line)),
                        )
                        .child(actions);

                    let mut stage = div()
                        .relative()
                        .flex()
                        .flex_1()
                        .min_h_0()
                        .items_center()
                        .justify_center()
                        .px(px(if has_prev_next { 58.0 } else { 18.0 }))
                        .py(px(14.0))
                        .child(self.render_asset_preview(a, p, stage_w, stage_h, "lbx", true, cx));

                    if has_prev_next {
                        stage = stage
                            .child(
                                div()
                                    .id("lbx-prev")
                                    .absolute()
                                    .left(px(14.0))
                                    .flex()
                                    .items_center()
                                    .justify_center()
                                    .w(px(34.0))
                                    .h(px(34.0))
                                    .rounded_full()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .bg(rgb(p.surface_alt))
                                    .text_lg()
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        cx.stop_propagation();
                                        this.step_lightbox(-1);
                                        cx.notify();
                                    }))
                                    .child("‹"),
                            )
                            .child(
                                div()
                                    .id("lbx-next")
                                    .absolute()
                                    .right(px(14.0))
                                    .flex()
                                    .items_center()
                                    .justify_center()
                                    .w(px(34.0))
                                    .h(px(34.0))
                                    .rounded_full()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .bg(rgb(p.surface_alt))
                                    .text_lg()
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        cx.stop_propagation();
                                        this.step_lightbox(1);
                                        cx.notify();
                                    }))
                                    .child("›"),
                            );
                    }

                    let mut root = div()
                        .id("lbx-gallery")
                        .relative()
                        .flex()
                        .flex_col()
                        .w(px(mw))
                        .h(px(mh))
                        .rounded(px(if self.lightbox_fullscreen { 0.0 } else { 12.0 }))
                        .overflow_hidden()
                        .border(px(if self.lightbox_fullscreen { 0.0 } else { 1.0 }))
                        .border_color(rgb(p.border))
                        .bg(self.card_bg(p))
                        .on_scroll_wheel(cx.listener(|this, ev: &ScrollWheelEvent, window, cx| {
                            cx.stop_propagation();
                            let d = ev.delta.pixel_delta(window.line_height());
                            let dy = f32::from(d.y);
                            let dx = f32::from(d.x);
                            let raw = if dy.abs() >= dx.abs() { dy } else { dx };
                            this.lightbox_scroll_acc += raw;
                            if this.lightbox_scroll_acc <= -28.0 {
                                this.step_lightbox(1);
                                this.lightbox_scroll_acc = 0.0;
                                cx.notify();
                            } else if this.lightbox_scroll_acc >= 28.0 {
                                this.step_lightbox(-1);
                                this.lightbox_scroll_acc = 0.0;
                                cx.notify();
                            }
                        }))
                        .child(header)
                        .child(stage);

                    if has_prev_next {
                        let mut strip = div()
                            .id("lbx-filmstrip")
                            .flex()
                            .items_center()
                            .gap(px(8.0))
                            .w_full()
                            .overflow_x_scroll()
                            .px(px(14.0))
                            .py(px(10.0))
                            .border_t_1()
                            .border_color(rgb(p.border))
                            .bg(rgb(p.surface_alt));

                        for (idx, item) in gallery.iter().enumerate() {
                            let is_active = idx == active_idx;
                            let tid = item.id.clone();
                            let thumb: AnyElement =
                                if matches!(item.kind, AssetKind::Image | AssetKind::Raw)
                                    && let Some(fp) = &item.file_path
                                {
                                    img(fp.clone())
                                        .w_full()
                                        .h_full()
                                        .object_fit(ObjectFit::Cover)
                                        .into_any_element()
                                } else if let Some(path) = item.image_path {
                                    img(path)
                                        .w_full()
                                        .h_full()
                                        .object_fit(ObjectFit::Cover)
                                        .into_any_element()
                                } else {
                                    div()
                                        .flex()
                                        .items_center()
                                        .justify_center()
                                        .w_full()
                                        .h_full()
                                        .bg(rgb(p.card_bg))
                                        .text_size(px(9.5))
                                        .font_weight(FontWeight::SEMIBOLD)
                                        .text_color(rgb(p.muted))
                                        .child(item.ext.to_ascii_uppercase())
                                        .into_any_element()
                                };
                            strip = strip.child(
                                div()
                                    .id(("lbx-thumb", idx))
                                    .flex_shrink_0()
                                    .w(px(72.0))
                                    .h(px(48.0))
                                    .rounded_md()
                                    .overflow_hidden()
                                    .border_1()
                                    .border_color(rgb(if is_active { p.accent } else { p.border }))
                                    .opacity(if is_active { 1.0 } else { 0.58 })
                                    .cursor_pointer()
                                    .on_click(cx.listener(move |this, _, _, cx| {
                                        cx.stop_propagation();
                                        this.selected_asset_id = Some(tid.clone());
                                        this.last_selected_id = Some(tid.clone());
                                        cx.notify();
                                    }))
                                    .child(thumb),
                            );
                        }
                        root = root.child(strip);
                    }

                    if !self.lightbox_fullscreen {
                        root = root.child(
                            div()
                                .id("lbx-resize")
                                .absolute()
                                .right(px(0.0))
                                .bottom(px(0.0))
                                .flex()
                                .items_end()
                                .justify_end()
                                .w(px(20.0))
                                .h(px(20.0))
                                .pr(px(3.0))
                                .pb(px(1.0))
                                .text_size(px(11.0))
                                .text_color(rgb(p.muted))
                                .cursor_nwse_resize()
                                .on_mouse_down(
                                    MouseButton::Left,
                                    cx.listener(|this, ev: &MouseDownEvent, _, cx| {
                                        cx.stop_propagation();
                                        this.lightbox_resizing = true;
                                        this.resize_last_x = f32::from(ev.position.x);
                                        this.resize_last_y = f32::from(ev.position.y);
                                        cx.notify();
                                    }),
                                )
                                .child("◢"),
                        );
                    }

                    root.into_any_element()
                }
            }
            ModalKind::Compare => {
                let picked: Vec<&LibraryAsset> = self
                    .assets
                    .iter()
                    .filter(|a| self.selected_ids.contains(&a.id))
                    .take(2)
                    .collect();
                let mut cols = div().flex().gap(px(14.0));
                let cmp_mw = self.modal_max_width(760.0);
                let cmp_pw = ((cmp_mw - 54.0) * 0.5).max(120.0);
                for a in picked {
                    cols = cols.child(
                        div()
                            .flex()
                            .flex_col()
                            .flex_1()
                            .gap(px(8.0))
                            .child(self.render_asset_preview(a, p, cmp_pw, 260.0, "cmp", false, cx))
                            .child(
                                div()
                                    .text_sm()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.fg))
                                    .child(a.name.clone()),
                            )
                            .child(div().text_xs().text_color(rgb(p.muted)).child(format!(
                                "{} · ★ {} · {}",
                                a.ext.to_ascii_uppercase(),
                                a.rating,
                                format_size(a.size_kb)
                            ))),
                    );
                }
                div()
                    .flex()
                    .flex_col()
                    .w(px(cmp_mw))
                    .gap(px(14.0))
                    .p(px(20.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(self.card_bg(p))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .child(
                                div()
                                    .text_base()
                                    .font_weight(FontWeight::BOLD)
                                    .text_color(rgb(p.fg))
                                    .child(if fr {
                                        "Comparaison côte à côte"
                                    } else {
                                        "Side-by-side compare"
                                    }),
                            )
                            .child(close_btn(p, cx)),
                    )
                    .child(cols)
                    .into_any_element()
            }
            ModalKind::BatchRename => {
                let mut modes = div().flex().gap(px(6.0));
                for (i, (rm, lbl)) in [
                    (RenameMode::Number, if fr { "Numéro" } else { "Number" }),
                    (
                        RenameMode::Replace,
                        if fr { "Remplacer" } else { "Replace" },
                    ),
                    (RenameMode::Affix, if fr { "Affixes" } else { "Affix" }),
                    (RenameMode::Fields, if fr { "Modèle" } else { "Fields" }),
                ]
                .iter()
                .enumerate()
                {
                    let active = self.rename_mode == *rm;
                    let val = *rm;
                    modes = modes.child(
                        div()
                            .id(("rm", i))
                            .flex_1()
                            .flex()
                            .justify_center()
                            .py(px(6.0))
                            .rounded_md()
                            .bg(rgb(if active { p.accent } else { p.surface_alt }))
                            .text_xs()
                            .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                            .cursor_pointer()
                            .on_click(cx.listener(move |this, _, _, cx| {
                                this.rename_mode = val;
                                cx.notify();
                            }))
                            .child(*lbl),
                    );
                }
                div()
                    .flex()
                    .flex_col()
                    .w(px(self.modal_max_width(460.0)))
                    .gap(px(14.0))
                    .p(px(20.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(self.card_bg(p))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .child(
                                div()
                                    .text_base()
                                    .font_weight(FontWeight::BOLD)
                                    .text_color(rgb(p.fg))
                                    .child(format!(
                                        "{} ({})",
                                        if fr {
                                            "Renommer par lot"
                                        } else {
                                            "Batch rename"
                                        },
                                        self.selected_ids.len()
                                    )),
                            )
                            .child(close_btn(p, cx)),
                    )
                    .child(modes)
                    .child(
                        div()
                            .id("apply-rename")
                            .flex()
                            .justify_center()
                            .py(px(8.0))
                            .rounded_lg()
                            .bg(rgb(p.accent))
                            .text_xs()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.accent_fg))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.push_undo();
                                let mode = this.rename_mode;
                                let mut idx = 0usize;
                                for a in &mut this.assets {
                                    if this.selected_ids.contains(&a.id) {
                                        let seq = this.rename_counter + idx;
                                        let base = format!("acuity-{seq}");
                                        a.name = apply_rename_rule(
                                            a,
                                            mode,
                                            idx,
                                            match mode {
                                                RenameMode::Number => &base,
                                                RenameMode::Replace => "copy",
                                                RenameMode::Affix => "2026-",
                                                RenameMode::Fields => "",
                                            },
                                            match mode {
                                                RenameMode::Replace => "final",
                                                RenameMode::Affix => "-v2",
                                                _ => "",
                                            },
                                        );
                                        idx += 1;
                                    }
                                }
                                this.rename_counter += idx.max(1);
                                this.modal = ModalKind::None;
                                cx.notify();
                            }))
                            .child(if fr { "Appliquer" } else { "Apply" }),
                    )
                    .into_any_element()
            }
            ModalKind::QuickWall => {
                let qw_items: Vec<&LibraryAsset> =
                    self.assets.iter().filter(|x| !x.trashed).collect();
                let count = qw_items.len();
                let (mw, mh, _cols, tile_w, view_h, max_scroll) = self.qw_metrics(count);
                let scroll_y = self.qw_scroll.clamp(0.0, max_scroll);
                let pct = if max_scroll > 0.5 {
                    (scroll_y / max_scroll).clamp(0.0, 1.0)
                } else {
                    0.0
                };
                let track_w = (mw - 160.0).max(48.0);
                let track_x0 = (self.viewport_w - mw) * 0.5 + 98.0;
                let thumb_w = if max_scroll > 0.5 {
                    (track_w * (view_h / (view_h + max_scroll))).clamp(28.0, track_w)
                } else {
                    track_w
                };
                let thumb_x = pct * (track_w - thumb_w);

                let mut tiles = div()
                    .absolute()
                    .top(px(-scroll_y))
                    .left_0()
                    .right_0()
                    .flex()
                    .flex_wrap()
                    .gap(px(8.0));
                for (i, a) in qw_items.iter().enumerate() {
                    let aid = a.id.clone();
                    tiles = tiles.child(
                        div()
                            .id(("qw", i))
                            .flex()
                            .flex_col()
                            .w(px(tile_w))
                            .h(px(116.0))
                            .rounded_md()
                            .overflow_hidden()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(rgb(p.surface_alt))
                            .cursor_pointer()
                            .on_click(cx.listener(move |this, _, _, cx| {
                                cx.stop_propagation();
                                this.selected_asset_id = Some(aid.clone());
                                this.modal = ModalKind::None;
                                cx.notify();
                            }))
                            .child(self.render_asset_preview(a, p, tile_w, 86.0, "qw", false, cx))
                            .child(
                                div()
                                    .px(px(6.0))
                                    .py(px(5.0))
                                    .text_size(px(10.0))
                                    .text_color(rgb(p.fg))
                                    .child(a.name.clone()),
                            ),
                    );
                }

                let mut qw_root = div()
                    .id("qw-window")
                    .relative()
                    .flex()
                    .flex_col()
                    .w(px(mw))
                    .h(px(mh))
                    .rounded(px(if self.qw_fullscreen { 0.0 } else { 12.0 }))
                    .overflow_hidden()
                    .border(px(if self.qw_fullscreen { 0.0 } else { 1.0 }))
                    .border_color(rgb(p.border))
                    .bg(self.card_bg(p))
                    .on_scroll_wheel(cx.listener(move |this, ev: &ScrollWheelEvent, window, cx| {
                        cx.stop_propagation();
                        let dy = f32::from(ev.delta.pixel_delta(window.line_height()).y);
                        this.qw_scroll = (this.qw_scroll - dy).clamp(0.0, max_scroll);
                        cx.notify();
                    }))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .px(px(16.0))
                            .py(px(12.0))
                            .border_b_1()
                            .border_color(rgb(p.border))
                            .child(
                                div()
                                    .text_base()
                                    .font_weight(FontWeight::BOLD)
                                    .text_color(rgb(p.fg))
                                    .child(if fr {
                                        "Mur rapide (Ctrl+K)"
                                    } else {
                                        "Quick Wall (Ctrl+K)"
                                    }),
                            )
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .gap(px(8.0))
                                    .child(
                                        div()
                                            .id("qw-fullscreen")
                                            .px(px(9.0))
                                            .py(px(4.0))
                                            .rounded_md()
                                            .border_1()
                                            .border_color(rgb(p.border))
                                            .bg(rgb(p.surface_alt))
                                            .text_xs()
                                            .text_color(rgb(p.fg))
                                            .cursor_pointer()
                                            .on_click(cx.listener(|this, _, _, cx| {
                                                cx.stop_propagation();
                                                this.qw_fullscreen = !this.qw_fullscreen;
                                                cx.notify();
                                            }))
                                            .child(if self.qw_fullscreen {
                                                if fr { "Fenêtré" } else { "Restore" }
                                            } else if fr {
                                                "Plein écran"
                                            } else {
                                                "Fullscreen"
                                            }),
                                    )
                                    .child(close_btn(p, cx)),
                            ),
                    )
                    .child(
                        div()
                            .relative()
                            .flex_1()
                            .min_h_0()
                            .mx(px(16.0))
                            .my(px(10.0))
                            .overflow_hidden()
                            .child(tiles),
                    )
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(10.0))
                            .px(px(16.0))
                            .py(px(9.0))
                            .border_t_1()
                            .border_color(rgb(p.border))
                            .bg(rgb(p.surface_alt))
                            .child(
                                div()
                                    .w(px(72.0))
                                    .text_xs()
                                    .text_color(rgb(p.muted))
                                    .child(format!(
                                        "{count} {}",
                                        if fr { "éléments" } else { "items" }
                                    )),
                            )
                            .child(
                                div()
                                    .id("qw-slider-track")
                                    .relative()
                                    .flex_1()
                                    .h(px(14.0))
                                    .rounded_full()
                                    .bg(rgb(p.border))
                                    .cursor_pointer()
                                    .on_mouse_down(
                                        MouseButton::Left,
                                        cx.listener(move |this, ev: &MouseDownEvent, _, cx| {
                                            cx.stop_propagation();
                                            let x = f32::from(ev.position.x);
                                            let np = ((x - track_x0) / track_w).clamp(0.0, 1.0);
                                            this.qw_scroll = np * max_scroll;
                                            this.qw_slider_dragging = true;
                                            cx.notify();
                                        }),
                                    )
                                    .child(
                                        div()
                                            .absolute()
                                            .left(px(thumb_x))
                                            .top(px(2.0))
                                            .w(px(thumb_w))
                                            .h(px(10.0))
                                            .rounded_full()
                                            .bg(rgb(p.accent)),
                                    ),
                            )
                            .child(
                                div()
                                    .w(px(36.0))
                                    .text_xs()
                                    .text_color(rgb(p.muted))
                                    .child(format!("{}%", (pct * 100.0).round() as u32)),
                            ),
                    );

                if !self.qw_fullscreen {
                    qw_root = qw_root.child(
                        div()
                            .id("qw-resize")
                            .absolute()
                            .right(px(0.0))
                            .bottom(px(0.0))
                            .flex()
                            .items_end()
                            .justify_end()
                            .w(px(20.0))
                            .h(px(20.0))
                            .pr(px(3.0))
                            .pb(px(1.0))
                            .text_size(px(11.0))
                            .text_color(rgb(p.muted))
                            .cursor_nwse_resize()
                            .on_mouse_down(
                                MouseButton::Left,
                                cx.listener(|this, ev: &MouseDownEvent, _, cx| {
                                    cx.stop_propagation();
                                    this.qw_resizing = true;
                                    this.resize_last_x = f32::from(ev.position.x);
                                    this.resize_last_y = f32::from(ev.position.y);
                                    cx.notify();
                                }),
                            )
                            .child("◢"),
                    );
                }

                qw_root.into_any_element()
            }
            ModalKind::SaveUrl => div()
                .flex()
                .flex_col()
                .w(px(self.modal_max_width(440.0)))
                .gap(px(12.0))
                .p(px(20.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(self.card_bg(p))
                .child(
                    div()
                        .flex()
                        .items_center()
                        .justify_between()
                        .child(
                            div()
                                .text_base()
                                .font_weight(FontWeight::BOLD)
                                .text_color(rgb(p.fg))
                                .child(if fr {
                                    "Enregistrer une URL"
                                } else {
                                    "Save URL"
                                }),
                        )
                        .child(close_btn(p, cx)),
                )
                .child(div().text_xs().text_color(rgb(p.muted)).child(if fr {
                    "Capture un signet web horodaté avec URL source préservée."
                } else {
                    "Saves a timestamped web bookmark with source URL preserved."
                }))
                .child(
                    div()
                        .id("save-url-confirm")
                        .flex()
                        .justify_center()
                        .py(px(8.0))
                        .rounded_lg()
                        .bg(rgb(p.accent))
                        .text_xs()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.accent_fg))
                        .cursor_pointer()
                        .on_click(cx.listener(|this, _, _, cx| {
                            let seq = this.import_seq;
                            this.import_seq += 1;
                            this.assets.insert(
                                0,
                                LibraryAsset {
                                    id: format!("web-{seq}"),
                                    name: format!("reference-{seq}.post"),
                                    original_name: format!("reference-{seq}.post"),
                                    ext: "post".to_string(),
                                    kind: AssetKind::Web,
                                    size_kb: 320,
                                    rating: 4,
                                    folder_idx: Some(3),
                                    trashed: false,
                                    recent: true,
                                    age_days: 0,
                                    sha256_tag: format!("web{seq:09x}"),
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
                                    ocr_text: "sooty web archive",
                                    ai_desc: "saved web bookmark reference",
                                    image_path: None,
                                    file_path: None,
                                    meta: "Source URL preserved",
                                    exif: None,
                                    source_url: Some("https://sooty.app".to_string()),
                                    tags: vec!["web".to_string(), "signet".to_string()],
                                    notes: "Page archivée en local.".to_string(),
                                    stack_id: None,
                                    crop_mode: CropMode::Off,
                                    annotations: 0,
                                    markdown_body: String::new(),
                                    markdown_versions: Vec::new(),
                                    palette: &[(0xE4E4E7, 58), (0x18181B, 42)],
                                },
                            );
                            this.persist_library();
                            this.modal = ModalKind::None;
                            cx.notify();
                        }))
                        .child(if fr {
                            "Archiver le signet"
                        } else {
                            "Archive bookmark"
                        }),
                )
                .into_any_element(),
            ModalKind::Shortcuts => {
                let rows: &[(&str, &str, &str)] = &[
                    ("Ctrl+K", "Ouvrir le Mur rapide", "Open Quick Wall"),
                    ("Ctrl+F", "Focus recherche", "Focus search bar"),
                    (
                        "Space",
                        "Lire / Pause audio ou vidéo",
                        "Play / Pause audio or video",
                    ),
                    ("?", "Afficher les raccourcis", "Show shortcuts"),
                    ("Esc", "Fermer panneau / modale", "Close panel / modal"),
                ];
                let mut col = div().flex().flex_col().gap(px(6.0));
                for (k, fr_l, en_l) in rows {
                    col = col.child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .px(px(10.0))
                            .py(px(6.0))
                            .rounded_md()
                            .bg(rgb(p.surface_alt))
                            .text_xs()
                            .child(
                                div()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.accent))
                                    .child(*k),
                            )
                            .child(div().text_color(rgb(p.fg)).child(if fr {
                                *fr_l
                            } else {
                                *en_l
                            })),
                    );
                }
                div()
                    .flex()
                    .flex_col()
                    .w(px(self.modal_max_width(420.0)))
                    .gap(px(12.0))
                    .p(px(20.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(self.card_bg(p))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .child(
                                div()
                                    .text_base()
                                    .font_weight(FontWeight::BOLD)
                                    .text_color(rgb(p.fg))
                                    .child(if fr {
                                        "Raccourcis clavier"
                                    } else {
                                        "Keyboard shortcuts"
                                    }),
                            )
                            .child(close_btn(p, cx)),
                    )
                    .child(col)
                    .into_any_element()
            }
            ModalKind::EagleImport => {
                let mut box_el = div()
                    .flex()
                    .flex_col()
                    .w(px(self.modal_max_width(490.0)))
                    .gap(px(12.0))
                    .p(px(20.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(self.card_bg(p))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .child(
                                div()
                                    .text_base()
                                    .font_weight(FontWeight::BOLD)
                                    .text_color(rgb(p.fg))
                                    .child(if fr {
                                        "Import bibliothèque Eagle (.library)"
                                    } else {
                                        "Import Eagle library (.library)"
                                    }),
                            )
                            .child(close_btn(p, cx)),
                    )
                    .child(div().text_xs().text_color(rgb(p.muted)).child(if fr {
                        "Lecture seule : préserve tags, notes, étoiles, URL sources et palettes \
                         sans modifier la bibliothèque Eagle d’origine."
                    } else {
                        "Read-only: preserves tags, notes, ratings, source URLs, and palettes \
                         without modifying your original Eagle library."
                    }))
                    .child(
                        div()
                            .flex()
                            .flex_wrap()
                            .gap(px(8.0))
                            .child(
                                div()
                                    .id("eagle-pick-dir")
                                    .flex_1()
                                    .flex()
                                    .items_center()
                                    .justify_center()
                                    .gap(px(6.0))
                                    .px(px(12.0))
                                    .py(px(9.0))
                                    .rounded_lg()
                                    .bg(rgb(p.accent))
                                    .text_xs()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.accent_fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.eagle_error = None;
                                        this.eagle_status = None;
                                        match pick_eagle_folder_native() {
                                            Some(dir) => {
                                                let seq = this.import_seq;
                                                match scan_eagle_library_dir(Path::new(&dir), seq) {
                                                    Ok(imported) => {
                                                        let cnt = imported.len();
                                                        this.import_seq += cnt as u32;
                                                        let first_id =
                                                            imported.first().map(|a| a.id.clone());
                                                        for item in imported.into_iter().rev() {
                                                            this.assets.insert(0, item);
                                                        }
                                                        this.persist_library();
                                                        if let Some(id) = first_id {
                                                            this.selected_asset_id = Some(id);
                                                        }
                                                        this.nav = NavSection::Library;
                                                        this.scope = ScopeFilter::All;
                                                        let msg = if this.is_fr {
                                                            format!(
                                                                "{cnt} éléments importés depuis \
                                                                 Eagle."
                                                            )
                                                        } else {
                                                            format!(
                                                                "Imported {cnt} items from Eagle."
                                                            )
                                                        };
                                                        this.eagle_status = Some(msg.clone());
                                                        this.set_toast(msg);
                                                        this.modal = ModalKind::None;
                                                    }
                                                    Err(err) => {
                                                        this.eagle_error = Some(err);
                                                    }
                                                }
                                            }
                                            None => {
                                                this.eagle_error = Some(
                                                    if this.is_fr {
                                                        "Aucun dossier sélectionné (ou zenity \
                                                         indisponible). Essayez le pack exemple."
                                                    } else {
                                                        "No folder selected (or dialog \
                                                         unavailable). Try the sample pack below."
                                                    }
                                                    .to_string(),
                                                );
                                            }
                                        }
                                        cx.notify();
                                    }))
                                    .child(if fr {
                                        "Choisir un dossier .library…"
                                    } else {
                                        "Choose .library folder…"
                                    }),
                            )
                            .child(
                                div()
                                    .id("eagle-sample-pack")
                                    .flex()
                                    .items_center()
                                    .justify_center()
                                    .px(px(12.0))
                                    .py(px(9.0))
                                    .rounded_lg()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .bg(rgb(p.surface_alt))
                                    .text_xs()
                                    .font_weight(FontWeight::MEDIUM)
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        let seq = this.import_seq;
                                        let imported = sample_eagle_assets(seq);
                                        let cnt = imported.len();
                                        this.import_seq += cnt as u32;
                                        let first_id = imported.first().map(|a| a.id.clone());
                                        for item in imported.into_iter().rev() {
                                            this.assets.insert(0, item);
                                        }
                                        this.persist_library();
                                        if let Some(id) = first_id {
                                            this.selected_asset_id = Some(id);
                                        }
                                        this.nav = NavSection::Library;
                                        this.scope = ScopeFilter::All;
                                        let msg = if this.is_fr {
                                            format!("{cnt} éléments d’exemple Eagle importés.")
                                        } else {
                                            format!("Imported {cnt} sample Eagle items.")
                                        };
                                        this.eagle_status = Some(msg.clone());
                                        this.eagle_error = None;
                                        this.set_toast(msg);
                                        this.modal = ModalKind::None;
                                        cx.notify();
                                    }))
                                    .child(if fr {
                                        "Importer l’exemple (2)"
                                    } else {
                                        "Import sample (2)"
                                    }),
                            ),
                    );
                if let Some(status) = &self.eagle_status {
                    box_el = box_el.child(
                        div()
                            .px(px(10.0))
                            .py(px(7.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(p.accent))
                            .bg(rgb(p.selected_bg))
                            .text_xs()
                            .text_color(rgb(p.accent))
                            .child(status.clone()),
                    );
                }
                if let Some(err) = &self.eagle_error {
                    box_el = box_el.child(
                        div()
                            .px(px(10.0))
                            .py(px(7.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(0xB35D4B))
                            .bg(rgba(0xB35D4B1A))
                            .text_xs()
                            .text_color(rgb(0xB35D4B))
                            .child(err.clone()),
                    );
                }
                box_el.into_any_element()
            }
            ModalKind::FolderEditor => {
                let is_edit = self.folder_editor_idx.is_some();
                let title = if is_edit {
                    if fr {
                        "Renommer le dossier"
                    } else {
                        "Rename folder"
                    }
                } else if fr {
                    "Nouveau dossier"
                } else {
                    "New folder"
                };
                div()
                    .flex()
                    .flex_col()
                    .w(px(self.modal_max_width(400.0)))
                    .gap(px(12.0))
                    .p(px(20.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(self.card_bg(p))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .child(
                                div()
                                    .text_sm()
                                    .font_weight(FontWeight::BOLD)
                                    .text_color(rgb(p.fg))
                                    .child(title),
                            )
                            .child(close_btn(p, cx)),
                    )
                    .child(
                        div()
                            .px(px(10.0))
                            .py(px(8.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(p.accent))
                            .bg(rgb(p.surface_alt))
                            .text_sm()
                            .text_color(rgb(if self.folder_editor_name.is_empty() {
                                p.muted
                            } else {
                                p.fg
                            }))
                            .child(if self.folder_editor_name.is_empty() {
                                if fr {
                                    "Tapez le nom du dossier…".to_string()
                                } else {
                                    "Type folder name…".to_string()
                                }
                            } else {
                                format!("{}|", self.folder_editor_name)
                            }),
                    )
                    .child(
                        div()
                            .flex()
                            .justify_end()
                            .gap(px(8.0))
                            .child(
                                div()
                                    .id("folder-modal-cancel")
                                    .px(px(12.0))
                                    .py(px(7.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .text_xs()
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.modal = ModalKind::None;
                                        cx.notify();
                                    }))
                                    .child(if fr { "Annuler" } else { "Cancel" }),
                            )
                            .child(
                                div()
                                    .id("folder-modal-save")
                                    .px(px(14.0))
                                    .py(px(7.0))
                                    .rounded_md()
                                    .bg(rgb(p.accent))
                                    .text_xs()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.accent_fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.save_folder_editor();
                                        cx.notify();
                                    }))
                                    .child(if fr { "Enregistrer" } else { "Save" }),
                            ),
                    )
                    .into_any_element()
            }
            ModalKind::SmartFolderEditor => {
                let is_edit = self.smart_editor_idx.is_some();
                let title = if is_edit {
                    if fr {
                        "Modifier le dossier intelligent"
                    } else {
                        "Edit smart folder"
                    }
                } else if fr {
                    "Nouveau dossier intelligent"
                } else {
                    "New smart folder"
                };
                div()
                    .flex()
                    .flex_col()
                    .w(px(self.modal_max_width(440.0)))
                    .gap(px(12.0))
                    .p(px(20.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(self.card_bg(p))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .child(
                                div()
                                    .text_sm()
                                    .font_weight(FontWeight::BOLD)
                                    .text_color(rgb(p.fg))
                                    .child(title),
                            )
                            .child(close_btn(p, cx)),
                    )
                    .child(
                        div()
                            .id("sf-name-field")
                            .px(px(10.0))
                            .py(px(8.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(if self.smart_editor_focus == 0 {
                                p.accent
                            } else {
                                p.border
                            }))
                            .bg(rgb(p.surface_alt))
                            .text_sm()
                            .text_color(rgb(if self.smart_editor_name.is_empty() {
                                p.muted
                            } else {
                                p.fg
                            }))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.smart_editor_focus = 0;
                                cx.notify();
                            }))
                            .child(if self.smart_editor_name.is_empty() {
                                if fr {
                                    "Nom du dossier intelligent…".to_string()
                                } else {
                                    "Smart folder name…".to_string()
                                }
                            } else if self.smart_editor_focus == 0 {
                                format!("{}|", self.smart_editor_name)
                            } else {
                                self.smart_editor_name.clone()
                            }),
                    )
                    .child(
                        div()
                            .id("sf-query-field")
                            .px(px(10.0))
                            .py(px(8.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(if self.smart_editor_focus == 1 {
                                p.accent
                            } else {
                                p.border
                            }))
                            .bg(rgb(p.surface_alt))
                            .text_xs()
                            .text_color(rgb(if self.smart_editor_query.is_empty() {
                                p.muted
                            } else {
                                p.fg
                            }))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.smart_editor_focus = 1;
                                cx.notify();
                            }))
                            .child(if self.smart_editor_query.is_empty() {
                                "rating:>=4 -tag:draft".to_string()
                            } else if self.smart_editor_focus == 1 {
                                format!("{}|", self.smart_editor_query)
                            } else {
                                self.smart_editor_query.clone()
                            }),
                    )
                    .child(
                        div()
                            .flex()
                            .justify_end()
                            .gap(px(8.0))
                            .child(
                                div()
                                    .id("sf-modal-cancel")
                                    .px(px(12.0))
                                    .py(px(7.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .text_xs()
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.modal = ModalKind::None;
                                        cx.notify();
                                    }))
                                    .child(if fr { "Annuler" } else { "Cancel" }),
                            )
                            .child(
                                div()
                                    .id("sf-modal-save")
                                    .px(px(14.0))
                                    .py(px(7.0))
                                    .rounded_md()
                                    .bg(rgb(p.accent))
                                    .text_xs()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.accent_fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.save_smart_editor();
                                        cx.notify();
                                    }))
                                    .child(if fr { "Enregistrer" } else { "Save" }),
                            ),
                    )
                    .into_any_element()
            }
        };

        div()
            .id("modal-backdrop")
            .absolute()
            .inset_0()
            .flex()
            .items_center()
            .justify_center()
            .bg(rgba(0x00000088))
            .on_click(cx.listener(|this, _, _, cx| {
                this.modal = ModalKind::None;
                cx.notify();
            }))
            .child(
                div()
                    .id("modal-dialog")
                    .on_mouse_down(gpui::MouseButton::Left, |_, _, cx| {
                        cx.stop_propagation();
                    })
                    .child(body),
            )
            .into_any_element()
    }

    fn render_library_view(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let items = self.filtered_assets();
        let has_filters = self.similar_source_id.is_some()
            || !self.search_query.is_empty()
            || self.color_filter_hex.is_some()
            || self.format_filter != FormatFilter::All;

        let sort_label = match (self.sort_mode, fr) {
            (SortMode::Recent, true) => "Tri : Récents",
            (SortMode::Recent, false) => "Sort: Recent",
            (SortMode::Rating, true) => "Tri : Note",
            (SortMode::Rating, false) => "Sort: Rating",
            (SortMode::Size, true) => "Tri : Taille",
            (SortMode::Size, false) => "Sort: Size",
            (SortMode::Name, true) => "Tri : Nom",
            (SortMode::Name, false) => "Sort: Name",
            (SortMode::Color, true) => "Tri : Couleur",
            (SortMode::Color, false) => "Sort: Color",
        };

        let phrase = if fr {
            ROTATING_PHRASES_FR[self.phrase_idx % ROTATING_PHRASES_FR.len()]
        } else {
            ROTATING_PHRASES_EN[self.phrase_idx % ROTATING_PHRASES_EN.len()]
        };

        let mut layout_btns = div()
            .flex()
            .items_center()
            .p(px(2.0))
            .gap(px(2.0))
            .rounded_md()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p));
        for (i, (lay, icon)) in [
            (ViewLayout::Masonry, "icons/masonry.svg"),
            (ViewLayout::Grid, "icons/grid.svg"),
            (ViewLayout::Contact, "icons/contact.svg"),
            (ViewLayout::Timeline, "icons/timeline.svg"),
            (ViewLayout::Table, "icons/list.svg"),
        ]
        .iter()
        .enumerate()
        {
            let active = self.layout == *lay;
            let val = *lay;
            layout_btns = layout_btns.child(
                div()
                    .id(("lay", i))
                    .flex()
                    .items_center()
                    .justify_center()
                    .p(px(5.0))
                    .rounded_md()
                    .bg(if active {
                        rgba(with_alpha(p.accent, 0xFF))
                    } else {
                        rgba(0x00000000)
                    })
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.layout = val;
                        this.persist_settings();
                        cx.notify();
                    }))
                    .child(svg().path(*icon).size(px(13.0)).text_color(rgb(if active {
                        p.accent_fg
                    } else {
                        p.muted
                    }))),
            );
        }

        let content: AnyElement = if items.is_empty() {
            div()
                .flex()
                .flex_col()
                .items_center()
                .justify_center()
                .p(px(48.0))
                .gap(px(10.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(self.card_bg(p))
                .child(
                    div()
                        .text_base()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.fg))
                        .child(if fr {
                            "Aucun élément ne correspond"
                        } else {
                            "No matching items"
                        }),
                )
                .child(
                    div()
                        .id("empty-clear")
                        .px(px(12.0))
                        .py(px(6.0))
                        .rounded_md()
                        .bg(rgb(p.accent))
                        .text_xs()
                        .text_color(rgb(p.accent_fg))
                        .cursor_pointer()
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.clear_filters();
                            this.scope = ScopeFilter::All;
                            cx.notify();
                        }))
                        .child(if fr {
                            "Réinitialiser les filtres"
                        } else {
                            "Clear filters"
                        }),
                )
                .into_any_element()
        } else {
            match self.layout {
                ViewLayout::Table => self.render_table_view(&items, p, cx),
                ViewLayout::Timeline => self.render_timeline_view(&items, p, cx),
                ViewLayout::Masonry => {
                    let gap = self.masonry_style.gap();
                    let mut grid = div().flex().flex_wrap().items_start().gap(px(gap));
                    for (idx, asset) in items.iter().enumerate() {
                        grid = grid.child(self.render_card(asset, p, Some(idx), cx));
                    }
                    let mut wrap = div().flex().flex_col().gap(px(8.0)).child(
                        div()
                            .flex()
                            .flex_wrap()
                            .items_center()
                            .justify_between()
                            .gap(px(8.0))
                            .child(div().text_size(px(11.0)).text_color(rgb(p.muted)).child(
                                if fr {
                                    format!(
                                        "Masonry · {} — glissez une carte (ou plusieurs cochées) pour réorganiser",
                                        self.masonry_style.label(true)
                                    )
                                } else {
                                    format!(
                                        "Masonry · {} — drag a card (or checked group) to reorder",
                                        self.masonry_style.label(false)
                                    )
                                },
                            ))
                            .child(if !self.custom_order.is_empty() {
                                div()
                                    .id("reset-masonry-order")
                                    .px(px(8.0))
                                    .py(px(3.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .bg(self.card_bg(p))
                                    .text_size(px(10.5))
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.custom_order.clear();
                                        this.persist_settings();
                                        cx.notify();
                                    }))
                                    .child(if fr {
                                        "Réinitialiser l’ordre"
                                    } else {
                                        "Reset order"
                                    })
                                    .into_any_element()
                            } else {
                                div().into_any_element()
                            }),
                    );
                    wrap = wrap.child(grid);
                    wrap.into_any_element()
                }
                ViewLayout::Grid | ViewLayout::Contact => {
                    let gap = if self.layout == ViewLayout::Contact {
                        8.0
                    } else {
                        14.0
                    };
                    let mut grid = div().flex().flex_wrap().items_start().gap(px(gap));
                    for asset in &items {
                        grid = grid.child(self.render_card(asset, p, None, cx));
                    }
                    grid.into_any_element()
                }
            }
        };

        let mut main_scroll = div()
            .id("library-scroll")
            .flex()
            .flex_col()
            .flex_1()
            .min_w_0()
            .h_full()
            .overflow_y_scroll()
            .px(px(if self.viewport_w < 980.0 { 14.0 } else { 22.0 }))
            .py(px(16.0))
            .gap(px(12.0))
            .on_click(cx.listener(|this, _, _, cx| {
                this.selected_asset_id = None;
                this.selected_ids.clear();
                this.select_mode = false;
                this.last_selected_id = None;
                this.confirm_delete_id = None;
                cx.notify();
            }));

        if !self.analysis_report.is_empty() {
            let dup_cnt = self
                .analysis_report
                .iter()
                .filter(|r| r.is_duplicate)
                .count();
            let mut rows = div().flex().flex_wrap().gap(px(8.0));
            for (i, item) in self.analysis_report.iter().enumerate() {
                let target_id = item.asset_id.clone();
                rows =
                    rows.child(
                        div()
                            .id(("drop-rep", i))
                            .flex()
                            .flex_col()
                            .gap(px(2.0))
                            .w(px(220.0))
                            .px(px(10.0))
                            .py(px(7.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(if item.is_duplicate { p.warn } else { p.border }))
                            .bg(self.card_bg(p))
                            .cursor_pointer()
                            .on_click(cx.listener(move |this, _, _, cx| {
                                cx.stop_propagation();
                                this.selected_asset_id = Some(target_id.clone());
                                cx.notify();
                            }))
                            .child(
                                div()
                                    .text_size(px(11.5))
                                    .font_weight(FontWeight::MEDIUM)
                                    .text_color(rgb(p.fg))
                                    .child(item.name.clone()),
                            )
                            .child(div().text_size(px(10.0)).text_color(rgb(p.muted)).child(
                                format!(
                                    "{} · {} · #{}{}",
                                    item.summary,
                                    format_size(item.size_kb),
                                    item.sha256_prefix,
                                    if item.is_duplicate { " · DUP" } else { "" }
                                ),
                            )),
                    );
            }
            main_scroll = main_scroll.child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(8.0))
                    .p(px(12.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.accent))
                    .bg(self.card_bg(p))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .child(
                                div()
                                    .text_xs()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.fg))
                                    .child(if fr {
                                        format!(
                                            "Analyse terminée · {} fichier(s) · {} doublon(s)",
                                            self.analysis_report.len(),
                                            dup_cnt
                                        )
                                    } else {
                                        format!(
                                            "Analysis complete · {} file(s) · {} duplicate(s)",
                                            self.analysis_report.len(),
                                            dup_cnt
                                        )
                                    }),
                            )
                            .child(
                                div()
                                    .id("dismiss-drop-report")
                                    .px(px(6.0))
                                    .py(px(2.0))
                                    .rounded_md()
                                    .text_xs()
                                    .text_color(rgb(p.muted))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.analysis_report.clear();
                                        cx.notify();
                                    }))
                                    .child("✕"),
                            ),
                    )
                    .child(rows),
            );
        }

        if self.show_search_help {
            main_scroll = main_scroll.child(self.render_search_help(p, cx));
        }

        main_scroll = main_scroll
            .child(
                div()
                    .flex()
                    .flex_wrap()
                    .items_center()
                    .justify_between()
                    .gap(px(8.0))
                    .child(
                        div()
                            .id("phrase-cycle")
                            .flex()
                            .items_center()
                            .gap(px(4.0))
                            .text_xs()
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.phrase_idx = (this.phrase_idx + 1) % 4;
                                cx.notify();
                            }))
                            .child(div().text_color(rgb(p.muted)).child(if fr {
                                "Votre inspiration,"
                            } else {
                                "Your inspiration,"
                            }))
                            .child(
                                div()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.fg))
                                    .child(phrase),
                            ),
                    )
                    .child(div().text_xs().text_color(rgb(p.muted)).child(if fr {
                        "Local-first · Zéro-connaissance"
                    } else {
                        "Local-first · Zero-knowledge"
                    })),
            )
            .child(self.render_format_tabs(p, cx))
            .child(
                div()
                    .flex()
                    .flex_wrap()
                    .items_center()
                    .justify_between()
                    .gap(px(10.0))
                    .child(
                        div()
                            .flex()
                            .flex_wrap()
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
                            )))
                            .child(if has_filters {
                                div()
                                    .id("tb-clear")
                                    .text_xs()
                                    .text_color(rgb(p.accent))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.clear_filters();
                                        cx.notify();
                                    }))
                                    .child(if fr { "Effacer" } else { "Clear" })
                                    .into_any_element()
                            } else {
                                div().into_any_element()
                            })
                            .child(if !self.search_query.trim().is_empty() {
                                div()
                                    .id("tb-save-sf")
                                    .text_xs()
                                    .font_weight(FontWeight::MEDIUM)
                                    .text_color(rgb(p.accent))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        let q = this.search_query.trim().to_string();
                                        this.smart_folders.push(SmartFolderItem {
                                            name_fr: q.clone(),
                                            name_en: q.clone(),
                                            query: q,
                                        });
                                        this.set_toast(if this.is_fr {
                                            "Dossier intelligent enregistré."
                                        } else {
                                            "Smart Folder saved."
                                        });
                                        cx.notify();
                                    }))
                                    .child(if fr {
                                        "+ Dossier intelligent"
                                    } else {
                                        "+ Save Smart Folder"
                                    })
                                    .into_any_element()
                            } else {
                                div().into_any_element()
                            })
                            .child(
                                if self.scope == ScopeFilter::Duplicates && items.len() >= 2 {
                                    div()
                                        .id("tb-merge-dups")
                                        .px(px(8.0))
                                        .py(px(3.0))
                                        .rounded_md()
                                        .bg(rgb(p.selected_bg))
                                        .text_xs()
                                        .font_weight(FontWeight::MEDIUM)
                                        .text_color(rgb(p.accent))
                                        .cursor_pointer()
                                        .on_click(cx.listener(|this, _, _, cx| {
                                            this.push_undo();
                                            let mut seen = HashSet::new();
                                            this.assets.retain(|a| {
                                                a.trashed || seen.insert(a.sha256_tag.clone())
                                            });
                                            this.persist_library();
                                            this.set_toast(if this.is_fr {
                                                "Doublons fusionnés."
                                            } else {
                                                "Duplicates merged."
                                            });
                                            cx.notify();
                                        }))
                                        .child(if fr {
                                            "Fusionner doublons"
                                        } else {
                                            "Merge duplicates"
                                        })
                                        .into_any_element()
                                } else {
                                    div().into_any_element()
                                },
                            ),
                    )
                    .child(
                        div()
                            .flex()
                            .flex_wrap()
                            .items_center()
                            .gap(px(6.0))
                            .child(
                                div()
                                    .id("tb-select")
                                    .flex()
                                    .items_center()
                                    .gap(px(5.0))
                                    .px(px(9.0))
                                    .py(px(5.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(
                                        if self.select_mode || !self.selected_ids.is_empty() {
                                            p.accent
                                        } else {
                                            p.border
                                        },
                                    ))
                                    .bg(rgb(if self.select_mode || !self.selected_ids.is_empty() {
                                        p.selected_bg
                                    } else {
                                        p.card_bg
                                    }))
                                    .text_xs()
                                    .font_weight(FontWeight::MEDIUM)
                                    .text_color(rgb(
                                        if self.select_mode || !self.selected_ids.is_empty() {
                                            p.accent
                                        } else {
                                            p.fg
                                        },
                                    ))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.select_mode = !this.select_mode;
                                        if !this.select_mode {
                                            this.selected_ids.clear();
                                        }
                                        cx.notify();
                                    }))
                                    .child(svg().path("icons/check.svg").size(px(12.0)).text_color(
                                        rgb(if self.select_mode || !self.selected_ids.is_empty() {
                                            p.accent
                                        } else {
                                            p.muted
                                        }),
                                    ))
                                    .child(if !self.selected_ids.is_empty() {
                                        self.selected_ids.len().to_string()
                                    } else if fr {
                                        "Sélection".to_string()
                                    } else {
                                        "Select".to_string()
                                    }),
                            )
                            .child(
                                div()
                                    .id("tb-color")
                                    .flex()
                                    .items_center()
                                    .gap(px(5.0))
                                    .px(px(9.0))
                                    .py(px(5.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(
                                        if self.show_color_bar || self.color_filter_hex.is_some() {
                                            p.accent
                                        } else {
                                            p.border
                                        },
                                    ))
                                    .bg(rgb(
                                        if self.show_color_bar || self.color_filter_hex.is_some() {
                                            p.selected_bg
                                        } else {
                                            p.card_bg
                                        },
                                    ))
                                    .text_xs()
                                    .font_weight(FontWeight::MEDIUM)
                                    .text_color(rgb(
                                        if self.show_color_bar || self.color_filter_hex.is_some() {
                                            p.accent
                                        } else {
                                            p.fg
                                        },
                                    ))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.show_color_bar = !this.show_color_bar;
                                        cx.notify();
                                    }))
                                    .child(
                                        svg().path("icons/palette.svg").size(px(12.0)).text_color(
                                            rgb(
                                                if self.show_color_bar
                                                    || self.color_filter_hex.is_some()
                                                {
                                                    p.accent
                                                } else {
                                                    p.muted
                                                },
                                            ),
                                        ),
                                    )
                                    .child(match self.color_filter_hex {
                                        Some(h) => format!("#{h:06X}"),
                                        None if fr => "Couleur".to_string(),
                                        None => "Color".to_string(),
                                    }),
                            )
                            .child(
                                div()
                                    .id("sort-cycle")
                                    .px(px(9.0))
                                    .py(px(5.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(p.border))
                                    .bg(self.card_bg(p))
                                    .text_xs()
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.sort_mode = match this.sort_mode {
                                            SortMode::Recent => SortMode::Rating,
                                            SortMode::Rating => SortMode::Size,
                                            SortMode::Size => SortMode::Name,
                                            SortMode::Name => SortMode::Color,
                                            SortMode::Color => SortMode::Recent,
                                        };
                                        this.persist_settings();
                                        cx.notify();
                                    }))
                                    .child(sort_label),
                            )
                            .child(layout_btns)
                            .child(
                                div()
                                    .id("tb-display")
                                    .flex()
                                    .items_center()
                                    .gap(px(5.0))
                                    .px(px(9.0))
                                    .py(px(5.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(if self.show_display_popover {
                                        p.accent
                                    } else {
                                        p.border
                                    }))
                                    .bg(rgb(if self.show_display_popover {
                                        p.selected_bg
                                    } else {
                                        p.card_bg
                                    }))
                                    .text_xs()
                                    .font_weight(FontWeight::MEDIUM)
                                    .text_color(rgb(if self.show_display_popover {
                                        p.accent
                                    } else {
                                        p.fg
                                    }))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.show_display_popover = !this.show_display_popover;
                                        cx.notify();
                                    }))
                                    .child(
                                        svg().path("icons/sliders.svg").size(px(12.0)).text_color(
                                            rgb(if self.show_display_popover {
                                                p.accent
                                            } else {
                                                p.muted
                                            }),
                                        ),
                                    )
                                    .child(if fr { "Affichage" } else { "Display" }),
                            ),
                    ),
            );

        if self.show_color_bar {
            main_scroll = main_scroll.child(self.render_color_filter_bar(p, cx));
        }
        if self.show_display_popover {
            main_scroll = main_scroll.child(self.render_display_popover(p, cx));
        }
        if let Some(msg) = &self.toast {
            main_scroll = main_scroll.child(
                div()
                    .flex()
                    .items_center()
                    .justify_between()
                    .px(px(12.0))
                    .py(px(6.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(p.accent))
                    .bg(rgb(p.selected_bg))
                    .text_xs()
                    .text_color(rgb(p.accent))
                    .child(msg.clone())
                    .child(
                        div()
                            .id("dismiss-toast")
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.toast = None;
                                cx.notify();
                            }))
                            .child("×"),
                    ),
            );
        }

        main_scroll = main_scroll
            .child(self.render_batch_bar(p, cx))
            .child(content);

        let right_panel: AnyElement = if self.show_theme_drawer {
            self.render_theme_drawer(p, cx)
        } else if self.selected_asset_id.is_some() {
            self.render_inspector(p, cx)
        } else {
            div().into_any_element()
        };

        div()
            .flex()
            .flex_col()
            .flex_1()
            .min_w_0()
            .h_full()
            .child(self.render_top_bar(p, cx))
            .child(
                div()
                    .flex()
                    .flex_row()
                    .flex_1()
                    .min_h_0()
                    .overflow_hidden()
                    .child(main_scroll)
                    .child(right_panel),
            )
            .into_any_element()
    }

    fn render_stats_view(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let active: Vec<&LibraryAsset> = self.assets.iter().filter(|a| !a.trashed).collect();
        let trashed_cnt = self.assets.iter().filter(|a| a.trashed).count();
        let total_kb: u64 = active.iter().map(|a| a.size_kb).sum();
        let total_dur: f32 = active.iter().filter_map(|a| a.duration_sec).sum();
        let rated: Vec<u8> = active
            .iter()
            .filter(|a| a.rating > 0)
            .map(|a| a.rating)
            .collect();
        let avg_rating = if rated.is_empty() {
            0.0
        } else {
            rated.iter().map(|r| *r as f32).sum::<f32>() / rated.len() as f32
        };
        let dup_cnt = self.duplicate_count();
        let unsorted_cnt = active.iter().filter(|a| a.folder_idx.is_none()).count();
        let avail_w = (self.viewport_w - self.sidebar_width() - 56.0).max(280.0);
        let two_col = avail_w >= 760.0;
        let half_w = if two_col {
            (avail_w - 16.0) * 0.5
        } else {
            avail_w
        };
        let kpi_cols = if avail_w >= 960.0 {
            6.0
        } else if avail_w >= 620.0 {
            3.0
        } else {
            2.0
        };
        let kpi_w = ((avail_w - 12.0 * (kpi_cols - 1.0)) / kpi_cols).max(120.0);

        let kpis: Vec<(&str, String, Option<ScopeFilter>, u32)> = vec![
            (
                if fr { "Actifs" } else { "Active" },
                active.len().to_string(),
                Some(ScopeFilter::All),
                p.accent,
            ),
            (
                if fr { "Volume total" } else { "Total size" },
                format_size(total_kb),
                None,
                0x2B4257,
            ),
            (
                if fr {
                    "Durée média"
                } else {
                    "Media duration"
                },
                format_total_duration(total_dur),
                None,
                0x7C5C8A,
            ),
            (
                if fr { "Note moyenne" } else { "Avg rating" },
                format!("{avg_rating:.1} ★"),
                None,
                0xC49552,
            ),
            (
                if fr { "Doublons" } else { "Duplicates" },
                dup_cnt.to_string(),
                Some(ScopeFilter::Duplicates),
                if dup_cnt > 0 { 0xB35D4B } else { p.muted },
            ),
            (
                if fr { "Non triés" } else { "Unsorted" },
                unsorted_cnt.to_string(),
                Some(ScopeFilter::Unsorted),
                0x5B6B68,
            ),
        ];
        let mut kpi_row = div().flex().flex_wrap().gap(px(12.0));
        for (i, (lbl, val, target_scope, dot_col)) in kpis.into_iter().enumerate() {
            let mut card = div()
                .id(("stat-kpi", i))
                .flex()
                .flex_col()
                .w(px(kpi_w))
                .p(px(14.0))
                .gap(px(5.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(self.card_bg(p))
                .child(
                    div()
                        .flex()
                        .items_center()
                        .gap(px(6.0))
                        .child(div().w(px(7.0)).h(px(7.0)).rounded_full().bg(rgb(dot_col)))
                        .child(div().text_xs().text_color(rgb(p.muted)).child(lbl)),
                )
                .child(
                    div()
                        .text_xl()
                        .font_weight(FontWeight::BOLD)
                        .text_color(rgb(p.fg))
                        .child(val),
                );
            if let Some(sc) = target_scope {
                card = card
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.nav = NavSection::Library;
                        this.scope = sc;
                        cx.notify();
                    }));
            }
            kpi_row = kpi_row.child(card);
        }

        // Stacked proportional colored Storage by Format bar + legend
        let kinds = [
            AssetKind::Image,
            AssetKind::Raw,
            AssetKind::Audio,
            AssetKind::Video,
            AssetKind::Model3d,
            AssetKind::Font,
            AssetKind::Spreadsheet,
            AssetKind::Pdf,
            AssetKind::Markdown,
            AssetKind::Ebook,
            AssetKind::Web,
        ];
        let safe_total_kb = total_kb.max(1) as f32;
        let bar_track_w = (avail_w - 36.0).max(160.0);
        let mut stacked = div()
            .flex()
            .w_full()
            .h(px(18.0))
            .rounded_md()
            .overflow_hidden()
            .bg(rgb(p.surface_alt));
        let mut kind_legend = div().flex().flex_wrap().gap(px(10.0));
        for (idx, k) in kinds.iter().enumerate() {
            let k_items: Vec<&&LibraryAsset> = active.iter().filter(|a| a.kind == *k).collect();
            let cnt = k_items.len();
            if cnt == 0 {
                continue;
            }
            let kb: u64 = k_items.iter().map(|a| a.size_kb).sum();
            let pct = (kb as f32 / safe_total_kb) * 100.0;
            let seg_w = (bar_track_w * (kb as f32 / safe_total_kb)).max(5.0);
            let col = k.badge_color();
            stacked = stacked.child(div().h_full().w(px(seg_w)).bg(rgb(col)));
            kind_legend = kind_legend.child(
                div()
                    .id(("stat-kind", idx))
                    .flex()
                    .items_center()
                    .gap(px(6.0))
                    .px(px(8.0))
                    .py(px(4.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.surface_alt))
                    .text_xs()
                    .child(div().w(px(9.0)).h(px(9.0)).rounded_full().bg(rgb(col)))
                    .child(
                        div()
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(rgb(p.fg))
                            .child(k.label_full(fr)),
                    )
                    .child(
                        div()
                            .text_color(rgb(p.muted))
                            .child(format!("{} · {pct:.0}% · {cnt}", format_size(kb))),
                    ),
            );
        }
        let storage_card = div()
            .flex()
            .flex_col()
            .w_full()
            .p(px(18.0))
            .gap(px(12.0))
            .rounded_xl()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .text_sm()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(rgb(p.fg))
                    .child(if fr {
                        "Stockage par format"
                    } else {
                        "Storage by format"
                    }),
            )
            .child(stacked)
            .child(kind_legend);

        // Top file extensions
        let mut ext_map: HashMap<String, (usize, u64)> = HashMap::new();
        for a in &active {
            let e = ext_map.entry(a.ext.to_ascii_uppercase()).or_insert((0, 0));
            e.0 += 1;
            e.1 += a.size_kb;
        }
        let mut ext_list: Vec<(String, usize, u64)> =
            ext_map.into_iter().map(|(k, (c, kb))| (k, c, kb)).collect();
        ext_list.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| b.2.cmp(&a.2)));
        let max_ext = ext_list.first().map(|e| e.1).unwrap_or(1).max(1) as f32;
        let ext_colors = [
            0x2B5F56, 0x4B7B70, 0x7C5C8A, 0x2B4257, 0x8E6D4B, 0xB35D4B, 0x3D7A5E, 0x4C7A8A,
        ];
        let mut ext_card = div()
            .flex()
            .flex_col()
            .w(px(half_w))
            .p(px(16.0))
            .gap(px(8.0))
            .rounded_xl()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .text_sm()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(rgb(p.fg))
                    .child(if fr {
                        "Extensions principales"
                    } else {
                        "Top file extensions"
                    }),
            );
        for (i, (ext, cnt, kb)) in ext_list.iter().take(7).enumerate() {
            let bw = ((*cnt as f32 / max_ext) * (half_w - 170.0).max(60.0)).max(10.0);
            ext_card = ext_card.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(8.0))
                    .text_xs()
                    .child(
                        div()
                            .w(px(46.0))
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(rgb(p.fg))
                            .child(format!(".{ext}")),
                    )
                    .child(
                        div()
                            .h(px(10.0))
                            .w(px(bw))
                            .rounded_md()
                            .bg(rgb(ext_colors[i % ext_colors.len()])),
                    )
                    .child(
                        div()
                            .text_color(rgb(p.muted))
                            .child(format!("{cnt} · {}", format_size(*kb))),
                    ),
            );
        }

        // By folder (clickable)
        let mut folder_card = div()
            .flex()
            .flex_col()
            .w(px(half_w))
            .p(px(16.0))
            .gap(px(8.0))
            .rounded_xl()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .text_sm()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(rgb(p.fg))
                    .child(if fr { "Par dossier" } else { "By folder" }),
            );
        let max_f = self
            .folders
            .iter()
            .enumerate()
            .map(|(i, _)| active.iter().filter(|a| a.folder_idx == Some(i)).count())
            .max()
            .unwrap_or(1)
            .max(1) as f32;
        for (i, f) in self.folders.iter().enumerate() {
            let f_items: Vec<&&LibraryAsset> =
                active.iter().filter(|a| a.folder_idx == Some(i)).collect();
            let cnt = f_items.len();
            let kb: u64 = f_items.iter().map(|a| a.size_kb).sum();
            let bw = ((cnt as f32 / max_f) * (half_w - 220.0).max(40.0)).max(8.0);
            folder_card = folder_card.child(
                div()
                    .id(("stat-fold", i))
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(8.0))
                    .px(px(6.0))
                    .py(px(3.0))
                    .rounded_md()
                    .cursor_pointer()
                    .text_xs()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.nav = NavSection::Library;
                        this.scope = ScopeFilter::Folder(i);
                        cx.notify();
                    }))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(8.0))
                            .child(div().w(px(120.0)).text_color(rgb(p.fg)).child(if fr {
                                f.name_fr.clone()
                            } else {
                                f.name_en.clone()
                            }))
                            .child(div().h(px(10.0)).w(px(bw)).rounded_md().bg(rgb(p.accent))),
                    )
                    .child(
                        div()
                            .text_color(rgb(p.muted))
                            .child(format!("{cnt} · {}", format_size(kb))),
                    ),
            );
        }

        // Rating distribution
        let mut rating_card = div()
            .flex()
            .flex_col()
            .w(px(half_w))
            .p(px(16.0))
            .gap(px(8.0))
            .rounded_xl()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .text_sm()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(rgb(p.fg))
                    .child(if fr {
                        "Répartition des notes"
                    } else {
                        "Rating distribution"
                    }),
            );
        let max_r = (0u8..=5)
            .map(|r| active.iter().filter(|a| a.rating == r).count())
            .max()
            .unwrap_or(1)
            .max(1) as f32;
        for (r, col) in [
            (5u8, 0x2B5F56),
            (4, 0x4B7B70),
            (3, 0xC49552),
            (2, 0xB35D4B),
            (1, 0x8E6D4B),
            (0, 0x6F6E6A),
        ] {
            let cnt = active.iter().filter(|a| a.rating == r).count();
            let bw = ((cnt as f32 / max_r) * (half_w - 160.0).max(50.0)).max(6.0);
            let lbl = if r == 0 {
                if fr { "Sans note" } else { "Unrated" }.to_string()
            } else {
                format!("{r} ★")
            };
            rating_card = rating_card.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(8.0))
                    .text_xs()
                    .child(div().w(px(64.0)).text_color(rgb(p.muted)).child(lbl))
                    .child(div().h(px(10.0)).w(px(bw)).rounded_md().bg(rgb(col)))
                    .child(div().text_color(rgb(p.fg)).child(cnt.to_string())),
            );
        }

        // Size tiers + Trash button
        let tiers: [(&str, usize, u32); 4] = [
            (
                "< 500 KB",
                active.iter().filter(|a| a.size_kb < 500).count(),
                0x6CB3A4,
            ),
            (
                "500 KB – 5 MB",
                active
                    .iter()
                    .filter(|a| (500..5000).contains(&a.size_kb))
                    .count(),
                0x2B5F56,
            ),
            (
                "5 – 25 MB",
                active
                    .iter()
                    .filter(|a| (5000..25000).contains(&a.size_kb))
                    .count(),
                0x2B4257,
            ),
            (
                "> 25 MB",
                active.iter().filter(|a| a.size_kb >= 25000).count(),
                0x8E6D4B,
            ),
        ];
        let max_t = tiers.iter().map(|t| t.1).max().unwrap_or(1).max(1) as f32;
        let mut tier_card = div()
            .flex()
            .flex_col()
            .w(px(half_w))
            .p(px(16.0))
            .gap(px(8.0))
            .rounded_xl()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .flex()
                    .items_center()
                    .justify_between()
                    .child(
                        div()
                            .text_sm()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.fg))
                            .child(if fr {
                                "Tailles de fichiers"
                            } else {
                                "Size tiers"
                            }),
                    )
                    .child(
                        div()
                            .id("stat-trash-btn")
                            .px(px(8.0))
                            .py(px(3.0))
                            .rounded_md()
                            .border_1()
                            .border_color(rgb(p.border))
                            .text_size(px(10.5))
                            .text_color(rgb(p.muted))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.nav = NavSection::Library;
                                this.scope = ScopeFilter::Trash;
                                cx.notify();
                            }))
                            .child(if fr {
                                format!("Corbeille : {trashed_cnt}")
                            } else {
                                format!("Trash: {trashed_cnt}")
                            }),
                    ),
            );
        for (lbl, cnt, col) in tiers {
            let bw = ((cnt as f32 / max_t) * (half_w - 170.0).max(50.0)).max(6.0);
            tier_card = tier_card.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(8.0))
                    .text_xs()
                    .child(div().w(px(90.0)).text_color(rgb(p.muted)).child(lbl))
                    .child(div().h(px(10.0)).w(px(bw)).rounded_md().bg(rgb(col)))
                    .child(div().text_color(rgb(p.fg)).child(cnt.to_string())),
            );
        }

        // Metadata coverage (6 sub-cards)
        let n_act = active.len().max(1) as f32;
        let cov_items = [
            (
                if fr { "Tagués" } else { "Tagged" },
                active.iter().filter(|a| !a.tags.is_empty()).count(),
                0x2B5F56,
            ),
            (
                if fr { "Notés" } else { "Rated" },
                active.iter().filter(|a| a.rating > 0).count(),
                0xC49552,
            ),
            (
                if fr { "Avec notes" } else { "With notes" },
                active.iter().filter(|a| !a.notes.is_empty()).count(),
                0x4C7A8A,
            ),
            (
                if fr { "Palette" } else { "Color palette" },
                active.iter().filter(|a| !a.palette.is_empty()).count(),
                0x8E6D4B,
            ),
            (
                "EXIF / Specs",
                active
                    .iter()
                    .filter(|a| a.exif.is_some() || a.dimensions.is_some())
                    .count(),
                0x4B7B70,
            ),
            (
                if fr { "Classés" } else { "In folders" },
                active.iter().filter(|a| a.folder_idx.is_some()).count(),
                0x7C5C8A,
            ),
        ];
        let mut cov_grid = div().flex().flex_wrap().gap(px(10.0));
        let cov_sub_w = ((avail_w - 36.0 - 50.0) / 6.0).max(115.0);
        for (lbl, cnt, col) in cov_items {
            let pct = ((cnt as f32 / n_act) * 100.0).round() as u32;
            cov_grid = cov_grid.child(
                div()
                    .flex()
                    .flex_col()
                    .w(px(cov_sub_w))
                    .p(px(10.0))
                    .gap(px(6.0))
                    .rounded_lg()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.surface_alt))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .text_xs()
                            .child(div().text_color(rgb(p.muted)).child(lbl))
                            .child(
                                div()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(p.fg))
                                    .child(format!("{pct}%")),
                            ),
                    )
                    .child(
                        div()
                            .w_full()
                            .h(px(6.0))
                            .rounded_md()
                            .bg(rgb(p.border))
                            .child(
                                div()
                                    .h_full()
                                    .w(px(((cov_sub_w - 20.0) * (cnt as f32 / n_act)).max(4.0)))
                                    .rounded_md()
                                    .bg(rgb(col)),
                            ),
                    ),
            );
        }
        let cov_card = div()
            .flex()
            .flex_col()
            .w_full()
            .p(px(18.0))
            .gap(px(12.0))
            .rounded_xl()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .text_sm()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(rgb(p.fg))
                    .child(if fr {
                        "Couverture des métadonnées"
                    } else {
                        "Metadata coverage"
                    }),
            )
            .child(cov_grid);

        // Dominant visual colors (STRICTLY excluding Audio/Video)
        let mut color_map: HashMap<u32, usize> = HashMap::new();
        for a in &active {
            if !a.kind.supports_palette() {
                continue;
            }
            for (hex, _cov) in a.palette.iter().take(4) {
                *color_map.entry(*hex).or_insert(0) += 1;
            }
        }
        let mut dom_colors: Vec<(u32, usize)> = color_map.into_iter().collect();
        dom_colors.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
        let mut swatch_row = div().flex().flex_wrap().items_center().gap(px(10.0));
        for (i, (hex, cnt)) in dom_colors.iter().take(8).enumerate() {
            let target = *hex;
            let is_hov = self.hovered_stat_hex == Some(target);
            swatch_row = swatch_row.child(
                div()
                    .id(("stat-col", i))
                    .flex()
                    .items_center()
                    .gap(px(6.0))
                    .px(px(8.0))
                    .py(px(5.0))
                    .rounded_lg()
                    .border_1()
                    .border_color(rgb(if is_hov { p.accent } else { p.border }))
                    .bg(rgb(p.surface_alt))
                    .cursor_pointer()
                    .on_hover(cx.listener(move |this, hov: &bool, _, cx| {
                        if *hov {
                            this.hovered_stat_hex = Some(target);
                        } else if this.hovered_stat_hex == Some(target) {
                            this.hovered_stat_hex = None;
                        }
                        cx.notify();
                    }))
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.color_filter_hex = Some(target);
                        this.show_color_bar = true;
                        this.nav = NavSection::Library;
                        cx.notify();
                    }))
                    .child(div().w(px(18.0)).h(px(18.0)).rounded_full().bg(rgb(target)))
                    .child(
                        div()
                            .text_size(px(10.5))
                            .text_color(rgb(p.fg))
                            .child(format!("#{target:06X} ({cnt})")),
                    ),
            );
        }
        let media_card = div()
            .flex()
            .flex_col()
            .w_full()
            .p(px(18.0))
            .gap(px(12.0))
            .rounded_xl()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .flex()
                    .flex_wrap()
                    .items_center()
                    .justify_between()
                    .gap(px(8.0))
                    .child(
                        div()
                            .text_sm()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.fg))
                            .child(if fr {
                                "Couleurs visuelles dominantes"
                            } else {
                                "Dominant visual colors"
                            }),
                    )
                    .child(div().text_xs().text_color(rgb(p.muted)).child(
                        if let Some(hx) = self.hovered_stat_hex {
                            format!("#{hx:06X}")
                        } else if fr {
                            "Hors audio & vidéo".to_string()
                        } else {
                            "Excludes audio & video".to_string()
                        },
                    )),
            )
            .child(swatch_row);

        // Most used tags (clickable -> tag:<tag>)
        let mut tag_map: HashMap<String, usize> = HashMap::new();
        for a in &active {
            for t in &a.tags {
                *tag_map.entry(t.clone()).or_insert(0) += 1;
            }
        }
        let mut tags_sorted: Vec<(String, usize)> = tag_map.into_iter().collect();
        tags_sorted.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
        let mut tags_wrap = div().flex().flex_wrap().gap(px(8.0));
        for (i, (tg, cnt)) in tags_sorted.iter().take(10).enumerate() {
            let q = format!("tag:{tg}");
            tags_wrap = tags_wrap.child(
                div()
                    .id(("stat-tag", i))
                    .flex()
                    .items_center()
                    .gap(px(5.0))
                    .px(px(10.0))
                    .py(px(5.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.surface_alt))
                    .text_xs()
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.search_query = q.clone();
                        this.nav = NavSection::Library;
                        this.scope = ScopeFilter::All;
                        cx.notify();
                    }))
                    .child(
                        div()
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(rgb(p.fg))
                            .child(format!("#{tg}")),
                    )
                    .child(div().text_color(rgb(p.accent)).child(cnt.to_string())),
            );
        }
        let tags_card = div()
            .flex()
            .flex_col()
            .w_full()
            .p(px(18.0))
            .gap(px(10.0))
            .rounded_xl()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .text_sm()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(rgb(p.fg))
                    .child(if fr {
                        "Tags les plus utilisés"
                    } else {
                        "Most used tags"
                    }),
            )
            .child(tags_wrap);

        // Largest files (top 6 clickable)
        let mut by_size = active.clone();
        by_size.sort_by_key(|a| std::cmp::Reverse(a.size_kb));
        let mut largest_card = div()
            .flex()
            .flex_col()
            .w(px(half_w))
            .p(px(16.0))
            .gap(px(7.0))
            .rounded_xl()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .text_sm()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(rgb(p.fg))
                    .child(if fr {
                        "Fichiers les plus lourds"
                    } else {
                        "Largest files"
                    }),
            );
        for (i, a) in by_size.iter().take(6).enumerate() {
            let aid = a.id.clone();
            largest_card = largest_card.child(
                div()
                    .id(("stat-big", i))
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(8.0))
                    .px(px(8.0))
                    .py(px(5.0))
                    .rounded_md()
                    .bg(rgb(p.surface_alt))
                    .cursor_pointer()
                    .text_xs()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.selected_asset_id = Some(aid.clone());
                        this.nav = NavSection::Library;
                        cx.notify();
                    }))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(7.0))
                            .min_w_0()
                            .flex_1()
                            .child(
                                div()
                                    .w(px(8.0))
                                    .h(px(8.0))
                                    .rounded_full()
                                    .flex_shrink_0()
                                    .bg(rgb(a.kind.badge_color())),
                            )
                            .child(div().text_color(rgb(p.fg)).child(a.name.clone())),
                    )
                    .child(
                        div()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.muted))
                            .child(format_size(a.size_kb)),
                    ),
            );
        }

        // Recently accessed (top 6 clickable)
        let mut by_recent = active.clone();
        by_recent.sort_by_key(|a| a.age_days);
        let mut recent_card = div()
            .flex()
            .flex_col()
            .w(px(half_w))
            .p(px(16.0))
            .gap(px(7.0))
            .rounded_xl()
            .border_1()
            .border_color(rgb(p.border))
            .bg(self.card_bg(p))
            .child(
                div()
                    .text_sm()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(rgb(p.fg))
                    .child(if fr {
                        "Récemment consultés"
                    } else {
                        "Recently accessed"
                    }),
            );
        for (i, a) in by_recent.iter().take(6).enumerate() {
            let aid = a.id.clone();
            let age_lbl = if a.age_days == 0 {
                if fr { "Aujourd’hui" } else { "Today" }.to_string()
            } else if fr {
                format!("Il y a {} j", a.age_days)
            } else {
                format!("{}d ago", a.age_days)
            };
            recent_card = recent_card.child(
                div()
                    .id(("stat-rec", i))
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(8.0))
                    .px(px(8.0))
                    .py(px(5.0))
                    .rounded_md()
                    .bg(rgb(p.surface_alt))
                    .cursor_pointer()
                    .text_xs()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.selected_asset_id = Some(aid.clone());
                        this.nav = NavSection::Library;
                        cx.notify();
                    }))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(7.0))
                            .min_w_0()
                            .flex_1()
                            .child(
                                div()
                                    .w(px(8.0))
                                    .h(px(8.0))
                                    .rounded_full()
                                    .flex_shrink_0()
                                    .bg(rgb(a.kind.badge_color())),
                            )
                            .child(div().text_color(rgb(p.fg)).child(a.name.clone())),
                    )
                    .child(div().text_color(rgb(p.muted)).child(age_lbl)),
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
            .p(px(if self.viewport_w < 980.0 { 16.0 } else { 26.0 }))
            .gap(px(16.0))
            .child(
                div()
                    .text_2xl()
                    .font_weight(FontWeight::BOLD)
                    .text_color(rgb(p.fg))
                    .child(if fr { "Statistiques" } else { "Statistics" }),
            )
            .child(kpi_row)
            .child(storage_card)
            .child(
                div()
                    .flex()
                    .flex_wrap()
                    .gap(px(16.0))
                    .child(ext_card)
                    .child(folder_card),
            )
            .child(
                div()
                    .flex()
                    .flex_wrap()
                    .gap(px(16.0))
                    .child(rating_card)
                    .child(tier_card),
            )
            .child(cov_card)
            .child(media_card)
            .child(tags_card)
            .child(
                div()
                    .flex()
                    .flex_wrap()
                    .gap(px(16.0))
                    .child(largest_card)
                    .child(recent_card),
            )
            .into_any_element()
    }

    fn render_help_view(&self, p: &Palette) -> AnyElement {
        let fr = self.is_fr;
        let sections: &[(&str, &str)] = if fr {
            &[
                (
                    "Bibliothèque & Sélection",
                    "Parcourez les 15 médias avec 5 modes (Mosaïque, Grille, Planche, Chronologie, Liste), 13 filtres de format, la barre Couleur (avec seuil de couverture), le mode Sélection + barre d’actions par lot (tag, note, renommage 4 modes, pile, comparaison, annulation).",
                ),
                (
                    "Audio, Vidéo & 3D interactifs",
                    "Cliquez Lecture sur la carte audio ou dans l’Inspecteur pour lancer l’audio ambiant natif Windows (winmm), le spectre animé (Mix/FFT/Onde), boucle, vitesse, volume et recherche temporelle. La vidéo 4K anime le timelapse avec barre de progression, et le modèle 3D propose PBR / Clay / Normales.",
                ),
                (
                    "Palette & Inspecteur",
                    "Les cartes non-audio/vidéo affichent la barre de couleurs proportionnelle (3 px). L’Inspecteur montre l’empilement de pastilles circulaires cliquables (filtre par couleur). Audio et vidéo affichent un tableau technique complet sans palette.",
                ),
                (
                    "60 Thèmes & Coffre PQ",
                    "Le bouton Thèmes ouvre 60 thèmes répartis en 6 familles (dont 20 thèmes Abstraits), modes clair/sombre, réglages plasma lissés Oklab et préréglages de transparence. Réglages → Coffre exécute l’auto-test Argon2id + X25519 + ML-KEM-1024 + AES-256-GCM + SQLCipher.",
                ),
            ]
        } else {
            &[
                (
                    "Library & Selection",
                    "Browse all 15 bundled assets across 5 layouts (Masonry, Grid, Contact, Timeline, Table), 13 format tabs, the Color filter bar with coverage threshold, and Select mode with batch actions (tag, rate, 4-mode rename, stack, compare, undo).",
                ),
                (
                    "Interactive Audio, Video & 3D",
                    "Click Play on audio cards or in the Inspector for real native Windows ambient audio (winmm), live animated spectrum (Mix/FFT/Waveform), loop, speed, volume, and seek. Video animates the 4K timelapse frame, and 3D supports Material/Clay/Normals shaders.",
                ),
                (
                    "Palette & Inspector",
                    "Non-audio/video thumbnails show a 3px proportional bottom color bar. The Inspector displays overlapping circular swatches that filter the library on click. Audio and video show full technical specifications instead of a palette.",
                ),
                (
                    "60 Themes & PQ Vault",
                    "Click Themes to pick from 60 themes across 6 families (including 20 Abstract themes), dark/light mode, smooth Oklab plasma gradients, and transparency presets. Open Settings → Vault to run the live Argon2id + X25519 + ML-KEM-1024 + AES-256-GCM + SQLCipher self-test.",
                ),
            ]
        };

        let mut col = div().flex().flex_col().gap(px(12.0));
        for (title, body) in sections {
            col = col.child(
                div()
                    .flex()
                    .flex_col()
                    .p(px(18.0))
                    .gap(px(6.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(self.card_bg(p))
                    .child(
                        div()
                            .text_base()
                            .font_weight(FontWeight::SEMIBOLD)
                            .text_color(rgb(p.fg))
                            .child(*title),
                    )
                    .child(div().text_sm().text_color(rgb(p.muted)).child(*body)),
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
                    .text_2xl()
                    .font_weight(FontWeight::BOLD)
                    .text_color(rgb(p.fg))
                    .child(if fr { "Aide & Guide" } else { "Help & Guide" }),
            )
            .child(col)
            .into_any_element()
    }

    fn render_settings_view(&self, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let fr = self.is_fr;
        let tabs: &[(SettingsTab, &str, &str)] = &[
            (SettingsTab::General, "Général", "General"),
            (SettingsTab::AiMcp, "IA & MCP", "AI & MCP"),
            (SettingsTab::Plugins, "Plug-ins", "Plug-ins"),
            (SettingsTab::Vault, "Coffre", "Vault"),
            (SettingsTab::Build, "Build", "Build"),
        ];
        let mut tab_bar = div().flex().flex_wrap().gap(px(6.0));
        for (i, (tab, fr_l, en_l)) in tabs.iter().enumerate() {
            let active = self.settings_tab == *tab;
            let val = *tab;
            tab_bar = tab_bar.child(
                div()
                    .id(("stab", i))
                    .px(px(12.0))
                    .py(px(6.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.card_bg }))
                    .border_1()
                    .border_color(rgb(if active { p.accent } else { p.border }))
                    .text_xs()
                    .font_weight(FontWeight::MEDIUM)
                    .text_color(rgb(if active { p.accent_fg } else { p.fg }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.settings_tab = val;
                        this.persist_settings();
                        cx.notify();
                    }))
                    .child(if fr { *fr_l } else { *en_l }),
            );
        }

        let body: AnyElement = match self.settings_tab {
            SettingsTab::General => {
                let mut fam_row = div().flex().flex_wrap().gap(px(4.0));
                for (i, fam) in ThemeFamily::ALL.iter().enumerate() {
                    let active = self.theme_family == *fam;
                    let val = *fam;
                    fam_row = fam_row.child(
                        div()
                            .id(("sfam", i))
                            .px(px(8.0))
                            .py(px(3.0))
                            .rounded_md()
                            .bg(rgb(if active { p.accent } else { p.surface_alt }))
                            .text_size(px(10.5))
                            .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                            .cursor_pointer()
                            .on_click(cx.listener(move |this, _, _, cx| {
                                this.theme_family = val;
                                this.persist_settings();
                                cx.notify();
                            }))
                            .child(fam.label(fr)),
                    );
                }

                let mut theme_grid = div().flex().flex_wrap().gap(px(8.0));
                for (i, th) in COLOR_THEMES
                    .iter()
                    .filter(|t| {
                        self.theme_family == ThemeFamily::All || t.family == self.theme_family
                    })
                    .enumerate()
                {
                    let active = self.theme_id == th.id;
                    let acc = if self.dark_mode {
                        th.dark_accent
                    } else {
                        th.light_accent
                    };
                    let [c1, c2, c3, c4] = if self.dark_mode {
                        th.plasma_dark
                    } else {
                        th.plasma_light
                    };
                    let tid = th.id;
                    theme_grid = theme_grid.child(
                        div()
                            .id(("stheme-card", i))
                            .flex()
                            .flex_col()
                            .w(px(124.0))
                            .rounded_lg()
                            .border_1()
                            .border_color(rgb(if active { p.accent } else { p.border }))
                            .bg(self.card_bg(p))
                            .overflow_hidden()
                            .cursor_pointer()
                            .on_click(cx.listener(move |this, _, _, cx| {
                                this.theme_id = tid;
                                this.persist_settings();
                                cx.notify();
                            }))
                            .child(
                                div()
                                    .relative()
                                    .w_full()
                                    .h(px(34.0))
                                    .overflow_hidden()
                                    .bg(linear_gradient(
                                        130.0,
                                        linear_color_stop(rgba(with_alpha(c4, 0xFF)), 0.0),
                                        linear_color_stop(rgba(with_alpha(c2, 0xFF)), 1.0),
                                    )
                                    .color_space(ColorSpace::Oklab))
                                    .child(
                                        div().absolute().inset_0().bg(linear_gradient(
                                            40.0,
                                            linear_color_stop(rgba(with_alpha(c1, 0xD8)), 0.0),
                                            linear_color_stop(rgba(with_alpha(c3, 0x00)), 1.0),
                                        )
                                        .color_space(ColorSpace::Oklab)),
                                    )
                                    .child(
                                        div().absolute().inset_0().bg(linear_gradient(
                                            215.0,
                                            linear_color_stop(rgba(with_alpha(acc, 0x99)), 0.0),
                                            linear_color_stop(rgba(with_alpha(c4, 0x00)), 1.0),
                                        )
                                        .color_space(ColorSpace::Oklab)),
                                    )
                                    .child(
                                        div()
                                            .absolute()
                                            .bottom(px(4.0))
                                            .left(px(5.0))
                                            .w(px(22.0))
                                            .h(px(6.0))
                                            .rounded_full()
                                            .bg(rgb(acc)),
                                    ),
                            )
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .justify_between()
                                    .px(px(7.0))
                                    .py(px(4.0))
                                    .text_size(px(10.5))
                                    .text_color(rgb(p.fg))
                                    .child(th.name)
                                    .child(if active { "✓" } else { "" }),
                            ),
                    );
                }

                div()
                    .flex()
                    .flex_col()
                    .gap(px(14.0))
                    .child(
                        div()
                            .flex()
                            .flex_col()
                            .p(px(18.0))
                            .gap(px(12.0))
                            .rounded_xl()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(self.card_bg(p))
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
                                            .flex_col()
                                            .gap(px(2.0))
                                            .child(
                                                div()
                                                    .text_sm()
                                                    .font_weight(FontWeight::SEMIBOLD)
                                                    .text_color(rgb(p.fg))
                                                    .child(if fr {
                                                        "Thèmes, fond plasma & transparence"
                                                    } else {
                                                        "Themes, plasma backdrop & transparency"
                                                    }),
                                            )
                                            .child(
                                                div().text_xs().text_color(rgb(p.muted)).child(
                                                    if fr {
                                                        "Enregistré automatiquement à chaque changement."
                                                    } else {
                                                        "Saved automatically on every change."
                                                    },
                                                ),
                                            ),
                                    )
                                    .child(
                                        div()
                                            .flex()
                                            .items_center()
                                            .gap(px(6.0))
                                            .child(
                                                div()
                                                    .id("settings-lang-toggle")
                                                    .px(px(10.0))
                                                    .py(px(5.0))
                                                    .rounded_md()
                                                    .border_1()
                                                    .border_color(rgb(p.border))
                                                    .bg(rgb(p.surface_alt))
                                                    .text_xs()
                                                    .text_color(rgb(p.fg))
                                                    .cursor_pointer()
                                                    .on_click(cx.listener(|this, _, _, cx| {
                                                        this.is_fr = !this.is_fr;
                                                        this.persist_settings();
                                                        cx.notify();
                                                    }))
                                                    .child(if fr {
                                                        "Langue : FR"
                                                    } else {
                                                        "Language: EN"
                                                    }),
                                            )
                                            .child(
                                                div()
                                                    .id("settings-open-themes")
                                                    .px(px(12.0))
                                                    .py(px(5.0))
                                                    .rounded_md()
                                                    .bg(rgb(p.accent))
                                                    .text_xs()
                                                    .font_weight(FontWeight::SEMIBOLD)
                                                    .text_color(rgb(p.accent_fg))
                                                    .cursor_pointer()
                                                    .on_click(cx.listener(|this, _, _, cx| {
                                                        this.nav = NavSection::Library;
                                                        this.show_theme_drawer = true;
                                                        cx.notify();
                                                    }))
                                                    .child(if fr {
                                                        "Ouvrir le tiroir"
                                                    } else {
                                                        "Open drawer"
                                                    }),
                                            ),
                                    ),
                            )
                            .child(self.render_plasma_appearance_controls("settings", p, cx))
                            .child(
                                div()
                                    .flex()
                                    .flex_col()
                                    .gap(px(8.0))
                                    .pt(px(8.0))
                                    .border_t_1()
                                    .border_color(rgb(p.border))
                                    .child(fam_row)
                                    .child(theme_grid),
                            ),
                    )
                    .child({
                        let mut style_grid = div().flex().flex_wrap().gap(px(8.0));
                        for (i, st) in MasonryStyle::ALL.iter().enumerate() {
                            let active = self.masonry_style == *st;
                            let val = *st;
                            let mut mini = div()
                                .flex()
                                .flex_wrap()
                                .content_start()
                                .gap(px(3.0))
                                .w_full()
                                .h(px(46.0))
                                .p(px(6.0))
                                .overflow_hidden()
                                .border_b_1()
                                .border_color(rgb(p.border))
                                .bg(rgb(p.surface_alt));
                            for (bw, bh) in st.preview_bars() {
                                mini = mini.child(
                                    div()
                                        .w(px(*bw))
                                        .h(px(*bh))
                                        .rounded(px(2.0))
                                        .bg(rgba(with_alpha(
                                            if active { p.accent } else { p.muted },
                                            if active { 0xD0 } else { 0x66 },
                                        ))),
                                );
                            }
                            style_grid = style_grid.child(
                                div()
                                    .id(("mstyle-card", i))
                                    .flex()
                                    .flex_col()
                                    .w(px(142.0))
                                    .rounded_lg()
                                    .border_1()
                                    .border_color(rgb(if active { p.accent } else { p.border }))
                                    .bg(self.card_bg(p))
                                    .overflow_hidden()
                                    .cursor_pointer()
                                    .on_click(cx.listener(move |this, _, _, cx| {
                                        this.masonry_style = val;
                                        this.persist_settings();
                                        cx.notify();
                                    }))
                                    .child(mini)
                                    .child(
                                        div()
                                            .flex()
                                            .items_center()
                                            .justify_between()
                                            .px(px(8.0))
                                            .py(px(5.0))
                                            .text_size(px(10.5))
                                            .font_weight(FontWeight::MEDIUM)
                                            .text_color(rgb(p.fg))
                                            .child(st.label(fr))
                                            .child(if active { "✓" } else { "" }),
                                    ),
                            );
                        }
                        div()
                            .flex()
                            .flex_col()
                            .p(px(18.0))
                            .gap(px(12.0))
                            .rounded_xl()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(self.card_bg(p))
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
                                            .flex_col()
                                            .gap(px(2.0))
                                            .child(
                                                div()
                                                    .text_sm()
                                                    .font_weight(FontWeight::SEMIBOLD)
                                                    .text_color(rgb(p.fg))
                                                    .child(if fr {
                                                        "Styles de disposition Masonry (10)"
                                                    } else {
                                                        "Masonry Layout Styles (10)"
                                                    }),
                                            )
                                            .child(div().text_xs().text_color(rgb(p.muted)).child(
                                                if fr {
                                                    "Flexbox responsive avec cartes déplaçables individuellement ou en groupe."
                                                } else {
                                                    "Responsive Flexbox layout with draggable single or grouped cards."
                                                },
                                            )),
                                    )
                                    .child(
                                        div()
                                            .id("open-masonry-preview")
                                            .px(px(12.0))
                                            .py(px(5.0))
                                            .rounded_md()
                                            .bg(rgb(p.accent))
                                            .text_xs()
                                            .font_weight(FontWeight::SEMIBOLD)
                                            .text_color(rgb(p.accent_fg))
                                            .cursor_pointer()
                                            .on_click(cx.listener(|this, _, _, cx| {
                                                this.layout = ViewLayout::Masonry;
                                                this.nav = NavSection::Library;
                                                this.persist_settings();
                                                cx.notify();
                                            }))
                                            .child(if fr {
                                                "Voir en Masonry"
                                            } else {
                                                "Preview Masonry"
                                            }),
                                    ),
                            )
                            .child(style_grid)
                    })
                    .into_any_element()
            }
            SettingsTab::AiMcp => div()
                .flex()
                .flex_col()
                .p(px(18.0))
                .gap(px(10.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(self.card_bg(p))
                .child(
                    div()
                        .text_sm()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.fg))
                        .child("MCP · Local AI · REST API"),
                )
                .child(
                    div()
                        .id("toggle-ai")
                        .w(px(210.0))
                        .flex()
                        .justify_center()
                        .px(px(12.0))
                        .py(px(7.0))
                        .rounded_md()
                        .border_1()
                        .border_color(rgb(if self.local_ai_enabled {
                            p.accent
                        } else {
                            p.border
                        }))
                        .text_xs()
                        .text_color(rgb(p.fg))
                        .cursor_pointer()
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.local_ai_enabled = !this.local_ai_enabled;
                            this.persist_settings();
                            cx.notify();
                        }))
                        .child(if self.local_ai_enabled {
                            if fr { "IA locale : ON" } else { "Local AI: ON" }
                        } else if fr {
                            "IA locale : OFF"
                        } else {
                            "Local AI: OFF"
                        }),
                )
                .into_any_element(),
            SettingsTab::Plugins => {
                let mut col = div().flex().flex_col().gap(px(8.0));
                for (i, pl) in self.plugins.iter().enumerate() {
                    let pname = if fr { pl.name_fr } else { pl.name_en };
                    let desc = if fr { pl.desc_fr } else { pl.desc_en };
                    let inst = pl.installed;
                    col = col.child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .gap(px(12.0))
                            .p(px(14.0))
                            .rounded_xl()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(self.card_bg(p))
                            .child(
                                div()
                                    .flex()
                                    .flex_col()
                                    .gap(px(3.0))
                                    .child(
                                        div()
                                            .text_sm()
                                            .font_weight(FontWeight::SEMIBOLD)
                                            .text_color(rgb(p.fg))
                                            .child(format!("{pname} · v{}", pl.version)),
                                    )
                                    .child(div().text_xs().text_color(rgb(p.muted)).child(desc))
                                    .child(
                                        div().text_size(px(10.0)).text_color(rgb(p.muted)).child(
                                            format!(
                                                "assigned-only · no network · {} MB cap",
                                                pl.memory_mb
                                            ),
                                        ),
                                    ),
                            )
                            .child(
                                div()
                                    .id(("pl-tog", i))
                                    .px(px(10.0))
                                    .py(px(5.0))
                                    .rounded_md()
                                    .bg(rgb(if inst { p.accent } else { p.surface_alt }))
                                    .text_xs()
                                    .text_color(rgb(if inst { p.accent_fg } else { p.fg }))
                                    .cursor_pointer()
                                    .on_click(cx.listener(move |this, _, _, cx| {
                                        if let Some(p_item) = this.plugins.get_mut(i) {
                                            p_item.installed = !p_item.installed;
                                        }
                                        cx.notify();
                                    }))
                                    .child(if inst {
                                        if fr { "Activé" } else { "Enabled" }
                                    } else if fr {
                                        "Activer"
                                    } else {
                                        "Enable"
                                    }),
                            ),
                    );
                }
                col.into_any_element()
            }
            SettingsTab::Vault => {
                div()
                    .flex()
                    .flex_col()
                    .p(px(18.0))
                    .gap(px(10.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(self.card_bg(p))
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
                    .into_any_element()
            }
            SettingsTab::Build => div()
                .flex()
                .flex_col()
                .p(px(18.0))
                .gap(px(8.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(self.card_bg(p))
                .child(
                    div()
                        .text_sm()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(rgb(p.fg))
                        .child("optimal-acuity · v0.1.0"),
                )
                .child(div().text_xs().text_color(rgb(p.muted)).child(format!(
                    "OS: {} · Arch: {} · GPUI 0.2 · GUI subsystem · winmm audio",
                    std::env::consts::OS,
                    std::env::consts::ARCH
                )))
                .child(div().text_xs().text_color(rgb(p.muted)).child(if fr {
                    "Médias et icônes SVG embarqués, lancement direct sans fenêtre console."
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
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let vp = window.viewport_size();
        self.viewport_w = f32::from(vp.width).max(320.0);
        self.viewport_h = f32::from(vp.height).max(320.0);

        let p = self.palette();
        let content = match self.nav {
            NavSection::Library => self.render_library_view(&p, cx),
            NavSection::Stats => self.render_stats_view(&p, cx),
            NavSection::Help => self.render_help_view(&p),
            NavSection::Settings => self.render_settings_view(&p, cx),
        };

        let drop_accent = p.accent;
        let mut root = div()
            .relative()
            .track_focus(&self.focus_handle)
            .on_key_down(cx.listener(|this, event: &KeyDownEvent, _window, cx| {
                this.handle_key_down(event, cx);
            }))
            .on_mouse_move(cx.listener(|this, ev: &MouseMoveEvent, _window, cx| {
                let x = f32::from(ev.position.x);
                let y = f32::from(ev.position.y);
                if this.lightbox_resizing {
                    let dx = x - this.resize_last_x;
                    let dy = y - this.resize_last_y;
                    this.resize_last_x = x;
                    this.resize_last_y = y;
                    let max_w = (this.viewport_w - 16.0).max(480.0);
                    let max_h = (this.viewport_h - 16.0).max(360.0);
                    this.lightbox_w = (this.lightbox_w + dx * 2.0).clamp(480.0, max_w);
                    this.lightbox_h = (this.lightbox_h + dy * 2.0).clamp(360.0, max_h);
                    cx.notify();
                } else if this.qw_resizing {
                    let dx = x - this.resize_last_x;
                    let dy = y - this.resize_last_y;
                    this.resize_last_x = x;
                    this.resize_last_y = y;
                    let max_w = (this.viewport_w - 16.0).max(420.0);
                    let max_h = (this.viewport_h - 16.0).max(300.0);
                    this.qw_w = (this.qw_w + dx * 2.0).clamp(420.0, max_w);
                    this.qw_h = (this.qw_h + dy * 2.0).clamp(300.0, max_h);
                    cx.notify();
                } else if this.qw_slider_dragging {
                    let count = this.assets.iter().filter(|a| !a.trashed).count();
                    let (mw, _, _, _, _, max_scroll) = this.qw_metrics(count);
                    let track_w = (mw - 160.0).max(48.0);
                    let track_x0 = (this.viewport_w - mw) * 0.5 + 98.0;
                    let np = ((x - track_x0) / track_w).clamp(0.0, 1.0);
                    this.qw_scroll = np * max_scroll;
                    cx.notify();
                }
            }))
            .on_mouse_up(
                MouseButton::Left,
                cx.listener(|this, _: &MouseUpEvent, _window, cx| {
                    if this.lightbox_resizing || this.qw_resizing || this.qw_slider_dragging {
                        this.lightbox_resizing = false;
                        this.qw_resizing = false;
                        this.qw_slider_dragging = false;
                        cx.notify();
                    }
                }),
            )
            .drag_over::<ExternalPaths>(move |style, _paths, _window, _cx| {
                style.border_2().border_color(rgb(drop_accent))
            })
            .on_drop(cx.listener(|this, paths: &ExternalPaths, _window, cx| {
                this.handle_dropped_paths(paths.paths(), cx);
            }))
            .flex()
            .flex_row()
            .size_full()
            .overflow_hidden()
            .bg(self.root_bg(&p))
            .text_color(rgb(p.fg))
            .child(self.render_plasma_backdrop(&p));
        if self.sidebar_visible() {
            root = root.child(self.render_sidebar(&p, cx));
        }
        root.child(content).child(self.render_modal(&p, cx))
    }
}

fn main() {
    let _ = tracing_subscriber::fmt::try_init();
    Application::new()
        .with_assets(EmbeddedAssets)
        .run(|cx: &mut App| {
            let bounds = Bounds::centered(None, size(px(1280.0), px(800.0)), cx);
            let options = WindowOptions {
                window_bounds: Some(WindowBounds::Windowed(bounds)),
                window_min_size: Some(size(px(720.0), px(480.0))),
                window_background: WindowBackgroundAppearance::Blurred,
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
