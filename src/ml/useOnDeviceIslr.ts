import { useCallback, useMemo } from 'react';
import { VisionCameraProxy, type Frame } from 'react-native-vision-camera';
import { useTensorflowModel } from 'react-native-fast-tflite';
import {
  ACTIVE_ISLR_MODEL,
  FLOATS_PER_FRAME,
  ISLR_LABELS_250,
  computeHandMetrics,
  evaluatePrediction,
  resampleFrames543,
  type EvaluationResult,
  type RejectionConfig,
} from './islrContract';

export interface LandmarkExtractionMeta {
  hasLeftHand: boolean;
  hasRightHand: boolean;
  hasFace: boolean;
  luma: number;
  rotationDegrees: number;
  isMirrored: boolean;
  frameWidth: number;
  frameHeight: number;
  leftHandPoints: number[];
  rightHandPoints: number[];
}

export interface OnDeviceIslrHook {
  modelState: 'loading' | 'loaded' | 'error';
  modelError?: Error;
  pluginReady: boolean;
  extractLandmarks: (frame: Frame, outBuffer: Float32Array) => LandmarkExtractionMeta | null;
  evaluateSequence: (
    frames: readonly Float32Array[],
    config?: Partial<RejectionConfig>
  ) => EvaluationResult | null;
}

const islrModelAsset = require('../../assets/models/islr_model.tflite');

/**
 * Phase 2 on-device ISLR bridge hook:
 * - Loads assets/models/islr_model.tflite via react-native-fast-tflite.
 * - Initializes the native VisionCamera 'holisticLandmarks' Frame Processor plugin.
 * - Exposes synchronous extraction + TFLite inference evaluation using islrContract.
 */
export function useOnDeviceIslr(): OnDeviceIslrHook {
  const tflite = useTensorflowModel(islrModelAsset, 'default');

  const plugin = useMemo(() => {
    try {
      return VisionCameraProxy.initFrameProcessorPlugin('holisticLandmarks', {});
    } catch {
      return undefined;
    }
  }, []);

  const extractLandmarks = useCallback(
    (frame: Frame, outBuffer: Float32Array): LandmarkExtractionMeta | null => {
      'worklet';
      if (
        plugin == null ||
        outBuffer.length < FLOATS_PER_FRAME ||
        !(outBuffer.buffer instanceof ArrayBuffer)
      ) {
        return null;
      }
      const res = plugin.call(frame, { buffer: outBuffer.buffer }) as
        | Record<string, unknown>
        | undefined;
      if (!res) return null;

      return {
        hasLeftHand: Boolean(res.hasLeftHand),
        hasRightHand: Boolean(res.hasRightHand),
        hasFace: Boolean(res.hasFace),
        luma: typeof res.luma === 'number' ? res.luma : 0,
        rotationDegrees: typeof res.rotationDegrees === 'number' ? res.rotationDegrees : 0,
        isMirrored: Boolean(res.isMirrored),
        frameWidth: typeof res.frameWidth === 'number' ? res.frameWidth : 0,
        frameHeight: typeof res.frameHeight === 'number' ? res.frameHeight : 0,
        leftHandPoints: Array.isArray(res.leftHandPoints)
          ? (res.leftHandPoints as number[])
          : [],
        rightHandPoints: Array.isArray(res.rightHandPoints)
          ? (res.rightHandPoints as number[])
          : [],
      };
    },
    [plugin]
  );

  const evaluateSequence = useCallback(
    (
      frames: readonly Float32Array[],
      config?: Partial<RejectionConfig>
    ): EvaluationResult | null => {
      if (tflite.state !== 'loaded' || !tflite.model || frames.length === 0) {
        return null;
      }

      const t0 = Date.now();
      const inputBuffer = resampleFrames543(
        frames,
        ACTIVE_ISLR_MODEL.sequenceLength,
        ACTIVE_ISLR_MODEL.missingValueMode
      );
      const { handPresentRatio, motionScore } = computeHandMetrics(frames);
      const outputs = tflite.model.runSync([inputBuffer]);
      const latencyMs = Date.now() - t0;

      const rawOutput = outputs?.[0];
      if (
        !rawOutput ||
        rawOutput instanceof BigInt64Array ||
        rawOutput instanceof BigUint64Array ||
        rawOutput.length < ACTIVE_ISLR_MODEL.labelCount
      ) {
        return null;
      }

      const evaluation = evaluatePrediction(
        rawOutput,
        handPresentRatio,
        motionScore,
        ISLR_LABELS_250,
        config,
        latencyMs,
        ACTIVE_ISLR_MODEL.outputType === 'logits'
      );

      console.info(
        `[ISLR] inference=${latencyMs}ms frames=${frames.length} handRatio=${handPresentRatio.toFixed(2)} motion=${motionScore.toFixed(4)} ` +
          (evaluation.accepted
            ? `PASS=${evaluation.prediction.label}(${(evaluation.prediction.confidence * 100).toFixed(1)}%)`
            : `REJECT=${evaluation.reason}(best=${evaluation.bestGuess?.label ?? 'none'}:${(evaluation.confidence * 100).toFixed(1)}%)`)
      );

      return evaluation;
    },
    [tflite]
  );

  return {
    modelState: tflite.state,
    modelError: tflite.state === 'error' ? tflite.error : undefined,
    pluginReady: plugin != null,
    extractLandmarks,
    evaluateSequence,
  };
}
