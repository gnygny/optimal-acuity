use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct PersistedSettings {
    pub dark_mode: bool,
    pub is_fr: bool,
    pub theme_id: String,
    pub theme_family: String,
    pub plasma_enabled: bool,
    pub plasma_style: String,
    pub plasma_intensity: u8,
    pub plasma_speed: u8,
    pub plasma_paused: bool,
    pub transparency_preset: String,
    pub layout: String,
    pub masonry_style: String,
    pub asset_order: Vec<String>,
    pub tile_size: String,
    pub card_aspect: String,
    pub sort_mode: String,
    pub show_captions: bool,
    pub show_meta: bool,
    pub show_tags: bool,
    pub show_palette_bar: bool,
    pub sidebar_open: bool,
    pub local_ai_enabled: bool,
    pub settings_tab: String,
    pub audio_loop: bool,
    pub audio_speed: f32,
    pub audio_muted: bool,
    pub audio_volume: f32,
    pub spectrum_mode: String,
    pub video_loop: bool,
    pub video_speed: f32,
    pub video_muted: bool,
    pub model3d_mode: String,
    pub model3d_spin: bool,
    pub font_weight_val: u16,
    pub ebook_size: f32,
    pub ebook_serif: bool,
    pub ebook_theme: String,
    pub pdf_highlight: bool,
}

impl Default for PersistedSettings {
    fn default() -> Self {
        Self {
            dark_mode: false,
            is_fr: true,
            theme_id: "pine".to_string(),
            theme_family: "all".to_string(),
            plasma_enabled: true,
            plasma_style: "aurora".to_string(),
            plasma_intensity: 82,
            plasma_speed: 50,
            plasma_paused: false,
            transparency_preset: "frosted".to_string(),
            layout: "grid".to_string(),
            masonry_style: "editorial".to_string(),
            asset_order: Vec::new(),
            tile_size: "normal".to_string(),
            card_aspect: "auto".to_string(),
            sort_mode: "recent".to_string(),
            show_captions: true,
            show_meta: true,
            show_tags: false,
            show_palette_bar: true,
            sidebar_open: true,
            local_ai_enabled: true,
            settings_tab: "general".to_string(),
            audio_loop: true,
            audio_speed: 1.0,
            audio_muted: false,
            audio_volume: 0.55,
            spectrum_mode: "hybrid".to_string(),
            video_loop: true,
            video_speed: 1.0,
            video_muted: false,
            model3d_mode: "material".to_string(),
            model3d_spin: true,
            font_weight_val: 600,
            ebook_size: 13.0,
            ebook_serif: true,
            ebook_theme: "paper".to_string(),
            pdf_highlight: true,
        }
    }
}

pub fn config_path() -> Option<PathBuf> {
    if cfg!(target_os = "windows") {
        let base = std::env::var_os("APPDATA")
            .or_else(|| std::env::var_os("LOCALAPPDATA"))
            .map(PathBuf::from)?;
        return Some(base.join("optimal-acuity").join("settings.json"));
    }
    if let Some(xdg) = std::env::var_os("XDG_CONFIG_HOME")
        && !xdg.is_empty()
    {
        return Some(
            PathBuf::from(xdg)
                .join("optimal-acuity")
                .join("settings.json"),
        );
    }
    let home = std::env::var_os("HOME").map(PathBuf::from)?;
    Some(
        home.join(".config")
            .join("optimal-acuity")
            .join("settings.json"),
    )
}

pub fn load_settings() -> PersistedSettings {
    let Some(path) = config_path() else {
        return PersistedSettings::default();
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return PersistedSettings::default();
    };
    serde_json::from_str::<PersistedSettings>(&raw).unwrap_or_default()
}

pub fn save_settings(settings: &PersistedSettings) -> Result<(), String> {
    let path = config_path().ok_or_else(|| "Unable to resolve config directory".to_string())?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create config dir {}: {e}", parent.display()))?;
    }
    let json = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("Failed to serialize settings: {e}"))?;
    let tmp = path.with_extension("json.tmp");
    if fs::write(&tmp, &json).is_ok() {
        if fs::rename(&tmp, &path).is_ok() {
            return Ok(());
        }
        let _ = fs::remove_file(&tmp);
    }
    fs::write(&path, json).map_err(|e| format!("Failed to write settings {}: {e}", path.display()))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct PersistedAsset {
    pub id: String,
    pub name: String,
    pub original_name: String,
    pub ext: String,
    pub kind: String,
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
    pub fps: Option<u16>,
    pub faces_count: Option<u32>,
    pub image_path: Option<String>,
    pub file_path: Option<PathBuf>,
    pub source_url: Option<String>,
    pub tags: Vec<String>,
    pub notes: String,
    pub stack_id: Option<u32>,
    pub crop_mode: String,
    pub annotations: u8,
    pub markdown_body: String,
    pub markdown_versions: Vec<String>,
}

