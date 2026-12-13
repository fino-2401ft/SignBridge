import type { NmmCue, SequencerToken } from '../types/bridge.types';

// Layout is the same in the exporter and the offline canvas: pose, hands, face.
export type AvatarKeyframe = [number[], number[] | null, number[] | null, number[]];
export interface AvatarSignMotion {
  label: string;
  durationMs: number;
  keyframes: AvatarKeyframe[];
  nmmOverride?: NmmCue;
}
type MotionLibrary = { signs: Record<string, Omit<AvatarSignMotion, 'label'>> };
const library: MotionLibrary = require('../../assets/avatar/islr_avatar_250.json');
const extras: MotionLibrary = require('../../assets/avatar/video_avatar_extras.json');
const studio: MotionLibrary = require('../../assets/avatar/demo_studio_avatar.json');
const normalize = (id: string) => id.toLowerCase().replace(/[^a-z0-9]/g, '');

const catalog = new Map<string, AvatarSignMotion>();
// Precedence: extra videos < ISLR-250 < 36-keyframe demo studio motions.
for (const [label, clip] of Object.entries(extras.signs)) {
  const key = normalize(label);
  catalog.set(key, { label, ...clip });
  if (key.startsWith('asl') && key.length === 4) {
    const bareLetter = key.slice(3);
    if (!catalog.has(bareLetter)) {
      catalog.set(bareLetter, { label: bareLetter.toUpperCase(), ...clip });
    }
  }
}
for (const [label, clip] of Object.entries(library.signs)) {
  catalog.set(normalize(label), { label, ...clip });
}
for (const [label, clip] of Object.entries(studio.signs)) {
  catalog.set(normalize(label), { label, ...clip });
}
const studioKeys = new Set<string>(Object.keys(studio.signs).map(normalize));

export const AVATAR_SIGN_LABELS: readonly string[] = Object.keys(library.signs);
export const AVATAR_SIGN_COUNT = catalog.size;
export const getAvatarSignMotion = (id: string) => catalog.get(normalize(id));
export const hasAvatarSign = (id: string) => catalog.has(normalize(id));
export const hasStudioAvatarSign = (id: string) => studioKeys.has(normalize(id));

export function buildAvatarSequence(tokens: readonly SequencerToken[]): AvatarSignMotion[] {
  return tokens.flatMap(token => {
    const clip = getAvatarSignMotion(token.signId) ?? getAvatarSignMotion(token.gloss);
    return token.hasAvatarMotion && clip ? [{ ...clip, nmmOverride: token.nmm }] : [];
  });
}
