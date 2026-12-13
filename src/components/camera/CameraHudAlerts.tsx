import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export interface CameraHudAlertsProps {
  /** Mean frame luma [0..255] computed from YUV Y-plane */
  luma: number;
  hasLeftHand: boolean;
  hasRightHand: boolean;
  leftHandPoints: readonly number[];
  rightHandPoints: readonly number[];
  /** Measured Frame Processor throughput (frames per second) */
  fps: number;
  /** Whether AI camera tracking is actively running */
  active: boolean;
  /** True once at least one frame has been processed */
  hasFrame?: boolean;
  /** Optional status label shown in the top-left badge (e.g., "Tracking", "Signing...") */
  statusText?: string;
}

type AlertSeverity = 'warning' | 'info';

interface HudAlert {
  severity: AlertSeverity;
  icon: keyof typeof Ionicons.glyphMap;
  message: string;
}

const LOW_LUMA_THRESHOLD = 45;
const EDGE_MIN = 0.06;
const EDGE_MAX = 0.94;

function isHandNearEdge(points: readonly number[]): boolean {
  if (points.length < 2) {
    return false;
  }
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i];
    const y = points[i + 1];
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      continue;
    }
    if (x < EDGE_MIN || x > EDGE_MAX || y < EDGE_MIN || y > EDGE_MAX) {
      return true;
    }
  }
  return false;
}

export const CameraHudAlerts: React.FC<CameraHudAlertsProps> = ({
  luma,
  hasLeftHand,
  hasRightHand,
  leftHandPoints,
  rightHandPoints,
  fps,
  active,
  hasFrame = false,
  statusText,
}) => {
  const alert = useMemo<HudAlert | null>(() => {
    if (!active || !hasFrame) {
      return null;
    }
    if (luma < LOW_LUMA_THRESHOLD) {
      return {
        severity: 'warning',
        icon: 'sunny-outline',
        message: 'Low light — move to a brighter area',
      };
    }
    if (!hasLeftHand && !hasRightHand) {
      return {
        severity: 'info',
        icon: 'hand-left-outline',
        message: 'No hands detected — bring your hands into frame',
      };
    }
    if (
      (hasLeftHand && isHandNearEdge(leftHandPoints)) ||
      (hasRightHand && isHandNearEdge(rightHandPoints))
    ) {
      return {
        severity: 'warning',
        icon: 'scan-outline',
        message: 'Hands near edge — step back slightly',
      };
    }
    return null;
  }, [active, hasFrame, luma, hasLeftHand, hasRightHand, leftHandPoints, rightHandPoints]);

  const roundedFps = Math.max(0, Math.round(fps));
  const fpsDotColor =
    !active || !hasFrame
      ? '#94A3B8'
      : roundedFps >= 18
        ? '#34D399'
        : roundedFps >= 10
          ? '#FBBF24'
          : '#F87171';

  return (
    <View style={styles.container} pointerEvents="none">
      <View style={styles.topRow}>
        <View style={styles.pill}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: active ? '#38BDF8' : '#94A3B8' },
            ]}
          />
          <Text style={styles.pillText}>
            {statusText ?? (active ? 'Offline AI Ready' : 'AI Paused')}
          </Text>
        </View>

        <View style={styles.pill}>
          <View style={[styles.statusDot, { backgroundColor: fpsDotColor }]} />
          <Text style={styles.pillText}>{roundedFps} FPS</Text>
        </View>
      </View>

      {alert ? (
        <View
          style={[
            styles.alertBanner,
            alert.severity === 'warning' ? styles.alertWarning : styles.alertInfo,
          ]}
        >
          <Ionicons
            name={alert.icon}
            size={15}
            color={alert.severity === 'warning' ? '#FDE68A' : '#BAE6FD'}
          />
          <Text
            style={[
              styles.alertText,
              { color: alert.severity === 'warning' ? '#FEF3C7' : '#E0F2FE' },
            ]}
            numberOfLines={1}
          >
            {alert.message}
          </Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    padding: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  pillText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '600',
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  alertWarning: {
    backgroundColor: 'rgba(120, 53, 15, 0.85)',
    borderColor: 'rgba(251, 191, 36, 0.45)',
  },
  alertInfo: {
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderColor: 'rgba(56, 189, 248, 0.45)',
  },
  alertText: {
    fontSize: 12,
    fontWeight: '600',
  },
});

