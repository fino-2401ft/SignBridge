import labelsMap from '../../assets/models/islr_labels_250.json';

// ---------- Landmark Layout Constants ([T, 543, 3]) ----------
export const FACE_START = 0;
export const FACE_LANDMARK_COUNT = 468;
export const LEFT_HAND_START = 468;
export const HAND_LANDMARK_COUNT = 21;
export const POSE_START = 489;
export const POSE_LANDMARK_COUNT = 33;
export const RIGHT_HAND_START = 522;
export const TOTAL_LANDMARKS = 543;
export const COORDS_PER_LANDMARK = 3;
export const FLOATS_PER_FRAME = TOTAL_LANDMARKS * COORDS_PER_LANDMARK;

/**
 * Exact 76 Face Mesh indices read by the 1st-place (hoyso48) TFLite checkpoint
 * (40 lip + 32 eye + 4 nose landmarks; landmark 17 is used as spatial center).
 * Pose landmarks (489..521) are completely unused by this model.
 */
export const WINNER_USED_FACE_INDICES: readonly number[] = [
  0, 1, 2, 7, 13, 14, 17, 33, 37, 39, 40, 61, 78, 80, 81, 82, 84, 87, 88, 91,
  95, 98, 133, 144, 145, 146, 153, 154, 155, 157, 158, 159, 160, 161, 163, 173,
  178, 181, 185, 191, 246, 249, 263, 267, 269, 270, 291, 308, 310, 311, 312, 314,
  317, 318, 321, 324, 327, 362, 373, 374, 375, 380, 381, 382, 384, 385, 386, 387,
  388, 390, 398, 402, 405, 409, 415, 466,
];
export const WINNER_FACE_ANCHOR_INDEX = 17;
export const WINNER_POSE_REQUIRED = false;

export type MissingValueMode = 'nan' | 'zero';
export type ModelOutputType = 'logits' | 'probabilities';

export interface IslrModelMetadata {
  readonly version: string;
  readonly source: string;
  readonly license: string;
  readonly checksumSha256: string;
  readonly modelSha256: string;
  readonly labelsSha256: string;
  readonly byteLength: number;
  readonly sequenceLength: number;
  readonly missingValueMode: MissingValueMode;
  readonly outputType: ModelOutputType;
  readonly labelCount: number;
  readonly poseRequired: boolean;
  readonly faceLandmarksRequired: number;
}

export const ACTIVE_ISLR_MODEL: IslrModelMetadata = {
  version: '1st-place-hoyso48-v1',
  source: 'https://github.com/hoyso48/Google---Isolated-Sign-Language-Recognition-1st-place-solution',
  license: 'MIT',
  checksumSha256: 'f55a2bb1ebe6d1e912a98e31c6ef3f995c9ae261f408fe115f2008099d3f0bb7',
  modelSha256: 'f55a2bb1ebe6d1e912a98e31c6ef3f995c9ae261f408fe115f2008099d3f0bb7',
  labelsSha256: '28391415b2e9fe49b81f30d9751158a1469d896418630293f0f5c56559e02ba3',
  byteLength: 11242036,
  sequenceLength: 30,
  missingValueMode: 'nan',
  outputType: 'logits',
  labelCount: 250,
  poseRequired: WINNER_POSE_REQUIRED,
  faceLandmarksRequired: WINNER_USED_FACE_INDICES.length,
};

const rawLabelsRecord = labelsMap as Record<string, string>;
export const ISLR_LABELS_250: readonly string[] = Array.from(
  { length: ACTIVE_ISLR_MODEL.labelCount },
  (_, index) => {
    const label = rawLabelsRecord[String(index)];
    if (!label) {
      throw new Error(`Missing ISLR label for index ${index}`);
    }
    return label;
  }
);

export const ISLR_LABEL_SET_LOWER: ReadonlySet<string> = new Set(
  ISLR_LABELS_250.map(label => label.toLowerCase())
);

export interface TopKEntry {
  index: number;
  label: string;
  confidence: number;
}

export interface IslrPrediction {
  label: string;
  index: number;
  confidence: number;
  margin: number;
  top3: TopKEntry[];
  latencyMs: number;
}

export interface RejectionConfig {
  minHandPresentRatio: number;
  minMotionScore: number;
  minConfidence: number;
  minMargin: number;
}

export const DEFAULT_REJECTION_CONFIG: RejectionConfig = {
  minHandPresentRatio: 0.25,
  minMotionScore: 0.012,
  minConfidence: 0.65,
  minMargin: 0.15,
};

export type RejectionReason =
  | 'no_hands'
  | 'low_motion'
  | 'low_confidence'
  | 'low_margin';

