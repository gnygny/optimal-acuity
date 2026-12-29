#[derive(Clone, Copy, PartialEq, Eq)]
pub enum ThemeFamily {
    All,
    Atelier,
    Ocean,
    Botanical,
    Twilight,
    Ember,
}

impl ThemeFamily {
    pub const ALL: &'static [ThemeFamily] = &[
        Self::All,
        Self::Atelier,
        Self::Ocean,
        Self::Botanical,
        Self::Twilight,
        Self::Ember,
    ];

    pub fn as_id(self) -> &'static str {
        match self {
            Self::All => "all",
            Self::Atelier => "atelier",
            Self::Ocean => "ocean",
            Self::Botanical => "botanical",
            Self::Twilight => "twilight",
            Self::Ember => "ember",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "atelier" => Self::Atelier,
            "ocean" => Self::Ocean,
            "botanical" => Self::Botanical,
            "twilight" => Self::Twilight,
            "ember" => Self::Ember,
            _ => Self::All,
        }
    }

    pub fn label(self, fr: bool) -> &'static str {
        match (self, fr) {
            (Self::All, true) => "Toutes",
            (Self::All, false) => "All",
            (Self::Atelier, _) => "Atelier",
            (Self::Ocean, true) => "Océan",
            (Self::Ocean, false) => "Ocean",
            (Self::Botanical, true) => "Botanique",
            (Self::Botanical, false) => "Botanical",
            (Self::Twilight, true) => "Crépuscule",
            (Self::Twilight, false) => "Twilight",
            (Self::Ember, true) => "Braise",
            (Self::Ember, false) => "Ember",
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum PlasmaStyle {
    Aurora,
    Drift,
    Prism,
}

impl PlasmaStyle {
    pub const ALL: &'static [PlasmaStyle] = &[Self::Aurora, Self::Drift, Self::Prism];

    pub fn as_id(self) -> &'static str {
        match self {
            Self::Aurora => "aurora",
            Self::Drift => "drift",
            Self::Prism => "prism",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "drift" => Self::Drift,
            "prism" => Self::Prism,
            _ => Self::Aurora,
        }
    }

    pub fn label(self, fr: bool) -> &'static str {
        match (self, fr) {
            (Self::Aurora, true) => "Aurore",
            (Self::Aurora, false) => "Aurora",
            (Self::Drift, true) => "Dérive",
            (Self::Drift, false) => "Drift",
            (Self::Prism, true) => "Prisme",
            (Self::Prism, false) => "Prism",
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum TransparencyPreset {
    Solid,
    Frosted,
    Crystal,
    Clear,
}

impl TransparencyPreset {
    pub const ALL: &'static [TransparencyPreset] =
        &[Self::Solid, Self::Frosted, Self::Crystal, Self::Clear];

    pub fn as_id(self) -> &'static str {
        match self {
            Self::Solid => "solid",
            Self::Frosted => "frosted",
            Self::Crystal => "crystal",
            Self::Clear => "clear",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "solid" => Self::Solid,
            "crystal" => Self::Crystal,
            "clear" => Self::Clear,
            _ => Self::Frosted,
        }
    }

    pub fn label(self, fr: bool) -> &'static str {
        match (self, fr) {
            (Self::Solid, true) => "Solide",
            (Self::Solid, false) => "Solid",
            (Self::Frosted, true) => "Verre",
            (Self::Frosted, false) => "Frosted",
            (Self::Crystal, true) => "Cristal",
            (Self::Crystal, false) => "Crystal",
            (Self::Clear, true) => "Clair",
            (Self::Clear, false) => "Clear",
        }
    }

    pub fn root_alpha(self, plasma_enabled: bool) -> u32 {
        if !plasma_enabled {
            return match self {
                Self::Solid => 0xFF,
                Self::Frosted => 0xE6,
                Self::Crystal => 0xC4,
                Self::Clear => 0x99,
            };
        }
        match self {
            Self::Solid => 0xE8,
            Self::Frosted => 0xBA,
            Self::Crystal => 0x8C,
            Self::Clear => 0x5E,
        }
    }

    pub fn sidebar_alpha(self, plasma_enabled: bool) -> u32 {
        if !plasma_enabled {
            return match self {
                Self::Solid => 0xFF,
                Self::Frosted => 0xDE,
                Self::Crystal => 0xB8,
                Self::Clear => 0x8A,
            };
        }
        match self {
            Self::Solid => 0xDF,
            Self::Frosted => 0xAD,
            Self::Crystal => 0x7A,
            Self::Clear => 0x4E,
        }
    }

    pub fn card_alpha(self, plasma_enabled: bool) -> u32 {
        if !plasma_enabled {
            return match self {
                Self::Solid => 0xFF,
                Self::Frosted => 0xEC,
                Self::Crystal => 0xC8,
                Self::Clear => 0x9E,
            };
        }
        match self {
            Self::Solid => 0xEA,
            Self::Frosted => 0xBD,
            Self::Crystal => 0x8E,
            Self::Clear => 0x61,
        }
    }
}

