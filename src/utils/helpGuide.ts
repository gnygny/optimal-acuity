import type { ActiveNavSection, SettingsTab } from '../types';

export interface LocalizedText {
  fr: string;
  en: string;
}

export type HelpActionTarget =
  | { type: 'nav'; section: ActiveNavSection }
  | { type: 'settings'; tab: SettingsTab }
  | { type: 'search'; query: string }
  | { type: 'quickWall' }
  | { type: 'saveUrl' }
  | { type: 'shortcuts' };

export interface HelpAction {
  label: LocalizedText;
  target: HelpActionTarget;
}

export interface HelpFeatureItem {
  title: LocalizedText;
  description: LocalizedText;
  code?: string;
}

export interface HelpSearchExample {
  syntax: string;
  description: LocalizedText;
  tryQuery?: string;
}

export interface HelpShortcutRow {
  keys: string;
  action: LocalizedText;
  context: LocalizedText;
}

export type HelpCategoryId =
  | 'getting-started'
  | 'importing'
  | 'formats'
  | 'browsing'
  | 'search'
  | 'canvas'
  | 'inspector'
  | 'statistics'
  | 'ai-mcp'
  | 'local-api'
  | 'plugins'
  | 'themes-sync'
  | 'vault-native'
  | 'shortcuts';

export interface HelpSection {
  id: HelpCategoryId;
  group: 'basics' | 'workflow' | 'power' | 'system';
  shortLabel: LocalizedText;
  title: LocalizedText;
  summary: LocalizedText;
  steps?: LocalizedText[];
  features: HelpFeatureItem[];
  searchExamples?: HelpSearchExample[];
  shortcuts?: HelpShortcutRow[];
  tip?: LocalizedText;
  actions?: HelpAction[];
}

export const HELP_GROUPS: Array<{ id: HelpSection['group']; label: LocalizedText }> = [
  { id: 'basics', label: { fr: 'Essentiels', en: 'Essentials' } },
  { id: 'workflow', label: { fr: 'Organisation & Création', en: 'Organize & Create' } },
  { id: 'power', label: { fr: 'Recherche, IA & API', en: 'Search, AI & API' } },
  { id: 'system', label: { fr: 'Système & Raccourcis', en: 'System & Shortcuts' } },
];

export const HELP_QUICK_START: Array<{
  step: string;
  title: LocalizedText;
  description: LocalizedText;
  action: HelpAction;
}> = [
  {
    step: '01',
    title: { fr: 'Importer & capturer', en: 'Import & capture' },
    description: {
      fr: 'Glissez des fichiers, enregistrez une URL web ou importez une bibliothèque Eagle sans rien déplacer.',
      en: 'Drop files, save any web URL, or import an Eagle library without moving originals.',
    },
    action: { label: { fr: 'Enregistrer une URL', en: 'Save a URL' }, target: { type: 'saveUrl' } },
  },
  {
    step: '02',
    title: { fr: 'Chercher précisément', en: 'Search with precision' },
    description: {
      fr: 'Combinez opérateurs booléens, filtres techniques, couleur dominante ou description en langage naturel.',
      en: 'Combine boolean logic, technical fields, dominant color, or natural-language queries.',
    },
    action: {
      label: { fr: 'Essayer rating:>=4', en: 'Try rating:>=4' },
      target: { type: 'search', query: 'rating:>=4' },
    },
  },
  {
    step: '03',
    title: { fr: 'Organiser & assembler', en: 'Organize & compose' },
    description: {
      fr: 'Créez des piles, renommez par lot, comparez 2 à 4 fichiers ou composez un moodboard infini dans Canvas Yarn.',
      en: 'Build stacks, batch-rename, compare 2–4 items side by side, or compose boards in Yarn Canvas.',
    },
    action: {
      label: { fr: 'Ouvrir Canvas Yarn', en: 'Open Yarn Canvas' },
      target: { type: 'nav', section: 'canvas' },
    },
  },
  {
    step: '04',
    title: { fr: 'Connecter IA, API & coffre', en: 'Connect AI, API & vault' },
    description: {
      fr: 'Pilotez votre bibliothèque via MCP ou l’API locale, installez des plugins isolés et verrouillez le coffre chiffré.',
      en: 'Control your library via MCP or the local HTTP API, run sandboxed plugins, and lock the encrypted vault.',
    },
    action: {
      label: { fr: 'Ouvrir Connexions', en: 'Open Connections' },
      target: { type: 'settings', tab: 'connections' },
    },
  },
];

