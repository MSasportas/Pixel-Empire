import { useEffect, useState } from 'react';

interface Frame { x: number; y: number; w: number; h: number }
interface Page { image: string; size: { w: number; h: number }; frames: Map<string, Frame> }
interface HashAtlas { frames: Record<string, { frame: Frame }>; meta: { size: { w: number; h: number } } }
interface MultiAtlas { textures: { image: string; size: { w: number; h: number }; frames: { filename: string; frame: Frame }[] }[] }

let source = { json: 'assets/atlas/farm.json', path: 'assets/atlas/' };
let atlasPromise: Promise<Page[]> | null = null;

/** Point market thumbnails at the art set the game is using (classic single atlas or a multi-atlas). */
export function setAtlasSource(json: string, path: string): void {
  source = { json, path };
  atlasPromise = null;
}

const loadAtlas = () => (atlasPromise ??= fetch(source.json).then((r) => r.json() as Promise<HashAtlas | MultiAtlas>).then((a): Page[] => {
  if ('textures' in a) {
    return a.textures.map((t) => ({ image: source.path + t.image, size: t.size, frames: new Map(t.frames.map((f) => [f.filename, f.frame])) }));
  }
  return [{ image: source.path + 'farm.png', size: a.meta.size, frames: new Map(Object.entries(a.frames).map(([k, v]) => [k, v.frame])) }];
}));

/** Shows one sprite from the game atlas as a market thumbnail (same art as on the farm). */
export function AtlasThumb({ frame, size = 64, alt }: { frame: string; size?: number; alt: string }) {
  const [pages, setPages] = useState<Page[] | null>(null);
  useEffect(() => {
    let live = true;
    void loadAtlas().then((a) => live && setPages(a));
    return () => {
      live = false;
    };
  }, []);
  const page = pages?.find((p) => p.frames.has(frame));
  const f = page?.frames.get(frame);
  if (!page || !f) return <div style={{ width: size, height: size }} role="img" aria-label={alt} />;
  const s = Math.min(size / f.w, size / f.h);
  return (
    <div role="img" aria-label={alt} style={{ width: size, height: size, display: 'grid', placeItems: 'center' }}>
      <div
        style={{
          width: f.w * s,
          height: f.h * s,
          backgroundImage: `url(${page.image})`,
          backgroundPosition: `${-f.x * s}px ${-f.y * s}px`,
          backgroundSize: `${page.size.w * s}px ${page.size.h * s}px`,
        }}
      />
    </div>
  );
}
