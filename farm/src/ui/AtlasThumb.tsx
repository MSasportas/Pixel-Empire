import { useEffect, useState } from 'react';

interface AtlasJson {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
  meta: { size: { w: number; h: number } };
}
let atlasPromise: Promise<AtlasJson> | null = null;
const loadAtlas = () => (atlasPromise ??= fetch('assets/atlas/farm.json').then((r) => r.json() as Promise<AtlasJson>));

/** Shows one sprite from the game atlas as a market thumbnail (same art as on the farm). */
export function AtlasThumb({ frame, size = 64, alt }: { frame: string; size?: number; alt: string }) {
  const [atlas, setAtlas] = useState<AtlasJson | null>(null);
  useEffect(() => {
    let live = true;
    void loadAtlas().then((a) => live && setAtlas(a));
    return () => {
      live = false;
    };
  }, []);
  const f = atlas?.frames[frame]?.frame;
  if (!atlas || !f) return <div style={{ width: size, height: size }} role="img" aria-label={alt} />;
  const s = Math.min(size / f.w, size / f.h);
  return (
    <div role="img" aria-label={alt} style={{ width: size, height: size, display: 'grid', placeItems: 'center' }}>
      <div
        style={{
          width: f.w * s,
          height: f.h * s,
          backgroundImage: 'url(assets/atlas/farm.png)',
          backgroundPosition: `${-f.x * s}px ${-f.y * s}px`,
          backgroundSize: `${atlas.meta.size.w * s}px ${atlas.meta.size.h * s}px`,
        }}
      />
    </div>
  );
}