export const HELP_SECTIONS: HelpSection[] = [
  {
    id: 'getting-started',
    group: 'basics',
    shortLabel: { fr: 'Prise en main', en: 'Start' },
    title: { fr: 'Prise en main & navigation', en: 'Getting Started & Navigation' },
    summary: {
      fr: 'Une application locale-first qui garde vos fichiers sur votre machine, structurée autour d’une barre latérale claire et de raccourcis rapides.',
      en: 'A local-first library that keeps your files on your device, structured around a clear sidebar and fast keyboard workflows.',
    },
    steps: [
      {
        fr: 'Utilisez la barre latérale gauche pour naviguer entre la Bibliothèque, les dossiers, les dossiers intelligents et Canvas Yarn.',
        en: 'Use the left sidebar to switch between the Library, folders, smart folders, and Yarn Canvas.',
      },
      {
        fr: 'En bas de la barre latérale, accédez dans l’ordre à Statistiques, Aide, Réglages, puis au thème clair/sombre et aux 10 langues.',
        en: 'At the bottom of the sidebar, open Statistics, Help, Settings, followed by the Light/Dark toggle and 10-language selector.',
      },
      {
        fr: 'Appuyez sur ⌘K (ou Ctrl+K) à tout moment pour lancer le Quick Wall et ouvrir un fichier ou une commande en quelques frappes.',
        en: 'Press ⌘K (or Ctrl+K) anywhere to open Quick Wall and jump to any asset or action in seconds.',
      },
      {
        fr: 'Sur mobile, ouvrez le tiroir latéral depuis le bouton menu en haut à gauche pour accéder à toutes les sections.',
        en: 'On mobile screens, open the slide-over drawer from the top-left menu button to reach every section.',
      },
    ],
    features: [
      {
        title: { fr: 'Bibliothèque principale', en: 'Main Library' },
        description: {
          fr: 'Vue centrale regroupant tous vos fichiers actifs, non triés, récemment utilisés, doublons détectés et corbeille.',
          en: 'Central workspace grouping all active files, unsorted inbox, recently used, detected duplicates, and trash.',
        },
      },
      {
        title: { fr: 'Quick Wall (⌘K / Ctrl+K)', en: 'Quick Wall (⌘K / Ctrl+K)' },
        description: {
          fr: 'Palette instantanée en plein écran pour filtrer les fichiers visuellement, copier un tag ou sauter vers un dossier.',
          en: 'Instant fullscreen switcher to visually filter assets, inspect tags, or jump directly to any item.',
        },
      },
      {
        title: { fr: 'Clair / Sombre & 10 langues', en: 'Light / Dark & 10 Languages' },
        description: {
          fr: 'Basculez entre modes clair et sombre et choisissez parmi Français, English, 中文, 日本語, 한국어, Deutsch, Español, Português et Русский.',
          en: 'Toggle Light and Dark modes and switch across 10 languages right from the bottom of the sidebar.',
        },
      },
      {
        title: { fr: 'Fonctionnement 100 % local', en: '100% Local-First Operation' },
        description: {
          fr: 'Aucune télémétrie ni dépendance cloud obligatoire : vos métadonnées, thèmes et sauvegardes restent stockés localement.',
          en: 'No telemetry or mandatory cloud account: metadata, preferences, and snapshots stay on your device.',
        },
      },
    ],
    actions: [
      { label: { fr: 'Aller à la Bibliothèque', en: 'Go to Library' }, target: { type: 'nav', section: 'library' } },
      { label: { fr: 'Ouvrir Quick Wall', en: 'Open Quick Wall' }, target: { type: 'quickWall' } },
    ],
  },
  {
    id: 'importing',
    group: 'basics',
    shortLabel: { fr: 'Import', en: 'Import' },
    title: { fr: 'Importation & capture', en: 'Importing & Capturing Content' },
    summary: {
      fr: 'Ajoutez vos ressources par glisser-déposer, depuis une bibliothèque Eagle existante, en collant une URL ou via l’extension navigateur.',
      en: 'Bring files in via drag-and-drop, non-destructive Eagle library import, pasting any URL, or using the browser extension.',
    },
    steps: [
      {
        fr: 'Cliquez sur Importer ou glissez vos fichiers directement sur la grille pour les indexer instantanément.',
        en: 'Click Import or drag files directly onto the library canvas to index them immediately.',
      },
      {
        fr: 'Pour migrer depuis Eagle, ouvrez l’importateur « Depuis Eagle » : vos dossiers, tags, notes et originaux sont conservés sans déplacement destructif.',
        en: 'To migrate from Eagle, open the “From Eagle” importer: folders, tags, notes, and original files stay intact.',
      },
      {
        fr: 'Collez une URL n’importe où dans l’application (ou cliquez sur le bouton URL) pour capturer un article, une page web ou un post.',
        en: 'Paste a URL anywhere in the app (or click the Save URL button) to capture a webpage, article, or social post.',
      },
      {
        fr: 'Configurez l’extension navigateur dans Réglages → Connexions pour enregistrer par glisser-cadre ou raccourci clavier.',
        en: 'Configure the browser extension in Settings → Connections to save selections or whole pages with hotkeys.',
      },
    ],
    features: [
      {
        title: { fr: 'Import Eagle non destructif', en: 'Non-Destructive Eagle Import' },
        description: {
          fr: 'Lit la structure `.library`, préserve les hiérarchies de dossiers, notes, couleurs, notes étoilées et noms d’origine.',
          en: 'Reads `.library` archives while preserving folder trees, notes, ratings, colors, and original filenames.',
        },
      },
      {
        title: { fr: 'Capture de pages web & posts', en: 'Save Website / Post URL' },
        description: {
          fr: 'Détection automatique du type de lien, ajout de dossier et tags avant enregistrement dans la bibliothèque.',
          en: 'Automatically detects link type and lets you assign a folder and tags before saving into your library.',
        },
      },
      {
        title: { fr: 'Extension navigateur (Chrome, Edge, Brave, Arc)', en: 'Browser Extension (Chrome, Edge, Brave, Arc)' },
        description: {
          fr: 'Capture par cadre glissé, sélecteur de dossier via Alt, boutons dédiés X / Xiaohongshu / Bilibili, dossier et tags par défaut.',
          en: 'Drag-box capture, Alt folder picker, quick buttons for X / Xiaohongshu / Bilibili, plus default folder and tags.',
        },
      },
      {
        title: { fr: 'Installation hors-ligne (ZIP / MV3)', en: 'Offline Extension Install (ZIP / MV3)' },
        description: {
          fr: 'Installez le manifeste MV3 manuellement depuis `chrome://extensions` ou `edge://extensions` en mode développeur.',
          en: 'Load the MV3 manifest package manually via `chrome://extensions` or `edge://extensions` in Developer Mode.',
        },
      },
    ],
    tip: {
      fr: 'Raccourcis par défaut de l’extension : Alt+Shift+S (cadre), Alt+Shift+D (page), Alt+Shift+F (favori rapide), Alt+Shift+G (galerie).',
      en: 'Default extension hotkeys: Alt+Shift+S (area), Alt+Shift+D (page), Alt+Shift+F (quick save), Alt+Shift+G (gallery).',
    },
    actions: [
      { label: { fr: 'Enregistrer une URL', en: 'Save a URL' }, target: { type: 'saveUrl' } },
      { label: { fr: 'Configurer l’extension', en: 'Configure Extension' }, target: { type: 'settings', tab: 'connections' } },
    ],
  },
  {
    id: 'formats',
    group: 'basics',
    shortLabel: { fr: 'Formats', en: 'Formats' },
    title: { fr: 'Formats pris en charge & visionneuses natives', en: 'Supported Formats & Native Viewers' },
    summary: {
      fr: 'Chaque famille de fichiers dispose d’une présentation et d’un lecteur adaptés, sans ouvrir d’application externe.',
      en: 'Every media category has a tailored card presentation and built-in viewer so you rarely need external apps.',
    },
    features: [
      {
        title: { fr: 'Images & 10 formats RAW photo', en: 'Images & 10 Camera RAW Formats' },
        description: {
          fr: 'JPG, PNG, WebP, GIF, AVIF, SVG et RAW (DNG, CR2, CR3, NEF, ARW, RAF, ORF, RW2, PEF, SRW) avec histogramme, EXIF et recadrage non destructif.',
          en: 'JPG, PNG, WebP, GIF, AVIF, SVG, and RAW (DNG, CR2, CR3, NEF, ARW, RAF, ORF, RW2, PEF, SRW) with histogram, EXIF, and non-destructive crop.',
        },
      },
      {
        title: { fr: 'Audio & spectre haute fidélité', en: 'Audio & High-Fidelity Spectrum' },
        description: {
          fr: 'Présentation carte dédiée avec spectre d’ondes interactif, clic pour naviguer (seek), BPM et tonalité musicale.',
          en: 'Dedicated audio card layout featuring an interactive waveform spectrum, click-to-seek playback, BPM, and musical key.',
        },
      },
      {
        title: { fr: 'Vidéo & modèles 3D', en: 'Video & 3D Models' },
        description: {
          fr: 'Aperçu image par image pour les vidéos ; rendu Matériau / Argile / Normales et compteur de faces pour les fichiers 3D.',
          en: 'Frame preview and playback controls for videos; Material / Clay / Normals shading modes and face counts for 3D models.',
        },
      },
      {
        title: { fr: 'Polices, tableurs & design', en: 'Fonts, Spreadsheets & Design Files' },
        description: {
          fr: 'Testez les graisses et copiez des glyphes de police ; parcourez les lignes/formules CSV ; inspectez vos fichiers PSD/Figma/design.',
          en: 'Preview font weights and copy glyphs; browse CSV rows and formulas; inspect PSD and design source assets.',
        },
      },
      {
        title: { fr: 'PDF, Markdown, Code & E-books', en: 'PDF, Markdown, Code & E-books' },
        description: {
          fr: 'Surlignage de recherche plein texte dans les PDF, édition Markdown avec E + historique de versions, thèmes Papier/Sépia/Obsidienne et recherche par chapitre pour e-books.',
          en: 'Full-text PDF match highlighting, inline Markdown editing (`E`) with version history, Paper/Sepia/Obsidian ebook themes, and chapter search.',
        },
      },
      {
        title: { fr: 'Captures web & articles', en: 'Web Pages & Saved Posts' },
        description: {
          fr: 'Conservez l’URL source, l’auteur, l’extrait et les tags afin de retrouver vos inspirations en ligne même hors connexion.',
          en: 'Retain source URL, author metadata, excerpts, and tags so online references stay searchable offline.',
        },
      },
    ],
    actions: [
      { label: { fr: 'Filtrer l’audio', en: 'Filter Audio' }, target: { type: 'search', query: 'format:mp3 OR format:wav OR format:flac' } },
      { label: { fr: 'Filtrer les RAW', en: 'Filter RAW' }, target: { type: 'search', query: 'format:dng OR format:cr3 OR format:arw' } },
    ],
  },
  {
    id: 'browsing',
    group: 'workflow',
    shortLabel: { fr: 'Organisation', en: 'Organize' },
    title: { fr: 'Parcours, affichage & organisation par lot', en: 'Browsing, Display & Batch Organization' },
    summary: {
      fr: 'Adaptez la densité visuelle, regroupez vos variantes en piles et traitez des dizaines de fichiers en une seule action.',
      en: 'Adjust visual density, group variations into stacks, and process dozens of assets together safely.',
    },
    steps: [
      {
        fr: 'Ouvrez le panneau Affichage pour choisir parmi 5 vues (Maçonnerie, Grille, Planche contact, Chronologie, Tableau) et régler la taille ou le ratio des tuiles.',
        en: 'Open Display options to switch across 5 views (Masonry, Grid, Contact sheet, Timeline, Table) and adjust tile size or aspect ratio.',
      },
      {
        fr: 'Activez ou masquez les légendes, métadonnées techniques, tags et palettes de couleurs sur les cartes selon vos préférences.',
        en: 'Toggle captions, technical metadata, tags, and color palettes on cards to keep the grid calm or information-rich.',
      },
      {
        fr: 'Cliquez sur Sélection pour cocher plusieurs fichiers et afficher la barre d’actions par lot en bas de l’écran.',
        en: 'Click Select to check multiple items and open the bottom Batch Action Bar.',
      },
      {
        fr: 'Sauvegardez n’importe quelle recherche complexe comme dossier intelligent avec le bouton + à côté des Dossiers intelligents.',
        en: 'Save any complex query as a Smart Folder using the + button beside Smart Folders in the sidebar.',
      },
    ],
    features: [
      {
        title: { fr: 'Renommage par lot (4 modes)', en: '4-Mode Batch Rename' },
        description: {
          fr: 'Numérotation séquentielle, Rechercher/Remplacer, Préfixe/Suffixe ou Modèle de champs — le nom original est toujours conservé pour revenir en arrière via « Orig. ».',
          en: 'Sequential numbering, Find/Replace, Prefix/Suffix, or Field templates — original filenames are preserved for one-click “Orig.” revert.',
        },
      },
      {
        title: { fr: 'Piles & Groupes de tags', en: 'Stacks & Tag Groups' },
        description: {
          fr: 'Regroupez les versions d’un même travail dans une pile et classez vos tags par familles pour filtrer via `taggroup:`.',
          en: 'Bundle iterations of one work into a stack and organize tags into families searchable with `taggroup:`.',
        },
      },
      {
        title: { fr: 'Comparaison côte à côte (2 à 4)', en: 'Side-by-Side Compare (2–4 Items)' },
        description: {
          fr: 'Comparez jusqu’à 4 fichiers en plein écran avec zoom synchronisé, cadrage centré non rogné et métadonnées alignées.',
          en: 'Compare up to 4 items side by side with synchronized zoom, uncropped centered framing, and aligned metadata.',
        },
      },
      {
        title: { fr: 'Doublons, Tri & Annulation', en: 'Duplicates, Sorting & Undo' },
        description: {
          fr: 'Fusionnez les doublons détectés, triez par date, note, taille, nom ou couleur, et annulez instantanément une action par lot.',
          en: 'Merge detected duplicate groups, sort by recent, rating, size, name, or color, and instantly undo batch changes.',
        },
      },
      {
        title: { fr: 'Filtre couleur & couverture', en: 'Color Filter & Coverage Slider' },
        description: {
          fr: 'Filtrez les visuels par teinte dominante et ajustez le curseur de pourcentage de présence chromatique.',
          en: 'Filter visual assets by dominant hue and tune the minimum color coverage percentage slider.',
        },
      },
    ],
    actions: [
      { label: { fr: 'Voir les doublons', en: 'View Duplicates' }, target: { type: 'search', query: 'has:stack' } },
      { label: { fr: 'Gérer les groupes de tags', en: 'Manage Tag Groups' }, target: { type: 'settings', tab: 'general' } },
    ],
  },
  {
    id: 'search',
    group: 'power',
    shortLabel: { fr: 'Recherche', en: 'Search' },
    title: { fr: 'Syntaxe de recherche complète & recherche visuelle', en: 'Complete Search Syntax & Visual Discovery' },
    summary: {
      fr: 'Combinez logique booléenne, expressions régulières, plages numériques, filtres techniques, OCR et recherche sémantique ou par image.',
      en: 'Combine boolean logic, regular expressions, numeric ranges, technical metadata, OCR, and visual or natural-language discovery.',
    },
    steps: [
      {
        fr: 'Cliquez dans la barre de recherche (⌘F / Ctrl+F) ou sur l’icône ? pour insérer rapidement un filtre.',
        en: 'Focus the search bar (⌘F / Ctrl+F) or click the ? icon to browse and insert filters on the fly.',
      },
      {
        fr: 'Activez le bouton ✦ (IA locale) pour décrire ce que vous cherchez en langage naturel (FR / EN / 中文).',
        en: 'Click the ✦ button for on-device natural-language description search (FR / EN / 中文).',
      },
      {
        fr: 'Glissez-déposez une image de référence sur la recherche ou utilisez « Trouver similaires » en mode Contenu ou Couleurs.',
        en: 'Drag and drop a reference image onto search or click “Find Similar” in Content or Colors mode.',
      },
    ],
    features: [
      {
        title: { fr: 'Opérateurs logiques & motifs', en: 'Boolean Logic & Patterns' },
        description: {
          fr: 'AND implicite, OR / `|` / `｜` / `或`, exclusion `-` ou `NOT`, parenthèses `(a OR b) -c`, joker `*`, regex `/…/` et plages `..`.',
          en: 'Implicit AND, OR / `|` / `｜` / `或`, negation `-` or `NOT`, parentheses `(a OR b) -c`, wildcard `*`, regex `/…/`, and ranges `..`.',
        },
      },
      {
        title: { fr: 'Alias multilingues & ponctuation', en: 'Multilingual Aliases & Punctuation' },
        description: {
          fr: 'Supporte les alias chinois de champs ainsi que les deux-points et guillemets pleine largeur (`：`, `“”`).',
          en: 'Supports Chinese field aliases along with full-width colons and quotation marks (`：`, `“”`).',
        },
      },
      {
        title: { fr: 'Recherche visuelle & similitude', en: 'Visual Search & Similarity' },
        description: {
          fr: 'Compare les compositions hybrides (forme + couleur) ou uniquement la palette chromatique pour retrouver des variations.',
          en: 'Match by hybrid visual content or pure color palette harmony to surface related references.',
        },
      },
    ],
    searchExamples: [
      {
        syntax: 'format:raw OR ext:png',
        description: { fr: 'Filtrer par format ou extension exacte.', en: 'Match file format or exact extension.' },
        tryQuery: 'format:raw OR ext:png',
      },
      {
        syntax: 'tag:editorial taggroup:palette -tag:draft',
        description: { fr: 'Combiner tags, groupe de tags et exclusion.', en: 'Combine tags, tag groups, and exclusions.' },
        tryQuery: 'rating:>=4 has:tag',
      },
      {
        syntax: 'folder:"Architecture" name:studio* original:DSC_*',
        description: { fr: 'Rechercher par dossier, nom courant ou nom d’origine.', en: 'Filter by folder, current name, or original filename.' },
      },
      {
        syntax: 'note:client url:behance ocr:"type" region:logo',
        description: { fr: 'Chercher dans les notes, URL, texte OCR et zones annotées.', en: 'Search inside notes, source URLs, OCR text, and image regions.' },
      },
      {
        syntax: 'shape:landscape width:>=2000 height:1000..4000 size:>2MB',
        description: { fr: 'Filtrer par orientation, résolution et poids du fichier.', en: 'Filter by aspect shape, pixel dimensions, and file size.' },
      },
      {
        syntax: 'duration:30..180 bpm:100..130 key:Am',
        description: { fr: 'Critères média pour l’audio et la vidéo.', en: 'Media timing and musical metadata for audio and video.' },
      },
      {
        syntax: 'camera:Leica iso:<=800 focal:35..85 gps:yes',
        description: { fr: 'Métadonnées EXIF de prise de vue et géolocalisation.', en: 'Camera EXIF shooting details and GPS presence.' },
      },
      {
        syntax: 'taken:2025..2026 added:last30d modified:thisyear words:>300',
        description: { fr: 'Plages de dates et nombre de mots (documents).', en: 'Date ranges and document word counts.' },
      },
      {
        syntax: 'rating:>=4 color:#2B5F56 font:Inter',
        description: { fr: 'Notes étoilées, teinte hexadécimale et famille de police.', en: 'Star rating, dominant hex color, and font family.' },
        tryQuery: 'rating:>=4',
      },
      {
        syntax: 'storage:copy|linked|missing',
        description: { fr: 'Identifier les fichiers copiés, liés ou manquants.', en: 'Check whether files are copied, linked, or missing.' },
      },
      {
        syntax: 'has:note|ocr|region|tag|url|crop|stack|installed|author',
        description: { fr: 'Vérifier la présence d’attributs ou d’annotations.', en: 'Filter by presence of specific attributes or annotations.' },
        tryQuery: 'has:note',
      },
      {
        syntax: '(/serif|grotesk/i) (minimal OR brutalist) -archive',
        description: { fr: 'Regex insensible à la casse combinée aux parenthèses.', en: 'Case-insensitive regex combined with grouped logic.' },
      },
    ],
    actions: [
      { label: { fr: 'Tester rating:>=4', en: 'Try rating:>=4' }, target: { type: 'search', query: 'rating:>=4' } },
      { label: { fr: 'Tester has:note', en: 'Try has:note' }, target: { type: 'search', query: 'has:note' } },
    ],
  },
  {
    id: 'canvas',
    group: 'workflow',
    shortLabel: { fr: 'Canvas', en: 'Canvas' },
    title: { fr: 'Canvas Yarn (moodboard infini)', en: 'Yarn Canvas (Infinite Moodboard)' },
    summary: {
      fr: 'Un espace libre pour relier vos idées, assembler des références, annoter à main levée et préparer des directions artistiques.',
      en: 'A freeform board to connect references, attach sticky notes, sketch annotations, and map out art direction.',
    },
    steps: [
      {
        fr: 'Ouvrez Canvas Yarn depuis la barre latérale gauche.',
        en: 'Open Yarn Canvas from the left navigation sidebar.',
      },
      {
        fr: 'Ajoutez des fichiers de la bibliothèque, des notes autocollantes (post-its) ou des cartes d’échantillons couleur.',
        en: 'Insert library assets, sticky notes, or color swatch cards onto the board.',
      },
      {
        fr: 'Utilisez l’outil Pinceau ou Flèche de liaison pour relier visuellement vos éléments et expliciter vos idées.',
        en: 'Use the freehand Brush or Connector Arrow tool to sketch callouts and visually link related cards.',
      },
      {
        fr: 'Verrouillez les éléments clés, cliquez sur Aligner en grille pour ranger rapidement, puis zoomez ou déplacez la toile.',
        en: 'Lock key items, press Tidy Grid to neatly align nodes, and pan or zoom freely across the canvas.',
      },
    ],
    features: [
      {
        title: { fr: 'Objets combinables', en: 'Mixable Nodes' },
        description: {
          fr: 'Images/assets de la bibliothèque, notes texte et cartes chromatiques vivent côte à côte sur le même tableau.',
          en: 'Library assets, sticky notes, and color swatches sit side by side on a single interactive surface.',
        },
      },
      {
        title: { fr: 'Encre & connecteurs', en: 'Ink & Connector Arrows' },
        description: {
          fr: 'Tracez à main levée ou créez des flèches reliant deux éléments ; effacez uniquement l’encre ou les éléments sélectionnés.',
          en: 'Draw freehand annotations or draw linking arrows; clear only ink strokes or remove selected nodes cleanly.',
        },
      },
      {
        title: { fr: 'Verrouillage & rangement automatique', en: 'Locking & Tidy Grid' },
        description: {
          fr: 'Protégez vos compositions finalisées contre les déplacements accidentels et alignez vos cartes en un clic.',
          en: 'Lock finalized nodes to prevent accidental drags and snap cards into a clean grid in one click.',
        },
      },
    ],
    actions: [
      { label: { fr: 'Ouvrir Canvas Yarn', en: 'Open Yarn Canvas' }, target: { type: 'nav', section: 'canvas' } },
    ],
  },
  {
    id: 'inspector',
    group: 'workflow',
    shortLabel: { fr: 'Inspecteur', en: 'Inspector' },
    title: { fr: 'Inspecteur, recadrage & annotations', en: 'Inspector, Cropping & Annotations' },
    summary: {
      fr: 'Modifiez les métadonnées, annotez des zones précises sur vos images et éditez vos fichiers Markdown ou e-books sans quitter la grille.',
      en: 'Edit metadata, pin region annotations on images, and refine Markdown or ebook reading settings without leaving your library.',
    },
    features: [
      {
        title: { fr: 'Notes étoilées, dossiers, tags & notes', en: 'Ratings, Folders, Tags & Notes' },
        description: {
          fr: 'Mettez à jour la note (1 à 5 ★), assignez un dossier, ajoutez ou retirez des tags et rédigez des notes contextualisées.',
          en: 'Update 1–5 star ratings, move items between folders, edit tags, and capture detailed contextual notes.',
        },
      },
      {
        title: { fr: 'Annotations de zones sur image', en: 'Image Region Annotations' },
        description: {
          fr: 'Épinglez des commentaires localisés sur des détails précis (typographie, logo, matière) retrouvables via `region:`.',
          en: 'Pin comments onto specific areas of an image (logo, layout, detail) and query them later via `region:`.',
        },
      },
      {
        title: { fr: 'Recadrage non destructif', en: 'Non-Destructive Image Crop' },
        description: {
          fr: 'Choisissez Libre, 1:1, 4:3 ou 16:9 et ajustez la marge intérieure sans jamais altérer le fichier original.',
          en: 'Choose Free, 1:1, 4:3, or 16:9 presets and fine-tune inset margins without modifying the original asset.',
        },
      },
      {
        title: { fr: 'Histogramme & palette visuelle', en: 'Histogram & Visual Palette' },
        description: {
          fr: 'Affiche l’histogramme et les couleurs dominantes extraites des médias visuels (les fichiers audio et vidéo sont volontairement exclus de la palette chromatique).',
          en: 'Displays the tonal histogram and extracted dominant colors for visual assets (audio and video are excluded from color palettes).',
        },
      },
      {
        title: { fr: 'Restauration du nom d’origine (Orig.)', en: 'Revert to Original Filename (Orig.)' },
        description: {
          fr: 'Après un renommage manuel ou par lot, cliquez sur « Orig. » pour restaurer instantanément le nom de fichier initial.',
          en: 'After manual or batch renaming, click “Orig.” to restore the initial imported filename immediately.',
        },
      },
      {
        title: { fr: 'Thèmes e-book & édition Markdown', en: 'E-book Themes & Markdown Editing' },
        description: {
          fr: 'Lisez vos e-books en thème Papier, Sépia ou Obsidienne avec recherche par chapitre, et éditez vos Markdown (touche E) avec historique des versions.',
          en: 'Read ebooks in Paper, Sepia, or Obsidian themes with chapter search, and edit Markdown notes (`E`) with version restore.',
        },
      },
    ],
  },
  {
    id: 'statistics',
    group: 'workflow',
    shortLabel: { fr: 'Statistiques', en: 'Stats' },
    title: { fr: 'Statistiques de la bibliothèque', en: 'Library Statistics' },
    summary: {
      fr: 'Visualisez la santé, la répartition des formats, la taille totale, les notes et les couleurs dominantes de votre collection en un coup d’œil.',
      en: 'Monitor collection health, format distribution, total storage, ratings, and dominant visual hues at a glance.',
    },
    features: [
      {
        title: { fr: 'Indicateurs clés (KPIs)', en: 'Overview KPIs' },
        description: {
          fr: 'Nombre de fichiers actifs, poids total, formats distincts, note moyenne, doublons détectés et éléments dans la corbeille.',
          en: 'Total active files, combined size, distinct format count, average rating, duplicate count, and trash items.',
        },
      },
      {
        title: { fr: 'Répartitions détaillées', en: 'Breakdowns & Coverage' },
        description: {
          fr: 'Distribution par type de fichier, extension, note étoilée, dossier, tags les plus fréquents et taux de classement.',
          en: 'Breakdowns by media kind, file extension, star rating, folder, top tags, and organization coverage.',
        },
      },
      {
        title: { fr: 'Palette chromatique & liens directs', en: 'Visual Palette & Drill-Downs' },
        description: {
          fr: 'Palette globale des médias visuels (hors audio et vidéo). Cliquez sur n’importe quelle barre, couleur ou tag pour filtrer la bibliothèque.',
          en: 'Global dominant colors across visual assets (excluding audio and video). Click any bar, swatch, or tag to jump straight to those items in the Library.',
        },
      },
    ],
    actions: [
      { label: { fr: 'Ouvrir les Statistiques', en: 'Open Statistics' }, target: { type: 'nav', section: 'stats' } },
    ],
  },
  {
    id: 'ai-mcp',
    group: 'power',
    shortLabel: { fr: 'IA & MCP', en: 'AI & MCP' },
    title: { fr: 'Assistants IA & serveur MCP', en: 'AI Assistants & MCP Server' },
    summary: {
      fr: 'Laissez votre recherche locale comprendre le sens de vos images et autorisez vos assistants IA favoris via MCP avec des permissions granulaires.',
      en: 'Enable on-device semantic search and connect external AI assistants through MCP with fine-grained permissions.',
    },
    steps: [
      {
        fr: 'Dans Réglages → IA, activez le modèle local (~1,5 Go, FR/EN/中文) et choisissez le moteur de similarité (Hybride ou Couleur uniquement).',
        en: 'In Settings → AI, toggle the on-device search model (~1.5 GB, FR/EN/中文) and choose Hybrid or Color-only similarity.',
      },
      {
        fr: 'Décrivez un objectif d’organisation en langage naturel pour générer un plan avec cases à cocher par fichier avant toute modification.',
        en: 'Describe an organizing goal in plain language to generate a reviewable plan with per-item approval checkboxes.',
      },
      {
        fr: 'Dans Réglages → Connexions → MCP, réglez le niveau d’autorisation par assistant (Lecture seule, Demander, Ne plus demander).',
        en: 'In Settings → Connections → MCP, choose permission level per assistant (View-only, Ask, or Don’t ask).',
      },
      {
        fr: 'Utilisez les boutons d’installation en un clic pour Claude Desktop, ChatGPT, Cursor, Claude Code ou copiez le JSON MCP.',
        en: 'Use one-click actions for Claude Desktop, ChatGPT, Cursor, Claude Code, or copy the raw MCP config JSON.',
      },
    ],
    features: [
      {
        title: { fr: 'Plans d’organisation & annulation', en: 'Organizing Plans & 20-Step Undo' },
        description: {
          fr: 'Validez chaque élément individuellement, mettez les confirmations en pause 10 minutes si besoin, et annulez jusqu’aux 20 derniers changements.',
          en: 'Approve individual items, pause prompts with “Don’t ask again for 10 minutes”, and undo any of the last 20 changes.',
        },
      },
      {
        title: { fr: '20 outils MCP exposés', en: '20 Exposed MCP Tools' },
        description: {
          fr: 'Inclut la recherche, les filtres par tags/dossiers, la lecture d’informations, la gestion de piles et `show_in_sooty` pour afficher un élément à l’écran.',
          en: 'Covers search, folders/tags management, asset inspection, stack actions, and `show_in_sooty` to reveal items live in the UI.',
        },
      },
    ],
    actions: [
      { label: { fr: 'Ouvrir Réglages IA', en: 'Open AI Settings' }, target: { type: 'settings', tab: 'ai' } },
      { label: { fr: 'Ouvrir MCP & Connexions', en: 'Open MCP & Connections' }, target: { type: 'settings', tab: 'connections' } },
    ],
  },
  {
    id: 'local-api',
    group: 'power',
    shortLabel: { fr: 'API locale', en: 'Local API' },
    title: { fr: 'API HTTP locale & scripts', en: 'Local HTTP API & Scripts' },
    summary: {
      fr: 'Automatisez vos flux avec une API locale compatible Eagle accessible sur `127.0.0.1:41590/api/v1` et protégée par jeton Bearer.',
      en: 'Automate workflows with an Eagle-compatible local REST API on `127.0.0.1:41590/api/v1` protected by a Bearer token.',
    },
    steps: [
      {
        fr: 'Ouvrez Réglages → Connexions pour copier ou régénérer votre jeton Bearer.',
        en: 'Open Settings → Connections to copy or regenerate your Bearer authentication token.',
      },
      {
        fr: 'Lisez le chemin local de `api.json` (macOS/Linux ou Windows PowerShell) fourni dans les extraits prêts à copier.',
        en: 'Reference the provided `api.json` path snippets for macOS/Linux or Windows PowerShell.',
      },
      {
        fr: 'Utilisez l’explorateur intégré des 17 endpoints pour tester en direct les routes en lecture seule.',
        en: 'Use the built-in 17-endpoint explorer to test read-only routes live directly inside the app.',
      },
    ],
    features: [
      {
        title: { fr: 'Endpoints lecture seule testables', en: 'Live Testable Read-Only Routes' },
        description: {
          fr: 'Testez immédiatement `/hello`, `/info`, `/search`, `/folders`, `/tags`, `/tag-groups`, `/smart-folders`, `/stacks`, `/duplicates` (`same` / `close` / `loose`) et `/plugin-commands`.',
          en: 'Test `/hello`, `/info`, `/search`, `/folders`, `/tags`, `/tag-groups`, `/smart-folders`, `/stacks`, `/duplicates` (`same` / `close` / `loose`), and `/plugin-commands` live.',
        },
        code: 'http://127.0.0.1:41590/api/v1',
      },
      {
        title: { fr: 'Compatibilité scripts & sécurité', en: 'Script Compatibility & Auth' },
        description: {
          fr: 'Compatible avec les scripts Eagle existants. L’API reste liée à la boucle locale (`127.0.0.1`) et requiert l’en-tête `Authorization: Bearer <token>`.',
          en: 'Compatible with existing Eagle scripts. Bound strictly to loopback (`127.0.0.1`) with required `Authorization: Bearer <token>` header.',
        },
      },
    ],
    actions: [
      { label: { fr: 'Tester l’API locale', en: 'Test Local API' }, target: { type: 'settings', tab: 'connections' } },
    ],
  },
  {
    id: 'plugins',
    group: 'power',
    shortLabel: { fr: 'Plugins', en: 'Plugins' },
    title: { fr: 'Centre de plugins & SDK développeur', en: 'Plugins Center & Developer SDK' },
    summary: {
      fr: 'Étendez l’application avec des plugins exécutés dans un bac à sable strict : accès uniquement aux fichiers assignés, réseau bloqué par défaut et mémoire limitée.',
      en: 'Extend workflows with strictly sandboxed plugins: assigned-files-only access, network blocked by default, and enforced memory caps.',
    },
    features: [
      {
        title: { fr: 'Sécurité par isolation', en: 'Sandboxed Execution' },
        description: {
          fr: 'Chaque plugin affiche ses permissions exactes, une jauge de limite mémoire et une liste de capacités autorisées avant installation.',
          en: 'Every plugin displays exact permissions, a memory-limit bar, and declared capabilities before you install or run it.',
        },
      },
      {
        title: { fr: 'Installation & exécution en un clic', en: 'One-Click Install & Run' },
        description: {
          fr: 'Installez et déclenchez vos extensions de conversion, nettoyage ou analyse directement depuis Réglages → Plugins.',
          en: 'Install and execute conversion, cleanup, or inspection plugins directly from Settings → Plugins.',
        },
      },
      {
        title: { fr: 'SDK MIT intégré (`sooty-plugin.toml` & Rust)', en: 'Built-In MIT SDK Viewer' },
        description: {
          fr: 'Dépliez la section SDK pour consulter et copier le manifeste `sooty-plugin.toml` et un squelette Rust `src/lib.rs` prêt à adapter.',
          en: 'Expand the SDK viewer to inspect and copy a starter `sooty-plugin.toml` manifest and Rust `src/lib.rs` module.',
        },
      },
    ],
    actions: [
      { label: { fr: 'Ouvrir les Plugins', en: 'Open Plugins' }, target: { type: 'settings', tab: 'plugins' } },
    ],
  },
  {
    id: 'themes-sync',
    group: 'system',
    shortLabel: { fr: 'Thèmes & Sync', en: 'Themes & Sync' },
    title: { fr: 'Thèmes, transparence, sauvegardes & synchronisation', en: 'Themes, Transparency, Backup & Sync' },
    summary: {
      fr: 'Personnalisez l’ambiance avec 40 thèmes, sauvegardez vos réglages, comparez l’historique d’organisation et synchronisez entre vos appareils.',
      en: 'Tailor the look with 40 themes, save preferences, restore organizing snapshots, and sync across devices via cloud drives or NAS.',
    },
    features: [
      {
        title: { fr: '40 thèmes & fond Plasma animé', en: '40 Themes & Animated Plasma' },
        description: {
          fr: 'Choisissez parmi 5 familles de thèmes, activez les presets Plasma (Aurora, Drift, Prism), réglez l’intensité, la vitesse, la pause, la transparence et le flou vitré.',
          en: 'Pick across 5 theme families, switch Plasma presets (Aurora, Drift, Prism), and tune intensity, speed, pause, transparency, and glass blur.',
        },
      },
      {
        title: { fr: 'Enregistrement & export des réglages', en: 'Save, Export & Import Settings' },
        description: {
          fr: 'La carte « Enregistrer les réglages » mémorise vos préférences localement et permet d’exporter ou réimporter un fichier JSON.',
          en: 'The Save Settings card persists preferences locally and supports exporting or importing a JSON settings backup.',
        },
      },
      {
        title: { fr: 'Historique d’organisation & Asset Pack', en: 'Organizing History & Asset Packs' },
        description: {
          fr: 'Capturez des instantanés, comparez les différences et restaurez une organisation antérieure sans jamais supprimer les fichiers ajoutés entre-temps. Exportez aussi en JSON Asset Pack.',
          en: 'Capture snapshots, inspect diffs, and restore earlier folder/tag layouts without deleting newer assets. Export portable Asset Pack JSONs.',
        },
      },
      {
        title: { fr: 'Cloud Drive & NAS multi-appareils', en: 'Cloud Drive & NAS Multi-Device Sync' },
        description: {
          fr: 'Gère les modes de stockage `copy`, `linked` et `missing` pour repérer immédiatement les fichiers déconnectés ou déplacés.',
          en: 'Tracks `copy`, `linked`, and `missing` storage states so disconnected external drives or moved files surface clearly.',
        },
      },
    ],
    actions: [
      { label: { fr: 'Ouvrir Réglages généraux', en: 'Open General Settings' }, target: { type: 'settings', tab: 'general' } },
    ],
  },
  {
    id: 'vault-native',
    group: 'system',
    shortLabel: { fr: 'Coffre & Rust', en: 'Vault & Rust' },
    title: { fr: 'Coffre chiffré zéro-connaissance & version native', en: 'Encrypted Vault & Native Rust Blueprint' },
    summary: {
      fr: 'Protégez vos données sensibles localement avec chiffrement fort et suivez les builds natifs Rust / GPUI publiés via GitHub Actions.',
      en: 'Protect sensitive metadata with strong local encryption and track native Rust / GPUI desktop builds from GitHub Actions.',
    },
    features: [
      {
        title: { fr: 'Coffre PBKDF2-SHA512 + AES-256-GCM', en: 'PBKDF2-SHA512 + AES-256-GCM Vault' },
        description: {
          fr: 'Verrouillez et déverrouillez votre bibliothèque avec une phrase secrète qui ne quitte jamais votre appareil. Vérification d’intégrité SHA-256 incluse.',
          en: 'Lock and unlock your vault with a passphrase that never leaves your device, backed by SHA-256 integrity checks.',
        },
      },
      {
        title: { fr: 'Architecture Rust / GPUI & mises à jour', en: 'Rust / GPUI Blueprint & Updates' },
        description: {
          fr: 'Consultez l’architecture native dans Réglages → Rust & Équipe, vérifiez les dernières versions GitHub Actions et copiez les commandes d’installation Linux / Windows.',
          en: 'Review the native blueprint under Settings → Rust & Team, check GitHub Actions releases, and copy Linux / Windows install commands.',
        },
      },
    ],
    actions: [
      { label: { fr: 'Ouvrir le Coffre chiffré', en: 'Open Encrypted Vault' }, target: { type: 'settings', tab: 'security' } },
      { label: { fr: 'Voir Rust & Équipe', en: 'Open Rust & Team' }, target: { type: 'settings', tab: 'architecture' } },
    ],
  },
  {
    id: 'shortcuts',
    group: 'system',
    shortLabel: { fr: 'Raccourcis', en: 'Shortcuts' },
    title: { fr: 'Raccourcis clavier', en: 'Keyboard Shortcuts' },
    summary: {
      fr: 'Pilotez l’ensemble de l’application sans lâcher le clavier.',
      en: 'Move through browsing, editing, and capture without leaving the keyboard.',
    },
    features: [],
    shortcuts: [
      { keys: '⌘K / Ctrl+K', action: { fr: 'Ouvrir / fermer le Quick Wall', en: 'Toggle Quick Wall switcher' }, context: { fr: 'Global', en: 'Global' } },
      { keys: '⌘F / Ctrl+F', action: { fr: 'Rechercher dans la bibliothèque', en: 'Focus library search bar' }, context: { fr: 'Global', en: 'Global' } },
      { keys: '?', action: { fr: 'Afficher la feuille des raccourcis', en: 'Open shortcuts cheat sheet' }, context: { fr: 'Global', en: 'Global' } },
      { keys: 'E', action: { fr: 'Modifier le fichier Markdown sélectionné', en: 'Edit selected Markdown note' }, context: { fr: 'Inspecteur', en: 'Inspector' } },
      { keys: '← / →', action: { fr: 'Élément précédent / suivant', en: 'Previous / next item' }, context: { fr: 'Visionneuse', en: 'Lightbox' } },
      { keys: 'Esc', action: { fr: 'Fermer modale, dialogue ou panneau', en: 'Close modal, dialog, or drawer' }, context: { fr: 'Global', en: 'Global' } },
      { keys: 'Alt+Shift+S', action: { fr: 'Capture de zone par glisser', en: 'Drag-box area capture' }, context: { fr: 'Extension', en: 'Extension' } },
      { keys: 'Alt+Shift+D', action: { fr: 'Capture de page complète', en: 'Full-page capture' }, context: { fr: 'Extension', en: 'Extension' } },
      { keys: 'Alt+Shift+F', action: { fr: 'Enregistrement rapide dans dossier', en: 'Quick save with folder picker' }, context: { fr: 'Extension', en: 'Extension' } },
      { keys: 'Alt+Shift+G', action: { fr: 'Capture de galerie multi-images', en: 'Multi-image gallery capture' }, context: { fr: 'Extension', en: 'Extension' } },
    ],
    actions: [
      { label: { fr: 'Ouvrir la feuille des raccourcis', en: 'Open Shortcuts Sheet' }, target: { type: 'shortcuts' } },
    ],
  },
];

