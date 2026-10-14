// The original opening's ember curtain, without a scene graph, geometry,
// downloaded renderer or a second animation clock. The avatar stays in HTML.
const vertex = `
  attribute vec2 position;
  varying vec2 uv;
  void main() {
    uv = position * .5 + .5;
    gl_Position = vec4(position, 0., 1.);
  }
`;
const fragment = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif
  uniform float time;
  uniform float progress;
  uniform float aspect;
  varying vec2 uv;
  float hash(vec2 p) {
    // Bounded arithmetic keeps the fractional noise on mediump mobile GPUs.
    p = fract(p * vec2(.1031, .103));
    p += dot(p, p.yx + 19.19);
    return fract((p.x+p.y)*p.x);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
               mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
  }
  void main() {
    vec2 p = (uv-.5)*vec2(aspect,1.);
    float a = atan(p.y,p.x);
    float reach = length(vec2(aspect*.5,.5))+.13;
    float opening = smoothstep(0.,.78,progress);
    float radius = .025 + opening*reach;
    float turbulence = noise(vec2(cos(a),sin(a))*3.+vec2(time*.13,-time*.75))*.044;
    turbulence += noise(p*24.+vec2(time*.32,-time*1.6))*.018;
    float boundary = length(p)-radius+turbulence;
    float cover = smoothstep(-.008,.016,boundary);
    float billow = noise(uv*4.+vec2(time*.035,-time*.028));
    float detail = noise(uv*11.+vec2(-time*.025,time*.042));
    float smoke = smoothstep(.22,.85,billow*.74+detail*.26);
    vec3 charcoal = vec3(.012,.014,.02)+vec3(.105,.099,.094)*smoke;
    float ember = exp(-abs(boundary)*100.);
    float flame = exp(-abs(boundary-.018)*37.)*(.3+noise(p*35.-vec2(0,time*2.4))*.7);
    float strength = (1.-smoothstep(.70,.82,progress))*.95;
    vec3 colour = charcoal*cover;
    colour += strength*(vec3(.88,.105,.025)*flame*.83 + vec3(1.,.56,.17)*ember);
    float alpha = max(cover,strength*max(ember,flame*.88));
    gl_FragColor = vec4(colour,alpha);
  }
`;

/** Select once, before playback. Failure leaves the native CSS fire visible. */
export function createFireUnveil(canvas: HTMLCanvasElement) {
  let gl: WebGLRenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  const shaders: WebGLShader[] = [];
  let stopped = false;
  const release = () => {
    if (!gl) return;
    gl.useProgram(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    if (program) gl.deleteProgram(program);
    if (buffer) gl.deleteBuffer(buffer);
    shaders.forEach((shader) => gl!.deleteShader(shader));
    program = null;
    buffer = null;
    shaders.length = 0;
  };
  const lost = (event: Event) => {
    event.preventDefault();
    stopped = true;
    canvas.dataset.fire = "fallback";
    canvas.style.opacity = "0";
    // Context loss must not stop the dialog's independent progress/exit clock.
  };
  try {
    gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    });
    if (!gl || gl.isContextLost()) return null;
    const compile = (kind: number, source: string) => {
      const shader = gl!.createShader(kind);
      if (!shader) throw new Error("Opening shader unavailable");
      shaders.push(shader);
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS))
        throw new Error("Opening shader compilation failed");
      return shader;
    };
    const vs = compile(gl.VERTEX_SHADER, vertex);
    const fs = compile(gl.FRAGMENT_SHADER, fragment);
    program = gl.createProgram();
    buffer = gl.createBuffer();
    if (!program || !buffer) throw new Error("Opening effect unavailable");
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error("Opening shader link failed");
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const time = gl.getUniformLocation(program, "time");
    const progress = gl.getUniformLocation(program, "progress");
    const aspect = gl.getUniformLocation(program, "aspect");
    let previousWidth = 0;
    let previousHeight = 0;
    const draw = (fraction: number) => {
      if (stopped || !gl) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      if (width !== previousWidth || height !== previousHeight) {
        // ponytail: soft atmospheric pixels are capped; the HTML avatar stays
        // full-resolution. Revisit only if measured device performance permits.
        const scale = Math.min(
          1,
          1152 / Math.max(width, height),
          Math.sqrt(650_000 / (width * height)),
        );
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform1f(aspect, width / height);
        previousWidth = width;
        previousHeight = height;
      }
      gl.uniform1f(time, fraction * 6.8);
      gl.uniform1f(progress, fraction);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    draw(0);
    // The first draw can trigger driver compilation. Complete that work
    // before starting CSS/progress, never in the middle of the unveiling.
    gl.finish();
    canvas.dataset.fire = "native";
    canvas.addEventListener("webglcontextlost", lost);
    return {
      draw,
      dispose() {
        stopped = true;
        canvas.removeEventListener("webglcontextlost", lost);
        release();
        // Do not deliberately lose the context: StrictMode may reuse this
        // canvas immediately. Deleted resources are recreated in that case.
      },
    };
  } catch {
    release();
    return null;
  }
}