export type EvaluationResult =
  | { accepted: true; prediction: IslrPrediction }
  | {
      accepted: false;
      reason: RejectionReason;
      bestGuess: TopKEntry | null;
      top3: TopKEntry[];
      confidence: number;
      margin: number;
    };

/**
 * Numerically stable softmax converting raw model logits into probabilities summing to 1.
 */
export function softmax(logits: ArrayLike<number>): Float32Array {
  const n = logits.length;
  const probs = new Float32Array(n);
  if (n === 0) return probs;

  let maxVal = -Infinity;
  for (let i = 0; i < n; i++) {
    const v = logits[i];
    if (Number.isFinite(v) && v > maxVal) {
      maxVal = v;
    }
  }
  if (!Number.isFinite(maxVal)) {
    return probs;
  }

  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = logits[i];
    const expVal = Number.isFinite(v) ? Math.exp(v - maxVal) : 0;
    probs[i] = expVal;
    sum += expVal;
  }

  if (sum > 0) {
    for (let i = 0; i < n; i++) {
      probs[i] /= sum;
    }
  }
  return probs;
}

/**
 * Evaluates raw model output (logits by default for winner.tflite) with motion,
 * hand-presence, confidence, and top-1 vs top-2 margin rejection gates.
 */
export function evaluatePrediction(
  rawOutput: ArrayLike<number>,
  handPresentRatio: number,
  motionScore: number,
  labels: readonly string[] = ISLR_LABELS_250,
  config: Partial<RejectionConfig> = {},
  latencyMs = 0,
  isLogits: boolean = ACTIVE_ISLR_MODEL.outputType === 'logits'
): EvaluationResult {
  const cfg: RejectionConfig = { ...DEFAULT_REJECTION_CONFIG, ...config };
  const probs = isLogits ? softmax(rawOutput) : rawOutput;

  const topIndices: number[] = [];
  for (let i = 0; i < probs.length && i < labels.length; i++) {
    topIndices.push(i);
  }
  topIndices.sort((a, b) => probs[b] - probs[a]);

  const top3: TopKEntry[] = topIndices.slice(0, 3).map(idx => ({
    index: idx,
    label: labels[idx],
    confidence: probs[idx],
  }));

  const bestGuess = top3[0] ?? null;
  const top1Conf = top3[0]?.confidence ?? 0;
  const top2Conf = top3[1]?.confidence ?? 0;
  const margin = top1Conf - top2Conf;

  if (handPresentRatio < cfg.minHandPresentRatio) {
    return { accepted: false, reason: 'no_hands', bestGuess, top3, confidence: top1Conf, margin };
  }
  if (motionScore < cfg.minMotionScore) {
    return { accepted: false, reason: 'low_motion', bestGuess, top3, confidence: top1Conf, margin };
  }
  if (!bestGuess || top1Conf < cfg.minConfidence) {
    return { accepted: false, reason: 'low_confidence', bestGuess, top3, confidence: top1Conf, margin };
  }
  if (margin < cfg.minMargin) {
    return { accepted: false, reason: 'low_margin', bestGuess, top3, confidence: top1Conf, margin };
  }

  return {
    accepted: true,
    prediction: {
      label: bestGuess.label,
      index: bestGuess.index,
      confidence: top1Conf,
      margin,
      top3,
      latencyMs,
    },
  };
}

export function buildEmptyFrame543(missingMode: MissingValueMode = 'nan'): Float32Array {
  const frame = new Float32Array(FLOATS_PER_FRAME);
  if (missingMode === 'nan') {
    frame.fill(Number.NaN);
  }
  return frame;
}

function isLandmarkRangePresent(
  frame: Float32Array,
  startLandmark: number,
  landmarkCount: number
): boolean {
  const base = startLandmark * COORDS_PER_LANDMARK;
  const end = base + landmarkCount * COORDS_PER_LANDMARK;
  let anyNonZero = false;
  for (let i = base; i < end; i++) {
    const v = frame[i];
    if (!Number.isFinite(v)) {
      return false;
    }
    if (v !== 0) {
      anyNonZero = true;
    }
  }
  return anyNonZero;
}

/**
 * Computes fraction of frames containing at least one hand and mean hand coordinate
 * standard deviation (x, y) across frames with hands.
 */