#[derive(Clone, Copy)]
pub struct ColorThemeDef {
    pub id: &'static str,
    pub name: &'static str,
    pub family: ThemeFamily,
    pub light_accent: u32,
    pub dark_accent: u32,
    pub plasma_light: u32,
    pub plasma_dark: u32,
}

pub const COLOR_FILTER_PRESETS: &[u32] = &[
    0x2B5F56, 0x95A696, 0x2B4257, 0xE3B478, 0x9E9384, 0x6F6E6A, 0x383B3D, 0x2B4C7E,
];

pub const COLOR_THEMES: &[ColorThemeDef] = &[
    // Atelier & Earth (8)
    ColorThemeDef {
        id: "pine",
        name: "Pine",
        family: ThemeFamily::Atelier,
        light_accent: 0x2B5F56,
        dark_accent: 0x6CB3A4,
        plasma_light: 0x9ED2C6,
        plasma_dark: 0x1E514A,
    },
    ColorThemeDef {
        id: "sandstone",
        name: "Sandstone",
        family: ThemeFamily::Atelier,
        light_accent: 0x8C5B35,
        dark_accent: 0xE0B286,
        plasma_light: 0xEDD2B4,
        plasma_dark: 0x5C3C24,
    },
    ColorThemeDef {
        id: "terracotta",
        name: "Terracotta",
        family: ThemeFamily::Atelier,
        light_accent: 0xA64B34,
        dark_accent: 0xEB9B82,
        plasma_light: 0xF0BDA9,
        plasma_dark: 0x6E3122,
    },
    ColorThemeDef {
        id: "ochre",
        name: "Ochre",
        family: ThemeFamily::Atelier,
        light_accent: 0x8F6314,
        dark_accent: 0xE8C068,
        plasma_light: 0xF3DFA4,
        plasma_dark: 0x5E4310,
    },
    ColorThemeDef {
        id: "graphite",
        name: "Graphite",
        family: ThemeFamily::Atelier,
        light_accent: 0x3D444E,
        dark_accent: 0xB5C0CF,
        plasma_light: 0xCBD3DE,
        plasma_dark: 0x2D3542,
    },
    ColorThemeDef {
        id: "walnut",
        name: "Walnut",
        family: ThemeFamily::Atelier,
        light_accent: 0x634332,
        dark_accent: 0xD3AE96,
        plasma_light: 0xDEC6B4,
        plasma_dark: 0x4A3226,
    },
    ColorThemeDef {
        id: "limestone",
        name: "Limestone",
        family: ThemeFamily::Atelier,
        light_accent: 0x5C5B4D,
        dark_accent: 0xC9C7B2,
        plasma_light: 0xDFDECF,
        plasma_dark: 0x3E3E33,
    },
    ColorThemeDef {
        id: "obsidian",
        name: "Obsidian",
        family: ThemeFamily::Atelier,
        light_accent: 0x23262E,
        dark_accent: 0xDCE2EC,
        plasma_light: 0xC7CFD9,
        plasma_dark: 0x232938,
    },
    // Ocean & Mineral (8)
    ColorThemeDef {
        id: "fjord",
        name: "Fjord",
        family: ThemeFamily::Ocean,
        light_accent: 0x1F5673,
        dark_accent: 0x7CC0E3,
        plasma_light: 0xA6D4EA,
        plasma_dark: 0x163D54,
    },
    ColorThemeDef {
        id: "cobalt",
        name: "Cobalt",
        family: ThemeFamily::Ocean,
        light_accent: 0x254AA5,
        dark_accent: 0x86AEFF,
        plasma_light: 0xB4C9F7,
        plasma_dark: 0x1A3575,
    },
    ColorThemeDef {
        id: "cerulean",
        name: "Cerulean",
        family: ThemeFamily::Ocean,
        light_accent: 0x0F6B94,
        dark_accent: 0x6FD1F5,
        plasma_light: 0x9EE0F7,
        plasma_dark: 0x0F4866,
    },
    ColorThemeDef {
        id: "lagoon",
        name: "Lagoon",
        family: ThemeFamily::Ocean,
        light_accent: 0x0E7278,
        dark_accent: 0x63D6DB,
        plasma_light: 0x9CE3E6,
        plasma_dark: 0x0F4D52,
    },
    ColorThemeDef {
        id: "glacier",
        name: "Glacier",
        family: ThemeFamily::Ocean,
        light_accent: 0x2B6280,
        dark_accent: 0x95D4F0,
        plasma_light: 0xBDE3F5,
        plasma_dark: 0x1B445E,
    },
    ColorThemeDef {
        id: "aegean",
        name: "Aegean",
        family: ThemeFamily::Ocean,
        light_accent: 0x1B4B82,
        dark_accent: 0x7CB3F0,
        plasma_light: 0xA8CCF5,
        plasma_dark: 0x163761,
    },
    ColorThemeDef {
        id: "petrol",
        name: "Petrol",
        family: ThemeFamily::Ocean,
        light_accent: 0x1A525E,
        dark_accent: 0x6DC0CC,
        plasma_light: 0x9ECBD4,
        plasma_dark: 0x133B45,
    },
    ColorThemeDef {
        id: "abyss",
        name: "Abyss",
        family: ThemeFamily::Ocean,
        light_accent: 0x1E3459,
        dark_accent: 0x8DA9DE,
        plasma_light: 0xAEBFDF,
        plasma_dark: 0x162647,
    },
    // Botanical & Forest (8)
    ColorThemeDef {
        id: "fern",
        name: "Fern",
        family: ThemeFamily::Botanical,
        light_accent: 0x2F683E,
        dark_accent: 0x7FD192,
        plasma_light: 0xAEDEC0,
        plasma_dark: 0x1C4B2A,
    },
    ColorThemeDef {
        id: "matcha",
        name: "Matcha",
        family: ThemeFamily::Botanical,
        light_accent: 0x526B2B,
        dark_accent: 0xB5D67C,
        plasma_light: 0xCFE3AE,
        plasma_dark: 0x354A19,
    },
    ColorThemeDef {
        id: "emerald",
        name: "Emerald",
        family: ThemeFamily::Botanical,
        light_accent: 0x0F6F52,
        dark_accent: 0x63DBB2,
        plasma_light: 0x9CE6CC,
        plasma_dark: 0x0F4F3C,
    },
    ColorThemeDef {
        id: "sage",
        name: "Sage",
        family: ThemeFamily::Botanical,
        light_accent: 0x486352,
        dark_accent: 0xA5C9B2,
        plasma_light: 0xC3DACB,
        plasma_dark: 0x2F4538,
    },
    ColorThemeDef {
        id: "olive",
        name: "Olive",
        family: ThemeFamily::Botanical,
        light_accent: 0x595E26,
        dark_accent: 0xC9CF7A,
        plasma_light: 0xD9DEC0,
        plasma_dark: 0x3C4018,
    },
    ColorThemeDef {
        id: "jade",
        name: "Jade",
        family: ThemeFamily::Botanical,
        light_accent: 0x1D6B5F,
        dark_accent: 0x70D6C5,
        plasma_light: 0xA3E0D6,
        plasma_dark: 0x134A42,
    },
    ColorThemeDef {
        id: "spruce",
        name: "Spruce",
        family: ThemeFamily::Botanical,
        light_accent: 0x1E594F,
        dark_accent: 0x78C7B8,
        plasma_light: 0xA8D6CC,
        plasma_dark: 0x164039,
    },
    ColorThemeDef {
        id: "mint",
        name: "Mint",
        family: ThemeFamily::Botanical,
        light_accent: 0x137563,
        dark_accent: 0x6CE3CC,
        plasma_light: 0xA1ECDD,
        plasma_dark: 0x114F43,
    },
    // Twilight & Violet (8)
    ColorThemeDef {
        id: "indigo",
        name: "Indigo",
        family: ThemeFamily::Twilight,
        light_accent: 0x3C3A9E,
        dark_accent: 0xA19EFF,
        plasma_light: 0xC0BFF7,
        plasma_dark: 0x29276E,
    },
    ColorThemeDef {
        id: "iris",
        name: "Iris",
        family: ThemeFamily::Twilight,
        light_accent: 0x5838A8,
        dark_accent: 0xB79EFF,
        plasma_light: 0xCBBFF7,
        plasma_dark: 0x3B2473,
    },
    ColorThemeDef {
        id: "plum",
        name: "Plum",
        family: ThemeFamily::Twilight,
        light_accent: 0x732F64,
        dark_accent: 0xE397D0,
        plasma_light: 0xE8BDD9,
        plasma_dark: 0x521F46,
    },
    ColorThemeDef {
        id: "orchid",
        name: "Orchid",
        family: ThemeFamily::Twilight,
        light_accent: 0x862E8A,
        dark_accent: 0xEC99F0,
        plasma_light: 0xEBC0F0,
        plasma_dark: 0x5E1E61,
    },
    ColorThemeDef {
        id: "amethyst",
        name: "Amethyst",
        family: ThemeFamily::Twilight,
        light_accent: 0x6A3299,
        dark_accent: 0xCA9BFF,
        plasma_light: 0xD9C0F5,
        plasma_dark: 0x49216B,
    },
    ColorThemeDef {
        id: "dusk",
        name: "Dusk",
        family: ThemeFamily::Twilight,
        light_accent: 0x484878,
        dark_accent: 0xB2B2E8,
        plasma_light: 0xC7C7E8,
        plasma_dark: 0x313159,
    },
    ColorThemeDef {
        id: "mulberry",
        name: "Mulberry",
        family: ThemeFamily::Twilight,
        light_accent: 0x70294C,
        dark_accent: 0xE38FB8,
        plasma_light: 0xE8BCCF,
        plasma_dark: 0x521C36,
    },
    ColorThemeDef {
        id: "wisteria",
        name: "Wisteria",
        family: ThemeFamily::Twilight,
        light_accent: 0x5C4B8A,
        dark_accent: 0xC3B4F0,
        plasma_light: 0xD3CAF0,
        plasma_dark: 0x3F3263,
    },
    // Ember & Solar (8)
    ColorThemeDef {
        id: "crimson",
        name: "Crimson",
        family: ThemeFamily::Ember,
        light_accent: 0x9E2339,
        dark_accent: 0xF28A9B,
        plasma_light: 0xF2BAC4,
        plasma_dark: 0x6B1626,
    },
    ColorThemeDef {
        id: "coral",
        name: "Coral",
        family: ThemeFamily::Ember,
        light_accent: 0xB54032,
        dark_accent: 0xF59B8E,
        plasma_light: 0xF7C1B8,
        plasma_dark: 0x73281F,
    },
    ColorThemeDef {
        id: "vermilion",
        name: "Vermilion",
        family: ThemeFamily::Ember,
        light_accent: 0xB03A1E,
        dark_accent: 0xF59573,
        plasma_light: 0xF5C0A8,
        plasma_dark: 0x732512,
    },
    ColorThemeDef {
        id: "copper",
        name: "Copper",
        family: ThemeFamily::Ember,
        light_accent: 0x964926,
        dark_accent: 0xE8A17A,
        plasma_light: 0xF0C6AD,
        plasma_dark: 0x663018,
    },
    ColorThemeDef {
        id: "rosewood",
        name: "Rosewood",
        family: ThemeFamily::Ember,
        light_accent: 0x8F334B,
        dark_accent: 0xEB96AC,
        plasma_light: 0xF0C0CC,
        plasma_dark: 0x612132,
    },
    ColorThemeDef {
        id: "garnet",
        name: "Garnet",
        family: ThemeFamily::Ember,
        light_accent: 0x7D1E2E,
        dark_accent: 0xE08493,
        plasma_light: 0xE6B3BC,
        plasma_dark: 0x571420,
    },
    ColorThemeDef {
        id: "marigold",
        name: "Marigold",
        family: ThemeFamily::Ember,
        light_accent: 0x9C550E,
        dark_accent: 0xF5B867,
        plasma_light: 0xF7D9A6,
        plasma_dark: 0x66380A,
    },
    ColorThemeDef {
        id: "magenta",
        name: "Magenta",
        family: ThemeFamily::Ember,
        light_accent: 0x9E1E63,
        dark_accent: 0xF285BF,
        plasma_light: 0xF5B5D6,
        plasma_dark: 0x6B1343,
    },
];

