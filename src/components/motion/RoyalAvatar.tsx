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
    if (!element || !enabled || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let canceled = false;
    let instance: RoyalAvatarController | undefined;
    setReady(false);
    if (image.current?.complete && image.current.naturalWidth > 0) onArtLoadRef.current?.();
    async function mount() {
      try {
        const base = new URL(directory, document.baseURI);
        const moduleUrl = new URL("royal-avatar.js?v=interactive-live-20261010", base).href;
        const module = (await import(/* @vite-ignore */ moduleUrl)) as AvatarModule;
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
      }
      controller.current = instance;
      setReady(true);
    }
    // Keep the crisp poster throughout the opening and let the compositor
    // finish the handoff before importing/compiling the interactive portrait.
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
        src={`${directory}royal-open.png`}
        alt={ready ? "" : "CEREBREXIA crowned-brain avatar"}
        aria-hidden={ready || undefined}
        width={1254}
        height={1254}
        fetchPriority="high"
        decoding="async"
        className="hero-avatar-frame"
        onLoad={() => onArtLoadRef.current?.()}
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
