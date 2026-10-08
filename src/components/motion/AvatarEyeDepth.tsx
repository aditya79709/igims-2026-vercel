import { useEffect, useRef } from "react";
import type { BufferGeometry, Material, Texture, WebGLRenderer } from "three";

// These coordinates use the same 1024-square frame as AvatarAwakening.
const band = { x: 350, y: 550, width: 325, height: 60 };
const eyes = [416, 604];

/** Real eye-region geometry, photo-projected to retain the original red eyes.
 * The rest of the portrait remains the original bitmap, not a reconstructed face.
 */
export function AvatarEyeDepth({ source }: { source: string }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (!wrapper || !canvas || reduced.matches) return;

    let disposed = false;
    let renderer: WebGLRenderer | undefined;
    let observer: ResizeObserver | undefined;
    const geometries: BufferGeometry[] = [];
    const materials: Material[] = [];
    const textures: Texture[] = [];
    const release = () => {
      observer?.disconnect();
      observer = undefined;
      geometries.splice(0).forEach((geometry) => geometry.dispose());
      materials.splice(0).forEach((material) => material.dispose());
      textures.splice(0).forEach((texture) => texture.dispose());
      renderer?.dispose();
      renderer = undefined;
      delete wrapper.dataset.depth;
      delete wrapper.dataset.meshCount;
      delete wrapper.dataset.triangles;
    };
    const stop = () => {
      disposed = true;
      release();
    };
    const lost = (event: Event) => {
      event.preventDefault();
      stop();
    };
    const preferenceChanged = () => {
      if (reduced.matches) stop();
    };

    const initialize = async () => {
      const THREE = await import("three");
      if (disposed) return;
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.src = source;
      await image.decode();
      if (disposed) return;

      const crop = document.createElement("canvas");
      crop.width = band.width * 2;
      crop.height = band.height * 2;
      const context = crop.getContext("2d");
      if (!context) return;
      context.drawImage(
        image,
        (band.x / 1024) * image.naturalWidth,
        (band.y / 1024) * image.naturalHeight,
        (band.width / 1024) * image.naturalWidth,
        (band.height / 1024) * image.naturalHeight,
        0,
        0,
        crop.width,
        crop.height,
      );
      const texture = new THREE.CanvasTexture(crop);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      textures.push(texture);

      const gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
        preserveDrawingBuffer: true,
      });
      if (!gl) {
        release();
        return;
      }
      renderer = new THREE.WebGLRenderer({
        canvas,
        context: gl,
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
        preserveDrawingBuffer: true,
      });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(
        -band.width / 2,
        band.width / 2,
        band.height / 2,
        -band.height / 2,
        0.1,
        200,
      );
      camera.position.z = 100;
      const portrait = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
      const cornea = new THREE.MeshPhongMaterial({
        color: 0x000000,
        specular: 0xfff1e8,
        shininess: 110,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      materials.push(portrait, cornea);
      const reflection = new THREE.DirectionalLight(0xfff1e8, 0.65);
      reflection.position.set(-40, 50, 80);
      scene.add(reflection);

      eyes.forEach((center) => {
        const x = center - band.x - band.width / 2;
        const y = band.height / 2 - (576 - band.y);
        const eyeball = new THREE.SphereGeometry(1, 40, 20);
        eyeball.scale(42, 13, 10);
        const iris = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
        iris.rotateX(Math.PI / 2);
        iris.scale(13, 11, 3);
        const lens = iris.clone();
        lens.scale(1.025, 1.025, 1.04);
        geometries.push(eyeball, iris, lens);

        // Orthographic UV projection preserves each original pixel's location;
        // the eyeball and iris are curved surfaces, not textured flat billboards.
        [eyeball, iris].forEach((geometry) => {
          const positions = geometry.getAttribute("position");
          const uv = geometry.getAttribute("uv");
          for (let index = 0; index < positions.count; index++) {
            uv.setXY(
              index,
              (x + positions.getX(index) + band.width / 2) / band.width,
              (y + positions.getY(index) + band.height / 2) / band.height,
            );
          }
          uv.needsUpdate = true;
        });
        const ballMesh = new THREE.Mesh(eyeball, portrait);
        const irisMesh = new THREE.Mesh(iris, portrait);
        const lensMesh = new THREE.Mesh(lens, cornea);
        ballMesh.position.set(x, y, 0);
        irisMesh.position.set(x, y, 9.8);
        lensMesh.position.set(x, y, 9.95);
        scene.add(ballMesh, irisMesh, lensMesh);
      });

      // ponytail: static reflections; render again only when the eye band resizes.
      // Add a frame loop only if a later request needs animated gaze or lights.
      const render = () => {
        if (disposed || !renderer) return;
        try {
          const rect = canvas.getBoundingClientRect();
          renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
          renderer.setSize(
            Math.max(1, Math.round(rect.width || band.width)),
            Math.max(1, Math.round(rect.height || band.height)),
            false,
          );
          renderer.render(scene, camera);
          wrapper.dataset.depth = "mesh";
          wrapper.dataset.meshCount = "6";
          wrapper.dataset.triangles = String(renderer.info.render.triangles);
        } catch {
          stop();
        }
      };
      render();
      if (disposed) return;
      observer = new ResizeObserver(render);
      observer.observe(wrapper);
    };

    canvas.addEventListener("webglcontextlost", lost);
    reduced.addEventListener("change", preferenceChanged);
    // Unsupported WebGL/failed textures leave the original eyes visible.
    void initialize().catch(() => {
      if (!disposed) stop();
    });
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      reduced.removeEventListener("change", preferenceChanged);
      stop();
    };
  }, [source]);

  return (
    <div ref={wrapperRef} className="awakening-eye-depth" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
