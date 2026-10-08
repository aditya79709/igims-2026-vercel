import * as THREE from "three";

// Real perspective geometry around the preserved 2D portrait. Renderer ends
// with the intro; no external model, video download or account-state coupling.
const vertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fire = `
  uniform float time;
  uniform float reveal;
  uniform float aspect;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  void main() {
    vec2 p = (vUv-vec2(.5,.5))*vec2(aspect,1.0);
    float a = atan(p.y,p.x), r = length(p);
    float turbulence = noise(vec2(cos(a),sin(a))*3.0+vec2(time*.13,time*-.75))*0.033;
    turbulence += noise(p*24.0+vec2(time*.32,-time*1.6))*.021;
    float reach = length(vec2(aspect*.5,.5)) + .15;
    float radius = max(-.08, reveal * reach - .07);
    float boundary = r-radius+turbulence;
    float cover = smoothstep(-.006,.014,boundary);
    float grain = noise(vUv*420.0);
    float smoke = noise(vUv*5.0+vec2(time*.016,time*.023));
    vec3 charcoal = vec3(.012,.012,.018) + smoke*.015 + grain*.006;
    float ember = exp(-abs(boundary)*92.0);
    float outerFlame = exp(-abs(boundary-.014)*39.0) * (.35+noise(p*35.0-vec2(0,time*2.4))*.65);
    float strength = smoothstep(0.0,.12,reveal) * (1.0-smoothstep(.80,1.0,reveal));
    vec3 colour = charcoal*cover;
    colour += strength*(vec3(.94,.11,.045)*outerFlame*.74 + vec3(1.0,.59,.24)*ember);
    float alpha = max(cover, strength*max(ember,outerFlame*.88));
    gl_FragColor = vec4(colour,alpha);
  }
`;

export async function createOpeningScene(
  canvas: HTMLCanvasElement,
  startedAt: number,
  duration: number,
  onComplete: () => void,
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50);
  camera.position.z = 8;
  const uniforms = { time: { value: 0 }, reveal: { value: 0 }, aspect: { value: 1 } };
  const curtainMaterial = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fire,
    uniforms,
    transparent: true,
    depthWrite: false,
  });
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), curtainMaterial);
  curtain.position.z = 2;
  curtain.renderOrder = 10;
  scene.add(curtain);
  const shards = new THREE.Group();
  const shardGeometry = new THREE.IcosahedronGeometry(0.18, 0);
  const shardMaterial = new THREE.MeshPhongMaterial({
    color: 0x14141c,
    shininess: 40,
    specular: 0x73332a,
    emissive: 0x721914,
    emissiveIntensity: 0.4,
    transparent: true,
  });
  const count = matchMedia("(max-width: 767px)").matches ? 9 : 16;
  for (let i = 0; i < count; i++) {
    const shard = new THREE.Mesh(shardGeometry, shardMaterial);
    shard.scale.set(1.5, 0.5 + (i % 3) * 0.4, 0.22);
    shards.add(shard);
  }
  scene.add(shards);
  scene.add(new THREE.AmbientLight(0xb8bbc9, 1.2));
  const light = new THREE.PointLight(0xff7545, 25, 20);
  light.position.set(0, 0, 4);
  scene.add(light);
  const dustGeometry = new THREE.BufferGeometry();
  const particleCount = count * 3;
  const positions = new Float32Array(particleCount * 3);
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const dustMaterial = new THREE.PointsMaterial({
    color: 0xffbc7a,
    size: 0.018,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  scene.add(new THREE.Points(dustGeometry, dustMaterial));
  let stopped = false;
  let frame = 0;
  let deadline = 0;
  const resize = () => {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, width < 768 ? 2 : 1.5);
    // Bound effect fill rate, never the separately rendered avatar image.
    renderer.setPixelRatio(Math.min(dpr, 2560 / Math.max(width, height)));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const h = 2 * Math.tan(THREE.MathUtils.degToRad(21)) * (camera.position.z - curtain.position.z);
    curtain.scale.set(h * camera.aspect, h, 1);
    uniforms.aspect.value = camera.aspect;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const dispose = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    clearTimeout(deadline);
    observer.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    canvas.removeEventListener("webglcontextlost", lost);
    curtain.geometry.dispose();
    curtainMaterial.dispose();
    shardGeometry.dispose();
    shardMaterial.dispose();
    dustGeometry.dispose();
    dustMaterial.dispose();
    renderer.dispose();
  };
  const lost = (event: Event) => {
    event.preventDefault();
    dispose();
    onComplete();
  };
  const visibility = () => {
    if (document.hidden) cancelAnimationFrame(frame);
    else if (!stopped) frame = requestAnimationFrame(render);
  };
  const render = (now: number) => {
    if (stopped || document.hidden) return;
    // Keep the same choreography, aligned to the dialog's clock even when
    // this optional chunk or shader compilation arrives late.
    const progress = Math.min(1, (now - startedAt) / duration);
    const t = progress * 6.8;
    uniforms.time.value = t;
    const reveal = 0.06 + 0.94 * THREE.MathUtils.smoothstep(progress, 0, 1);
    uniforms.reveal.value = reveal;
    curtain.visible = reveal < 1;
    shards.children.forEach((shard, index) => {
      const angle = (index / count) * Math.PI * 2;
      const distance = 0.35 + reveal * 6.0;
      shard.position.set(
        Math.cos(angle) * distance,
        Math.sin(angle) * distance * 0.82,
        0.2 + Math.sin(angle * 2) * 1.4 + reveal * 0.8,
      );
      shard.rotation.set(t * 0.15 + index, t * 0.24 - index, angle + t * 0.12);
    });
    shards.visible = reveal > 0.09 && progress < 1;
    shardMaterial.opacity = 1 - THREE.MathUtils.smoothstep(progress, 0.65, 1);
    dustMaterial.opacity =
      THREE.MathUtils.smoothstep(progress, 0.05, 0.3) *
      (1 - THREE.MathUtils.smoothstep(progress, 0.85, 1)) *
      0.75;
    for (let i = 0; i < particleCount; i++) {
      const a = i * 2.39996;
      const spread = 0.1 + reveal * (1.2 + (i % 7) * 0.4);
      positions[i * 3] = Math.cos(a) * spread;
      positions[i * 3 + 1] = Math.sin(a) * spread * 0.75 + t * (0.04 + (i % 3) * 0.03);
      positions[i * 3 + 2] = Math.sin(i * 1.7) * 2;
    }
    dustGeometry.attributes.position.needsUpdate = true;
    light.intensity = 8 + (1 - reveal) * 22;
    renderer.render(scene, camera);
    if (t >= 6.8) {
      dispose();
      onComplete();
      return;
    }
    frame = requestAnimationFrame(render);
  };
  document.addEventListener("visibilitychange", visibility);
  canvas.addEventListener("webglcontextlost", lost);
  deadline = window.setTimeout(dispose, Math.max(0, duration - (performance.now() - startedAt)));
  try {
    await renderer.compileAsync(scene, camera);
  } catch (error) {
    dispose();
    throw error;
  }
  if (stopped || performance.now() - startedAt >= duration) {
    dispose();
    return dispose;
  }
  frame = requestAnimationFrame(render);
  return dispose;
}
