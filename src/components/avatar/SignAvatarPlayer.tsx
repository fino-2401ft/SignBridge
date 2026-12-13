import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { AvatarSignMotion } from '../../data/avatarMotionCatalog';
import type { BridgePlaybackSpeed } from '../../types/bridge.types';
import { avatarCanvasHtml } from './avatarCanvasHtml';

const source = { html: avatarCanvasHtml };

interface Props {
  sequence: readonly AvatarSignMotion[];
  startIndex?: number;
  seekSignal?: { index: number; token: number };
  scrubSignal?: { progress: number; token: number };
  speed?: BridgePlaybackSpeed;
  playing?: boolean;
  showSkeleton?: boolean;
  loop?: boolean;
  zoom?: boolean;
  flipped?: boolean;
  onTokenChange?: (index: number) => void;
  onProgress?: (progress: number) => void;
  onComplete?: () => void;
}

export function SignAvatarPlayer({
  sequence,
  startIndex = 0,
  seekSignal,
  scrubSignal,
  speed = 1,
  playing = true,
  showSkeleton = false,
  loop = false,
  zoom = false,
  flipped = false,
  onTokenChange,
  onProgress,
  onComplete,
}: Props) {
  const web = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const initial = useRef(startIndex);
  const lastSeekToken = useRef(0);
  const lastScrubToken = useRef(0);
  const controls = useRef({ speed, playing, showSkeleton, loop, zoom });
  controls.current = { speed, playing, showSkeleton, loop, zoom };

  const seekToken = seekSignal?.token ?? 0;
  const seekIndex = seekSignal?.index ?? 0;
  const scrubToken = scrubSignal?.token ?? 0;
  const scrubProgress = scrubSignal?.progress ?? 0;

  useEffect(() => {
    if (!ready) return;
    const payload = { sequence, startIndex: initial.current, ...controls.current };
    // Inject only serialized motion data; never interpret a label or a cue as code.
    web.current?.injectJavaScript(
      'window.avatar.playSequence(' + JSON.stringify(payload) + ');true;',
    );
  }, [ready, sequence]);

  useEffect(() => {
    if (!ready || seekToken <= 0 || seekToken === lastSeekToken.current) return;
    lastSeekToken.current = seekToken;
    web.current?.injectJavaScript(
      'window.avatar.seekToken(' +
        seekIndex +
        ');window.avatar.' +
        (controls.current.playing ? 'resume' : 'pause') +
        '();true;',
    );
  }, [ready, seekToken, seekIndex]);

  useEffect(() => {
    if (!ready || scrubToken <= 0 || scrubToken === lastScrubToken.current) return;
    lastScrubToken.current = scrubToken;
    web.current?.injectJavaScript('window.avatar.seekProgress(' + scrubProgress + ');true;');
  }, [ready, scrubToken, scrubProgress]);

  useEffect(() => {
    if (ready) {
      web.current?.injectJavaScript(
        'window.avatar.setSpeed(' +
          speed +
          ');window.avatar.' +
          (playing ? 'resume' : 'pause') +
          '();true;',
      );
    }
  }, [ready, speed, playing]);

  useEffect(() => {
    if (ready) {
      web.current?.injectJavaScript(
        'window.avatar.setSkeleton(' + Boolean(showSkeleton) + ');true;',
      );
    }
  }, [ready, showSkeleton]);

  useEffect(() => {
    if (ready) {
      web.current?.injectJavaScript(
        'window.avatar.setLoop(' + Boolean(loop) + ');true;',
      );
    }
  }, [ready, loop]);

  useEffect(() => {
    if (ready) {
      web.current?.injectJavaScript(
        'window.avatar.setZoom(' + Boolean(zoom) + ');true;',
      );
    }
  }, [ready, zoom]);

  return (
    <View style={[styles.host, flipped && styles.flipped]}>
      <WebView
        ref={web}
        source={source}
        originWhitelist={['*']}
        scrollEnabled={false}
        allowFileAccess={false}
        allowUniversalAccessFromFileURLs={false}
        mixedContentMode="never"
        onShouldStartLoadWithRequest={(request) =>
          request.url === 'about:blank' || request.url.startsWith('data:text/html')
        }
        onLoadStart={() => {
          lastSeekToken.current = 0;
          lastScrubToken.current = 0;
          setReady(false);
        }}
        onLoadEnd={() => setReady(true)}
        onMessage={(event) => {
          try {
            const message = JSON.parse(event.nativeEvent.data) as {
              type?: unknown;
              index?: unknown;
              progress?: unknown;
            };
            if (message.type === 'SEQUENCE_COMPLETE') {
              onProgress?.(1);
              onComplete?.();
            } else if (
              message.type === 'PROGRESS' &&
              typeof message.progress === 'number' &&
              Number.isFinite(message.progress)
            ) {
              onProgress?.(Math.max(0, Math.min(1, message.progress)));
            } else if (
              message.type === 'TOKEN_CHANGE' &&
              typeof message.index === 'number' &&
              Number.isInteger(message.index) &&
              message.index >= 0 &&
              message.index < sequence.length
            ) {
              onTokenChange?.(message.index);
            }
          } catch {
            /* Ignore malformed native messages. */
          }
        }}
        style={styles.host}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: { flex: 1, width: '100%', backgroundColor: '#EFF8FF' },
  flipped: { transform: [{ rotate: '180deg' }] },
});
