// The carousel cuts (assets/film/cuts/<id>.*, made by tools/make_cuts.py): each film's action, from its first clean
// frame to the rest before its morph into the next shot, 1080x1920 at 60 fps (rendered, not interpolated). Each plays
// from 0. Durations in seconds.
export const CUTS = {"flight": 3.7667, "stay": 2.9167, "table": 2.9167, "venues": 3.2, "favourites": 4.9167, "friends": 3.55, "ticket": 5.65, "points": 2.9167, "lightson": 2.9167};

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
// tier 720: the same cut at 720x1280 (cuts/720/, tools/phone_perf/make_phone_cuts.py), for the home ring on phones only,
// where the open print is at most 760 device px wide (ring.js layout, cutTier); everything else gets the 1080 cuts, as before
export const cutSrc = (assets, id, tier) => `${assets}film/cuts/${tier === 720 ? '720/' : ''}${id}${ext}`;
export const atlasSrc = (assets) => `${assets}film/atlas${ext}`;
// Load a cut ahead of time, for a page that loads a film only when it opens it: a hidden video element downloads it,
// and the page's own element then plays from the same data (the browser shares it between elements with the same
// URL) and starts at once. Not fetch(): GitHub Pages varies its cache on Accept-Encoding and a video asks for
// identity, so a fetched copy is never used. The last two are kept (an element's data goes with it).
const pre = [];
export const prefetchCut = (assets, id) => {
  const url = cutSrc(assets, id);
  if (pre.some((v) => v.dataset.url === url)) return;
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.dataset.url = url; v.src = url;
  pre.push(v);
  while (pre.length > 2) { const o = pre.shift(); o.removeAttribute('src'); o.load(); }
};
