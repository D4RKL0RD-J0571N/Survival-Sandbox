import { useSyncExternalStore, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { UI_SLICE_SPECS, type UiAssetId, type UiSliceSpec } from '../../data/assetManifest';
import type { ItemId } from '../../data/types';
import {
  getReadyItemAssetUrl,
  getReadyUiAssetUrl,
  getUiPreloadSnapshot,
  subscribeUiAssetReadiness,
  type UiPreloadSnapshot,
} from '../../renderer/assetPreloader';
import { buildBorderImageStyle } from './sliderMath';

/**
 * React hooks subscribing cleanly to decoded UI / Item image readiness.
 * Returns `undefined` until the image has fully decoded, eliminating render flash.
 */
export function useUiAssetUrl(id: UiAssetId | undefined): string | undefined {
  return useSyncExternalStore(
    subscribeUiAssetReadiness,
    () => (id ? getReadyUiAssetUrl(id) : undefined),
    () => undefined
  );
}

export function useItemAssetUrl(itemId: ItemId | undefined): string | undefined {
  return useSyncExternalStore(
    subscribeUiAssetReadiness,
    () => (itemId ? getReadyItemAssetUrl(itemId) : undefined),
    () => undefined
  );
}

export function useUiPreloadSnapshot(): UiPreloadSnapshot {
  return useSyncExternalStore(
    subscribeUiAssetReadiness,
    getUiPreloadSnapshot,
    getUiPreloadSnapshot
  );
}

export type PanelVariant = 'modal' | 'hud' | 'inset' | 'console' | 'header' | 'tooltip';

const PANEL_CONFIG: Record<
  PanelVariant,
  { assetId: UiAssetId; fallbackClass: string }
> = {
  modal: { assetId: 'ui_panel_modal_9slice', fallbackClass: 'ui-frame-9slice' },
  hud: { assetId: 'ui_panel_hud_9slice', fallbackClass: 'ui-frame-hud' },
  inset: { assetId: 'ui_panel_inset_9slice', fallbackClass: 'ui-frame-inset' },
  console: { assetId: 'ui_panel_console_9slice', fallbackClass: 'ui-frame-console' },
  header: { assetId: 'ui_panel_header_9slice', fallbackClass: 'ui-frame-header' },
  tooltip: { assetId: 'ui_panel_tooltip_9slice', fallbackClass: 'ui-frame-tooltip' },
};

export interface FrameSurfaceProps {
  assetId?: UiAssetId;
  sliceOverride?: Partial<UiSliceSpec>;
  fallbackClass: string;
  className?: string;
  style?: CSSProperties;
  as?: 'div' | 'section' | 'aside' | 'header' | 'footer';
  children?: ReactNode;
  role?: string;
  'aria-label'?: string;
  'aria-modal'?: boolean | 'true' | 'false';
  'data-testid'?: string;
}

/**
 * Low-level scalable decorative frame container.
 * Uses CSS `border-image` automatically when the registered 9-slice/3-slice image is decoded,
 * and falls back cleanly to carved slate-and-brass CSS classes when assets are not yet generated.
 */
export function FrameSurface({
  assetId,
  sliceOverride,
  fallbackClass,
  className = '',
  style,
  as: Tag = 'div',
  children,
  ...rest
}: FrameSurfaceProps) {
  const readyUrl = useUiAssetUrl(assetId);
  const baseSpec = assetId ? UI_SLICE_SPECS[assetId] : undefined;
  const mergedSpec: UiSliceSpec | undefined = baseSpec
    ? { ...baseSpec, ...sliceOverride }
    : undefined;
  const borderImgStyle = buildBorderImageStyle(readyUrl, mergedSpec);

  return (
    <Tag
      className={`${borderImgStyle ? 'ui-border-image-active' : fallbackClass} ${className}`}
      style={borderImgStyle ? { ...borderImgStyle, ...style } : style}
      data-frame-asset={assetId}
      data-frame-mode={borderImgStyle ? 'image' : 'css-fallback'}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export interface PanelProps {
  variant?: PanelVariant;
  as?: 'div' | 'section' | 'aside' | 'header' | 'footer';
  sliceOverride?: Partial<UiSliceSpec>;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  role?: string;
  'aria-label'?: string;
  'data-testid'?: string;
}

/**
 * Standardized Frontier Panel component supporting modal, HUD, inset, console, header, and tooltip surfaces.
 */
export function Panel({
  variant = 'modal',
  as = 'div',
  sliceOverride,
  className = '',
  style,
  children,
  ...rest
}: PanelProps) {
  const cfg = PANEL_CONFIG[variant];
  return (
    <FrameSurface
      as={as}
      assetId={cfg.assetId}
      sliceOverride={sliceOverride}
      fallbackClass={cfg.fallbackClass}
      className={className}
      style={style}
      {...rest}
    >
      {children}
    </FrameSurface>
  );
}

export interface UiDividerProps {
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

/**
 * Reusable horizontal or vertical carved brass divider.
 * Uses `ui_divider_brass_h` image when decoded and a clean tapered brass CSS rule otherwise.
 */
export function UiDivider({ orientation = 'horizontal', className = '' }: UiDividerProps) {
  const dividerUrl = useUiAssetUrl(orientation === 'horizontal' ? 'ui_divider_brass_h' : undefined);

  if (orientation === 'vertical') {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        className={`w-px self-stretch bg-gradient-to-b from-transparent via-[#c9b78f]/30 to-transparent shrink-0 ${className}`}
      />
    );
  }

  if (dividerUrl) {
    const dividerStyle = buildBorderImageStyle(dividerUrl, UI_SLICE_SPECS.ui_divider_brass_h);
    return (
      <div
        role="separator"
        aria-orientation="horizontal"
        style={dividerStyle}
        className={`w-full h-3 shrink-0 select-none ${className}`}
      />
    );
  }

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      className={`ui-divider-brass w-full shrink-0 ${className}`}
    />
  );
}

export interface UiIconProps {
  id: UiAssetId;
  fallback?: ComponentType<{ className?: string }>;
  size?: number;
  className?: string;
  fallbackClassName?: string;
}

/**
 * Progressive image-backed UI icon.
 * Renders the decoded hand-painted icon PNG when available in UI_IMAGE_PATHS,
 * and falls back seamlessly to the existing Lucide or SVG icon otherwise.
 */
export function UiIcon({
  id,
  fallback: FallbackIcon,
  size,
  className = 'w-4 h-4',
  fallbackClassName,
}: UiIconProps) {
  const readyUrl = useUiAssetUrl(id);

  if (readyUrl) {
    return (
      <img
        src={readyUrl}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        draggable={false}
        width={size}
        height={size}
        style={size ? { width: size, height: size } : undefined}
        className={`object-contain shrink-0 select-none ${className}`}
      />
    );
  }

  if (FallbackIcon) {
    return (
      <FallbackIcon
        className={`shrink-0 ${fallbackClassName ?? className}`}
        aria-hidden="true"
      />
    );
  }

  return null;
}

export interface UiEmblemProps {
  id?: UiAssetId;
  size?: number;
  fallback?: ReactNode;
  className?: string;
}

/**
 * Decorative screen crest/seal (Title compass crest, Pause seal, Fallen crest, Options gear, Warning seal).
 * Strictly decorative (`aria-hidden="true"`) so screen-reader navigation stays clean.
 */
export function UiEmblem({ id, size = 56, fallback, className = '' }: UiEmblemProps) {
  const readyUrl = useUiAssetUrl(id);

  if (readyUrl) {
    return (
      <img
        src={readyUrl}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        draggable={false}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`object-contain shrink-0 select-none drop-shadow-[0_4px_12px_rgba(4,7,6,0.65)] ${className}`}
      />
    );
  }

  if (fallback) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
        style={{ width: size, height: size }}
      >
        {fallback}
      </span>
    );
  }

  return null;
}

