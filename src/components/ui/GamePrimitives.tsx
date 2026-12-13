import { X } from 'lucide-react';
import {
  forwardRef,
  useState,
  type ButtonHTMLAttributes,
  type DragEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { UI_SLICE_SPECS, type UiAssetId } from '../../data/assetManifest';
import { AssetIcon, type AssetIconKind } from '../AssetIcon';
import { buildBorderImageStyle } from './sliderMath';
import { FrameSurface, useUiAssetUrl } from './UiFrame';

export { ConfirmModal, type ConfirmModalProps } from './ConfirmModal';
export {
  CheckboxControl,
  DropdownSelect,
  RadioGroup,
  SliderControl,
  type CheckboxControlProps,
  type DropdownOption,
  type DropdownSelectProps,
  type RadioGroupOption,
  type RadioGroupProps,
  type SliderControlProps,
} from './FormControls';
export {
  FrameSurface,
  MeterBar,
  MinimapFrame,
  Panel,
  UiDivider,
  UiEmblem,
  UiIcon,
  useItemAssetUrl,
  useUiAssetUrl,
  useUiPreloadSnapshot,
  type FrameSurfaceProps,
  type MeterBarProps,
  type MinimapFrameProps,
  type PanelProps,
  type PanelVariant,
  type UiDividerProps,
  type UiEmblemProps,
  type UiIconProps,
} from './UiFrame';

/**
 * Shared Stratawild UI primitives used across Gameplay UI (Main Menu, Options,
 * HUD, Crafting, World Map, Pause) and Live Studio / Developer Workbench.
 * Uses 9-slice-ready carved frontier slate-and-brass surface classes from index.css
 * and automatically upgrades to CSS `border-image` once Flow Batches 5-7 are decoded.
 */

export const UI_PANEL_CLASS = 'ui-frame-9slice';

export const UI_HUD_CLASS = 'ui-frame-hud';

export const UI_CARD_CLASS = 'ui-frame-inset';

interface PanelHeaderProps {
  icon?: ReactNode;
  title: string;
  subtitle?: ReactNode;
  displayTitle?: boolean;
  actions?: ReactNode;
  onClose?: () => void;
  closeLabel?: string;
}

export function PanelHeader({
  icon,
  title,
  subtitle,
  displayTitle = false,
  actions,
  onClose,
  closeLabel = 'Close panel',
}: PanelHeaderProps) {
  return (
    <FrameSurface
      as="header"
      assetId="ui_panel_header_9slice"
      fallbackClass="ui-frame-header"
      className="px-4 py-3 flex items-center justify-between gap-3 shrink-0"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {icon && <span className="shrink-0 flex items-center">{icon}</span>}
        <div className="flex items-baseline gap-2.5 min-w-0 flex-wrap">
          <h2
            className={`${
              displayTitle ? 'font-display text-lg' : 'text-sm'
            } font-semibold text-[var(--ui-text)] truncate`}
          >
            {title}
          </h2>
          {subtitle && (
            <span className="text-xs text-[var(--ui-text-muted)] truncate">{subtitle}</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {actions}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="p-1.5 rounded text-[#a5a092] hover:text-[var(--ui-text)] hover:bg-[#232c27] ui-focus-ring cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </FrameSurface>
  );
}

interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

interface SegmentedTabsProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  variant?: 'bar' | 'inset';
  ariaLabel?: string;
  className?: string;
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  variant = 'bar',
  ariaLabel,
  className = '',
}: SegmentedTabsProps<T>) {
  const activeTabUrl = useUiAssetUrl('ui_tab_active_9slice');
  const idleTabUrl = useUiAssetUrl('ui_tab_idle_9slice');
  const activeTabStyle = buildBorderImageStyle(activeTabUrl, UI_SLICE_SPECS.ui_tab_active_9slice);
  const idleTabStyle = buildBorderImageStyle(idleTabUrl, UI_SLICE_SPECS.ui_tab_idle_9slice);

  const containerClass =
    variant === 'inset'
      ? 'flex items-center gap-1 p-1 rounded bg-[var(--ui-bg-slot)] border border-[#c9b78f]/18'
      : 'flex items-center gap-1';

  return (
    <div className={`${containerClass} ${className}`} role="tablist" aria-label={ariaLabel}>
      {options.map((opt) => {
        const active = opt.id === value;
        const tabImgStyle = variant === 'bar' ? (active ? activeTabStyle : idleTabStyle) : undefined;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            style={tabImgStyle}
            className={`${tabImgStyle ? 'px-4 py-1.5' : 'px-2.5 py-1.5 rounded'} text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ui-focus-ring transition-all ${
              tabImgStyle
                ? active
                  ? 'text-[#14110c] font-semibold [text-shadow:0_1px_0_rgba(255,238,192,0.35)]'
                  : 'text-[#e3ded0] hud-stroke hover:brightness-110'
                : active
                  ? variant === 'inset'
                    ? 'bg-[#2a382f] text-[#fae7b5] border border-[#e0a84c]/65 font-semibold'
                    : 'ui-btn-brass font-semibold'
                  : 'text-[#b5b0a2] hover:text-[var(--ui-text)] hover:bg-[#202924]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'subtle' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

const BUTTON_ASSET_MAP: Record<
  'primary' | 'secondary' | 'danger',
  { idle: UiAssetId; hover?: UiAssetId }
> = {
  primary: { idle: 'ui_btn_brass_idle_9slice', hover: 'ui_btn_brass_hover_9slice' },
  secondary: { idle: 'ui_btn_slate_idle_9slice', hover: 'ui_btn_slate_hover_9slice' },
  danger: { idle: 'ui_btn_danger_9slice' },
};

export const ActionButton = forwardRef<HTMLButtonElement, ActionButtonProps>(function ActionButton(
  {
    variant = 'secondary',
    size = 'md',
    className = '',
    disabled,
    style,
    onMouseEnter,
    onMouseLeave,
    children,
    ...rest
  },
  ref
) {
  const [hovered, setHovered] = useState(false);

  const assetPair = variant === 'subtle' ? undefined : BUTTON_ASSET_MAP[variant];
  const idleUrl = useUiAssetUrl(assetPair?.idle);
  const hoverUrl = useUiAssetUrl(assetPair?.hover);

  const activeAssetId = hovered && hoverUrl && !disabled ? assetPair?.hover : assetPair?.idle;
  const activeUrl = hovered && hoverUrl && !disabled ? hoverUrl : idleUrl;
  const borderImgStyle =
    !disabled && activeAssetId
      ? buildBorderImageStyle(activeUrl, UI_SLICE_SPECS[activeAssetId])
      : undefined;

  const sizeClass =
    size === 'sm'
      ? 'px-3 py-1.5 text-xs'
      : size === 'lg'
        ? 'px-6 py-3 text-sm'
        : 'px-4 py-2 text-xs';

  const variantClass = disabled
    ? 'bg-[#1a201d] border border-[#c9b78f]/10 text-[#605d55] cursor-not-allowed opacity-70'
    : borderImgStyle
      ? variant === 'primary'
        ? 'text-[#14110c] font-semibold [text-shadow:0_1px_0_rgba(255,238,192,0.35)] cursor-pointer active:translate-y-[1px] active:brightness-95'
        : variant === 'danger'
          ? 'text-[#fee2e2] font-semibold hud-stroke cursor-pointer active:translate-y-[1px] hover:brightness-110'
          : 'text-[#f5f0e3] font-medium hud-stroke cursor-pointer active:translate-y-[1px]'
      : variant === 'primary'
        ? 'ui-btn-brass font-semibold cursor-pointer active:translate-y-[1px]'
        : variant === 'danger'
          ? 'ui-btn-danger font-medium cursor-pointer active:translate-y-[1px]'
          : variant === 'subtle'
            ? 'bg-transparent hover:bg-[#222c26] text-[#c2bcad] hover:text-[var(--ui-text)] font-medium cursor-pointer'
            : 'ui-btn-slate font-medium cursor-pointer active:translate-y-[1px]';

  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled}
      onMouseEnter={(e) => {
        setHovered(true);
        onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        setHovered(false);
        onMouseLeave?.(e);
      }}
      style={borderImgStyle ? { ...borderImgStyle, ...style } : style}
      className={`rounded inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ui-focus-ring transition-all ${sizeClass} ${variantClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});

interface AssetSlotProps {
  kind?: AssetIconKind;
  id?: string | null;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
  selected?: boolean;
  dropTarget?: boolean;
  hotkey?: string | number;
  tier?: number;
  count?: number;
  label?: string;
  emptyLabel?: string;
  draggable?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
  onContextMenu?: (e: MouseEvent<HTMLButtonElement>) => void;
  onDragStart?: (e: DragEvent<HTMLButtonElement>) => void;
  onDragOver?: (e: DragEvent<HTMLButtonElement>) => void;
  onDragLeave?: (e: DragEvent<HTMLButtonElement>) => void;
  onDrop?: (e: DragEvent<HTMLButtonElement>) => void;
  onDragEnd?: (e: DragEvent<HTMLButtonElement>) => void;
  ariaLabel?: string;
  title?: string;
  dataTestId?: string;
  className?: string;
}

const SLOT_DIMS = {
  sm: { box: 'w-9 h-9', icon: 'w-6 h-6' },
  md: { box: 'w-11 h-11', icon: 'w-7 h-7' },
  lg: { box: 'w-12 h-12', icon: 'w-8 h-8' },
} as const;

/**
 * Standardized tactile inventory/palette slot frame used identically across
 * Hotbar, Satchel, Crafting Recipes, World Editor, and Defs Inspector.
 * Automatically upgrades to `ui_slot_idle_9slice` / `ui_slot_active_9slice` when decoded.
 */
export function AssetSlot({
  kind = 'item',
  id,
  size = 'md',
  active = false,
  selected = false,
  dropTarget = false,
  hotkey,
  tier,
  count,
  label,
  emptyLabel,
  draggable = false,
  onClick,
  onDoubleClick,
  onContextMenu,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  ariaLabel,
  title,
  dataTestId,
  className = '',
}: AssetSlotProps) {
  const idleSlotUrl = useUiAssetUrl('ui_slot_idle_9slice');
  const activeSlotUrl = useUiAssetUrl('ui_slot_active_9slice');
  const slotAssetId: UiAssetId = active ? 'ui_slot_active_9slice' : 'ui_slot_idle_9slice';
  const slotImgStyle = buildBorderImageStyle(
    active ? activeSlotUrl : idleSlotUrl,
    UI_SLICE_SPECS[slotAssetId]
  );

  const dims = SLOT_DIMS[size];
  const interactive = Boolean(onClick || onDoubleClick || onContextMenu || onDrop);
  const stateRing = dropTarget
    ? 'ring-2 ring-[#7ec989] ring-offset-1 ring-offset-[#121714]'
    : selected
      ? 'ring-2 ring-[#e6c37a] ring-offset-1 ring-offset-[#121714]'
      : '';
  const baseClass = `relative rounded flex flex-col items-center justify-center shrink-0 transition-all ${
    label ? 'px-1 py-1.5' : dims.box
  } ${
    slotImgStyle
      ? active
        ? 'shadow-[0_0_12px_rgba(228,173,82,0.28)]'
        : ''
      : active
        ? 'ui-slot-frame-active'
        : 'ui-slot-frame'
  } ${stateRing} ${interactive ? 'cursor-pointer hover:border-[#c9b78f]/55 ui-focus-ring' : ''} ${className}`;

  const content = (
    <>
      {hotkey !== undefined && (
        <span className="absolute top-0.5 left-1 font-mono-num text-[10px] leading-none text-[#8c877c] pointer-events-none">
          {hotkey}
        </span>
      )}
      {tier !== undefined && tier > 0 && (
        <span className="absolute top-0.5 right-1 font-mono-num text-[9px] leading-none font-semibold text-[#e8c67e] pointer-events-none">
          T{tier}
        </span>
      )}
      {id ? (
        <AssetIcon kind={kind} id={id} className={`${dims.icon} pointer-events-none`} />
      ) : emptyLabel ? (
        <span className="text-[10px] text-[#52544e] pointer-events-none">{emptyLabel}</span>
      ) : null}
      {label && (
        <span className="text-[10px] text-[#d6d1c3] truncate max-w-full mt-0.5 leading-tight pointer-events-none">
          {label}
        </span>
      )}
      {count !== undefined && count > 1 && (
        <span className="absolute bottom-0.5 right-1 font-mono-num text-[11px] leading-none font-semibold text-[#f5eedc] hud-stroke pointer-events-none">
          {count}
        </span>
      )}
    </>
  );

  if (interactive) {
    return (
      <button
        type="button"
        tabIndex={-1}
        draggable={draggable}
        data-testid={dataTestId}
        onClick={(e) => {
          e.currentTarget.blur();
          onClick?.();
        }}
        onDoubleClick={(e) => {
          e.currentTarget.blur();
          onDoubleClick?.();
        }}
        onContextMenu={onContextMenu}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onDragEnd={onDragEnd}
        aria-label={ariaLabel}
        title={title}
        style={slotImgStyle}
        className={baseClass}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      data-testid={dataTestId}
      aria-label={ariaLabel}
      title={title}
      style={slotImgStyle}
      className={baseClass}
    >
      {content}
    </div>
  );
}

interface AssetInlineChipProps {
  kind: AssetIconKind;
  id: string;
  label: string;
  meta?: string;
  tone?: 'default' | 'ok' | 'missing';
}

/**
 * Standardized compact inline icon + text readout for recipe ingredients,
 * harvest drops, and active brush previews.
 */
export function AssetInlineChip({
  kind,
  id,
  label,
  meta,
  tone = 'default',
}: AssetInlineChipProps) {
  const metaColor =
    tone === 'ok'
      ? 'text-[#9bd18a]'
      : tone === 'missing'
        ? 'text-[#e08b82]'
        : 'text-[#c2bcad]';

  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <AssetIcon kind={kind} id={id} className="w-4 h-4" />
      <span className="text-[#ded8c8]">{label}</span>
      {meta && <span className={`font-mono-num ${metaColor}`}>{meta}</span>}
    </span>
  );
}
