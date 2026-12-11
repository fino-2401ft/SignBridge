import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Animatable from 'react-native-animatable';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../theme/theme';

const { width, height } = Dimensions.get('window');

export const TranslationScreen = () => {
  const [facing, setFacing] = useState<CameraType>('front');
  const [permission, requestPermission] = useCameraPermissions();
  const [isTranslating, setIsTranslating] = useState(false);
  const [savedCount, setSavedCount] = useState(0);

  // Cấu hình AI Server & WebSocket
  const [cameraMode, setCameraMode] = useState<'mobile' | 'pc'>('mobile');
  const [resultText, setResultText] = useState("Nhấn nút Play để bắt đầu dịch...");
  const [currentBuffer, setCurrentBuffer] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  
  const cameraRef = useRef<any>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const SERVER_IP = process.env.EXPO_PUBLIC_AI_SERVER_IP || '192.168.1.5';

  // 1. Quản lý kết nối WebSocket
  useEffect(() => {
    if (!isTranslating) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setIsConnecting(false);
      return;
    }

    setIsConnecting(true);
    const wsUrl = `ws://${SERVER_IP}:8000/ws/translate`;
    console.log(`[WebSocket] Đang kết nối tới: ${wsUrl}`);
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('[WebSocket] Đã kết nối với AI Server');
      setIsConnecting(false);
      setResultText(cameraMode === 'pc' ? 'Đang khởi chạy webcam PC ở 30 FPS...' : 'Hãy thực hiện cử chỉ...');
      
      // Nếu chọn Webcam PC, gửi lệnh bắt đầu camera từ PC
      if (cameraMode === 'pc') {
        ws.send(JSON.stringify({ command: 'start_pc_camera' }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        if (data.error) {
          setResultText(`Lỗi: ${data.error}`);
          setIsTranslating(false);
          return;
        }

        // Cập nhật kết quả dịch
        if (data.finished_sentence) {
          // Khi đã ghép thành câu hoàn chỉnh
          setResultText(data.finished_sentence);
        } else if (data.pred_word) {
          // Từ đang nhận diện trực tiếp
          const confidencePercent = Math.round(data.confidence * 100);
          setResultText(`${data.pred_word} (${confidencePercent}%)`);
        }

        // Cập nhật các từ đang chờ ghép câu
        if (data.current_buffer) {
          setCurrentBuffer(data.current_buffer);
        } else {
          setCurrentBuffer("");
        }

      } catch (err) {
        console.warn('[WebSocket] Lỗi xử lý phản hồi:', err);
      }
    };

    ws.onerror = (e) => {
      console.warn('[WebSocket] Lỗi kết nối:', e);
      setResultText('Không thể kết nối đến server AI. Vui lòng kiểm tra địa chỉ IP.');
      setIsConnecting(false);
      setIsTranslating(false);
    };

    ws.onclose = () => {
      console.log('[WebSocket] Đã đóng kết nối');
      setIsConnecting(false);
    };

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [isTranslating, cameraMode]);

  // 2. Luồng chụp ảnh gửi qua WebSocket (Chỉ dùng cho chế độ Phone Camera)
  useEffect(() => {
    let active = true;
    let timerId: any = null;

    const captureFrameAndSend = async () => {
      if (!active || !isTranslating || cameraMode !== 'mobile') return;

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && cameraRef.current) {
        try {
          const photo = await cameraRef.current.takePictureAsync({
            quality: 0.1, // Nén ảnh xuống chất lượng thấp để tối ưu băng thông
            base64: true,
            skipProcessing: true,
          });

          if (photo?.base64 && active && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ image: photo.base64 }));
          }
        } catch (err) {
          console.warn('[Camera Stream] Lỗi chụp frame:', err);
        }
      }

      // Đợi 100ms trước khi gửi frame tiếp theo (Tránh nghẽn thread)
      if (active) {
        timerId = setTimeout(captureFrameAndSend, 100);
      }
    };

    if (isTranslating && cameraMode === 'mobile') {
      // Đợi 1 giây để camera sẵn sàng rồi bắt đầu loop
      timerId = setTimeout(captureFrameAndSend, 1000);
    }

    return () => {
      active = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [isTranslating, cameraMode]);

  if (!permission) {
    return <View style={styles.container} />;
  }

  if (!permission.granted) {
    return (
      <LinearGradient colors={['#FFFFFF', '#FAFDFD', '#F4FBFC']} style={styles.container}>
        <SafeAreaView style={styles.permissionSafe} edges={['top']}>
          <View style={styles.permissionCard}>
            <Ionicons name="videocam-outline" size={56} color="#2DC7FF" style={{ marginBottom: SPACING.md }} />
            <Text style={styles.permissionTitle}>Cấp quyền Camera</Text>
            <Text style={styles.permissionMsg}>
              SignBridge cần truy cập vào camera để dịch ngôn ngữ ký hiệu của bạn trực tiếp.
            </Text>
            <TouchableOpacity activeOpacity={0.85} onPress={requestPermission}>
              <LinearGradient colors={['#2DC7FF', '#00A3E0']} style={styles.grantButton}>
                <Text style={styles.grantButtonText}>Cấp Quyền Ngay</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  function toggleFacing() {
    setFacing(c => (c === 'back' ? 'front' : 'back'));
  }

  const handleSpeak = () => {
    Alert.alert("Text-to-Speech", `Đang đọc câu: "${resultText}"`);
  };

  const handleCopy = () => {
    Alert.alert("Sao chép", "Đã sao chép câu dịch vào khay nhớ tạm!");
  };

  return (
    <View style={styles.container}>
      {/* 1. Camera Section (Mobile or PC Mode) */}
      {cameraMode === 'mobile' ? (
        <CameraView ref={cameraRef} style={styles.camera} facing={facing}>
          <SafeAreaView style={styles.overlay} edges={['top']}>
            {/* Top Controls */}
            <Animatable.View animation="fadeInDown" delay={100} style={styles.topControls}>
              <View style={styles.titlePill}>
                <Text style={styles.titlePillText}>Camera Điện Thoại</Text>
              </View>

              <View style={styles.topButtonGroup}>
                <TouchableOpacity style={styles.topBtn} onPress={toggleFacing}>
                  <Ionicons name="camera-reverse" size={20} color="#FFFFFF" />
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.modeToggleBtn, styles.activeModeBtn]}
                  onPress={() => {
                    setIsTranslating(false);
                    setCameraMode('pc');
                  }}
                >
                  <Ionicons name="desktop-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.modeToggleText}>Dùng PC Cam</Text>
                </TouchableOpacity>
              </View>
            </Animatable.View>

            {/* AI Frame Scan Box */}
            <View style={styles.frameCenter}>
              <View style={styles.frameBox}>
                <View style={[styles.fc, styles.fcTL]} />
                <View style={[styles.fc, styles.fcTR]} />
                <View style={[styles.fc, styles.fcBL]} />
                <View style={[styles.fc, styles.fcBR]} />
              </View>
              {isTranslating && (
                <Animatable.View animation="pulse" iterationCount="infinite" style={styles.scanLine} />
              )}
            </View>

            {/* Bottom Spacer for Panels */}
            <View style={{ height: 280 }} />
          </SafeAreaView>
        </CameraView>
      ) : (
        <LinearGradient colors={['#1F2937', '#111827']} style={styles.camera}>
          <SafeAreaView style={styles.overlay} edges={['top']}>
            {/* Top Controls */}
            <Animatable.View animation="fadeInDown" delay={100} style={styles.topControls}>
              <View style={styles.titlePill}>
                <Text style={styles.titlePillText}>Webcam PC (30 FPS)</Text>
              </View>

              <View style={styles.topButtonGroup}>
                <TouchableOpacity 
                  style={[styles.modeToggleBtn, styles.activeModeBtn]}
                  onPress={() => {
                    setIsTranslating(false);
                    setCameraMode('mobile');
                  }}
                >
                  <Ionicons name="phone-portrait-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.modeToggleText}>Dùng App Cam</Text>
                </TouchableOpacity>
              </View>
            </Animatable.View>

            {/* PC Webcam Display Mock */}
            <View style={styles.pcMockCenter}>
              <Animatable.View 
                animation="pulse" 
                iterationCount="infinite" 
                style={styles.pcRadarCircle}
              >
                <Ionicons name="desktop-outline" size={64} color="#2DC7FF" />
              </Animatable.View>
              <Text style={styles.pcMockTitle}>Webcam PC đang hoạt động</Text>
              <Text style={styles.pcMockDesc}>
                Đang nhận diện cử chỉ 30 FPS trực tiếp từ camera máy tính của bạn.
              </Text>
            </View>

            {/* Bottom Spacer for Panels */}
            <View style={{ height: 280 }} />
          </SafeAreaView>
        </LinearGradient>
      )}

      {/* 2. Translation Results Panel (Fixed Overlay at bottom) */}
      <View style={styles.fixedPanelContainer}>
        <Animatable.View animation="fadeInUpBig" duration={600} style={styles.panel}>
          {/* Status Row */}
          <View style={styles.panelHeader}>
            <View style={styles.statusRow}>
              {isConnecting ? (
                <View style={styles.statusRow}>
                  <Text style={styles.statusText}>Đang kết nối Server...</Text>
                </View>
              ) : (
                <View style={styles.statusRow}>
                  <Animatable.View
                    animation={isTranslating ? 'pulse' : undefined}
                    iterationCount="infinite"
                    style={[
                      styles.statusDot, 
                      { backgroundColor: isTranslating ? '#22C55E' : COLORS.textSecondary }
                    ]}
                  />
                  <Text style={styles.statusText}>
                    {isTranslating ? 'Trạng thái: Đang dịch' : 'Trạng thái: Tạm dừng'}
                  </Text>
                </View>
              )}
            </View>
            <TouchableOpacity onPress={() => setIsTranslating(!isTranslating)} activeOpacity={0.8}>
              <Ionicons
                name={isTranslating ? 'pause-circle' : 'play-circle'}
                size={34}
                color={COLORS.primary}
              />
            </TouchableOpacity>
          </View>

          {/* Result Text Display */}
          <View style={styles.resultBox}>
            <Text style={styles.resultText}>{resultText}</Text>
            {currentBuffer ? (
              <Text style={styles.bufferText}>Từ đang ghép: {currentBuffer}</Text>
            ) : null}
          </View>

          {/* Action Row */}
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionChip} activeOpacity={0.8} onPress={handleSpeak}>
              <LinearGradient colors={['#2DC7FF', '#00A3E0']} style={styles.actionChipGradient}>
                <Ionicons name="volume-high" size={16} color="#FFFFFF" />
                <Text style={styles.actionChipText}>Phát âm</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionChip} activeOpacity={0.8} onPress={handleCopy}>
              <LinearGradient colors={['#2DC7FF', '#00A3E0']} style={styles.actionChipGradient}>
                <Ionicons name="copy" size={16} color="#FFFFFF" />
                <Text style={styles.actionChipText}>Sao chép</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionChip}
              activeOpacity={0.8}
              onPress={() => setSavedCount(c => c + 1)}
            >
              <LinearGradient colors={['#2DC7FF', '#00A3E0']} style={styles.actionChipGradient}>
                <Ionicons name="bookmark" size={16} color="#FFFFFF" />
                <Text style={styles.actionChipText}>
                  Lưu {savedCount > 0 ? `(${savedCount})` : ''}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </Animatable.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
  },
  permissionSafe: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  permissionCard: {
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.xl,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(45, 199, 255, 0.15)',
    backgroundColor: '#ffffff',
    ...SHADOWS.soft,
  },
  permissionTitle: {
    ...TYPOGRAPHY.headlineMedium,
    color: COLORS.text,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  permissionMsg: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.xl,
    lineHeight: 22,
  },
  grantButton: {
    paddingVertical: 14,
    paddingHorizontal: SPACING.xl,
    borderRadius: BORDER_RADIUS.pill,
    ...SHADOWS.glass,
  },
  grantButtonText: {
    ...TYPOGRAPHY.labelLarge,
    color: '#FFFFFF',
    fontSize: 16,
  },
  topControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  titlePill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: BORDER_RADIUS.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  titlePillText: {
    ...TYPOGRAPHY.labelLarge,
    color: '#FFFFFF',
    fontSize: 12,
  },
  topButtonGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  topBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  modeToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BORDER_RADIUS.pill,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    gap: 4,
  },
  activeModeBtn: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  modeToggleText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  frameCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  frameBox: {
    width: 220,
    height: 260,
  },
  fc: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: '#2DC7FF',
  },
  fcTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 6 },
  fcTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 6 },
  fcBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 6 },
  fcBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 6 },
  scanLine: {
    position: 'absolute',
    width: 220,
    height: 2.5,
    backgroundColor: 'rgba(45,199,255,0.7)',
    borderRadius: 1,
  },
  pcMockCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },
  pcRadarCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(45, 199, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(45, 199, 255, 0.2)',
  },
  pcMockTitle: {
    ...TYPOGRAPHY.headlineMedium,
    color: '#FFFFFF',
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },
  pcMockDesc: {
    ...TYPOGRAPHY.bodyMedium,
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
    lineHeight: 20,
  },
  fixedPanelContainer: {
    position: 'absolute',
    bottom: 90, // Tránh Tab bar
    left: 0,
    right: 0,
    paddingHorizontal: SPACING.md,
  },
  panel: {
    borderRadius: BORDER_RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(45, 199, 255, 0.15)',
    backgroundColor: '#ffffff',
    ...SHADOWS.glass,
  },
  panelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(45,199,255,0.1)',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    ...TYPOGRAPHY.labelLarge,
    color: COLORS.text,
    fontSize: 13,
  },
  resultBox: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    minHeight: 80,
    justifyContent: 'center',
  },
  resultText: {
    ...TYPOGRAPHY.headlineMedium,
    color: COLORS.text,
    fontSize: 18,
    lineHeight: 24,
  },
  bufferText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.primary,
    fontWeight: '700',
    marginTop: 6,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
  },
  actionChip: {
    borderRadius: BORDER_RADIUS.pill,
    overflow: 'hidden',
    flex: 1,
    ...SHADOWS.glass,
  },
  actionChipGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: BORDER_RADIUS.pill,
    gap: 6,
  },
  actionChipText: {
    ...TYPOGRAPHY.labelLarge,
    color: '#FFFFFF',
    fontSize: 12,
  },
});
