// Loads a 3D model that tools/pack-model.py packed into a base64 text file (models/<name>.glb.txt).
// We fetch it as plain text, turn it back into .glb bytes and let Three.js build it, so no "data:" links are needed.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function loadModel(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const txt = (await res.text()).trim();
  const bin = atob(txt), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new GLTFLoader().parseAsync(bytes.buffer, url.slice(0, url.lastIndexOf('/') + 1));
}