pub fn get_theme(id: &str) -> &'static ColorThemeDef {
    COLOR_THEMES
        .iter()
        .find(|t| t.id == id)
        .unwrap_or(&COLOR_THEMES[0])
}

pub fn contrast_fg(bg_hex: u32) -> u32 {
    let r = ((bg_hex >> 16) & 0xFF) as f32 / 255.0;
    let g = ((bg_hex >> 8) & 0xFF) as f32 / 255.0;
    let b = (bg_hex & 0xFF) as f32 / 255.0;
    let lin = |c: f32| {
        if c <= 0.03928 {
            c / 12.92
        } else {
            ((c + 0.055) / 1.055).powf(2.4)
        }
    };
    let lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    let contrast_white = 1.05 / (lum + 0.05);
    let contrast_dark = (lum + 0.05) / 0.0555;
    if contrast_white >= contrast_dark {
        0xFFFFFF
    } else {
        0x0F1012
    }
}

pub fn rgb_distance(a: u32, b: u32) -> u32 {
    let dr = (((a >> 16) & 0xFF) as i32 - ((b >> 16) & 0xFF) as i32).abs();
    let dg = (((a >> 8) & 0xFF) as i32 - ((b >> 8) & 0xFF) as i32).abs();
    let db = ((a & 0xFF) as i32 - (b & 0xFF) as i32).abs();
    (dr + dg + db) as u32
}

