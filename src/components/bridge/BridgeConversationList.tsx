import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BridgeButton } from './SignSequencePlayer';
import type { BridgeMessage, HearingReplyMessage } from '../../types/bridge.types';

export function BridgeConversationList({
  messages,
  onReplay,
  onPlay,
  onStarter,
  busy,
}: {
  messages: readonly BridgeMessage[];
  onReplay: (uri: string) => void;
  onPlay: (message: HearingReplyMessage, flipped: boolean) => void;
  onStarter: (text: string) => void;
  busy: boolean;
}) {
  return (
    <View style={styles.thread}>
      <Text style={styles.heading}>Conversation</Text>
      {!messages.length && (
        <View style={styles.actions}>
          {['Good morning, water please', 'Thank you'].map((text) => (
            <BridgeButton key={text} label={text} onPress={() => onStarter(text)} />
          ))}
        </View>
      )}
      {messages.map((message) =>
        message.sender === 'deaf_sign' ? (
          <View key={message.id} style={[styles.bubble, styles.sign]}>
            <Text style={styles.caption}>Signed</Text>
            <Text selectable style={styles.body}>
              {message.naturalEnglish}
            </Text>
            <Text style={styles.gloss}>{message.rawGloss.join(' · ').toUpperCase()}</Text>
            {!!message.voiceStatus && (
              <Text accessibilityLiveRegion="polite" style={styles.caption}>
                {message.voiceStatus}
              </Text>
            )}
            {message.audioUri && (
              <BridgeButton
                label="Replay voice"
                disabled={busy}
                onPress={() => message.audioUri && onReplay(message.audioUri)}
              />
            )}
          </View>
        ) : (
          <View key={message.id} style={[styles.bubble, styles.reply]}>
            <Text style={styles.caption}>
              {message.inputKind === 'voice' ? 'Spoken reply' : 'Typed reply'}
            </Text>
            <Text selectable style={styles.body}>
              {message.spokenEnglish}
            </Text>
            <Text style={styles.gloss}>{message.aslGloss}</Text>
            {message.provider === 'offline_fallback' && (
              <Text style={styles.caption}>Offline English gloss</Text>
            )}
            {!!message.tokens.length && (
              <View style={styles.actions}>
                <BridgeButton
                  label="Play signs"
                  disabled={busy}
                  onPress={() => onPlay(message, false)}
                />
                <BridgeButton
                  label="Partner flip 180°"
                  disabled={busy}
                  onPress={() => onPlay(message, true)}
                />
              </View>
            )}
          </View>
        ),
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  thread: { gap: 10, paddingVertical: 12 },
  heading: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  bubble: { maxWidth: '92%', borderRadius: 14, borderWidth: 1, padding: 12, gap: 5 },
  sign: { alignSelf: 'flex-start', backgroundColor: '#F0F9FF', borderColor: '#BAE6FD' },
  reply: { alignSelf: 'flex-end', backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' },
  body: { fontSize: 17, color: '#0F172A' },
  caption: { fontSize: 12, color: '#475569' },
  gloss: { fontSize: 13, fontWeight: '600', color: '#075985' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