export function filterHelpSections(
  sections: HelpSection[],
  query: string,
  category: HelpCategoryId | 'all',
  isFr: boolean
): HelpSection[] {
  const normalizedQuery = query.trim().toLowerCase();

  return sections.filter((section) => {
    if (category !== 'all' && section.id !== category) return false;
    if (!normalizedQuery) return true;

    const pick = (t: LocalizedText) => (isFr ? `${t.fr} ${t.en}` : `${t.en} ${t.fr}`);

    const haystackParts: string[] = [
      pick(section.title),
      pick(section.summary),
      ...(section.steps ?? []).map(pick),
      ...section.features.flatMap((f) => [pick(f.title), pick(f.description), f.code ?? '']),
      ...(section.searchExamples ?? []).flatMap((ex) => [ex.syntax, pick(ex.description)]),
      ...(section.shortcuts ?? []).flatMap((sc) => [sc.keys, pick(sc.action), pick(sc.context)]),
      section.tip ? pick(section.tip) : '',
    ];

    return haystackParts.join(' ').toLowerCase().includes(normalizedQuery);
  });
}

export function getHelpSectionMatchesCount(
  sections: HelpSection[],
  query: string,
  isFr: boolean
): number {
  return filterHelpSections(sections, query, 'all', isFr).length;
}
