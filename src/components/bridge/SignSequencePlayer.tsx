import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ResizeMode, Video } from 'expo-av';
import type { BridgePlaybackSpeed, HearingReplyMessage } from '../../types/bridge.types';
import { getVideoAsset } from '../../utils/videoMap';

export function BridgeButton({
  label,
  onPress,
  selected = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        selected && styles.selected,
        { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

export function SignSequencePlayer({
  message,
  initialFlip,
  onClose,
}: {
  message: HearingReplyMessage;
  initialFlip: boolean;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [pass, setPass] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<BridgePlaybackSpeed>(1);
  const [flipped, flip] = useState(initialFlip);
  const [failed, setFailed] = useState(false);
  const token = message.tokens[index];
  const end = index >= message.tokens.length;
  const source =
    token && (getVideoAsset(token.signId) || (token.remoteUri ? { uri: token.remoteUri } : null));
  const hasSource = Boolean(source);
  function seek(i: number) {
    setIndex(i);
    setPass((n) => n + 1);
    setFailed(false);
    setPlaying(true);
  }
  useEffect(() => {
    if (!playing || end || (hasSource && !failed)) return;
    const timer = setTimeout(() => setIndex((i) => (i === index ? i + 1 : i)), 750 / speed);
    return () => clearTimeout(timer);
  }, [playing, end, hasSource, failed, index, speed, pass]);
  useEffect(() => setFailed(false), [index]);
  return (
    <View style={[styles.player, flipped && styles.flipped]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.row}>
          <Text style={styles.heading}>Partner view</Text>
          <BridgeButton label="Close" onPress={onClose} />
        </View>
        <View style={styles.nmmBadge}>
          <Text style={styles.nmmText}>{token?.nmm.label || message.facialExpression || 'Neutral expression'}</Text>
        </View>
        <View style={styles.stage}>
          {source && !failed ? (
            <Video
              key={index + '-' + pass}
              source={source}
              style={StyleSheet.absoluteFill}
              isMuted
              useNativeControls={false}
              resizeMode={ResizeMode.CONTAIN}
              rate={speed}
              shouldPlay={playing}
              onError={() => setFailed(true)}
              onPlaybackStatusUpdate={(status) => {
                if (status.isLoaded && status.didJustFinish)
                  setIndex((i) => (i === index ? i + 1 : i));
              }}
            />
          ) : (
            <>
              <Text style={styles.word}>{end ? 'Sequence complete' : token.gloss}</Text>
              {!end && (
                <Text style={styles.label}>
                  {token.isFingerspelled
                    ? 'Letter ' + token.gloss + ' (Visual Guide)'
                    : 'Video unavailable'}
                </Text>
              )}
            </>
          )}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.timelineRow}>
          {message.tokens.map((t, i) => (
            <BridgeButton key={i} label={t.gloss} selected={index === i} onPress={() => seek(i)} />
          ))}
        </ScrollView>
        <View style={styles.row}>
          <BridgeButton
            label={playing && !end ? 'Pause' : 'Play'}
            onPress={() => (end ? seek(0) : setPlaying((p) => !p))}
          />
          <BridgeButton label="Replay" onPress={() => seek(0)} />
          {([0.5, 0.75, 1] as const).map((s) => (
            <BridgeButton
              key={s}
              label={s + 'x'}
              selected={speed === s}
              onPress={() => setSpeed(s)}
            />
          ))}
          <BridgeButton label="Flip 180°" selected={flipped} onPress={() => flip((v) => !v)} />
        </View>
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  player: { flex: 1, backgroundColor: '#FFFFFF' },
  flipped: { transform: [{ rotate: '180deg' }] },
  content: { padding: 20, gap: 16, flexGrow: 1, justifyContent: 'center' },
  heading: { fontSize: 22, fontWeight: '700', color: '#0F172A', flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  timelineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nmmBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E0F2FE',
    borderColor: '#BAE6FD',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  nmmText: { fontSize: 12, fontWeight: '700', color: '#0369A1' },
  stage: {
    height: 240,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  word: { fontSize: 32, fontWeight: '700', color: '#0F172A' },
  label: { color: '#0C4A6E', fontWeight: '600' },
  button: {
    minHeight: 40,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  selected: { backgroundColor: '#E0F2FE', borderColor: '#0EA5E9', borderWidth: 1 },
});
