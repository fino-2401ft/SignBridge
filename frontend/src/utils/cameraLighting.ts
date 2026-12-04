export type LightingLevel = "low" | "normal" | "overexposed";

export interface LuminanceAssessment {
  meanLuminance: number;
  level: LightingLevel;
  isLowLight: boolean;
}

const DEFAULT_LOW_LUMA = 55;
const DEFAULT_HIGH_LUMA = 225;

/**
 * Evaluates average frame luminance [0..255] from sampled pixel luma values
 * to surface non-intrusive low-light warnings in the camera HUD.
 */
export function assessFrameLuminance(
  lumaSamples: readonly number[],
  lowThreshold = DEFAULT_LOW_LUMA,
  highThreshold = DEFAULT_HIGH_LUMA,
): LuminanceAssessment {
  if (lumaSamples.length === 0) {
    return {
      meanLuminance: 0,
      level: "normal",
      isLowLight: false,
    };
  }

  let sum = 0;
  for (const sample of lumaSamples) {
    const clamped = Math.max(0, Math.min(255, Number.isFinite(sample) ? sample : 0));
    sum += clamped;
  }

  const meanLuminance = Math.round((sum / lumaSamples.length) * 10) / 10;

  if (meanLuminance < lowThreshold) {
    return {
      meanLuminance,
      level: "low",
      isLowLight: true,
    };
  }

  if (meanLuminance > highThreshold) {
    return {
      meanLuminance,
      level: "overexposed",
      isLowLight: false,
    };
  }

  return {
    meanLuminance,
    level: "normal",
    isLowLight: false,
  };
}