export function computeHandMetrics(frames: readonly Float32Array[]): {
  handPresentRatio: number;
  motionScore: number;
} {
  if (frames.length === 0) {
    return { handPresentRatio: 0, motionScore: 0 };
  }

  const leftActive: Float32Array[] = [];
  const rightActive: Float32Array[] = [];
  let handFrames = 0;

  for (const frame of frames) {
    if (frame.length < FLOATS_PER_FRAME) continue;
    const hasLeft = isLandmarkRangePresent(frame, LEFT_HAND_START, HAND_LANDMARK_COUNT);
    const hasRight = isLandmarkRangePresent(frame, RIGHT_HAND_START, HAND_LANDMARK_COUNT);
    if (hasLeft || hasRight) {
      handFrames++;
    }
    if (hasLeft) leftActive.push(frame);
    if (hasRight) rightActive.push(frame);
  }

  const handPresentRatio = handFrames / frames.length;
  const meanStdForHand = (activeFrames: Float32Array[], startLandmark: number): number => {
    if (activeFrames.length < 2) return 0;
    const dims = HAND_LANDMARK_COUNT * 2; // x, y per hand landmark
    let totalStd = 0;
    for (let k = 0; k < HAND_LANDMARK_COUNT; k++) {
      for (let c = 0; c < 2; c++) {
        const offset = (startLandmark + k) * COORDS_PER_LANDMARK + c;
        let sum = 0;
        for (const f of activeFrames) sum += f[offset];
        const mean = sum / activeFrames.length;
        let sq = 0;
        for (const f of activeFrames) {
          const d = f[offset] - mean;
          sq += d * d;
        }
        totalStd += Math.sqrt(sq / activeFrames.length);
      }
    }
    return totalStd / dims;
  };

  const motionScore = Math.max(
    meanStdForHand(leftActive, LEFT_HAND_START),
    meanStdForHand(rightActive, RIGHT_HAND_START)
  );

  return { handPresentRatio, motionScore };
}

/**
 * Trims leading and trailing frames that contain neither hand so 30-frame resampling
 * focuses on the active signing gesture rather than idle setup/exit frames.
 */
export function trimIdleHandFrames(
  frames: readonly Float32Array[],
): readonly Float32Array[] {
  if (frames.length <= 6) {
    return frames;
  }

  let firstIdx = -1;
  let lastIdx = -1;
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    if (f.length < FLOATS_PER_FRAME) continue;
    const hasLeft = isLandmarkRangePresent(f, LEFT_HAND_START, HAND_LANDMARK_COUNT);
    const hasRight = isLandmarkRangePresent(f, RIGHT_HAND_START, HAND_LANDMARK_COUNT);
    if (hasLeft || hasRight) {
      if (firstIdx === -1) firstIdx = i;
      lastIdx = i;
    }
  }

  if (firstIdx === -1 || lastIdx - firstIdx + 1 < 4) {
    return frames;
  }

  const start = Math.max(0, firstIdx - 1);
  const end = Math.min(frames.length, lastIdx + 2);
  return frames.slice(start, end);
}

/**
 * IEEE 754 round-half-to-even so uniform index selection matches NumPy `np.rint`.
 */
function roundHalfToEven(value: number): number {
  const floorVal = Math.floor(value);
  const diff = value - floorVal;
  if (diff > 0.5) return floorVal + 1;
  if (diff < 0.5) return floorVal;
  return floorVal % 2 === 0 ? floorVal : floorVal + 1;
}

/**
 * Uniformly resamples a variable-length sequence of 543x3 frames into a contiguous
 * Float32Array of shape [targetT, 543, 3], matching Python `np.rint(np.linspace(0, n - 1, targetT))`.
 */
export function resampleFrames543(
  frames: readonly Float32Array[],
  targetT: number,
  missingMode: MissingValueMode = 'nan'
): Float32Array {
  if (targetT <= 0) {
    throw new Error(`targetT must be positive, received ${targetT}`);
  }

  const out = new Float32Array(targetT * FLOATS_PER_FRAME);
  if (frames.length === 0) {
    if (missingMode === 'nan') {
      out.fill(Number.NaN);
    }
    return out;
  }

  const n = frames.length;
  for (let i = 0; i < targetT; i++) {
    const srcIdx = targetT === 1 ? 0 : roundHalfToEven((i * (n - 1)) / (targetT - 1));
    const src = frames[Math.min(n - 1, Math.max(0, srcIdx))];
    const dstOffset = i * FLOATS_PER_FRAME;

    if (src.length !== FLOATS_PER_FRAME) {
      throw new Error(`Expected ${FLOATS_PER_FRAME} floats per frame, got ${src.length}`);
    }

    if (missingMode === 'zero') {
      for (let j = 0; j < FLOATS_PER_FRAME; j++) {
        const v = src[j];
        out[dstOffset + j] = Number.isFinite(v) ? v : 0;
      }
    } else {
      out.set(src, dstOffset);
    }
  }
  return out;
}

