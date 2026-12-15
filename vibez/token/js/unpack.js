// VIBEZ · Paper Studio · unpack (15 Dec 2026, the second speed pass): a picture as an ImageBitmap, ready to draw, made
// entirely off the main thread.
//
// An <img> given to a canvas, to WebGL or to createImageBitmap is unpacked on the main thread, in the frame that first
// uses it, however early it was loaded and even after its decode() (that only warms what the page itself paints):
// 10 ms for a film's poster, 40 for the footer's picture, 85-95 for the props' big sheets, each a hitch in the middle
// of a scroll. Here a worker fetches the file (from the browser's cache: the page has loaded it) and unpacks it, and
// resizes it if asked; the pixels are the same. createImageBitmap(blob, options) would do, but Chrome does the resizing
// back on the main thread.
//
//   unpack(url, options) -> Promise<ImageBitmap>     options: createImageBitmap's own
// Rejects where it cannot be done (no worker, an old browser, a file that does not answer): the caller then does what it
// did before.
let worker = null, dead = !(window.Worker && window.createImageBitmap), id = 0;
const waiting = new Map();
const CODE = `self.onmessage = async ({ data: { id, url, options } }) => {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(r.status);
    const b = await r.blob(), bm = await (options ? createImageBitmap(b, options) : createImageBitmap(b));
    self.postMessage({ id, bm }, [bm]);
  } catch (e) { self.postMessage({ id, error: String(e) }); }
};`;
function start() {
  try {
    worker = new Worker(URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' })));
    worker.onmessage = ({ data }) => {
      const w = waiting.get(data.id); waiting.delete(data.id);
      if (!w) data.bm?.close(); else if (data.bm) w[0](data.bm); else w[1](new Error(data.error));
    };
    worker.onerror = () => { dead = true; waiting.forEach(([, no]) => no(new Error('no worker'))); waiting.clear(); };
  } catch (e) { dead = true; }
}
export function unpack(url, options) {
  if (!worker && !dead) start();
  if (dead) return Promise.reject(new Error('no worker'));
  return new Promise((ok, no) => {
    waiting.set(++id, [ok, no]);
    worker.postMessage({ id, url: new URL(url, document.baseURI).href, options });
  });
}

// the same with the old way to fall back on: an <img>, decoded, as before (it has width and height too)
export function picture(url) {
  return unpack(url).catch(() => {
    const im = new Image(); im.decoding = 'async'; im.src = url;
    return (im.decode ? im.decode() : new Promise((ok, no) => { im.onload = ok; im.onerror = no; })).then(() => im);
  });
}
