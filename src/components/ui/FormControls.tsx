import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { UI_SLICE_SPECS } from '../../data/assetManifest';
import {
  buildBorderImageStyle,
  ratioToSliderValue,
  sliderValueToPercent,
  snapSliderValue,
} from './sliderMath';
import { useUiAssetUrl } from './UiFrame';

/* ============================================================================
 * SliderControl — Accessible Frontier Range Slider
 * Supports keyboard navigation (Arrows, Home, End, PageUp/Down), pointer drag,
 * disabled states, and automatic Batch 6 image upgrades with CSS fallbacks.
 * ============================================================================ */

export interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  valueLabel?: string;
  onChange: (nextValue: number) => void;
  className?: string;
}

export function SliderControl({
  label,
  value,
  min,
  max,
  step = 0.05,
  disabled = false,
  valueLabel,
  onChange,
  className = '',
}: SliderControlProps) {
  const labelId = useId();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const trackUrl = useUiAssetUrl('ui_slider_track_9slice');
  const fillUrl = useUiAssetUrl('ui_bar_fill_amber_9slice');
  const thumbUrl = useUiAssetUrl('ui_slider_thumb');

  const trackStyle = buildBorderImageStyle(trackUrl, UI_SLICE_SPECS.ui_slider_track_9slice);
  const pct = sliderValueToPercent(value, min, max);

  const updateFromClientX = (clientX: number) => {
    if (disabled) return;
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = (clientX - rect.left) / rect.width;
    const next = ratioToSliderValue(ratio, min, max, step);
    if (next !== value) onChange(next);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
    draggingRef.current = true;
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || disabled) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const largeStep = Math.max(step * 5, (max - min) / 10);
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      next = snapSliderValue(value + step, min, max, step);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      next = snapSliderValue(value - step, min, max, step);
    } else if (e.key === 'PageUp') {
      next = snapSliderValue(value + largeStep, min, max, step);
    } else if (e.key === 'PageDown') {
      next = snapSliderValue(value - largeStep, min, max, step);
    } else if (e.key === 'Home') {
      next = min;
    } else if (e.key === 'End') {
      next = max;
    }

    if (next !== null) {
      e.preventDefault();
      if (next !== value) onChange(next);
    }
  };

  return (
    <div className={`flex flex-col gap-2 ${disabled ? 'opacity-50' : ''} ${className}`}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span id={labelId} className="text-[#dfd8c7] font-medium">
          {label}
        </span>
        <span className="font-mono-num font-semibold text-[#f5c76e]">
          {valueLabel ?? String(value)}
        </span>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-labelledby={labelId}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={valueLabel}
        aria-disabled={disabled || undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        className={`relative h-6 flex items-center select-none touch-none rounded ui-focus-ring ${
          disabled ? 'cursor-not-allowed' : 'cursor-pointer'
        }`}
      >
        {/* Recessed Track */}
        <div
          className={`relative w-full ${trackStyle ? 'h-3' : 'h-2.5 ui-bar-track rounded-sm'} overflow-hidden`}
          style={trackStyle}
        >
          {/* Clipped Active Fill */}
          <div
            className={
              trackStyle
                ? 'absolute top-[3px] bottom-[3px] left-[9px] right-[9px] overflow-hidden rounded-[1px]'
                : 'absolute inset-0 overflow-hidden'
            }
          >
            <div
              className={`absolute inset-y-0 left-0 overflow-hidden ${
                fillUrl ? '' : 'bg-gradient-to-r from-[#a6691e] via-[#cc8d32] to-[#e6b355]'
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

        {/* Sculpted Brass Thumb */}
        <div
          aria-hidden="true"
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 pointer-events-none transition-transform duration-100"
          style={{ left: `${pct}%` }}
        >
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt=""
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-6 h-6 object-contain drop-shadow-[0_2px_4px_rgba(4,7,6,0.75)]"
            />
          ) : (
            <span className="block w-4 h-4 rounded-full bg-gradient-to-b from-[#f0c774] via-[#c98b32] to-[#8a5718] border border-[#fae5b0]/80 shadow-[0_2px_6px_rgba(4,7,6,0.75)]" />
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * DropdownSelect — Accessible Frontier Select / Listbox Control
 * Uses `ui_input_field_9slice`, `ui_icon_chevron_down`, and `ui_panel_tooltip_9slice`
 * with seamless slate-and-brass CSS fallbacks.
 * ============================================================================ */

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  badge?: string;
}

export interface DropdownSelectProps<T extends string> {
  options: ReadonlyArray<DropdownOption<T>>;
  value: T;
  onChange: (nextValue: T) => void;
  ariaLabel: string;
  disabled?: boolean;
  className?: string;
}

export function DropdownSelect<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  disabled = false,
  className = '',
}: DropdownSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const fieldUrl = useUiAssetUrl('ui_input_field_9slice');
  const menuUrl = useUiAssetUrl('ui_panel_tooltip_9slice');
  const chevronUrl = useUiAssetUrl('ui_icon_chevron_down');

  const fieldStyle = buildBorderImageStyle(fieldUrl, UI_SLICE_SPECS.ui_input_field_9slice);
  const menuStyle = buildBorderImageStyle(menuUrl, UI_SLICE_SPECS.ui_panel_tooltip_9slice);

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const selected = options[selectedIndex];

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [open]);

  const toggleOpen = () => {
    if (disabled) return;
    setHighlightIdx(selectedIndex);
    setOpen((prev) => !prev);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setHighlightIdx(selectedIndex);
        setOpen(true);
      } else {
        setHighlightIdx((i) => Math.min(options.length - 1, i + 1));
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setHighlightIdx(selectedIndex);
        setOpen(true);
      } else {
        setHighlightIdx((i) => Math.max(0, i - 1));
      }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      const chosen = options[highlightIdx];
      if (chosen) onChange(chosen.value);
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={toggleOpen}
        onKeyDown={handleKeyDown}
        style={fieldStyle}
        className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-mono-num text-[#f5eedc] ui-focus-ring transition-colors ${
          fieldStyle ? 'ui-border-image-active' : 'ui-input-field rounded'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-[#e0a84c]/60'}`}
      >
        <span className="truncate">
          {selected ? `${selected.label}${selected.badge ? ` ${selected.badge}` : ''}` : value}
        </span>
        {chevronUrl ? (
          <img
            src={chevronUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className={`w-3.5 h-3.5 object-contain shrink-0 transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          />
        ) : (
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#c9b78f] shrink-0 transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          style={menuStyle}
          className={`absolute left-0 right-0 mt-1 z-50 max-h-56 overflow-y-auto p-1 flex flex-col gap-0.5 ${
            menuStyle ? 'ui-border-image-active' : 'ui-frame-tooltip'
          }`}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightIdx;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onMouseEnter={() => setHighlightIdx(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded text-left font-mono-num text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#2a382f] text-[#fae7b5] font-semibold'
                      : isHighlighted
                        ? 'bg-[#1f2923] text-[#f3ede0]'
                        : 'text-[#c5bfb0] hover:bg-[#1f2923]'
                  }`}
                >
                  <span className="truncate">
                    {opt.label}
                    {opt.badge ? ` ${opt.badge}` : ''}
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[#e6c37a] shrink-0" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ============================================================================
 * CheckboxControl & RadioGroup — Prepared Frontier Form Controls
 * Wired to Batch 6 checkbox/radio asset IDs with crisp slate/brass fallbacks.
 * ============================================================================ */

export interface CheckboxControlProps {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}

export function CheckboxControl({
  label,
  description,
  checked,
  disabled = false,
  onChange,
  className = '',
}: CheckboxControlProps) {
  const rowUrl = useUiAssetUrl('ui_panel_inset_9slice');
  const rowStyle = buildBorderImageStyle(rowUrl, UI_SLICE_SPECS.ui_panel_inset_9slice);
  const frameUrl = useUiAssetUrl('ui_checkbox_frame');
  const checkUrl = useUiAssetUrl('ui_checkbox_check');

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      style={rowStyle}
      className={`w-full px-4 py-3 flex items-center justify-between gap-4 text-left ui-focus-ring transition-all ${
        rowStyle ? 'hover:brightness-110' : 'ui-frame-inset hover:border-[#c9b78f]/35'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${className}`}
    >
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[#f3ede0]">{label}</div>
        {description && <div className="text-[11px] text-[#9b9689] mt-0.5">{description}</div>}
      </div>

      <span
        aria-hidden="true"
        className={`relative w-6 h-6 rounded-[4px] flex items-center justify-center shrink-0 transition-colors ${
          frameUrl
            ? ''
            : checked
              ? 'bg-[#2d4531] border border-[#6cb872]/75 shadow-[inset_0_1px_0_rgba(244,224,178,0.18)]'
              : 'bg-[#0f1411] border border-[#c9b78f]/30'
        }`}
      >
        {frameUrl && (
          <>
            <span className="absolute inset-[3px] rounded-[2px] bg-[#0c110e]" />
            <img
              src={frameUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-contain"
            />
          </>
        )}
        {checked &&
          (checkUrl ? (
            <img
              src={checkUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="relative w-5 h-5 object-contain drop-shadow-[0_1px_2px_rgba(4,7,6,0.8)]"
            />
          ) : (
            <Check className="relative w-3.5 h-3.5 text-[#bbf7d0]" />
          ))}
      </span>
    </button>
  );
}

export interface RadioGroupOption<T extends string> {
  value: T;
  label: string;
}

export interface RadioGroupProps<T extends string> {
  options: ReadonlyArray<RadioGroupOption<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  disabled?: boolean;
  className?: string;
}

export function RadioGroup<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  disabled = false,
  className = '',
}: RadioGroupProps<T>) {
  const frameUrl = useUiAssetUrl('ui_radio_frame');
  const dotUrl = useUiAssetUrl('ui_radio_dot');

  return (
    <div role="radiogroup" aria-label={ariaLabel} className={`flex flex-wrap items-center gap-2 ${className}`}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={`px-3 py-1.5 rounded flex items-center gap-2 text-xs font-medium ui-focus-ring transition-colors ${
              selected
                ? 'bg-[#26332b] border border-[#e0a84c]/70 text-[#fae7b5]'
                : 'bg-[#151c18] border border-[#c9b78f]/20 text-[#b8b3a6] hover:text-[#f3ede0]'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <span
              aria-hidden="true"
              className={`relative w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                frameUrl
                  ? ''
                  : selected
                    ? 'border border-[#e6b355] bg-[#161e19]'
                    : 'border border-[#c9b78f]/35 bg-[#0e1310]'
              }`}
            >
              {frameUrl && (
                <>
                  <span className="absolute inset-[3px] rounded-full bg-[#0c110e]" />
                  <img
                    src={frameUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-contain"
                  />
                </>
              )}
              {selected &&
                (dotUrl ? (
                  <img
                    src={dotUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="relative w-2.5 h-2.5 object-contain drop-shadow-[0_1px_2px_rgba(4,7,6,0.75)]"
                  />
                ) : (
                  <span className="relative w-2 h-2 rounded-full bg-[#e6b355]" />
                ))}
            </span>
            <span className="whitespace-nowrap">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
