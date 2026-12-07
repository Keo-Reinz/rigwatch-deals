// Adapted port from Rigwatch source/web/wallpaper.js (0.1.0-beta.19).
const VERTEX = `
attribute vec2 point;
void main() { gl_Position = vec4(point, 0., 1.); }
`;

const FRAGMENT = `
precision mediump float;
uniform vec2 resolution;
uniform float time;
uniform float intensity;
uniform int style;

float hash(vec2 p) {
  p = fract(p * vec2(.1031, .11369));
  p += dot(p, p.yx + 19.19);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution;
  vec2 p = (gl_FragCoord.xy - resolution * .5) / resolution.y;
  float t = time * .15;
  float grain = hash(mod(gl_FragCoord.xy, 97.)) * .012;
  vec3 glow = vec3(0.);
  if (style == 0) {
    float wave = sin(p.x * 2.4 + t) * .16 + sin(p.x * 4.1 - t * .65) * .075;
    float centre = p.y - wave - .14;
    float fold = sin(13. * centre + 3. * p.x - t) * .5 + .5;
    float edge = 1. - smoothstep(.01, .28, abs(centre + .06 * sin(4. * p.x + t)));
    float lower = 1. - smoothstep(.015, .22, abs(p.y + .29 + .09 * sin(2.5 * p.x + t * .6)));
    float veil = .35 + .65 * smoothstep(-.8, .65, p.x + .15 * sin(t));
    glow = edge * veil * mix(vec3(.015, .10, .16), vec3(.018, .235, .145), fold);
    glow += lower * vec3(.068, .031, .13) * (.5 + .5 * sin(3. * p.x - t));
  } else {
    vec2 tile = p * 13.;
    vec2 local = abs(fract(tile + .5) - .5);
    float lines = 1. - smoothstep(.015, .052, min(local.x, local.y));
    float scan = 1. - smoothstep(.015, .34, abs(fract(uv.y - t * .19) - .5));
    float column = hash(vec2(floor(tile.x), 2.5));
    float signal = 1. - smoothstep(.065, .13, abs(fract(tile.y * .25 + t * column + column) - .5));
    float node = (1. - smoothstep(.045, .12, length(local))) * signal;
    glow = lines * vec3(.024, .095, .126) * (.25 + scan * .6);
    glow += node * vec3(.055, .35, .28);
    glow += (1. - smoothstep(.03, .85, length(p - vec2(.22, .17)))) * vec3(.022, .09, .12);
  }
  vec2 drift = p * 31. + vec2(t * .38, -t * .17);
  float seed = hash(floor(drift));
  float spark = step(.966, seed) * (1. - smoothstep(.035, .085, length(fract(drift) - .5)));
  glow += spark * vec3(.12, .24, .23);
  float vignette = 1. - smoothstep(.20, 1.2, length(p * vec2(.78, 1.)));
  gl_FragColor = vec4(vec3(.024, .034, .048) + intensity * vignette * (glow + grain), 1.);
}
`;

function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return null;
  function shader(type, source) {
    const id = gl.createShader(type);
    gl.shaderSource(id, source);
    gl.compileShader(id);
    return id;
  }
  const vertex = shader(gl.VERTEX_SHADER, VERTEX);
  const fragment = shader(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return null; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const point = gl.getAttribLocation(program, 'point');
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
  const time = gl.getUniformLocation(program, 'time');
  const resolution = gl.getUniformLocation(program, 'resolution');
  const intensity = gl.getUniformLocation(program, 'intensity');
  const style = gl.getUniformLocation(program, 'style');

  return {
    resize() {
      const scale = Math.min(.45, 600 / innerWidth, 420 / innerHeight);
      const width = Math.max(1, Math.round(innerWidth * scale)), height = Math.max(1, Math.round(innerHeight * scale));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(resolution, width, height);
    },
    draw(seconds, config) {
      gl.uniform1f(time, seconds);
      gl.uniform1f(intensity, config.intensity / 100);
      gl.uniform1i(style, config.style === 'signal' ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

export function createWallpaper(layer) {
  const canvas = layer.querySelector('canvas');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer, frame = 0, last = 0, seconds = 0;
  let config = { style: 'aurora', intensity: 62 };
  const frameInterval = 1000 / 30;
  const active = () => config.style !== 'calm' && config.intensity > 0 && !reducedMotion.matches;

  function animate(now) {
    frame = requestAnimationFrame(animate);
    const elapsed = now - last;
    if (elapsed < frameInterval - .25) return;
    seconds = (seconds + Math.min(100, elapsed) / 1000) % 600;
    last = now;
    renderer.draw(seconds, config);
  }
  function sync() {
    if (!active() || document.hidden) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (!active()) canvas.hidden = true;
      return;
    }
    if (renderer === undefined) {
      try { renderer = createRenderer(canvas); } catch { renderer = null; }
    }
    canvas.hidden = !renderer;
    if (!renderer) return;
    if (!frame) {
      renderer.resize();
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', sync);
  window.addEventListener('resize', () => { if (frame) renderer.resize(); });
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); renderer = null; if (frame) cancelAnimationFrame(frame); frame = 0; canvas.hidden = true; });
  canvas.addEventListener('webglcontextrestored', () => { renderer = undefined; sync(); });

  return (style, intensity) => {
    config = { style, intensity };
    layer.dataset.style = style;
    layer.style.setProperty('--wallpaper-intensity', intensity / 100);
    sync();
  };
}
