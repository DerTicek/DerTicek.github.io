// The carousel cuts (assets/film/cuts/<id>.*, made by tools/make_cuts.py): each film's action, from its first clean
// frame to the rest before its morph into the next shot, 1080x1920 at 60 fps (rendered, not interpolated). Each plays
// from 0. Durations in seconds.
export const CUTS = {"flight": 2.2833, "stay": 1.1833, "table": 2.0167, "venues": 1.3167, "favourites": 4.9167, "friends": 3.55, "ticket": 4.05, "points": 2.25, "lightson": 2.9167};

// Three encodes of every cut and of the atlas; a page gets the best one this device decodes in hardware (smooth,
// power-efficient): AV1 (the smallest), then HEVC (Safari, Apple devices, most others with HEVC in hardware), else
// H.264 (plays anywhere). Decided before any page code runs (this module waits for it: usually a few ms, never more
// than 500), so even the atlas, which a page loads first, gets it.
const ENCODES = [
  ['.av1.mp4', 'video/mp4; codecs="av01.0.09M.08"'],
  ['.hevc.mp4', 'video/mp4; codecs="hvc1.1.6.L123.B0"'],
];
let ext = '.mp4';
export const cutFormat = (async () => {
  try {
    const mc = navigator.mediaCapabilities, probe = document.createElement('video');
    if (!mc || !mc.decodingInfo) return ext;
    for (const [e, type] of ENCODES) {
      if (!probe.canPlayType(type)) continue;
      const r = await mc.decodingInfo({ type: 'file', video: { contentType: type, width: 1080, height: 1920, bitrate: 2500000, framerate: 60 } });
      if (r.supported && r.smooth && r.powerEfficient) { ext = e; break; }
    }
  } catch (err) { /* keep H.264 */ }
  return ext;
})();
await Promise.race([cutFormat, new Promise((r) => setTimeout(r, 500))]);
export const cutSrc = (assets, id) => `${assets}film/cuts/${id}${ext}`;
export const atlasSrc = (assets) => `${assets}film/atlas${ext}`;
// Fetch a cut into the HTTP cache ahead of time (for a page that loads a film only when it opens it): the video element
// is then served from the cache and starts at once. Once per film, at low priority.
const fetched = new Set();
export const prefetchCut = (assets, id) => {
  const url = cutSrc(assets, id);
  if (fetched.has(url)) return;
  fetched.add(url);
  fetch(url, { priority: 'low' }).then((r) => r.arrayBuffer()).catch(() => fetched.delete(url));
};
