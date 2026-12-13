import { useEffect, useRef, useState } from 'react';
import { GENERATED_ART_PATHS } from '../data/assetManifest';
import type { UserOptions } from '../data/userOptions';
import type { GameSession, HudSnapshot } from '../engine/gameSession';
import {
  getPreloadSnapshot,
  preloadWorldAssets,
  subscribePreloadProgress,
  type PreloadSnapshot,
} from '../renderer/assetPreloader';
import { WebGL2WorldRenderer, type RendererPerfStats } from '../renderer/webgl2WorldRenderer';
import { MeterBar, Panel, UiDivider, UiEmblem, useUiAssetUrl } from './ui/GamePrimitives';

interface GameCanvasProps {
  session: GameSession;
  paused: boolean;
  options: UserOptions;
  onHudTick: (snapshot: HudSnapshot) => void;
  onPerfTick?: (perf: RendererPerfStats) => void;
  onRendererReady: (info: { isSoftwareWebGL: boolean }) => void;
}

/**
 * Isolated WebGL2 Viewport Host
 * Waits for off-main-thread HD Flow texture decoding before mounting the GPU atlas
 * so the very first frame renders at 100% HD fidelity with zero procedural swap flash.
 */
export function GameCanvas({
  session,
  paused,
  options,
  onHudTick,
  onPerfTick,
  onRendererReady,
}: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<WebGL2WorldRenderer | null>(null);

  const [preload, setPreload] = useState<PreloadSnapshot>(() => getPreloadSnapshot());
  const loadingBackdropUrl = useUiAssetUrl('art_loading_backdrop');

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const onHudTickRef = useRef(onHudTick);
  onHudTickRef.current = onHudTick;
  const onPerfTickRef = useRef(onPerfTick);
  onPerfTickRef.current = onPerfTick;
  const onRendererReadyRef = useRef(onRendererReady);
  onRendererReadyRef.current = onRendererReady;

  // Ensure HD textures are decoded before WebGL2 atlas creation (instant if preloaded on Title Screen)
  useEffect(() => {
    if (preload.ready) return;
    const unsub = subscribePreloadProgress((snap) => setPreload(snap));
    void preloadWorldAssets();
    return unsub;
  }, [preload.ready]);

  // Apply live graphics option changes without tearing down WebGL2
  useEffect(() => {
    rendererRef.current?.applyOptions(options);
  }, [options]);

  useEffect(() => {
    if (!preload.ready) return;
    const container = containerRef.current;
    const glCanvas = glCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!container || !glCanvas || !overlayCanvas) return;

    const renderer = new WebGL2WorldRenderer(glCanvas, optionsRef.current);
    rendererRef.current = renderer;
    const overlayCtx = overlayCanvas.getContext('2d');
    onRendererReadyRef.current({ isSoftwareWebGL: renderer.isSoftwareRenderer });
    onPerfTickRef.current?.({ ...renderer.perfStats });

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      renderer.resize(w, h);
      overlayCanvas.width = w;
      overlayCanvas.height = h;
    };
    syncSize();

    const ro = new ResizeObserver(() => syncSize());
    ro.observe(container);

    let lastPointerClientX = 0;
    let lastPointerClientY = 0;
    let hasPointerPos = false;

    const updateHover = (clientX: number, clientY: number) => {
      lastPointerClientX = clientX;
      lastPointerClientY = clientY;
      hasPointerPos = true;
      session.pointerActive = true;
      const rect = glCanvas.getBoundingClientRect();
      const worldPt = renderer.screenToWorld(clientX, clientY, rect, session);
      session.hoverWorldX = worldPt.x;
      session.hoverWorldY = worldPt.y;
      return worldPt;
    };

    const refreshHoverFromCurrentCamera = () => {
      if (!hasPointerPos) return;
      const rect = glCanvas.getBoundingClientRect();
      const worldPt = renderer.screenToWorld(lastPointerClientX, lastPointerClientY, rect, session);
      session.hoverWorldX = worldPt.x;
      session.hoverWorldY = worldPt.y;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      if (e.button === 2) {
        e.preventDefault();
        if (!session.editor.enabled) {
          session.quickConsume();
          onHudTickRef.current(session.getHudSnapshot());
        }
        return;
      }
      if (e.button !== 0) return;
      const worldPt = updateHover(e.clientX, e.clientY);
      session.pointerDown = true;
      if (session.editor.enabled) {
        session.beginEditorStroke();
      }
      session.triggerPrimaryAction(worldPt.x, worldPt.y);
      onHudTickRef.current(session.getHudSnapshot());
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onPointerMove = (e: PointerEvent) => {
      const worldPt = updateHover(e.clientX, e.clientY);
      if (session.pointerDown && session.editor.enabled && !pausedRef.current) {
        session.applyEditorBrushAt(worldPt.x, worldPt.y);
      }
    };

    const onPointerLeave = () => {
      hasPointerPos = false;
      session.pointerActive = false;
    };

    const onPointerUp = () => {
      session.pointerDown = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (pausedRef.current) return;
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.07 : 0.07;
      session.cameraZoom = Math.max(0.62, Math.min(1.38, session.cameraZoom + delta));
      refreshHoverFromCurrentCamera();
    };

    const onBlurOrHidden = () => {
      hasPointerPos = false;
      session.pointerActive = false;
      session.clearInputs();
    };

    glCanvas.addEventListener('pointerdown', onPointerDown);
    glCanvas.addEventListener('contextmenu', onContextMenu);
    glCanvas.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    glCanvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('blur', onBlurOrHidden);
    document.addEventListener('visibilitychange', onBlurOrHidden);

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;
    let perfAccum = 0;
    let frameAccum = 0;
    const minFrameMs = renderer.isSoftwareRenderer ? 32 : 0;

    // Initial immediate 100% HD paint & HUD sync
    renderer.render(session, overlayCtx);
    onHudTickRef.current(session.getHudSnapshot());

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const rawMs = now - lastTime;
      lastTime = now;

      if (minFrameMs > 0) {
        frameAccum += rawMs;
        if (frameAccum < minFrameMs) return;
        const stepSec = Math.min(frameAccum / 1000, 0.05);
        frameAccum = 0;
        if (!pausedRef.current) session.step(stepSec);
      } else {
        const stepSec = Math.min(rawMs / 1000, 0.05);
        if (!pausedRef.current) session.step(stepSec);
      }

      // Keep crosshair world coordinate locked 1:1 with the moving camera & zoom
      refreshHoverFromCurrentCamera();
      renderer.render(session, overlayCtx);

      hudAccum += rawMs;
      if (hudAccum >= 110) {
        hudAccum = 0;
        onHudTickRef.current(session.getHudSnapshot());
      }

      perfAccum += rawMs;
      if (perfAccum >= 320) {
        perfAccum = 0;
        onPerfTickRef.current?.({ ...renderer.perfStats });
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      glCanvas.removeEventListener('pointerdown', onPointerDown);
      glCanvas.removeEventListener('contextmenu', onContextMenu);
      glCanvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      glCanvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('blur', onBlurOrHidden);
      document.removeEventListener('visibilitychange', onBlurOrHidden);
      rendererRef.current = null;
      renderer.destroy();
    };
  }, [session, preload.ready]);

  const pct = preload.total > 0 ? Math.round((preload.loaded / preload.total) * 100) : 100;

  return (
    <div
      ref={containerRef}
      data-testid="game-viewport"
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#101412]"
    >
      <canvas
        ref={glCanvasRef}
        data-testid="webgl2-canvas"
        className="block w-full h-full cursor-crosshair touch-none"
      />
      <canvas
        ref={overlayCanvasRef}
        className="fixed inset-0 w-full h-full pointer-events-none"
      />

      {!preload.ready && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#0e1311] overflow-hidden"
          aria-live="polite"
          aria-label="Preparing frontier textures"
        >
          {/* Optional Loading Backdrop (art_loading_backdrop when generated, otherwise dimmed title key art) */}
          <img
            src={loadingBackdropUrl ?? GENERATED_ART_PATHS.titleBackdrop}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-25 select-none pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at center, rgba(14,19,17,0.68) 0%, rgba(10,14,12,0.94) 100%)',
            }}
          />

          <Panel
            variant="modal"
            className="relative z-10 w-full max-w-[400px] px-6 py-5 flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <UiEmblem
                  id="ui_emblem_compass_crest"
                  size={36}
                  fallback={
                    <svg viewBox="0 0 64 68" className="w-9 h-9" aria-hidden="true">
                      <polygon
                        points="32,2 60,18 60,50 32,66 4,50 4,18"
                        fill="#1f2824"
                        stroke="#d9b46c"
                        strokeWidth="3"
                      />
                      <circle cx="32" cy="34" r="7" fill="#e6b355" />
                    </svg>
                  }
                />
                <div className="min-w-0">
                  <div className="font-display text-lg font-semibold text-[#f5eedc] leading-tight">
                    Preparing Frontier
                  </div>
                  <div className="text-[11px] text-[#a5a092]">
                    Decoding terrain, geology, flora, and actor textures
                  </div>
                </div>
              </div>
              <span className="font-mono-num text-xs font-semibold text-[#e6c37a] shrink-0">
                {pct}%
              </span>
            </div>

            <MeterBar
              value={preload.loaded}
              max={Math.max(1, preload.total)}
              tone="amber"
              heightClass="h-2.5"
              ariaLabel="Asset preload progress"
            />

            <UiDivider />

            <div className="flex items-center justify-between text-[11px] text-[#a5a092]">
              <span>GPU texture atlas upload</span>
              <span className="font-mono-num text-[#d6d1c3]">
                {preload.loaded} / {preload.total}
              </span>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
