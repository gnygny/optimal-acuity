#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

mod audio_synth;
mod crypto;
mod models;
mod themes;
mod vault_db;

use std::borrow::Cow;
use std::collections::HashSet;
use std::time::Duration;

use gpui::{
    AnyElement, App, Application, AssetSource, AsyncApp, Bounds, Context, FocusHandle, Focusable,
    FontWeight, KeyDownEvent, ObjectFit, Result as GpuiResult, SharedString, Task, TitlebarOptions,
    WeakEntity, Window, WindowBounds, WindowOptions, div, img, prelude::*, px, rgb, rgba, size,
    svg,
};

use audio_synth::NativeAudioPlayer;
use models::{
    AUDIO_SPECTRUM, AssetKind, CSV_PREVIEW_ROWS, CardAspect, CropMode, EbookTheme, FONT_GLYPHS,
    FolderItem, FormatFilter, LibraryAsset, ModalKind, Model3dMode, NavSection, Palette,
    PluginItem, ROTATING_PHRASES_EN, ROTATING_PHRASES_FR, RenameMode, SEARCH_SYNTAX_EXAMPLES,
    ScopeFilter, SettingsTab, SmartFolderItem, SortMode, SpectrumMode, TileSize, ViewLayout,
    apply_rename_rule, best_color_distance, build_media_specs, format_matches, format_size,
    format_time, matches_color, matches_query, seed_assets, seed_folders, seed_plugins,
    seed_smart_folders,
};
use themes::{
    COLOR_FILTER_PRESETS, COLOR_THEMES, PlasmaStyle, ThemeFamily, TransparencyPreset, with_alpha,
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
    model3d_phase: f32,
    model3d_spin: bool,
    media_task: Option<Task<()>>,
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
    rename_mode: RenameMode,
    rename_counter: usize,
    // Data
    assets: Vec<LibraryAsset>,
    folders: Vec<FolderItem>,
    smart_folders: Vec<SmartFolderItem>,
    plugins: Vec<PluginItem>,
    selected_asset_id: Option<String>,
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

impl SootyApp {
    fn new(cx: &mut Context<Self>) -> Self {
        Self {
            focus_handle: cx.focus_handle(),
            search_query: String::new(),
            search_focused: false,
            ai_describe_mode: false,
            show_search_help: false,
            nav: NavSection::Library,
            scope: ScopeFilter::All,
            format_filter: FormatFilter::All,
            layout: ViewLayout::Grid,
            tile_size: TileSize::Normal,
            card_aspect: CardAspect::Auto,
            show_captions: true,
            show_meta: true,
            show_tags: false,
            show_palette_bar: true,
            show_display_popover: false,
            show_color_bar: false,
            color_filter_hex: None,
            min_coverage: 0,
            sort_mode: SortMode::Recent,
            select_mode: false,
            selected_ids: HashSet::new(),
            undo_snapshot: None,
            similar_source_id: None,
            settings_tab: SettingsTab::General,
            dark_mode: false,
            theme_id: "pine",
            theme_family: ThemeFamily::All,
            plasma_enabled: true,
            plasma_style: PlasmaStyle::Aurora,
            plasma_intensity: 58,
            transparency_preset: TransparencyPreset::Solid,
            show_theme_drawer: false,
            is_fr: true,
            phrase_idx: 0,
            audio_player: NativeAudioPlayer::default(),
            audio_playing: false,
            audio_time_sec: 0.0,
            audio_loop: true,
            audio_speed: 1.0,
            audio_muted: false,
            audio_volume: 0.55,
            spectrum_mode: SpectrumMode::Hybrid,
            video_playing: false,
            video_time_sec: 0.0,
            video_loop: true,
            video_speed: 1.0,
            video_muted: false,
            model3d_mode: Model3dMode::Material,
            model3d_phase: 0.0,
            model3d_spin: false,
            media_task: None,
            font_weight_val: 600,
            ebook_size: 13.0,
            ebook_serif: true,
            ebook_theme: EbookTheme::Paper,
            pdf_highlight: true,
            active_palette_hex: None,
            confirm_delete_id: None,
            next_stack_id: 1,
            modal: ModalKind::None,
            rename_mode: RenameMode::Number,
            rename_counter: 1,
            assets: seed_assets(),
            folders: seed_folders(),
            smart_folders: seed_smart_folders(),
            plugins: seed_plugins(),
            selected_asset_id: None,
            toast: None,
            local_ai_enabled: true,
            vault_status: None,
            vault_error: None,
            import_seq: 1,
        }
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
                    executor.timer(Duration::from_millis(85)).await;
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
            let next = self.audio_time_sec + 0.085 * self.audio_speed;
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
            let next = self.video_time_sec + 0.085 * self.video_speed;
            if next >= dur {
                if self.video_loop {
                    self.video_time_sec = next - dur;
                } else {
                    self.video_time_sec = dur;
                    self.video_playing = false;
                }
            } else {
                self.video_time_sec = next;
            }
        }
        if self.model3d_spin {
            active = true;
            self.model3d_phase = (self.model3d_phase + 0.14) % 100.0;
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
            self.ensure_media_loop(cx);
        }
        cx.notify();
    }

    fn toggle_select_id(&mut self, id: &str) {
        if self.selected_ids.contains(id) {
            self.selected_ids.remove(id);
        } else {
            self.selected_ids.insert(id.to_string());
        }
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
        items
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
        match self.card_aspect {
            CardAspect::FourThree => base,
            CardAspect::Square => self.tile_size.card_width(),
            CardAspect::SixteenTen => self.tile_size.card_width() * 0.625,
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
        if !self.search_focused && key == "space" {
            if let Some(asset) = self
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
                    .bg(rgb(if active { p.selected_bg } else { p.sidebar_bg }))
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
            folder_list = folder_list.child(
                div()
                    .id(("folder", idx))
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(6.0))
                    .px(px(10.0))
                    .py(px(6.0))
                    .rounded_md()
                    .bg(rgb(if active { p.selected_bg } else { p.sidebar_bg }))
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
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(7.0))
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
                            .text_xs()
                            .flex_shrink_0()
                            .text_color(rgb(p.muted))
                            .child(count.to_string()),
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
            smart_list = smart_list.child(
                div()
                    .id(("smart", idx))
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(6.0))
                    .px(px(10.0))
                    .py(px(5.0))
                    .rounded_md()
                    .bg(rgb(if active { p.selected_bg } else { p.sidebar_bg }))
                    .text_xs()
                    .text_color(rgb(if active { p.accent } else { p.fg }))
                    .cursor_pointer()
                    .hover(move |s| s.bg(rgb(hover_bg)))
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.nav = NavSection::Library;
                        this.scope = sc;
                        this.similar_source_id = None;
                        cx.notify();
                    }))
                    .child(div().min_w_0().child(format!("> {label}")))
                    .child(
                        div()
                            .text_xs()
                            .flex_shrink_0()
                            .text_color(rgb(p.muted))
                            .child(count.to_string()),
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
                .bg(rgb(if active { p.active_bg } else { p.sidebar_bg }))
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
                                                let n = this.folders.len() + 1;
                                                this.folders.push(FolderItem {
                                                    name_fr: format!("Projet {n}"),
                                                    name_en: format!("Project {n}"),
                                                });
                                                this.scope = ScopeFilter::Folder(n - 1);
                                                this.set_toast(if this.is_fr {
                                                    "Nouveau dossier créé."
                                                } else {
                                                    "New folder created."
                                                });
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
                                                let n = this.smart_folders.len() + 1;
                                                this.smart_folders.push(SmartFolderItem {
                                                    name_fr: format!("Filtre {n} ({q})"),
                                                    name_en: format!("Filter {n} ({q})"),
                                                    query: q,
                                                });
                                                this.scope = ScopeFilter::Smart(n - 1);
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
                                    .bg(rgb(p.card_bg))
                                    .text_xs()
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
                                    .on_click(cx.listener(|this, _, _, cx| {
                                        this.dark_mode = !this.dark_mode;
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
                                    .bg(rgb(p.card_bg))
                                    .text_xs()
                                    .text_color(rgb(p.fg))
                                    .cursor_pointer()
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

        div()
            .flex()
            .items_center()
            .justify_between()
            .gap(px(10.0))
            .w_full()
            .px(px(20.0))
            .py(px(10.0))
            .bg(rgb(p.sidebar_bg))
            .border_b_1()
            .border_color(rgb(p.border))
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
                    .bg(rgb(p.card_bg))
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
                            .child(div().w(px(11.0)).h(px(11.0)).rounded_xl().bg(rgb(p.accent)))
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
                            .bg(rgb(p.card_bg))
                            .text_xs()
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(rgb(p.fg))
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.modal = ModalKind::EagleImport;
                                cx.notify();
                            }))
                            .child(if fr { "Eagle" } else { "Eagle" }),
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
                                let seq = this.import_seq;
                                this.import_seq += 1;
                                let id = format!("local-imp-{seq}");
                                let name = format!("studio-import-{seq:02}.jpg");
                                this.assets.insert(
                                    0,
                                    LibraryAsset {
                                        id: id.clone(),
                                        name: name.clone(),
                                        original_name: name,
                                        ext: "jpg".to_string(),
                                        kind: AssetKind::Image,
                                        size_kb: 2_840,
                                        rating: 4,
                                        folder_idx: match this.scope {
                                            ScopeFilter::Folder(i) => Some(i),
                                            _ => None,
                                        },
                                        trashed: false,
                                        recent: true,
                                        age_days: 0,
                                        sha256_tag: format!("9a0f{seq:08x}"),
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
                                        ai_desc: "imported stoneware studio lighting",
                                        image_path: Some("images/stoneware_plinth.jpg"),
                                        meta: "Import local · SHA-256",
                                        exif: None,
                                        source_url: None,
                                        tags: vec!["importé".to_string()],
                                        notes: "Importé localement (SHA-256).".to_string(),
                                        stack_id: None,
                                        crop_mode: CropMode::Off,
                                        annotations: 0,
                                        markdown_body: String::new(),
                                        markdown_versions: Vec::new(),
                                        palette: &[(0x383B3D, 38), (0xD5CFC3, 31), (0x867A6E, 31)],
                                    },
                                );
                                this.selected_asset_id = Some(id);
                                this.set_toast(if this.is_fr {
                                    "Fichier importé et haché en SHA-256."
                                } else {
                                    "File imported and hashed with SHA-256."
                                });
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
            .bg(rgb(p.card_bg))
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
        let phase = (self.audio_time_sec * 5.2) as usize;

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

        let bar_count = AUDIO_SPECTRUM.len();
        for (i, amp) in AUDIO_SPECTRUM.iter().enumerate() {
            let dyn_wave = if playing {
                let wave = ((i + phase) as f32 * 0.68).sin().abs();
                0.55 + wave * 0.62
            } else {
                1.0
            };
            let mode_scale = match self.spectrum_mode {
                SpectrumMode::Hybrid => 1.0,
                SpectrumMode::Fft => {
                    if i < 18 {
                        1.12
                    } else {
                        0.85
                    }
                }
                SpectrumMode::Waveform => 0.45 + ((i as f32 * 0.42).sin().abs() * 0.65),
            };
            let clamped = (*amp * dyn_wave * mode_scale).min(0.98);
            let bar_h = (clamped * (bar_zone - 6.0)).max(5.0);
            let mir_h = (bar_h * 0.25).max(2.0);
            let ratio = i as f32 / bar_count as f32;
            let past_head = ratio <= progress || (playing && i < 16);
            let bar_col = if past_head {
                if clamped > 0.72 { 0x89CFC0 } else { 0x5BA394 }
            } else {
                0x334D49
            };
            let mir_col = if past_head { 0x6CB3A448 } else { 0x6CB3A418 };
            let cap_col = if past_head { 0xF4F4F5DD } else { 0xE4E4E744 };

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
            mirror_bars =
                mirror_bars.child(div().flex_1().h(px(mir_h)).rounded_md().bg(rgba(mir_col)));
        }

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
                            .rounded_xl()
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
            .child(
                div()
                    .flex()
                    .flex_col()
                    .w_full()
                    .child(top_bars)
                    .child(mirror_bars),
            )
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

    fn render_asset_preview(
        &self,
        asset: &LibraryAsset,
        p: &Palette,
        height: f32,
        toggle_prefix: &'static str,
        interactive_deck: bool,
        cx: &mut Context<Self>,
    ) -> AnyElement {
        let preview: AnyElement = match asset.kind {
            AssetKind::Image | AssetKind::Raw => {
                let path = asset.image_path.unwrap_or("images/dusk_sea.jpg");
                let crop_inset = match asset.crop_mode {
                    CropMode::Off => 0.0,
                    CropMode::Free => 10.0,
                    CropMode::Square => 14.0,
                    CropMode::FourThree => 6.0,
                    CropMode::SixteenNine => 18.0,
                };
                div()
                    .relative()
                    .w_full()
                    .h(px(height))
                    .overflow_hidden()
                    .bg(rgb(p.surface_alt))
                    .p(px(crop_inset))
                    .child(img(path).w_full().h_full().object_fit(ObjectFit::Cover))
                    .into_any_element()
            }
            AssetKind::Video => {
                let path = asset.image_path.unwrap_or("images/dusk_sea.jpg");
                let dur = asset.duration_sec.unwrap_or(42.0);
                let phase = (self.video_time_sec / dur).clamp(0.0, 1.0);
                let play = self.video_playing;
                let zoom_pad = if play {
                    (phase * 12.0).sin().abs() * 6.0
                } else {
                    0.0
                };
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
                div()
                    .relative()
                    .w_full()
                    .h(px(height))
                    .overflow_hidden()
                    .bg(rgb(0x0B0E12))
                    .child(
                        div()
                            .size_full()
                            .pb(px(zoom_pad))
                            .child(img(path).w_full().h_full().object_fit(ObjectFit::Cover)),
                    )
                    .child(
                        div()
                            .id(vid_id)
                            .absolute()
                            .top(px(height * 0.5 - 18.0))
                            .left(px(12.0))
                            .flex()
                            .items_center()
                            .gap(px(6.0))
                            .px(px(10.0))
                            .py(px(6.0))
                            .rounded_xl()
                            .bg(rgba(if play { 0x2B5F56DD } else { 0x00000088 }))
                            .border_1()
                            .border_color(rgba(0xFFFFFF44))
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
                                    .size(px(12.0))
                                    .text_color(rgb(0xFFFFFF)),
                            )
                            .child(
                                div()
                                    .text_size(px(10.0))
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(rgb(0xFFFFFF))
                                    .child(if play { "LIVE" } else { "4K" }),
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
                                        format_time(dur)
                                    ))
                                    .child("4K 60fps"),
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
                    Model3dMode::Material => 0x18181B,
                    Model3dMode::Clay => 0x2F2D2A,
                    Model3dMode::Normals => 0x1E2540,
                };
                let mode_lbl = match self.model3d_mode {
                    Model3dMode::Material => "GLB · PBR Material",
                    Model3dMode::Clay => "GLB · Clay Shader",
                    Model3dMode::Normals => "GLB · Normals Map",
                };
                let wobble = if self.model3d_spin {
                    (self.model3d_phase * 0.8).sin() * 8.0
                } else {
                    0.0
                };
                div()
                    .flex()
                    .flex_col()
                    .justify_between()
                    .w_full()
                    .h(px(height))
                    .p(px(12.0))
                    .bg(rgb(bg))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .text_size(px(10.0))
                            .text_color(rgb(0xA1A1AA))
                            .child("2 081 664 faces")
                            .child(if self.model3d_spin { "↻" } else { "3D" }),
                    )
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_center()
                            .flex_1()
                            .pl(px(wobble))
                            .child(
                                img("icons/cube3d.svg")
                                    .w(px(if height > 190.0 { 140.0 } else { 112.0 }))
                                    .h(px(if height > 190.0 { 98.0 } else { 78.0 }))
                                    .object_fit(ObjectFit::Contain),
                            ),
                    )
                    .child(
                        div()
                            .text_size(px(10.0))
                            .text_color(rgb(0xA1A1AA))
                            .child(mode_lbl),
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
                        .child("WOFF2")
                        .child("200–800"),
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
                let mut rows_col = div().flex().flex_col().gap(px(3.0)).flex_1();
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
                div()
                    .flex()
                    .flex_col()
                    .justify_between()
                    .w_full()
                    .h(px(height))
                    .p(px(11.0))
                    .bg(rgb(p.card_bg))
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
                            .child("D406")
                            .child("=SUM(D2:D405)"),
                    )
                    .child(rows_col)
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
                .h(px(height))
                .p(px(13.0))
                .bg(rgb(p.paper_bg))
                .child(
                    div()
                        .text_size(px(10.0))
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
                        .child("MD")
                        .child(format!("{} versions", asset.markdown_versions.len().max(1))),
                )
                .child(
                    div()
                        .flex()
                        .flex_col()
                        .gap(px(3.0))
                        .child(
                            div()
                                .text_xs()
                                .font_weight(FontWeight::SEMIBOLD)
                                .text_color(rgb(p.fg))
                                .child("# idées"),
                        )
                        .child(
                            div()
                                .text_size(px(10.5))
                                .text_color(rgb(p.muted))
                                .child("- La sieste de Charbon"),
                        )
                        .child(
                            div()
                                .text_size(px(10.5))
                                .text_color(rgb(p.muted))
                                .child("- L’enseigne du bouquiniste"),
                        )
                        .child(
                            div()
                                .text_size(px(10.5))
                                .text_color(rgb(p.muted))
                                .child("- La mer en hiver"),
                        ),
                )
                .child(
                    div()
                        .text_size(px(10.0))
                        .text_color(rgb(p.muted))
                        .child("Press E to edit"),
                )
                .into_any_element(),
            AssetKind::Ebook => {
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
                                    .text_color(rgb(eb_fg))
                                    .child("The Wave"),
                            )
                            .child(
                                div()
                                    .text_size(px(10.5))
                                    .text_color(rgb(eb_muted))
                                    .child("Hokusai was about seventy when he began the series."),
                            ),
                    )
                    .child(
                        div()
                            .text_size(px(10.0))
                            .text_color(rgb(eb_muted))
                            .child("EPUB · Serif / Sans"),
                    )
                    .into_any_element()
            }
            AssetKind::Web => div()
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
                        .child("halden.atelier"),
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
                                .child("Halden, design studio — Oslo & Paris"),
                        )
                        .child(
                            div()
                                .text_size(px(10.0))
                                .text_color(rgb(p.muted))
                                .child("Identités typographiques, catalogues de musée et objets."),
                        ),
                )
                .child(
                    div()
                        .text_size(px(10.0))
                        .text_color(rgb(p.muted))
                        .child("Source URL preserved"),
                )
                .into_any_element(),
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
            let w_px = (self.tile_size.card_width() * pct).max(12.0);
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
        let mut swatches = div().flex().flex_wrap().items_center().gap(px(6.0));
        for (i, hex) in COLOR_FILTER_PRESETS.iter().enumerate() {
            let active = self.color_filter_hex == Some(*hex);
            let target = *hex;
            swatches = swatches.child(
                div()
                    .id(("cfilter-sw", i))
                    .w(px(24.0))
                    .h(px(24.0))
                    .rounded_md()
                    .border_2()
                    .border_color(rgb(if active { p.accent } else { p.border }))
                    .bg(rgb(*hex))
                    .cursor_pointer()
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
            .bg(rgb(p.card_bg))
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
            .bg(rgb(p.card_bg))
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
                            cx.notify();
                        })),
                    )
                    .child(toggle_chip("opt-tags", "Tags", self.show_tags, p).on_click(
                        cx.listener(|this, _, _, cx| {
                            this.show_tags = !this.show_tags;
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

    fn render_card(&self, asset: &LibraryAsset, p: &Palette, cx: &mut Context<Self>) -> AnyElement {
        let is_selected = self.selected_asset_id.as_deref() == Some(asset.id.as_str());
        let is_checked = self.selected_ids.contains(&asset.id);
        let is_dup = self.is_duplicate(asset);
        let stack_cnt = self.stack_count(asset.stack_id);
        let asset_id = asset.id.clone();
        let card_w = if self.layout == ViewLayout::Contact {
            self.tile_size.card_width() * 0.78
        } else {
            self.tile_size.card_width()
        };
        let preview_h = self.card_height_for(asset);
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

        let mut card = div()
            .id(card_id)
            .relative()
            .flex()
            .flex_col()
            .w(px(card_w))
            .rounded_lg()
            .border_1()
            .border_color(rgb(if is_selected || is_checked {
                p.accent
            } else {
                p.border
            }))
            .bg(rgb(p.card_bg))
            .overflow_hidden()
            .cursor_pointer()
            .on_click(cx.listener(move |this, _, _, cx| {
                if this.select_mode {
                    this.toggle_select_id(&asset_id);
                } else {
                    this.show_theme_drawer = false;
                    this.selected_asset_id = Some(asset_id.clone());
                    this.active_palette_hex = None;
                    this.confirm_delete_id = None;
                }
                cx.notify();
            }))
            .child(self.render_asset_preview(asset, p, preview_h, "card", false, cx));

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
                    .on_click(cx.listener(move |this, _, _, cx| {
                        cx.stop_propagation();
                        this.toggle_select_id(&check_target);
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
                .rounded_xl()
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
            .bg(rgb(p.card_bg))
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
                    .on_click(cx.listener(move |this, _, _, cx| {
                        if this.select_mode {
                            this.toggle_select_id(&aid);
                        } else {
                            this.selected_asset_id = Some(aid.clone());
                            this.show_theme_drawer = false;
                        }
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
                row = row.child(self.render_card(a, p, cx));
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
            .bg(rgb(p.card_bg));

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
                    btn("batch-trash", if fr { "Corbeille" } else { "Trash" }, false).on_click(
                        cx.listener(|this, _, _, cx| {
                            this.push_undo();
                            for a in &mut this.assets {
                                if this.selected_ids.contains(&a.id) {
                                    a.trashed = true;
                                }
                            }
                            this.selected_ids.clear();
                            cx.notify();
                        }),
                    ),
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
                        cx.notify();
                    }))
                    .child(fam.label(fr)),
            );
        }

        let mut plasma_styles = div().flex().gap(px(4.0));
        for (i, st) in [PlasmaStyle::Aurora, PlasmaStyle::Drift, PlasmaStyle::Prism]
            .iter()
            .enumerate()
        {
            let active = self.plasma_style == *st;
            let val = *st;
            plasma_styles = plasma_styles.child(
                div()
                    .id(("pstyle", i))
                    .px(px(8.0))
                    .py(px(3.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_size(px(10.5))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.plasma_style = val;
                        cx.notify();
                    }))
                    .child(st.label(fr)),
            );
        }

        let mut trans_row = div().flex().gap(px(4.0));
        for (i, tr) in [
            TransparencyPreset::Solid,
            TransparencyPreset::Frosted,
            TransparencyPreset::Crystal,
            TransparencyPreset::Clear,
        ]
        .iter()
        .enumerate()
        {
            let active = self.transparency_preset == *tr;
            let val = *tr;
            trans_row = trans_row.child(
                div()
                    .id(("tpres", i))
                    .px(px(8.0))
                    .py(px(3.0))
                    .rounded_md()
                    .bg(rgb(if active { p.accent } else { p.surface_alt }))
                    .text_size(px(10.5))
                    .text_color(rgb(if active { p.accent_fg } else { p.muted }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.transparency_preset = val;
                        cx.notify();
                    }))
                    .child(tr.label(fr)),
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
            let bg = if self.dark_mode {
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
                    .bg(rgb(p.card_bg))
                    .overflow_hidden()
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.theme_id = tid;
                        cx.notify();
                    }))
                    .child(
                        div().relative().w_full().h(px(34.0)).bg(rgb(bg)).child(
                            div()
                                .absolute()
                                .bottom(px(5.0))
                                .left(px(6.0))
                                .w(px(26.0))
                                .h(px(7.0))
                                .rounded_xl()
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
            .w(px(326.0))
            .h_full()
            .flex_shrink_0()
            .overflow_y_scroll()
            .bg(rgba(with_alpha(
                p.card_bg,
                self.transparency_preset.card_alpha(),
            )))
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
                                "40 thèmes & plasma"
                            } else {
                                "40 themes & plasma"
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
                    .flex()
                    .flex_col()
                    .gap(px(8.0))
                    .pb(px(10.0))
                    .border_b_1()
                    .border_color(rgb(p.border))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .child(
                                div()
                                    .id("plasma-toggle")
                                    .px(px(9.0))
                                    .py(px(4.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(if self.plasma_enabled {
                                        p.accent
                                    } else {
                                        p.border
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
                                    .id("random-theme")
                                    .px(px(9.0))
                                    .py(px(4.0))
                                    .rounded_md()
                                    .border_1()
                                    .border_color(rgb(p.border))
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
                                        cx.notify();
                                    }))
                                    .child(if fr { "Aléatoire" } else { "Random" }),
                            ),
                    )
                    .child(plasma_styles)
                    .child(trans_row),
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

        let mut panel = div()
            .id("inspector-scroll")
            .flex()
            .flex_col()
            .w(px(336.0))
            .h_full()
            .flex_shrink_0()
            .overflow_y_scroll()
            .bg(rgb(p.card_bg))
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
                .child(self.render_asset_preview(&asset, p, 210.0, "insp", true, cx)),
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
                    (CropMode::Off, if fr { "Off" } else { "Off" }),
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
                // RGB Histogram bar strip
                let mut hist = div()
                    .flex()
                    .items_end()
                    .w_full()
                    .h(px(38.0))
                    .gap(px(2.0))
                    .p(px(4.0))
                    .rounded_md()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.surface_alt));
                for (i, amp) in AUDIO_SPECTRUM.iter().take(24).enumerate() {
                    let col = match i % 3 {
                        0 => 0xDC262688,
                        1 => 0x16A34A88,
                        _ => 0x2563EB88,
                    };
                    hist = hist.child(div().flex_1().h(px((*amp * 28.0).max(4.0))).bg(rgba(col)));
                }
                panel = panel.child(hist);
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
                                        .rounded_xl()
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
                                        .rounded_xl()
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
                                        .rounded_xl()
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
            let (display_hex, display_cov) = match self.active_palette_hex {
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
                let mut dot = div()
                    .id(("insp-pal", i))
                    .w(px(32.0))
                    .h(px(32.0))
                    .rounded_xl()
                    .border_2()
                    .border_color(rgb(if is_act { p.accent } else { ring_col }))
                    .bg(rgb(target))
                    .cursor_pointer()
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
            panel = panel.child(
                div()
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
                                    .text_color(rgb(p.muted))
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
                    ),
            );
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
                .child(if asset.trashed {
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
                                this.assets.retain(|x| x.id != aid_del);
                                this.selected_asset_id = None;
                                this.confirm_delete_id = None;
                            } else {
                                this.confirm_delete_id = Some(aid_del.clone());
                            }
                            cx.notify();
                        }))
                        .child(if is_confirm {
                            if fr { "Confirmer" } else { "Confirm" }
                        } else if fr {
                            "Supprimer"
                        } else {
                            "Delete"
                        })
                        .into_any_element()
                } else {
                    div().into_any_element()
                }),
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
                let asset = self
                    .selected_asset_id
                    .as_deref()
                    .and_then(|id| self.assets.iter().find(|a| a.id == id));
                match asset {
                    Some(a) => div()
                        .flex()
                        .flex_col()
                        .w(px(760.0))
                        .gap(px(12.0))
                        .p(px(18.0))
                        .rounded_xl()
                        .border_1()
                        .border_color(rgb(p.border))
                        .bg(rgb(p.card_bg))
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
                                        .child(a.name.clone()),
                                )
                                .child(close_btn(p, cx)),
                        )
                        .child(self.render_asset_preview(a, p, 420.0, "lbx", true, cx))
                        .into_any_element(),
                    None => div().into_any_element(),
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
                for a in picked {
                    cols = cols.child(
                        div()
                            .flex()
                            .flex_col()
                            .flex_1()
                            .gap(px(8.0))
                            .child(self.render_asset_preview(a, p, 260.0, "cmp", false, cx))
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
                    .w(px(760.0))
                    .gap(px(14.0))
                    .p(px(20.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.card_bg))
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
                    .w(px(460.0))
                    .gap(px(14.0))
                    .p(px(20.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.card_bg))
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
                let mut tiles = div().flex().flex_wrap().gap(px(8.0));
                for (i, a) in self
                    .assets
                    .iter()
                    .filter(|x| !x.trashed)
                    .take(12)
                    .enumerate()
                {
                    let aid = a.id.clone();
                    tiles = tiles.child(
                        div()
                            .id(("qw", i))
                            .flex()
                            .flex_col()
                            .w(px(140.0))
                            .rounded_md()
                            .overflow_hidden()
                            .border_1()
                            .border_color(rgb(p.border))
                            .bg(rgb(p.surface_alt))
                            .cursor_pointer()
                            .on_click(cx.listener(move |this, _, _, cx| {
                                this.selected_asset_id = Some(aid.clone());
                                this.modal = ModalKind::None;
                                cx.notify();
                            }))
                            .child(self.render_asset_preview(a, p, 84.0, "qw", false, cx))
                            .child(
                                div()
                                    .px(px(6.0))
                                    .py(px(4.0))
                                    .text_size(px(10.0))
                                    .text_color(rgb(p.fg))
                                    .child(a.name.clone()),
                            ),
                    );
                }
                div()
                    .flex()
                    .flex_col()
                    .w(px(650.0))
                    .gap(px(12.0))
                    .p(px(18.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.card_bg))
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
                                        "Mur rapide (Ctrl+K)"
                                    } else {
                                        "Quick Wall (Ctrl+K)"
                                    }),
                            )
                            .child(close_btn(p, cx)),
                    )
                    .child(tiles)
                    .into_any_element()
            }
            ModalKind::SaveUrl => div()
                .flex()
                .flex_col()
                .w(px(440.0))
                .gap(px(12.0))
                .p(px(20.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(p.card_bg))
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
                    .w(px(420.0))
                    .gap(px(12.0))
                    .p(px(20.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.card_bg))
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
            ModalKind::EagleImport => div()
                .flex()
                .flex_col()
                .w(px(440.0))
                .gap(px(12.0))
                .p(px(20.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(p.card_bg))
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
                    "Préserve dossiers, tags, notes, annotations et palettes de couleurs."
                } else {
                    "Preserves folders, tags, notes, annotations, and color palettes."
                }))
                .child(
                    div()
                        .id("eagle-ok")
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
                            this.modal = ModalKind::None;
                            this.set_toast(if this.is_fr {
                                "Import Eagle prêt (déposez un dossier .library)."
                            } else {
                                "Eagle import ready (drop a .library folder)."
                            });
                            cx.notify();
                        }))
                        .child("OK"),
                )
                .into_any_element(),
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
            .bg(rgb(p.card_bg));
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
                    .bg(rgb(if active { p.accent } else { p.card_bg }))
                    .cursor_pointer()
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.layout = val;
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
                .bg(rgb(p.card_bg))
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
                ViewLayout::Grid | ViewLayout::Masonry | ViewLayout::Contact => {
                    let gap = if self.layout == ViewLayout::Contact {
                        8.0
                    } else {
                        14.0
                    };
                    let mut grid = div().flex().flex_wrap().items_start().gap(px(gap));
                    for asset in &items {
                        grid = grid.child(self.render_card(asset, p, cx));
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
            .px(px(22.0))
            .py(px(16.0))
            .gap(px(12.0));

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
                                    .bg(rgb(p.card_bg))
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

    fn render_stats_view(&self, p: &Palette) -> AnyElement {
        let fr = self.is_fr;
        let active: Vec<&LibraryAsset> = self.assets.iter().filter(|a| !a.trashed).collect();
        let total_kb: u64 = active.iter().map(|a| a.size_kb).sum();
        let avg_rating = if active.is_empty() {
            0.0
        } else {
            active.iter().map(|a| a.rating as f32).sum::<f32>() / active.len() as f32
        };
        let kpis = [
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
                if fr { "Note moyenne" } else { "Avg rating" },
                format!("{avg_rating:.1} ★"),
            ),
            (
                if fr { "Doublons" } else { "Duplicates" },
                self.duplicate_count().to_string(),
            ),
        ];
        let mut row = div().flex().flex_wrap().gap(px(14.0));
        for (lbl, val) in kpis {
            row = row.child(
                div()
                    .flex()
                    .flex_col()
                    .w(px(200.0))
                    .p(px(16.0))
                    .gap(px(6.0))
                    .rounded_xl()
                    .border_1()
                    .border_color(rgb(p.border))
                    .bg(rgb(p.card_bg))
                    .child(div().text_xs().text_color(rgb(p.muted)).child(lbl))
                    .child(
                        div()
                            .text_2xl()
                            .font_weight(FontWeight::BOLD)
                            .text_color(rgb(p.fg))
                            .child(val),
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
            AssetKind::Spreadsheet,
            AssetKind::Pdf,
            AssetKind::Markdown,
            AssetKind::Ebook,
            AssetKind::Web,
        ];
        let max_cnt = kinds
            .iter()
            .map(|k| active.iter().filter(|a| a.kind == *k).count())
            .max()
            .unwrap_or(1)
            .max(1);
        let mut bars = div()
            .flex()
            .flex_col()
            .gap(px(8.0))
            .p(px(18.0))
            .rounded_xl()
            .border_1()
            .border_color(rgb(p.border))
            .bg(rgb(p.card_bg));
        for k in kinds {
            let cnt = active.iter().filter(|a| a.kind == k).count();
            if cnt == 0 {
                continue;
            }
            let bar_w = (cnt as f32 / max_cnt as f32 * 360.0).max(20.0);
            bars = bars.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(12.0))
                    .child(
                        div()
                            .w(px(58.0))
                            .text_xs()
                            .text_color(rgb(p.muted))
                            .child(k.label()),
                    )
                    .child(
                        div()
                            .h(px(14.0))
                            .w(px(bar_w))
                            .rounded_md()
                            .bg(rgb(p.accent)),
                    )
                    .child(div().text_xs().text_color(rgb(p.fg)).child(cnt.to_string())),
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
                    .text_2xl()
                    .font_weight(FontWeight::BOLD)
                    .text_color(rgb(p.fg))
                    .child(if fr { "Statistiques" } else { "Statistics" }),
            )
            .child(row)
            .child(bars)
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
                    "40 Thèmes & Coffre PQ",
                    "Le bouton Thèmes ouvre 40 thèmes répartis en 5 familles, modes clair/sombre, réglages plasma et préréglages de transparence. Réglages → Coffre exécute l’auto-test Argon2id + X25519 + ML-KEM-1024 + AES-256-GCM + SQLCipher.",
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
                    "40 Themes & PQ Vault",
                    "Click Themes to pick from 40 themes across 5 families, dark/light mode, plasma style, and transparency presets. Open Settings → Vault to run the live Argon2id + X25519 + ML-KEM-1024 + AES-256-GCM + SQLCipher self-test.",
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
                    .bg(rgb(p.card_bg))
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
                        cx.notify();
                    }))
                    .child(if fr { *fr_l } else { *en_l }),
            );
        }

        let body: AnyElement = match self.settings_tab {
            SettingsTab::General => div()
                .flex()
                .flex_col()
                .p(px(18.0))
                .gap(px(10.0))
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
                            "Apparence & langue"
                        } else {
                            "Appearance & language"
                        }),
                )
                .child(
                    div()
                        .id("settings-open-themes")
                        .w(px(210.0))
                        .flex()
                        .justify_center()
                        .px(px(12.0))
                        .py(px(7.0))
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
                            "Ouvrir les 40 thèmes"
                        } else {
                            "Open 40 themes"
                        }),
                )
                .into_any_element(),
            SettingsTab::AiMcp => div()
                .flex()
                .flex_col()
                .p(px(18.0))
                .gap(px(10.0))
                .rounded_xl()
                .border_1()
                .border_color(rgb(p.border))
                .bg(rgb(p.card_bg))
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
                            .bg(rgb(p.card_bg))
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
                .bg(rgb(p.card_bg))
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
    fn render(&mut self, _window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let p = self.palette();
        let content = match self.nav {
            NavSection::Library => self.render_library_view(&p, cx),
            NavSection::Stats => self.render_stats_view(&p),
            NavSection::Help => self.render_help_view(&p),
            NavSection::Settings => self.render_settings_view(&p, cx),
        };

        div()
            .relative()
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
            .child(self.render_modal(&p, cx))
    }
}

fn main() {
    let _ = tracing_subscriber::fmt::try_init();
    Application::new()
        .with_assets(EmbeddedAssets)
        .run(|cx: &mut App| {
            let bounds = Bounds::centered(None, size(px(1380.0), px(860.0)), cx);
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
            tracing::info!("optimal acuity UI initialized (1380x860)");
        });
}
