// The moving aurora behind every page except the map (WebGL, half resolution, pauses in hidden tabs).
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function initShader(canvas) {
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) { canvas.style.background = 'radial-gradient(80% 60% at 70% 10%,rgba(61,245,167,.08),transparent),#05070a'; return; }
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `precision mediump float;uniform vec2 r;uniform float t;uniform float s;uniform vec2 m;
  float h(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract(p.x*p.y);}
  void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy-r*.5)/r.y;float T=t*.12;
    p+=(m-.5)*.06;
    float y1=p.y-.28+s*.35-(sin(p.x*2.1+T)*.14+sin(p.x*3.7-T*.7)*.06);
    float y2=p.y+.18+s*.25-(sin(p.x*1.6-T*.8+1.7)*.16+sin(p.x*4.3+T*.5)*.05);
    float b1=exp(-abs(y1)*9.)*(.55+.45*sin(p.x*6.+T*2.));
    float b2=exp(-abs(y2)*7.)*(.5+.5*sin(p.x*5.-T*1.6+2.));
    float lines=pow(.5+.5*sin((y1)*90.),18.)*exp(-abs(y1)*5.)*.35;
    vec3 c=vec3(.02,.027,.04);
    c+=vec3(.12,.95,.62)*b1*.16;c+=vec3(.25,.7,1.)*b2*.11;c+=vec3(.2,1.,.7)*lines*.12;
    c*=1.-.55*length(uv-vec2(.5,.35));
    c+=(h(gl_FragCoord.xy+t)-.5)*.012;
    gl_FragColor=vec4(c,1.);}`;
  const compile = (type, source) => { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); return shader; };
  const program = gl.createProgram(); gl.attachShader(program, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(program); gl.useProgram(program);
  const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const ur = gl.getUniformLocation(program, 'r'), ut = gl.getUniformLocation(program, 't'), us = gl.getUniformLocation(program, 's'), um = gl.getUniformLocation(program, 'm');
  const scale = .5; let mx = .5, my = .5, tmx = .5, tmy = .5;
  const size = () => { canvas.width = innerWidth * scale; canvas.height = innerHeight * scale; gl.viewport(0, 0, canvas.width, canvas.height); };
  size(); addEventListener('resize', size);
  addEventListener('pointermove', e => { tmx = e.clientX / innerWidth; tmy = 1 - e.clientY / innerHeight; }, { passive: true });
  const start = performance.now();
  const draw = now => {
    if (!document.hidden) {
      mx += (tmx - mx) * .04; my += (tmy - my) * .04;
      const scroll = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight), 0, 1);
      gl.uniform2f(ur, canvas.width, canvas.height); gl.uniform1f(ut, reduced ? 10 : (now - start) / 1000); gl.uniform1f(us, scroll); gl.uniform2f(um, mx, my);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!reduced) requestAnimationFrame(draw);
  };
  draw(start);
}
