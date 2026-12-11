import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';

/**
 * Standard MediaPipe 21-keypoint hand skeleton connections.
 */
const HAND_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index finger
  [5, 9], [9, 10], [10, 11], [11, 12],  // Middle finger
  [9, 13], [13, 14], [14, 15], [15, 16],// Ring finger
  [13, 17], [17, 18], [18, 19], [19, 20], // Pinky
  [0, 17],                              // Palm base
];

const FINGERTIP_INDICES = new Set<number>([4, 8, 12, 16, 20]);
const LANDMARKS_PER_HAND = 21;

interface Point2D {
  x: number;
  y: number;
}

export interface SkeletonOverlayProps {
  /** Flat array of 21 (x, y) normalized coordinates [0..1] for the left hand */
  leftHandPoints: readonly number[];
  /** Flat array of 21 (x, y) normalized coordinates [0..1] for the right hand */
  rightHandPoints: readonly number[];
  /** Upright camera frame width returned by HolisticLandmarkPlugin */
  frameWidth?: number;
  /** Upright camera frame height returned by HolisticLandmarkPlugin */
  frameHeight?: number;
  /** Flip X coordinates horizontally when front preview is mirrored differently from sensor */
  mirrorX?: boolean;
  /** Toggle rendering without unmounting container */
  visible?: boolean;
}

interface CoverTransform {
  scaleW: number;
  scaleH: number;
  offsetX: number;
  offsetY: number;
}

function computeCoverTransform(
  viewW: number,
  viewH: number,
  frameW: number,
  frameH: number,
): CoverTransform {
  if (viewW <= 0 || viewH <= 0) {
    return { scaleW: 0, scaleH: 0, offsetX: 0, offsetY: 0 };
  }
  if (frameW <= 0 || frameH <= 0) {
    return { scaleW: viewW, scaleH: viewH, offsetX: 0, offsetY: 0 };
  }

  const frameAspect = frameW / frameH;
  const viewAspect = viewW / viewH;

  let scaleW: number;
  let scaleH: number;
  if (frameAspect > viewAspect) {
    // Camera frame is wider than container: height matches, horizontal edges are cropped evenly
    scaleH = viewH;
    scaleW = viewH * frameAspect;
  } else {
    // Camera frame is taller than container: width matches, top/bottom edges are cropped evenly
    scaleW = viewW;
    scaleH = viewW / frameAspect;
  }

  return {
    scaleW,
    scaleH,
    offsetX: (viewW - scaleW) * 0.5,
    offsetY: (viewH - scaleH) * 0.5,
  };
}

function toScreenPoints(
  flatPoints: readonly number[],
  transform: CoverTransform,
  mirrorX: boolean,
): Point2D[] {
  if (
    transform.scaleW <= 0 ||
    transform.scaleH <= 0 ||
    flatPoints.length < LANDMARKS_PER_HAND * 2
  ) {
    return [];
  }

  const pts: Point2D[] = [];
  for (let i = 0; i < LANDMARKS_PER_HAND; i += 1) {
    const rawX = flatPoints[i * 2];
    const rawY = flatPoints[i * 2 + 1];
    if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) {
      return [];
    }
    const nx = mirrorX ? 1 - rawX : rawX;
    pts.push({
      x: nx * transform.scaleW + transform.offsetX,
      y: rawY * transform.scaleH + transform.offsetY,
    });
  }
  return pts;
}

interface HandLayerProps {
  points: readonly Point2D[];
  jointColor: string;
  boneColor: string;
  prefix: string;
}

const HandLayer: React.FC<HandLayerProps> = React.memo(
  ({ points, jointColor, boneColor, prefix }) => {
    if (points.length < LANDMARKS_PER_HAND) {
      return null;
    }

    return (
      <>
        {HAND_CONNECTIONS.map(([startIdx, endIdx], idx) => {
          const a = points[startIdx];
          const b = points[endIdx];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const length = Math.hypot(dx, dy);
          if (length < 1) {
            return null;
          }
          const angleRad = Math.atan2(dy, dx);
          const midX = (a.x + b.x) * 0.5;
          const midY = (a.y + b.y) * 0.5;

          return (
            <View
              key={`${prefix}-bone-${idx}`}
              style={[
                styles.bone,
                {
                  width: length,
                  left: midX - length * 0.5,
                  top: midY - 1.25,
                  backgroundColor: boneColor,
                  transform: [{ rotate: `${angleRad}rad` }],
                },
              ]}
            />
          );
        })}

        {points.map((pt, idx) => {
          const isHighlight = idx === 0 || FINGERTIP_INDICES.has(idx);
          const diameter = isHighlight ? 8 : 5;
          return (
            <View
              key={`${prefix}-pt-${idx}`}
              style={[
                styles.joint,
                {
                  width: diameter,
                  height: diameter,
                  borderRadius: diameter * 0.5,
                  left: pt.x - diameter * 0.5,
                  top: pt.y - diameter * 0.5,
                  backgroundColor: isHighlight ? '#FFFFFF' : jointColor,
                  borderColor: jointColor,
                  borderWidth: isHighlight ? 2 : 1,
                },
              ]}
            />
          );
        })}
      </>
    );
  },
);

export const SkeletonOverlay: React.FC<SkeletonOverlayProps> = ({
  leftHandPoints,
  rightHandPoints,
  frameWidth = 0,
  frameHeight = 0,
  mirrorX = false,
  visible = true,
}) => {
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  const handleLayout = (event: LayoutChangeEvent): void => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== size.width || height !== size.height) {
      setSize({ width, height });
    }
  };

  const coverTransform = useMemo(
    () => computeCoverTransform(size.width, size.height, frameWidth, frameHeight),
    [size.width, size.height, frameWidth, frameHeight],
  );

  const leftPts = useMemo(
    () => (visible ? toScreenPoints(leftHandPoints, coverTransform, mirrorX) : []),
    [visible, leftHandPoints, coverTransform, mirrorX],
  );

  const rightPts = useMemo(
    () => (visible ? toScreenPoints(rightHandPoints, coverTransform, mirrorX) : []),
    [visible, rightHandPoints, coverTransform, mirrorX],
  );

  return (
    <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none" onLayout={handleLayout}>
      <HandLayer
        points={leftPts}
        jointColor="#38BDF8"
        boneColor="rgba(56, 189, 248, 0.78)"
        prefix="L"
      />
      <HandLayer
        points={rightPts}
        jointColor="#34D399"
        boneColor="rgba(52, 211, 153, 0.78)"
        prefix="R"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
  },
  bone: {
    position: 'absolute',
    height: 2.5,
    borderRadius: 1.25,
  },
  joint: {
    position: 'absolute',
  },
});
