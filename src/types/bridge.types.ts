export type BridgePlaybackSpeed = 0.25 | 0.5 | 0.75 | 1.0;

export interface NmmCue {
  eyebrows: 'neutral' | 'raised' | 'furrowed';
  headMovement: 'none' | 'nod' | 'shake' | 'tilt';
  label: string;
}

export interface SequencerToken {
  gloss: string;
  signId: string;
  nmm: NmmCue;
  hasLocalVideo: boolean;
  hasRemoteVideo: boolean;
  remoteUri?: string;
  hasAvatarMotion: boolean;
  isFingerspelled: boolean;
  missingLetterChar?: string;
}

export interface DeafSignMessage {
  id: string;
  sender: 'deaf_sign';
  rawGloss: string[];
  naturalEnglish: string;
  voiceStatus?: string;
  audioUri?: string | null;
  provider: 'gemini' | 'openrouter' | 'offline_fallback';
  createdAt: number;
}

export interface HearingReplyMessage {
  id: string;
  sender: 'hearing_reply';
  inputKind: 'voice' | 'text';
  spokenEnglish: string;
  aslGloss: string;
  tokens: SequencerToken[];
  facialExpression: string;
  grammarNote: string;
  provider: 'gemini' | 'openrouter' | 'offline_fallback';
  createdAt: number;
}

export type BridgeMessage = DeafSignMessage | HearingReplyMessage;
