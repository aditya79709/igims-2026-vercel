import { useEffect, useRef } from "react";
import { registrationWeatherEnvelope } from "@/components/motion/registration-storm-timeline";

// Local procedural weather: no images, WebGL, downloads, or application state.
export function RegistrationWeather({ startedAt }: { startedAt: number }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const rainRef = useRef<HTMLCanvasElement>(null);
  const cloudRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const rain = rainRef.current;
    const clouds = cloudRef.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (!layer || !rain || !clouds || reduced.matches) return;
    const context = rain.getContext("2d");
    const cloudContext = clouds.getContext("2d");
    if (!context || !cloudContext) return;
    const bounds = layer.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const { width, height } = bounds;
    const scale = Math.min(1.5, window.devicePixelRatio || 1, 1440 / bounds.width);
    const pixelScale = Math.min(scale, Math.sqrt(1_000_000 / (width * height)));
    rain.width = Math.max(1, Math.round(width * pixelScale));
    rain.height = Math.max(1, Math.round(height * pixelScale));
    context.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);

    // ponytail: a small sampled volume replaces a GPU renderer; raise this cap only
    // if a longer cinematic needs fine detail, not this short decorative entrance.
    const cloudWidth = Math.min(240, Math.max(120, Math.round(width / 6)));
    const cloudHeight = Math.min(
      112,
      Math.max(48, Math.round((height * 0.43 * cloudWidth) / width)),
    );
    clouds.width = cloudWidth;
    clouds.height = cloudHeight;
    const cloudPixels = cloudContext.createImageData(cloudWidth, cloudHeight);
    const volume = new Uint8Array(32 * 32 * 32);
    let random = 31873;
    for (let index = 0; index < volume.length; index++) {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
      volume[index] = random >>> 24;
    }
    const noise = (x: number, y: number, z: number) => {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const iz = Math.floor(z);
      const fx = x - ix;
      const fy = y - iy;
      const fz = z - iz;
      const u = fx * fx * (3 - 2 * fx);
      const v = fy * fy * (3 - 2 * fy);
      const w = fz * fz * (3 - 2 * fz);
      const x0 = ix & 31;
      const x1 = (ix + 1) & 31;
      const y0 = (iy & 31) * 32;
      const y1 = ((iy + 1) & 31) * 32;
      const z0 = (iz & 31) * 1024;
      const z1 = ((iz + 1) & 31) * 1024;
      const a = volume[z0 + y0 + x0] * (1 - u) + volume[z0 + y0 + x1] * u;
      const b = volume[z0 + y1 + x0] * (1 - u) + volume[z0 + y1 + x1] * u;
      const c = volume[z1 + y0 + x0] * (1 - u) + volume[z1 + y0 + x1] * u;
      const d = volume[z1 + y1 + x0] * (1 - u) + volume[z1 + y1 + x1] * u;
      return ((a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w) / 255;
    };
    const fractal = (x: number, y: number, z: number) => {
      let value = 0;
      let amplitude = 0.54;
      for (let octave = 0; octave < 4; octave++) {
        value += noise(x, y, z) * amplitude;
        x = x * 2.03 + 7.1;
        y = y * 2.03 + 3.7;
        z = z * 1.71 + 9.2;
        amplitude *= 0.48;
      }
      return value;
    };
    const seed = (index: number) => ((Math.imul(index + 1, 1597334677) >>> 0) % 10000) / 10000;
    const drops = Array.from({ length: width < 768 ? 200 : 380 }, (_, index) => ({
      x: seed(index * 5) * (width + 80),
      phase: seed(index * 5 + 1),
      speed: 630 + seed(index * 5 + 2) * 780,
      length: 10 + seed(index * 5 + 3) * 29,
      start: height * (0.23 + seed(index * 5 + 4) * 0.1),
      depth: index % 3,
    }));
    const ground = context.createLinearGradient(0, height * 0.8, 0, height);
    ground.addColorStop(0, "rgba(0,0,0,0)");
    ground.addColorStop(0.5, "rgba(32,32,35,0.16)");
    ground.addColorStop(1, "rgba(0,0,0,0.76)");
    const span = Math.max(3.1, Math.min(6.8, (width / height) * 4));
    let frame = 0;
    let previous = 0;
    let previousCloud = 0;

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (now - previous < 32) return;
      previous = now;
      const time = Math.max(0, (now - startedAt) / 1000);
      const envelope = registrationWeatherEnvelope(time);
      const z = time * 0.18;
      // Domain-warped 3D noise changes the billows themselves, not just their position.
      // Cloud billows move slowly; rain retains its faster update cadence.
      if (now - previousCloud >= 64) {
        previousCloud = now;
        for (let y = 0; y < cloudHeight; y++) {
          const fy = y / (cloudHeight - 1);
          for (let x = 0; x < cloudWidth; x++) {
            const px = (x / cloudWidth) * span + time * 0.17;
            const py = fy * 2.7;
            const warp = noise(px * 0.7 + 4, py * 0.7 + 8, z);
            const curl = noise(px * 0.7 + 16, py * 0.7 + 3, z + 6);
            const billow = fractal(px + warp * 1.15, py + curl * 0.85, z);
            const density = Math.max(0, Math.min(1, (billow + (0.71 - fy) * 1.8 - 0.28) * 3));
            const alpha = density * density * (3 - 2 * density) * envelope.clouds;
            const silver = Math.max(0, billow - 0.35) * 137;
            const shade = 9 + silver * envelope.light + warp * 5 + alpha * (1 - alpha) * 18;
            const offset = (y * cloudWidth + x) * 4;
            cloudPixels.data[offset] = shade;
            cloudPixels.data[offset + 1] = shade;
            cloudPixels.data[offset + 2] = shade + 2;
            cloudPixels.data[offset + 3] = alpha * 245;
          }
        }
        cloudContext.putImageData(cloudPixels, 0, 0);
      }
      context.clearRect(0, 0, width, height);
      for (let depth = 0; depth < 3; depth++) {
        context.lineWidth = 0.45 + depth * 0.27;
        context.strokeStyle = `rgba(210,213,219,${(0.075 + depth * 0.065) * envelope.rain})`;
        context.beginPath();
        for (const drop of drops) {
          if (drop.depth !== depth) continue;
          const distance = height - drop.start + drop.length;
          const y = drop.start + ((drop.phase * distance + time * drop.speed) % distance);
          const x = drop.x - (y - drop.start) * 0.055;
          context.moveTo(x, y);
          context.lineTo(x - drop.length * 0.055, y + drop.length);
        }
        context.stroke();
      }
      context.fillStyle = ground;
      context.fillRect(0, height * 0.8, width, height * 0.2);
      // Broken horizontal silver streaks suggest a wet floor rather than a pool.
      for (let index = 0; index < 22; index++) {
        const y = height * (0.86 + seed(index * 7) * 0.13);
        const x = width * (0.18 + seed(index * 7 + 1) * 0.64);
        const length = (9 + seed(index * 7 + 2) * 85) * (0.6 + y / height);
        const shimmer = 0.022 + (Math.sin(time * 1.5 + index) + 1) * 0.012;
        context.strokeStyle = `rgba(200,200,207,${shimmer})`;
        context.lineWidth = 0.5;
        context.beginPath();
        context.moveTo(x - length / 2, y);
        context.lineTo(x + length / 2, y + Math.sin(time + index) * 1.4);
        context.stroke();
      }
      for (let index = 0; index < 13; index++) {
        const phase = (time * (0.68 + seed(index) * 0.4) + seed(index * 11)) % 1;
        context.strokeStyle = `rgba(209,209,216,${(1 - phase) * 0.105 * envelope.rain})`;
        context.beginPath();
        context.ellipse(
          width * (0.07 + seed(index * 11 + 1) * 0.86),
          height * (0.865 + seed(index * 11 + 2) * 0.115),
          2 + phase * 29,
          0.6 + phase * 3.8,
          0,
          0,
          Math.PI * 2,
        );
        context.stroke();
      }
    };
    const syncMotion = () => {
      cancelAnimationFrame(frame);
      if (document.hidden || reduced.matches) return;
      previous = 0;
      frame = requestAnimationFrame(draw);
    };
    reduced.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncMotion);
    syncMotion();
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncMotion);
      context.clearRect(0, 0, width, height);
      cloudContext.clearRect(0, 0, cloudWidth, cloudHeight);
    };
  }, [startedAt]);

  return (
    <div ref={layerRef} className="bat-welcome-weather" aria-hidden="true">
      <canvas ref={rainRef} style={{ display: "block", width: "100%", height: "100%" }} />
      <canvas
        ref={cloudRef}
        style={{ position: "absolute", inset: "0 0 auto", width: "100%", height: "43%" }}
      />
    </div>
  );
}
