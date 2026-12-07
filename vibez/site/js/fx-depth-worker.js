// VIBEZ · Paper Studio · fx-depth's helper (7 Dec 2026): a depth map (img/fx-depth/*.webp, grey) is fetched, decoded and
// reduced to one byte a pixel here, off the page's thread, and handed back as raw bytes (js/fx-depth.js uploads them as
// an R8 texture with a plain copy). On the page's thread the browser would convert a whole atlas to one channel in one
// go (26-63 ms for the big ones, measured 7 Dec): frames dropped as a print comes on screen.
self.onmessage = async (e) => {
  const { id, url } = e.data;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status}`);
    const bm = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const w = bm.width, h = bm.height;
    const c = new OffscreenCanvas(w, h);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bm, 0, 0);
    bm.close();
    const d = ctx.getImageData(0, 0, w, h).data;
    const px = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < px.length; i++, j += 4) px[i] = d[j];
    self.postMessage({ id, w, h, px }, [px.buffer]);
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
