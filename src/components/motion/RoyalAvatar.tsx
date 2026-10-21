import { useEffect, useRef, useState } from "react";

type RoyalAvatarController = {
  play(): void;
  pause(): void;
  dispose(): void;
};

type Props = {
  enabled?: boolean;
  assetBase?: string;
  paused?: boolean;
  onArtLoad?: () => void;
};

type AvatarModule = {
  mountRoyalAvatar(
    holder: HTMLElement,
    options: {
      assetBase: string;
      interactive: boolean;
      autoBurst: boolean;
      hairWave: number;
      breeze: number;
      shine: number;
      look: "natural";
      images: HTMLImageElement[];
      paused: boolean;
    },
  ): Promise<RoyalAvatarController>;
};

/** Interactive portrait. Animation settings never appear as customer controls. */
export function RoyalAvatar({
  assetBase = "/royal-avatar/",
  enabled = true,
  paused = false,
  onArtLoad,
}: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const controller = useRef<RoyalAvatarController | null>(null);
  const onArtLoadRef = useRef(onArtLoad);
  const pausedRef = useRef(paused);
  onArtLoadRef.current = onArtLoad;
  pausedRef.current = paused;
  const [ready, setReady] = useState(false);
  const directory = `${assetBase.replace(/[?#].*$/, "").replace(/\/+$/, "")}/`;

  useEffect(() => {
    const element = holder.current;
    setReady(false);
    if (!element || !enabled || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let canceled = false;
    let instance: RoyalAvatarController | undefined;
    delete element.dataset.avatarPrepared;
    if (image.current?.complete && image.current.naturalWidth > 0) onArtLoadRef.current?.();
    async function mount() {
      try {
        const base = new URL(directory, document.baseURI);
        const moduleUrl = new URL("royal-avatar.js?v=opening-preparation-20261021", base).href;
        // Fetch/decode full-quality textures alongside the module graph, rather
        // than waiting for both Three.js chunks before discovering the images.
        const imagesReady = Promise.all(["royal-open.png", "royal-closed.png"].map(async name => {
          const image = new Image();
          image.decoding = "async";
          image.fetchPriority = "low";
          image.src = new URL(name, base).href;
          await image.decode();
          return image;
        }));
        const [module, images] = await Promise.all([
          import(/* @vite-ignore */ moduleUrl) as Promise<AvatarModule>, imagesReady,
        ]);
        if (canceled) return;
        instance = await module.mountRoyalAvatar(element!, {
          assetBase: base.href,
          interactive: true,
          autoBurst: false,
          // Fixed values consumed by the renderer on every animation-loop frame.
          hairWave: 0.7, // Hair flow: 70%.
          breeze: 0.65, // Breeze strength: 65% (the requested "bridge" setting).
          shine: 1, // Crown brilliance: 100%.
          look: "natural",
          images,
          paused: pausedRef.current,
        });
        if (canceled) {
          instance.dispose();
          return;
        }
        if (pausedRef.current) instance.pause();
        else instance.play();
      } catch {
        instance?.dispose();
        // Keep the original portrait visible if WebGL or asset loading fails.
        return;
      } finally {
        if (!canceled) {
          element!.dataset.avatarPrepared = "true";
          document.dispatchEvent(new Event("cerebrexia:portrait-prepared"));
        }
      }
      controller.current = instance;
      setReady(true);
    }
    // Preparation may overlap the intro; playback still obeys its handoff.
    let idle = 0;
    let timer = 0;
    if (typeof window.requestIdleCallback === "function")
      idle = window.requestIdleCallback(() => void mount(), { timeout: 700 });
    else timer = window.setTimeout(() => void mount(), 120);
    return () => {
      canceled = true;
      if (idle) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
      controller.current = null;
      instance?.dispose();
    };
  }, [directory, enabled]);

  useEffect(() => {
    if (paused) controller.current?.pause();
    else controller.current?.play();
  }, [paused]);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        aspectRatio: "1",
        pointerEvents: "auto",
      }}
    >
      <img
        ref={image}
        src={`${directory}royal-open-720.webp`}
        srcSet={`${directory}royal-open-480.webp 480w, ${directory}royal-open-720.webp 720w, ${directory}royal-open-1080.webp 1080w`}
        sizes="(max-width: 767px) 290px, (max-width: 1100px) 44vw, (max-height: 820px) 360px, 500px"
        alt={ready ? "" : "CEREBREXIA crowned-brain avatar"}
        aria-hidden={ready || undefined}
        width={1254}
        height={1254}
        fetchPriority="high"
        decoding="async"
        className="hero-avatar-frame"
        onLoad={() => onArtLoadRef.current?.()}
        onError={(event) => {
          const fallback = `${directory}royal-open.png`;
          if (event.currentTarget.getAttribute("src") === fallback) return;
          event.currentTarget.removeAttribute("srcset");
          event.currentTarget.src = fallback;
        }}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "contain",
          padding: "1.923%",
          boxSizing: "border-box",
          visibility: ready ? "hidden" : "visible",
        }}
      />
      <div ref={holder} style={{ position: "absolute", inset: 0 }} />
    </div>
  );
}