export interface MeterBarProps {
  value: number;
  max: number;
  trailValue?: number;
  tone: 'vitality' | 'stamina' | 'amber';
  heightClass?: string;
  ariaLabel?: string;
  className?: string;
}

const METER_FILL_ASSET: Record<MeterBarProps['tone'], UiAssetId> = {
  vitality: 'ui_bar_fill_vitality_9slice',
  stamina: 'ui_bar_fill_stamina_9slice',
  amber: 'ui_bar_fill_amber_9slice',
};

const METER_FILL_FALLBACK: Record<MeterBarProps['tone'], string> = {
  vitality: 'bg-gradient-to-r from-[#a82c2c] via-[#c93d38] to-[#df584f]',
  stamina: 'bg-gradient-to-r from-[#3f7c46] via-[#519857] to-[#6eb873]',
  amber: 'bg-gradient-to-r from-[#b57622] via-[#cf8f34] to-[#e6b355]',
};

/**
 * Progress / Vitality / Stamina bar backed by `ui_bar_track_9slice` and a clipped proportional fill.
 * Note: Never uses `border-image` on the fill itself; clips a regular image/gradient inside `overflow-hidden`.
 */
export function MeterBar({
  value,
  max,
  trailValue,
  tone,
  heightClass = 'h-3',
  ariaLabel,
  className = '',
}: MeterBarProps) {
  const trackUrl = useUiAssetUrl('ui_bar_track_9slice');
  const fillUrl = useUiAssetUrl(METER_FILL_ASSET[tone]);
  const trackStyle = buildBorderImageStyle(trackUrl, UI_SLICE_SPECS.ui_bar_track_9slice);

  const safeMax = Math.max(1, max);
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));
  const trailPct =
    trailValue !== undefined
      ? Math.max(pct, Math.min(100, (trailValue / safeMax) * 100))
      : undefined;

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={Math.round(safeMax)}
      aria-valuenow={Math.round(Math.max(0, Math.min(safeMax, value)))}
      className={`relative w-full overflow-hidden ${heightClass} ${
        trackStyle ? '' : 'ui-bar-track'
      } ${className}`}
      style={trackStyle}
    >
      <div
        className={
          trackStyle
            ? 'absolute top-[2px] bottom-[2px] left-[6px] right-[6px] overflow-hidden rounded-[1px]'
            : 'absolute inset-0 overflow-hidden'
        }
      >
        {trailPct !== undefined && (
          <div
            className="absolute inset-y-0 left-0 bg-[#f59e0b]/60 transition-[width] duration-300"
            style={{ width: `${trailPct}%` }}
          />
        )}
        <div
          className={`absolute inset-y-0 left-0 overflow-hidden transition-[width] duration-100 ${
            fillUrl ? '' : METER_FILL_FALLBACK[tone]
          }`}
          style={{ width: `${pct}%` }}
        >
          {fillUrl && (
            <img
              src={fillUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-cover select-none"
            />
          )}
        </div>
      </div>
    </div>
  );
}

export interface MinimapFrameProps {
  children: ReactNode;
  className?: string;
}

/**
 * Hollow minimap bezel container using `ui_minimap_bezel_9slice` with `fill: false`
 * so the live minimap canvas remains 100% visible through the transparent center.
 */
export function MinimapFrame({ children, className = '' }: MinimapFrameProps) {
  const bezelUrl = useUiAssetUrl('ui_minimap_bezel_9slice');
  const bezelStyle = buildBorderImageStyle(bezelUrl, UI_SLICE_SPECS.ui_minimap_bezel_9slice);

  return (
    <div className={`relative overflow-hidden rounded-sm ${className}`}>
      {children}
      <div
        aria-hidden="true"
        data-testid="minimap-bezel-overlay"
        data-bezel-mode={bezelStyle ? 'image-hollow' : 'css-hollow'}
        className={`pointer-events-none absolute inset-0 rounded-sm ${
          bezelStyle ? '' : 'ui-minimap-bezel'
        }`}
        style={bezelStyle}
      />
    </div>
  );
}
