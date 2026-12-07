/** Sprite metadata written by scripts/art/build-art.mjs. */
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
}

export interface SpriteManifest {
  version: number;
  scale: number;
  sprites: Record<string, SpriteInfo>;
}
