import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SkeletonOverlay } from './SkeletonOverlay';
import { CameraHudAlerts } from './CameraHudAlerts';

export interface CameraHudSnapshot {
  hasFrame: boolean;
  hasLeftHand: boolean;
  hasRightHand: boolean;
  luma: number;
  isMirrored: boolean;
  frameWidth: number;
  frameHeight: number;
  leftHandPoints: number[];
  rightHandPoints: number[];
  fps: number;
}

export interface LiveCameraHudHandle {
  updateSnapshot: (snapshot: CameraHudSnapshot) => void;
  reset: () => void;
}

export interface LiveCameraHudProps {
  facing: 'front' | 'back';
  active: boolean;
  statusText?: string;
}

const EMPTY_SNAPSHOT: CameraHudSnapshot = {
  hasFrame: false,
  hasLeftHand: false,
  hasRightHand: false,
  luma: 0,
  isMirrored: false,
  frameWidth: 0,
  frameHeight: 0,
  leftHandPoints: [],
  rightHandPoints: [],
  fps: 0,
};

const HUD_TEXT_THROTTLE_MS = 220;

/**
 * Isolates high-frequency camera landmark and FPS UI updates from parent screen trees
 * so 25-30 FPS tracking never forces full-screen React re-renders.
 */
export const LiveCameraHud = forwardRef<LiveCameraHudHandle, LiveCameraHudProps>(
  ({ facing, active, statusText }, ref) => {
    const [skeleton, setSkeleton] = useState<CameraHudSnapshot>(EMPTY_SNAPSHOT);
    const [hudMeta, setHudMeta] = useState<CameraHudSnapshot>(EMPTY_SNAPSHOT);
    const lastHudMetaMsRef = useRef(0);
    const hadHandsRef = useRef(false);

    useImperativeHandle(
      ref,
      () => ({
        updateSnapshot: (snapshot: CameraHudSnapshot) => {
          const hasHands = snapshot.hasLeftHand || snapshot.hasRightHand;
          const now = Date.now();

          // Always render immediately when hands appear, move, or disappear;
          // avoid empty-to-empty redundant renders when idle
          if (hasHands || hadHandsRef.current) {
            hadHandsRef.current = hasHands;
            setSkeleton(snapshot);
          }

          if (now - lastHudMetaMsRef.current >= HUD_TEXT_THROTTLE_MS) {
            lastHudMetaMsRef.current = now;
            setHudMeta(snapshot);
          }
        },
        reset: () => {
          hadHandsRef.current = false;
          lastHudMetaMsRef.current = 0;
          setSkeleton(EMPTY_SNAPSHOT);
          setHudMeta(EMPTY_SNAPSHOT);
        },
      }),
      [],
    );

    const mirrorX = facing === 'front' && !skeleton.isMirrored;

    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <SkeletonOverlay
          leftHandPoints={skeleton.leftHandPoints}
          rightHandPoints={skeleton.rightHandPoints}
          frameWidth={skeleton.frameWidth}
          frameHeight={skeleton.frameHeight}
          mirrorX={mirrorX}
          visible={active}
        />

        <CameraHudAlerts
          luma={hudMeta.luma}
          hasLeftHand={hudMeta.hasLeftHand}
          hasRightHand={hudMeta.hasRightHand}
          leftHandPoints={hudMeta.leftHandPoints}
          rightHandPoints={hudMeta.rightHandPoints}
          fps={hudMeta.fps}
          active={active}
          hasFrame={hudMeta.hasFrame}
          statusText={statusText}
        />
      </View>
    );
  },
);

