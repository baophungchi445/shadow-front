export interface Gpu {
  name: string;
  /** Built into the processor (or drawn by the processor itself): much slower than a graphics card. */
  integrated: boolean;
}

let found: Gpu | null | undefined;

/** The graphics chip the browser draws with, or null when it does not tell. A page cannot choose another one. */
export function gpu(): Gpu | null {
  if (found !== undefined) return found;
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const raw = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  found = raw ? parseGpu(raw) : null;
  return found;
}

/** "ANGLE (Intel, Intel(R) UHD Graphics 770 (0x0000A780) Direct3D11 vs_5_0 …)" → "Intel UHD Graphics 770". */
export function parseGpu(raw: string): Gpu {
  const inner = /^ANGLE \([^,]+, (.+)\)$/.exec(raw)?.[1] ?? raw;
  const name = inner
    .replace(/ \(0x[\da-f]+\).*$/i, '')
    .replace(/ Direct3D.*$|, (D3D|OpenGL|Vulkan).*$/, '')
    .replace(/\((R|TM)\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return { name, integrated: /Intel.*(HD|Iris|UHD)|Radeon Graphics|Vega \d+ Graphics|SwiftShader|Basic Render/i.test(name) };
}