impl Default for PersistedAsset {
    fn default() -> Self {
        Self {
            id: String::new(),
            name: String::new(),
            original_name: String::new(),
            ext: String::new(),
            kind: "image".to_string(),
            size_kb: 0,
            rating: 0,
            folder_idx: None,
            trashed: false,
            recent: true,
            age_days: 0,
            sha256_tag: String::new(),
            dimensions: None,
            width: None,
            height: None,
            duration_sec: None,
            bpm: None,
            fps: None,
            faces_count: None,
            image_path: None,
            file_path: None,
            source_url: None,
            tags: Vec::new(),
            notes: String::new(),
            stack_id: None,
            crop_mode: "off".to_string(),
            annotations: 0,
            markdown_body: String::new(),
            markdown_versions: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct PersistedAssetOverride {
    pub id: String,
    pub name: String,
    pub rating: u8,
    pub folder_idx: Option<usize>,
    pub trashed: bool,
    pub tags: Vec<String>,
    pub notes: String,
    pub crop_mode: String,
}

impl Default for PersistedAssetOverride {
    fn default() -> Self {
        Self {
            id: String::new(),
            name: String::new(),
            rating: 0,
            folder_idx: None,
            trashed: false,
            tags: Vec::new(),
            notes: String::new(),
            crop_mode: "off".to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct PersistedFolder {
    pub name_fr: String,
    pub name_en: String,
}

impl Default for PersistedFolder {
    fn default() -> Self {
        Self {
            name_fr: String::new(),
            name_en: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct PersistedSmartFolder {
    pub name_fr: String,
    pub name_en: String,
    pub query: String,
}

impl Default for PersistedSmartFolder {
    fn default() -> Self {
        Self {
            name_fr: String::new(),
            name_en: String::new(),
            query: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct PersistedLibrary {
    pub import_seq: u32,
    pub added_assets: Vec<PersistedAsset>,
    pub deleted_seed_ids: Vec<String>,
    pub asset_overrides: Vec<PersistedAssetOverride>,
    pub folders: Option<Vec<PersistedFolder>>,
    pub smart_folders: Option<Vec<PersistedSmartFolder>>,
}

impl Default for PersistedLibrary {
    fn default() -> Self {
        Self {
            import_seq: 1,
            added_assets: Vec::new(),
            deleted_seed_ids: Vec::new(),
            asset_overrides: Vec::new(),
            folders: None,
            smart_folders: None,
        }
    }
}

pub fn library_path() -> Option<PathBuf> {
    config_path().map(|p| p.with_file_name("library.json"))
}

pub fn load_library() -> PersistedLibrary {
    let Some(path) = library_path() else {
        return PersistedLibrary::default();
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return PersistedLibrary::default();
    };
    serde_json::from_str::<PersistedLibrary>(&raw).unwrap_or_default()
}

pub fn save_library(lib: &PersistedLibrary) -> Result<(), String> {
    let path = library_path().ok_or_else(|| "Unable to resolve config directory".to_string())?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create config dir {}: {e}", parent.display()))?;
    }
    let json = serde_json::to_string_pretty(lib)
        .map_err(|e| format!("Failed to serialize library: {e}"))?;
    let tmp = path.with_extension("json.tmp");
    if fs::write(&tmp, &json).is_ok() {
        if fs::rename(&tmp, &path).is_ok() {
            return Ok(());
        }
        let _ = fs::remove_file(&tmp);
    }
    fs::write(&path, json).map_err(|e| format!("Failed to write library {}: {e}", path.display()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip_json_settings() {
        let orig = PersistedSettings {
            dark_mode: true,
            is_fr: false,
            theme_id: "cobalt".to_string(),
            plasma_enabled: true,
            plasma_style: "prism".to_string(),
            plasma_intensity: 80,
            plasma_speed: 75,
            plasma_paused: true,
            transparency_preset: "crystal".to_string(),
            ..Default::default()
        };
        let encoded = serde_json::to_string(&orig).expect("serialize");
        let decoded: PersistedSettings = serde_json::from_str(&encoded).expect("deserialize");
        assert!(decoded.dark_mode);
        assert!(!decoded.is_fr);
        assert_eq!(decoded.theme_id, "cobalt");
        assert_eq!(decoded.plasma_style, "prism");
        assert_eq!(decoded.plasma_intensity, 80);
        assert_eq!(decoded.plasma_speed, 75);
        assert!(decoded.plasma_paused);
        assert_eq!(decoded.transparency_preset, "crystal");
    }

    #[test]
    fn partial_json_uses_defaults() {
        let decoded: PersistedSettings =
            serde_json::from_str(r#"{"dark_mode":true,"theme_id":"moss"}"#).expect("partial");
        assert!(decoded.dark_mode);
        assert_eq!(decoded.theme_id, "moss");
        assert!(decoded.plasma_enabled);
        assert_eq!(decoded.plasma_style, "aurora");
        assert_eq!(decoded.transparency_preset, "frosted");
        assert_eq!(decoded.plasma_speed, 50);
        assert_eq!(decoded.masonry_style, "editorial");
        assert!(decoded.asset_order.is_empty());
    }

    #[test]
    fn roundtrip_json_library() {
        let orig = PersistedLibrary {
            import_seq: 4,
            added_assets: vec![PersistedAsset {
                id: "drop-1".to_string(),
                name: "sunset.png".to_string(),
                original_name: "sunset.png".to_string(),
                ext: "png".to_string(),
                kind: "image".to_string(),
                size_kb: 512,
                file_path: Some(PathBuf::from("/tmp/sunset.png")),
                tags: vec!["photo".to_string()],
                ..Default::default()
            }],
            deleted_seed_ids: vec!["a-dusk-sea-dup".to_string()],
            ..Default::default()
        };
        let encoded = serde_json::to_string(&orig).expect("serialize library");
        let decoded: PersistedLibrary = serde_json::from_str(&encoded).expect("deserialize");
        assert_eq!(decoded.import_seq, 4);
        assert_eq!(decoded.added_assets.len(), 1);
        assert_eq!(decoded.added_assets[0].name, "sunset.png");
        assert_eq!(
            decoded.added_assets[0].file_path,
            Some(PathBuf::from("/tmp/sunset.png"))
        );
        assert_eq!(decoded.deleted_seed_ids, vec!["a-dusk-sea-dup"]);
    }
}
