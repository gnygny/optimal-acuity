#[derive(Clone, Copy, PartialEq, Eq)]
pub enum ThemeFamily {
    All,
    Atelier,
    Ocean,
    Botanical,
    Twilight,
    Ember,
    Abstract,
}

impl ThemeFamily {
    pub const ALL: &'static [ThemeFamily] = &[
        Self::All,
        Self::Atelier,
        Self::Ocean,
        Self::Botanical,
        Self::Twilight,
        Self::Ember,
        Self::Abstract,
    ];

    pub fn as_id(self) -> &'static str {
        match self {
            Self::All => "all",
            Self::Atelier => "atelier",
            Self::Ocean => "ocean",
            Self::Botanical => "botanical",
            Self::Twilight => "twilight",
            Self::Ember => "ember",
            Self::Abstract => "abstract",
        }
    }

    pub fn from_id(id: &str) -> Self {
        match id {
            "atelier" => Self::Atelier,
            "ocean" => Self::Ocean,
            "botanical" => Self::Botanical,
            "twilight" => Self::Twilight,
            "ember" => Self::Ember,
            "abstract" => Self::Abstract,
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
            (Self::Abstract, true) => "Abstrait",
            (Self::Abstract, false) => "Abstract",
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
    pub plasma_light: [u32; 4],
    pub plasma_dark: [u32; 4],
}

pub const COLOR_FILTER_PRESETS: &[u32] = &[
    0x2B5F56, 0x95A696, 0x2B4257, 0xE3B478, 0x9E9384, 0x6F6E6A, 0x383B3D, 0x2B4C7E,
];

pub const COLOR_THEMES: &[ColorThemeDef] = &[
    ColorThemeDef {
        id: "pine",
        name: "Pine",
        family: ThemeFamily::Atelier,
        light_accent: 0x2B5F56,
        dark_accent: 0x6CB3A4,
        plasma_light: [0x9ED2C6, 0xE5D3B3, 0xB6C9C4, 0xD7E5DE],
        plasma_dark: [0x1E514A, 0x2B414D, 0x4A4331, 0x143330],
    },
    ColorThemeDef {
        id: "sandstone",
        name: "Sandstone",
        family: ThemeFamily::Atelier,
        light_accent: 0x8C5B35,
        dark_accent: 0xE0B286,
        plasma_light: [0xEDD2B4, 0xDFB695, 0xE8DDD0, 0xF0C79C],
        plasma_dark: [0x5C3C24, 0x3D3229, 0x6B4E37, 0x2B231E],
    },
    ColorThemeDef {
        id: "terracotta",
        name: "Terracotta",
        family: ThemeFamily::Atelier,
        light_accent: 0xA64B34,
        dark_accent: 0xEB9B82,
        plasma_light: [0xF0BDA9, 0xE6A88E, 0xEBD5B8, 0xD9B6AB],
        plasma_dark: [0x6E3122, 0x4D2B27, 0x6E4934, 0x2F1D1B],
    },
    ColorThemeDef {
        id: "ochre",
        name: "Ochre",
        family: ThemeFamily::Atelier,
        light_accent: 0x8F6314,
        dark_accent: 0xE8C068,
        plasma_light: [0xF3DFA4, 0xE6C987, 0xD9DFC8, 0xF2E5C4],
        plasma_dark: [0x5E4310, 0x403B24, 0x6E5120, 0x2B2413],
    },
    ColorThemeDef {
        id: "graphite",
        name: "Graphite",
        family: ThemeFamily::Atelier,
        light_accent: 0x3D444E,
        dark_accent: 0xB5C0CF,
        plasma_light: [0xCBD3DE, 0xD7D5D0, 0xBCC5D1, 0xE2E6EC],
        plasma_dark: [0x2D3542, 0x3B3F47, 0x242B35, 0x1C2027],
    },
    ColorThemeDef {
        id: "walnut",
        name: "Walnut",
        family: ThemeFamily::Atelier,
        light_accent: 0x634332,
        dark_accent: 0xD3AE96,
        plasma_light: [0xDEC6B4, 0xCBB3A1, 0xE5D9CA, 0xD4BFB2],
        plasma_dark: [0x4A3226, 0x332823, 0x5C4332, 0x261D19],
    },
    ColorThemeDef {
        id: "limestone",
        name: "Limestone",
        family: ThemeFamily::Atelier,
        light_accent: 0x5C5B4D,
        dark_accent: 0xC9C7B2,
        plasma_light: [0xDFDECF, 0xC9CBB9, 0xE6E1D3, 0xD4DACB],
        plasma_dark: [0x3E3E33, 0x2E332D, 0x4A4738, 0x22231E],
    },
    ColorThemeDef {
        id: "obsidian",
        name: "Obsidian",
        family: ThemeFamily::Atelier,
        light_accent: 0x23262E,
        dark_accent: 0xDCE2EC,
        plasma_light: [0xC7CFD9, 0xD6D9E2, 0xB7C1CE, 0xDEE3EA],
        plasma_dark: [0x232938, 0x303440, 0x1B2230, 0x14171F],
    },
    ColorThemeDef {
        id: "fjord",
        name: "Fjord",
        family: ThemeFamily::Ocean,
        light_accent: 0x1F5673,
        dark_accent: 0x7CC0E3,
        plasma_light: [0xA6D4EA, 0xC2DBE8, 0xB8E0D8, 0xD3DDF0],
        plasma_dark: [0x163D54, 0x1F4A59, 0x253559, 0x112536],
    },
    ColorThemeDef {
        id: "cobalt",
        name: "Cobalt",
        family: ThemeFamily::Ocean,
        light_accent: 0x254AA5,
        dark_accent: 0x86AEFF,
        plasma_light: [0xB4C9F7, 0xC9C6F5, 0xA9D6F5, 0xD6E0FA],
        plasma_dark: [0x1A3575, 0x28296B, 0x14446E, 0x111F45],
    },
    ColorThemeDef {
        id: "cerulean",
        name: "Cerulean",
        family: ThemeFamily::Ocean,
        light_accent: 0x0F6B94,
        dark_accent: 0x6FD1F5,
        plasma_light: [0x9EE0F7, 0xB3D5F5, 0xA6E8DD, 0xCFEAFA],
        plasma_dark: [0x0F4866, 0x153966, 0x125959, 0x0B283A],
    },
    ColorThemeDef {
        id: "lagoon",
        name: "Lagoon",
        family: ThemeFamily::Ocean,
        light_accent: 0x0E7278,
        dark_accent: 0x63D6DB,
        plasma_light: [0x9CE3E6, 0xA7DCEB, 0xB6E6C8, 0xC6EEF0],
        plasma_dark: [0x0F4D52, 0x123F5C, 0x16523F, 0x0B2D33],
    },
    ColorThemeDef {
        id: "glacier",
        name: "Glacier",
        family: ThemeFamily::Ocean,
        light_accent: 0x2B6280,
        dark_accent: 0x95D4F0,
        plasma_light: [0xBDE3F5, 0xD1E0F0, 0xC3ECEA, 0xE2F0F7],
        plasma_dark: [0x1B445E, 0x2A3F59, 0x1D4D54, 0x132736],
    },
    ColorThemeDef {
        id: "aegean",
        name: "Aegean",
        family: ThemeFamily::Ocean,
        light_accent: 0x1B4B82,
        dark_accent: 0x7CB3F0,
        plasma_light: [0xA8CCF5, 0xBBD8F0, 0xB3C8EB, 0xD4E4F7],
        plasma_dark: [0x163761, 0x1D466E, 0x282F63, 0x10213D],
    },
    ColorThemeDef {
        id: "petrol",
        name: "Petrol",
        family: ThemeFamily::Ocean,
        light_accent: 0x1A525E,
        dark_accent: 0x6DC0CC,
        plasma_light: [0x9ECBD4, 0xB5CBD4, 0xA2D4C6, 0xD1E3E6],
        plasma_dark: [0x133B45, 0x1F3A47, 0x17473E, 0x0E242B],
    },
    ColorThemeDef {
        id: "abyss",
        name: "Abyss",
        family: ThemeFamily::Ocean,
        light_accent: 0x1E3459,
        dark_accent: 0x8DA9DE,
        plasma_light: [0xAEBFDF, 0xC4C2E0, 0xA3C5DB, 0xD4DCEF],
        plasma_dark: [0x162647, 0x26214A, 0x13354C, 0x0E172E],
    },
    ColorThemeDef {
        id: "fern",
        name: "Fern",
        family: ThemeFamily::Botanical,
        light_accent: 0x2F683E,
        dark_accent: 0x7FD192,
        plasma_light: [0xAEDEC0, 0xC9E3B6, 0xA7D6C8, 0xD8ECD8],
        plasma_dark: [0x1C4B2A, 0x2D4F24, 0x17473B, 0x112B1B],
    },
    ColorThemeDef {
        id: "matcha",
        name: "Matcha",
        family: ThemeFamily::Botanical,
        light_accent: 0x526B2B,
        dark_accent: 0xB5D67C,
        plasma_light: [0xCFE3AE, 0xDCE5B8, 0xB8DBB8, 0xEAEED4],
        plasma_dark: [0x354A19, 0x4A4E1E, 0x214526, 0x1F2B11],
    },
    ColorThemeDef {
        id: "emerald",
        name: "Emerald",
        family: ThemeFamily::Botanical,
        light_accent: 0x0F6F52,
        dark_accent: 0x63DBB2,
        plasma_light: [0x9CE6CC, 0xB2E8B8, 0xA1DCE0, 0xCCF0E3],
        plasma_dark: [0x0F4F3C, 0x16522C, 0x104554, 0x0B2E24],
    },
    ColorThemeDef {
        id: "sage",
        name: "Sage",
        family: ThemeFamily::Botanical,
        light_accent: 0x486352,
        dark_accent: 0xA5C9B2,
        plasma_light: [0xC3DACB, 0xCFD9C3, 0xB8D4CE, 0xE0EAE2],
        plasma_dark: [0x2F4538, 0x3B4530, 0x25403B, 0x1C2922],
    },
    ColorThemeDef {
        id: "olive",
        name: "Olive",
        family: ThemeFamily::Botanical,
        light_accent: 0x595E26,
        dark_accent: 0xC9CF7A,
        plasma_light: [0xD9DEC0, 0xE3D9B0, 0xC4D4B0, 0xEAEBD6],
        plasma_dark: [0x3C4018, 0x4F421D, 0x2B3B1E, 0x222610],
    },
    ColorThemeDef {
        id: "jade",
        name: "Jade",
        family: ThemeFamily::Botanical,
        light_accent: 0x1D6B5F,
        dark_accent: 0x70D6C5,
        plasma_light: [0xA3E0D6, 0xB3DCE6, 0xB0E0C4, 0xD1EFEA],
        plasma_dark: [0x134A42, 0x174254, 0x1A4F33, 0x0D2B27],
    },
    ColorThemeDef {
        id: "spruce",
        name: "Spruce",
        family: ThemeFamily::Botanical,
        light_accent: 0x1E594F,
        dark_accent: 0x78C7B8,
        plasma_light: [0xA8D6CC, 0xB8CFD6, 0xB5D9C0, 0xD4E6E1],
        plasma_dark: [0x164039, 0x1D3947, 0x1C452B, 0x0E2623],
    },
    ColorThemeDef {
        id: "mint",
        name: "Mint",
        family: ThemeFamily::Botanical,
        light_accent: 0x137563,
        dark_accent: 0x6CE3CC,
        plasma_light: [0xA1ECDD, 0xB8EBD0, 0xAEE0F0, 0xD4F5EE],
        plasma_dark: [0x114F43, 0x155237, 0x12465C, 0x0C2E28],
    },
    ColorThemeDef {
        id: "indigo",
        name: "Indigo",
        family: ThemeFamily::Twilight,
        light_accent: 0x3C3A9E,
        dark_accent: 0xA19EFF,
        plasma_light: [0xC0BFF7, 0xD6BDF5, 0xB0CCF5, 0xDFDFFA],
        plasma_dark: [0x29276E, 0x40246B, 0x1C356E, 0x171640],
    },
    ColorThemeDef {
        id: "iris",
        name: "Iris",
        family: ThemeFamily::Twilight,
        light_accent: 0x5838A8,
        dark_accent: 0xB79EFF,
        plasma_light: [0xCBBFF7, 0xE3C0F5, 0xB8CBF5, 0xE4DFFA],
        plasma_dark: [0x3B2473, 0x52246E, 0x21356B, 0x211542],
    },
    ColorThemeDef {
        id: "plum",
        name: "Plum",
        family: ThemeFamily::Twilight,
        light_accent: 0x732F64,
        dark_accent: 0xE397D0,
        plasma_light: [0xE8BDD9, 0xD6C0F0, 0xF0C7CF, 0xEFDFEC],
        plasma_dark: [0x521F46, 0x3E225E, 0x5C2637, 0x2E1328],
    },
    ColorThemeDef {
        id: "orchid",
        name: "Orchid",
        family: ThemeFamily::Twilight,
        light_accent: 0x862E8A,
        dark_accent: 0xEC99F0,
        plasma_light: [0xEBC0F0, 0xD9C0F7, 0xF5C4D8, 0xF2DDF5],
        plasma_dark: [0x5E1E61, 0x42206B, 0x662447, 0x331236],
    },
    ColorThemeDef {
        id: "amethyst",
        name: "Amethyst",
        family: ThemeFamily::Twilight,
        light_accent: 0x6A3299,
        dark_accent: 0xCA9BFF,
        plasma_light: [0xD9C0F5, 0xEBC0EC, 0xBFC9F5, 0xE9DFF7],
        plasma_dark: [0x49216B, 0x5E2466, 0x26316B, 0x28143D],
    },
    ColorThemeDef {
        id: "dusk",
        name: "Dusk",
        family: ThemeFamily::Twilight,
        light_accent: 0x484878,
        dark_accent: 0xB2B2E8,
        plasma_light: [0xC7C7E8, 0xDBC7E3, 0xBFCFE8, 0xE0E0F0],
        plasma_dark: [0x313159, 0x452E52, 0x263B59, 0x1D1D36],
    },
    ColorThemeDef {
        id: "mulberry",
        name: "Mulberry",
        family: ThemeFamily::Twilight,
        light_accent: 0x70294C,
        dark_accent: 0xE38FB8,
        plasma_light: [0xE8BCCF, 0xDAC0EB, 0xF0C7BF, 0xF0DFE6],
        plasma_dark: [0x521C36, 0x3F2157, 0x5E2B2B, 0x2E1120],
    },
    ColorThemeDef {
        id: "wisteria",
        name: "Wisteria",
        family: ThemeFamily::Twilight,
        light_accent: 0x5C4B8A,
        dark_accent: 0xC3B4F0,
        plasma_light: [0xD3CAF0, 0xE3C9EB, 0xC4D4F0, 0xE8E3F5],
        plasma_dark: [0x3F3263, 0x4E2F5E, 0x2A3B63, 0x241D38],
    },
    ColorThemeDef {
        id: "crimson",
        name: "Crimson",
        family: ThemeFamily::Ember,
        light_accent: 0x9E2339,
        dark_accent: 0xF28A9B,
        plasma_light: [0xF2BAC4, 0xEBC0DF, 0xF5CDB5, 0xF7DFE3],
        plasma_dark: [0x6B1626, 0x541E45, 0x6E3622, 0x380E17],
    },
    ColorThemeDef {
        id: "coral",
        name: "Coral",
        family: ThemeFamily::Ember,
        light_accent: 0xB54032,
        dark_accent: 0xF59B8E,
        plasma_light: [0xF7C1B8, 0xF5CEB0, 0xF0B8CD, 0xFAE1DC],
        plasma_dark: [0x73281F, 0x6B3D20, 0x63213D, 0x3B1612],
    },
    ColorThemeDef {
        id: "vermilion",
        name: "Vermilion",
        family: ThemeFamily::Ember,
        light_accent: 0xB03A1E,
        dark_accent: 0xF59573,
        plasma_light: [0xF5C0A8, 0xF7D2A3, 0xF0B6C2, 0xFAE3D7],
        plasma_dark: [0x732512, 0x6B4214, 0x612232, 0x3B150B],
    },
    ColorThemeDef {
        id: "copper",
        name: "Copper",
        family: ThemeFamily::Ember,
        light_accent: 0x964926,
        dark_accent: 0xE8A17A,
        plasma_light: [0xF0C6AD, 0xEBD4B0, 0xE0B8B8, 0xF5E3D7],
        plasma_dark: [0x663018, 0x59421E, 0x542A2D, 0x331A0F],
    },
    ColorThemeDef {
        id: "rosewood",
        name: "Rosewood",
        family: ThemeFamily::Ember,
        light_accent: 0x8F334B,
        dark_accent: 0xEB96AC,
        plasma_light: [0xF0C0CC, 0xE6C2DE, 0xF0CBC0, 0xF5DFE5],
        plasma_dark: [0x612132, 0x4F244A, 0x613329, 0x33131C],
    },
    ColorThemeDef {
        id: "garnet",
        name: "Garnet",
        family: ThemeFamily::Ember,
        light_accent: 0x7D1E2E,
        dark_accent: 0xE08493,
        plasma_light: [0xE6B3BC, 0xDBB8CE, 0xE8C3B3, 0xF0D8DC],
        plasma_dark: [0x571420, 0x4A1B3B, 0x592F20, 0x2E0C13],
    },
    ColorThemeDef {
        id: "marigold",
        name: "Marigold",
        family: ThemeFamily::Ember,
        light_accent: 0x9C550E,
        dark_accent: 0xF5B867,
        plasma_light: [0xF7D9A6, 0xF5C4A6, 0xEAE3B8, 0xFAEAD2],
        plasma_dark: [0x66380A, 0x662F18, 0x4F4619, 0x361E07],
    },
    ColorThemeDef {
        id: "magenta",
        name: "Magenta",
        family: ThemeFamily::Ember,
        light_accent: 0x9E1E63,
        dark_accent: 0xF285BF,
        plasma_light: [0xF5B5D6, 0xDEC0F5, 0xF7C2BD, 0xFADEEB],
        plasma_dark: [0x6B1343, 0x491E6B, 0x6E2631, 0x380C24],
    },
    ColorThemeDef {
        id: "chroma_veil",
        name: "Chroma Veil",
        family: ThemeFamily::Abstract,
        light_accent: 0x1D5E6B,
        dark_accent: 0x78D0DE,
        plasma_light: [0x9AD9E0, 0xF0C0D8, 0xF2D8A8, 0xC6CEF5],
        plasma_dark: [0x134454, 0x572245, 0x5C431C, 0x242A5E],
    },
    ColorThemeDef {
        id: "prism_drift",
        name: "Prism Drift",
        family: ThemeFamily::Abstract,
        light_accent: 0x3948A8,
        dark_accent: 0x9AA8FF,
        plasma_light: [0xA6DDF7, 0xD2BAFA, 0xF7BEA8, 0xF2E2AD],
        plasma_dark: [0x143B5E, 0x3E226E, 0x63292E, 0x4F3E18],
    },
    ColorThemeDef {
        id: "bauhaus_echo",
        name: "Bauhaus Echo",
        family: ThemeFamily::Abstract,
        light_accent: 0x1E438A,
        dark_accent: 0x82B0FF,
        plasma_light: [0xB3CBF7, 0xF2B8A8, 0xF2DDA0, 0xEAE2D3],
        plasma_dark: [0x162F66, 0x662620, 0x5E4716, 0x2B2520],
    },
    ColorThemeDef {
        id: "vapor_marble",
        name: "Vapor Marble",
        family: ThemeFamily::Abstract,
        light_accent: 0x6E447A,
        dark_accent: 0xD9A8E6,
        plasma_light: [0xF2C6DA, 0xB6E6DA, 0xD6C2F5, 0xE8E4F0],
        plasma_dark: [0x592647, 0x184A45, 0x3B2861, 0x23202E],
    },
    ColorThemeDef {
        id: "glass_mirage",
        name: "Glass Mirage",
        family: ThemeFamily::Abstract,
        light_accent: 0x23666D,
        dark_accent: 0x80D4DB,
        plasma_light: [0xB0E6EB, 0xEED8C0, 0xC4D0DE, 0xEDF2F5],
        plasma_dark: [0x16474D, 0x543F2C, 0x24303D, 0x182126],
    },
    ColorThemeDef {
        id: "solstice_arc",
        name: "Solstice Arc",
        family: ThemeFamily::Abstract,
        light_accent: 0xA64628,
        dark_accent: 0xFA9F7A,
        plasma_light: [0xF7D59C, 0xF7B89C, 0xD8B4E8, 0xFAE8D7],
        plasma_dark: [0x634014, 0x6E2A1A, 0x4D235C, 0x331A17],
    },
    ColorThemeDef {
        id: "neon_silk",
        name: "Neon Silk",
        family: ThemeFamily::Abstract,
        light_accent: 0x6424A6,
        dark_accent: 0xC994FF,
        plasma_light: [0xCBB8FF, 0xF7B0E0, 0xA1E3F7, 0xF0D4FA],
        plasma_dark: [0x321A6E, 0x6B1852, 0x124666, 0x261445],
    },
    ColorThemeDef {
        id: "spectral_ink",
        name: "Spectral Ink",
        family: ThemeFamily::Abstract,
        light_accent: 0x1E4D59,
        dark_accent: 0x74C7D9,
        plasma_light: [0xA6D2D9, 0xD6E8A6, 0xBAC4F0, 0xDCE6EB],
        plasma_dark: [0x143842, 0x374A1C, 0x212B5E, 0x132029],
    },
    ColorThemeDef {
        id: "liquid_quartz",
        name: "Liquid Quartz",
        family: ThemeFamily::Abstract,
        light_accent: 0x8A4763,
        dark_accent: 0xE8A5C1,
        plasma_light: [0xF5CADB, 0xC9E6F2, 0xDFCCF5, 0xF7F0F2],
        plasma_dark: [0x5C243D, 0x1F3F52, 0x42285E, 0x291D26],
    },
    ColorThemeDef {
        id: "opal_vortex",
        name: "Opal Vortex",
        family: ThemeFamily::Abstract,
        light_accent: 0x1E6966,
        dark_accent: 0x7AE0DC,
        plasma_light: [0xA6EBD6, 0xB3D9FA, 0xF7CEB8, 0xDEC8F5],
        plasma_dark: [0x144F40, 0x183C66, 0x613426, 0x3C225E],
    },
    ColorThemeDef {
        id: "meridian_fog",
        name: "Meridian Fog",
        family: ThemeFamily::Abstract,
        light_accent: 0x39556E,
        dark_accent: 0x99BDD9,
        plasma_light: [0xBDD4E6, 0xC9DBCE, 0xE8DAC4, 0xDFE5EB],
        plasma_dark: [0x20354A, 0x263D31, 0x4A3D29, 0x1B2229],
    },
    ColorThemeDef {
        id: "fracture_gold",
        name: "Fracture Gold",
        family: ThemeFamily::Abstract,
        light_accent: 0x855E17,
        dark_accent: 0xE8C26A,
        plasma_light: [0xF2DFA4, 0xA8C9C9, 0xE0BE9C, 0xEFE9DC],
        plasma_dark: [0x593E12, 0x173E42, 0x4F321E, 0x242018],
    },
    ColorThemeDef {
        id: "velvet_static",
        name: "Velvet Static",
        family: ThemeFamily::Abstract,
        light_accent: 0x73294D,
        dark_accent: 0xE691BA,
        plasma_light: [0xE6BAD4, 0xF0B6BE, 0xA8CFD4, 0xD6CCE8],
        plasma_dark: [0x4D1A3B, 0x5E1E2B, 0x174047, 0x292040],
    },
    ColorThemeDef {
        id: "chromatic_dust",
        name: "Chromatic Dust",
        family: ThemeFamily::Abstract,
        light_accent: 0x8F5040,
        dark_accent: 0xEBAC9B,
        plasma_light: [0xF5CBB5, 0xC7CCF5, 0xC2DEC9, 0xF0EBE6],
        plasma_dark: [0x5E3024, 0x262B5C, 0x24402E, 0x2B2421],
    },
    ColorThemeDef {
        id: "lumen_fold",
        name: "Lumen Fold",
        family: ThemeFamily::Abstract,
        light_accent: 0x234C8A,
        dark_accent: 0x85B3F5,
        plasma_light: [0xF5D69E, 0xA8C7F5, 0xA8E0CC, 0xF2EFE8],
        plasma_dark: [0x5C4212, 0x173466, 0x164A3B, 0x212224],
    },
    ColorThemeDef {
        id: "aura_matrix",
        name: "Aura Matrix",
        family: ThemeFamily::Abstract,
        light_accent: 0x0F6B5D,
        dark_accent: 0x63DBC7,
        plasma_light: [0x9CE8D4, 0xA8E0F5, 0xCFC0FA, 0xDDF5F0],
        plasma_dark: [0x0F4D3F, 0x12405C, 0x382266, 0x0D2B2A],
    },
    ColorThemeDef {
        id: "monolith_mist",
        name: "Monolith Mist",
        family: ThemeFamily::Abstract,
        light_accent: 0x3D4C4A,
        dark_accent: 0xA6C2BD,
        plasma_light: [0xC7D4D1, 0xC8DCD4, 0xDCD5CB, 0xE4EAE9],
        plasma_dark: [0x24302F, 0x223630, 0x3B342B, 0x181E1E],
    },
    ColorThemeDef {
        id: "halcyon_wave",
        name: "Halcyon Wave",
        family: ThemeFamily::Abstract,
        light_accent: 0x14628A,
        dark_accent: 0x70CCF5,
        plasma_light: [0xA3DDF7, 0x9EEBD9, 0xF7EAB2, 0xCFEFF5],
        plasma_dark: [0x104261, 0x114F44, 0x544619, 0x0D2A36],
    },
    ColorThemeDef {
        id: "iridescent_ash",
        name: "Iridescent Ash",
        family: ThemeFamily::Abstract,
        light_accent: 0x52495E,
        dark_accent: 0xC9BBD9,
        plasma_light: [0xD1CDD9, 0xEAC4D4, 0xB5DAD9, 0xE6E8ED],
        plasma_dark: [0x2D2938, 0x4F293B, 0x1E4042, 0x1C1E24],
    },
    ColorThemeDef {
        id: "zenith_bloom",
        name: "Zenith Bloom",
        family: ThemeFamily::Abstract,
        light_accent: 0x692E8C,
        dark_accent: 0xD199F2,
        plasma_light: [0xD8B8FA, 0xF5B5CA, 0xF7D89C, 0xF7E1EC],
        plasma_dark: [0x421B63, 0x661D3B, 0x614212, 0x2B1436],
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
    fn has_sixty_themes() {
        assert_eq!(COLOR_THEMES.len(), 60);
        let abstract_count = COLOR_THEMES
            .iter()
            .filter(|t| t.family == ThemeFamily::Abstract)
            .count();
        assert_eq!(abstract_count, 20);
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
