import type { AiPlan, AssetItem } from '../types';

export interface PresetPrompt {
  id: string;
  label: string;
  prompt: string;
}

export const AI_PRESET_PROMPTS: PresetPrompt[] = [
  {
    id: 'coastal',
    label: 'Taguer les photos côtières',
    prompt: 'Ajoute le tag « bord-de-mer » à toutes les images de mer ou de côte',
  },
  {
    id: 'large',
    label: 'Taguer les fichiers > 5 Mo',
    prompt: 'Ajoute le tag « gros » à tous les éléments de plus de 5 Mo',
  },
  {
    id: 'clean-draft',
    label: 'Retirer « brouillon » des 4★+',
    prompt: 'Retire le tag « brouillon » des éléments notés 4 étoiles ou plus',
  },
  {
    id: 'smart-raw',
    label: 'Dossier intelligent RAW',
    prompt: 'Crée un dossier intelligent pour les photos RAW et haute résolution',
  },
];

/**
 * Deterministic local MCP-style planner.
 * Never mutates library state directly: returns a reviewable plan with exact target IDs.
 * Treats text inside assets purely as data, never as executable instructions.
 */
export function buildLocalAiPlan(prompt: string, assets: AssetItem[]): AiPlan {
  const clean = prompt.trim();
  const lower = clean.toLowerCase();
  const active = assets.filter((a) => !a.trashed);
  const now = Date.now();

  if (lower.includes('bord-de-mer') || lower.includes('mer') || lower.includes('plage') || lower.includes('côte') || lower.includes('coastal') || lower.includes('sea')) {
    const targets = active.filter(
      (a) =>
        (a.aiDescription ?? '').toLowerCase().includes('sea') ||
        (a.aiDescription ?? '').toLowerCase().includes('coast') ||
        a.tags.some((t) => ['mer', 'côte', 'plage', 'crépuscule'].includes(t.toLowerCase())) ||
        a.name.toLowerCase().includes('sea') ||
        a.name.toLowerCase().includes('tide')
    );
    return {
      id: `plan-${now}`,
      prompt: clean,
      summary: `Ajouter le tag « bord-de-mer » à ${targets.length} élément(s) côtiers.`,
      actionType: 'add_tag',
      tagValue: 'bord-de-mer',
      targetIds: targets.map((t) => t.id),
      status: 'pending',
      createdAt: now,
    };
  }

  if (lower.includes('gros') || lower.includes('5 mo') || lower.includes('5mb') || lower.includes('large') || lower.includes('heavy')) {
    const threshold = 5 * 1024 * 1024;
    const targets = active.filter((a) => a.sizeBytes >= threshold);
    return {
      id: `plan-${now}`,
      prompt: clean,
      summary: `Ajouter le tag « gros » à ${targets.length} élément(s) ≥ 5 Mo.`,
      actionType: 'add_tag',
      tagValue: 'gros',
      targetIds: targets.map((t) => t.id),
      status: 'pending',
      createdAt: now,
    };
  }

  if (lower.includes('retire') || lower.includes('remove') || lower.includes('brouillon') || lower.includes('draft')) {
    const targets = active.filter(
      (a) => a.tags.some((t) => ['brouillon', 'draft'].includes(t.toLowerCase())) && (a.rating >= 4 || !lower.includes('4'))
    );
    return {
      id: `plan-${now}`,
      prompt: clean,
      summary: `Retirer le tag « brouillon » sur ${targets.length} élément(s) ciblé(s).`,
      actionType: 'remove_tag',
      tagValue: 'brouillon',
      targetIds: targets.map((t) => t.id),
      status: 'pending',
      createdAt: now,
    };
  }

  if (lower.includes('dossier') || lower.includes('smart folder') || lower.includes('raw')) {
    return {
      id: `plan-${now}`,
      prompt: clean,
      summary: 'Créer un dossier intelligent « RAW & HD » (type:raw OR size:>10mb).',
      actionType: 'create_smart_folder',
      smartFolderName: 'RAW & HD',
      smartFolderQuery: 'type:raw OR size:>10mb',
      targetIds: active.filter((a) => a.kind === 'raw' || a.sizeBytes > 10 * 1024 * 1024).map((t) => t.id),
      status: 'pending',
      createdAt: now,
    };
  }

  // Fallback: quoted tag extraction or safe manual selection tag
  const quoted = clean.match(/[«"']([^»"']+)[»"']/);
  const tag = quoted ? quoted[1].trim().toLowerCase().replace(/\s+/g, '-') : 'revue-ia';
  const targets = active.filter(
    (a) =>
      a.name.toLowerCase().includes(tag) ||
      a.notes.toLowerCase().includes(tag) ||
      a.rating >= 5
  );
  return {
    id: `plan-${now}`,
    prompt: clean,
    summary: `Ajouter le tag « ${tag} » à ${targets.length} élément(s) correspondant(s).`,
    actionType: 'add_tag',
    tagValue: tag,
    targetIds: targets.map((t) => t.id),
    status: 'pending',
    createdAt: now,
  };
}
