import type { CSSProperties } from 'react';
import type { UiSliceSpec } from '../../data/assetManifest';

/**
 * Pure slider & scalable border-image math helpers.
 * Decoupled from React/DOM so unit tests can verify clamping, stepping,
 * pointer mapping, and 9-slice CSS style output deterministically.
 */

export function clampSliderValue(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (max <= min) return min;
  return Math.max(min, Math.min(max, value));
}

function countStepDecimals(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 0;
  const str = String(step);
  const dot = str.indexOf('.');
  return dot === -1 ? 0 : str.length - dot - 1;
}

export function snapSliderValue(value: number, min: number, max: number, step: number): number {
  const clamped = clampSliderValue(value, min, max);
  if (!Number.isFinite(step) || step <= 0) return clamped;
  const steps = Math.round((clamped - min) / step);
  const raw = min + steps * step;
  const decimals = countStepDecimals(step);
  const rounded = Number(raw.toFixed(Math.min(6, decimals)));
  return clampSliderValue(rounded, min, max);
}

export function sliderValueToPercent(value: number, min: number, max: number): number {
  if (max <= min) return 0;
  const clamped = clampSliderValue(value, min, max);
  return ((clamped - min) / (max - min)) * 100;
}

export function ratioToSliderValue(ratio: number, min: number, max: number, step: number): number {
  const safeRatio = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  return snapSliderValue(min + safeRatio * (max - min), min, max, step);
}

/**
 * Computes inline CSS border-image properties for a decoded 9-slice / 3-slice frame.
 * Returns undefined when no decoded image URL is ready, preserving pure CSS fallback classes.
 */
export function buildBorderImageStyle(
  decodedUrl: string | undefined,
  spec: UiSliceSpec | undefined
): CSSProperties | undefined {
  if (!decodedUrl || !spec) return undefined;
  return {
    borderStyle: 'solid',
    borderWidth: spec.boxBorderWidth ?? '1px',
    borderColor: 'transparent',
    borderImageSource: `url("${decodedUrl}")`,
    borderImageSlice: spec.fill ? `${spec.slice} fill` : spec.slice,
    borderImageWidth: spec.borderWidth,
    borderImageRepeat: spec.repeat,
    backgroundImage: 'none',
    backgroundColor: 'transparent',
  };
}
