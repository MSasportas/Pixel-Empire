/** Sprite metadata written by the art pipelines (scripts/art for classic SVG, scripts/blender for low-poly). */
export interface SpriteInfo {
  key: string;
  frame: string;
  logicalWidth: number;
  logicalHeight: number;
  pivot: { x: number; y: number };
  pivotMode: 'center' | 'front' | 'raw';
  footprint: { w: number; h: number };
  layer: string;
  scale: number;
  /** Idle animation: frame keys, the order to show them in, and frames per second. */
  anim?: { frames: string[]; seq: number[]; fps: number };
}

export interface SpriteManifest {
  version: number;
  scale: number;
  /** Which art set this is ('classic' or 'lowpoly'); absent in the original classic manifest. */
  artSet?: string;
  /** Phaser multi-atlas JSON and the folder its page images are relative to. */
  atlas?: { json: string; path: string };
  /** Seamless ground texture and the pixels-per-logical-pixel it was rendered at. */
  grass?: { url: string; scale: number };
  sprites: Record<string, SpriteInfo>;
}

/**
 * Turned objects: the classic art mirrors a picture for the second facing. Low-poly art
 * ships a real quarter-turned render (`<key>@r1`) instead, so the light stays on the same side.
 */
export function turnedFrame(manifest: SpriteManifest, frame: string, flip: boolean): { frame: string; flip: boolean } {
  if (flip && manifest.sprites[`${frame}@r1`]) return { frame: `${frame}@r1`, flip: false };
  return { frame, flip };
}