pub fn tint_hex(base: u32, tint: u32, amount: f32) -> u32 {
    let mix = |a: u32, b: u32| -> u32 {
        let out = a as f32 * (1.0 - amount) + b as f32 * amount;
        out.round().clamp(0.0, 255.0) as u32
    };
    let r = mix((base >> 16) & 0xFF, (tint >> 16) & 0xFF);
    let g = mix((base >> 8) & 0xFF, (tint >> 8) & 0xFF);
    let b = mix(base & 0xFF, tint & 0xFF);
    (r << 16) | (g << 8) | b
}

pub fn with_alpha(rgb_hex: u32, alpha: u32) -> u32 {
    (rgb_hex << 8) | (alpha & 0xFF)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn has_forty_themes() {
        assert_eq!(COLOR_THEMES.len(), 40);
    }

    #[test]
    fn contrast_picks_legible_fg() {
        assert_eq!(contrast_fg(0x2B5F56), 0xFFFFFF);
        assert_eq!(contrast_fg(0x6CB3A4), 0x0F1012);
    }

    #[test]
    fn distance_zero_for_same_color() {
        assert_eq!(rgb_distance(0x2B5F56, 0x2B5F56), 0);
        assert!(rgb_distance(0x000000, 0xFFFFFF) > 700);
    }
}
