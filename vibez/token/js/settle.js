// VIBEZ · Paper Studio · "the page has settled" (11 Dec, the speed pass).
//
// A promise that resolves once the page's busy first seconds are over: the load event, then a quiet moment (an idle
// callback, at the latest 1.5 s on). Work that can wait (WebGL contexts and shaders for things below the fold, warm-ups)
// starts from here, so it never competes with the first paint, the hero's start and the page's own scripts on a slow
// phone. Nothing here changes what is drawn: only when the work is done.
// Not before 1.2 s from the start either: on a fast line the load event can come before the first screen's largest
// picture has painted, and work started then would still be competing with it.
export const settled = new Promise((res) => {
  const idle = () => (window.requestIdleCallback ? requestIdleCallback(() => res(), { timeout: 1500 }) : setTimeout(res, 200));
  const after = () => setTimeout(idle, Math.max(0, 1200 - performance.now()));
  if (document.readyState === 'complete') after(); else addEventListener('load', after, { once: true });
});

// KHR_parallel_shader_compile: a program links off the main thread and is asked only once it is done. compile(gl,
// vs, fs, attribs) starts it (attribs: { name: location } bound before the link) and resolves with the program (or
// rejects with the log); without the extension it is the plain synchronous link, resolved at once.
export function compile(gl, vs, fs, attribs = null) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs), prog = gl.createProgram();
  gl.attachShader(prog, v); gl.attachShader(prog, f);
  if (attribs) for (const k in attribs) gl.bindAttribLocation(prog, attribs[k], k);
  gl.linkProgram(prog);
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  const finish = () => {
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) return prog;
    const log = gl.getProgramInfoLog(prog) || gl.getShaderInfoLog(v) || gl.getShaderInfoLog(f) || 'link failed';
    throw new Error(log);
  };
  if (!ext) { try { return Promise.resolve(finish()); } catch (e) { return Promise.reject(e); } }
  return new Promise((res, rej) => {
    const poll = () => {
      if (gl.isContextLost()) return rej(new Error('context lost'));
      if (!gl.getProgramParameter(prog, ext.COMPLETION_STATUS_KHR)) return setTimeout(poll, 16);
      try { res(finish()); } catch (e) { rej(e); }
    };
    poll();
  });
}
