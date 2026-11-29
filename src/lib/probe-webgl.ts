/**
 * Checks, on a BACKGROUND THREAD, whether this device can really run WebGL
 * before the page touches it on the main thread.
 *
 * Why: when the browser's GPU process is wedged or crash-looping (common on
 * memory-starved Windows PCs), creating a WebGL context on the main thread
 * blocks the whole tab - nothing, not even a timer, can interrupt it. In a
 * worker that same hang only stalls the worker, and we simply stop waiting.
 *
 * Resolves:
 *   "ok"      - hardware WebGL answered quickly: safe to start the 3D globe
 *   "bad"     - no WebGL, software-only renderer, GPU didn't answer in time, or
 *               it failed: use the 2D globe
 *   "unknown" - the browser can't probe off-thread (no Worker/OffscreenCanvas,
 *               or a worker was blocked): fall back to the normal 3D path, which
 *               has its own safeguards
 */
export type WebGLProbeResult = "ok" | "bad" | "unknown";

const SOFTWARE_RE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

const WORKER_SOURCE = `
self.onmessage = function () {
  try {
    var c = new OffscreenCanvas(16, 16);
    var gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) { postMessage({ r: 'fail' }); return; }
    var ext = gl.getExtension('WEBGL_debug_renderer_info');
    var name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    // Force real round-trips to the GPU: clear + read back, and compile/link a tiny program.
    gl.clearColor(1, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    var px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    var vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.0,1.0); }');
    gl.compileShader(vs);
    var fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, 'precision mediump float; void main(){ gl_FragColor = vec4(1.0); }');
    gl.compileShader(fs);
    var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    var linked = !!gl.getProgramParameter(pr, gl.LINK_STATUS);
    var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    postMessage({ r: (px[0] === 255 && linked) ? 'ok' : 'fail', name: name });
  } catch (e) { postMessage({ r: 'fail' }); }
};
`;

export function probeWebGL(timeoutMs = 4000): Promise<WebGLProbeResult> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") {
      resolve("unknown");
      return;
    }
    let worker: Worker | null = null;
    let url = "";
    let done = false;
    const finish = (result: WebGLProbeResult) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      try {
        worker?.terminate();
      } catch {
        /* ignore */
      }
      if (url) URL.revokeObjectURL(url);
      resolve(result);
    };
    const timer = window.setTimeout(() => finish("bad"), timeoutMs);
    try {
      url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = (ev: MessageEvent<{ r: string; name?: string }>) => {
        if (ev.data.r === "ok" && !SOFTWARE_RE.test(ev.data.name ?? "")) finish("ok");
        else finish("bad");
      };
      worker.onerror = () => finish("unknown");
      worker.postMessage(0);
    } catch {
      finish("unknown");
    }
  });
}
