// A three.js texture for a film drawn in WebGL (the carousels' cuts and the atlas, tools/make_cuts.py).
//
// three's VideoTexture uploads a frame only when the browser reports one (requestVideoFrameCallback), and Chrome
// reports far fewer frames than it plays for a video that is not on the page (ours never are: they are drawn in
// WebGL). Measured with a frame-numbered 1080x1920 60 fps clip: 12-21% of the frames never reached the screen, and
// the first ~0.25 s of every play was lost. Taking the current frame on every rendered frame while the video plays
// shows all but 2-7% of them (what is left is the browser's own frame pick against the display) and keeps the start.
// Putting the video on the page (hidden, tiny, or behind the canvas) makes it worse: about 25% go missing.
//
// A paused video is uploaded once after it loads or seeks, so a preloaded film shows its first frame before it plays.
export function filmTexture(THREE, video) {
  const t = new THREE.VideoTexture(video);
  let stale = true;
  for (const e of ['loadeddata', 'seeked', 'emptied']) video.addEventListener(e, () => { stale = true; });
  t.update = function () {
    const v = this.image;
    if (v.readyState >= 2 && (!v.paused || stale)) { this.needsUpdate = true; stale = false; }
  };
  return t;
}

// Seek only when the video is not already there: in Chrome a seek, even to where it stands, flushes the decoder, and
// the first frames after play then arrive late and are dropped.
export function seekTo(video, t) {
  if (Math.abs(video.currentTime - t) > 0.004) video.currentTime = t;
}
