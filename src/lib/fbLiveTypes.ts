export type FbProviderMode = 'meta_oauth' | 'direct_rtmps' | 'restream' | 'castr' | 'streamshark';
export type VideoQuality = '360p' | '480p' | '720p' | '1080p';
export type VideoOrientation = 'landscape' | 'portrait';
export type BroadcastPrivacy = 'EVERYONE' | 'ALL_FRIENDS' | 'SELF' | 'UNLISTED';

export interface FbProviderCapability {
  id: FbProviderMode;
  name: string;
  availableNow: boolean;
  requiresAppReview: boolean;
  requiresPaidPlan: boolean;
  summary: string;
}

export interface FbLiveServerConfig {
  directRtmpsEnabled: boolean;
  ffmpegAvailable: boolean;
  metaOAuthConfigured: boolean;
  restreamOAuthConfigured?: boolean;
  activeOAuthProvider?: FbProviderMode | null;
  activeOAuthProviderName?: string | null;
  persistentVaultKeyConfigured: boolean;
  redirectUri: string;
  webhookPath: string;
  requiredMetaPermissions: string[];
  thirdPartyProvider: { id: FbProviderMode; name: string; configured: boolean } | null;
  supportedProviders: FbProviderCapability[];
}

export interface FbAuthStatus {
  connected: boolean;
  provider: FbProviderMode | null;
  accountName: string | null;
  accountId: string | null;
  profilePhotoUrl: string | null;
  grantedScopes: string[];
  connectedAt: string | null;
  expiresAt: string | null;
  expired: boolean;
}

export interface FbPageRecord {
  pageId: string;
  connectionType: FbProviderMode;
  fbPageId?: string | null;
  pageName: string;
  pageUsername?: string;
  pageCategory?: string;
  photoUrl?: string;
  rtmpsHost?: string;
  keyMask?: string;
  status: 'connected' | 'expired' | 'revoked' | 'disconnected';
  canBroadcast: boolean;
  lastConnectedAt?: string;
}

export interface FbStudioScene {
  id: string;
  name: string;
  mode: 'camera' | 'screen' | 'graphic';
  bgColor: string;
  headline: string;
  showLowerThird: boolean;
  showWatermark: boolean;
  showTextOverlay: boolean;
  showImageOverlay: boolean;
}

export interface FbStudioOverlays {
  textOverlay: string;
  textOverlayPosition: 'top' | 'center' | 'bottom';
  textOverlayColor: string;
  imageOverlayUrl: string | null;
  imageOverlaySize: number; // 0.1 to 0.35 of width
  watermarkText: string;
  showWatermark: boolean;
  showLowerThird: boolean;
  lowerThirdPresenter: string;
  lowerThirdOrg: string;
  lowerThirdTitle: string;
}

export interface FbStreamHealth {
  sessionId: string;
  status: 'live' | 'reconnecting' | 'ended' | 'error';
  quality: VideoQuality;
  orientation: VideoOrientation;
  uptimeSeconds: number;
  bytesReceived: number;
  chunksReceived: number;
  bitrateKbps: number;
  targetBitrateKbps: number;
  lastError: string | null;
  targets: {
    pageId: string;
    pageName: string;
    status: 'starting' | 'live' | 'error' | 'ended';
    lastError: string | null;
  }[];
}

export interface FbEngagementData {
  supported: boolean;
  requiresAppReview: boolean;
  message?: string;
  liveViews: number | null;
  comments: { id: string; author: string; message: string; createdAt: string }[];
  reactions: number | null;
}

export interface FbHistoryRecord {
  historyId: string;
  ownerUid: string;
  sessionId: string;
  pageNames: string[];
  title: string;
  description?: string;
  category: string;
  orientation: VideoOrientation;
  quality: VideoQuality;
  durationSeconds: number;
  status: 'completed' | 'failed' | 'ended_early';
  fbVideoUrl?: string;
  recordingId?: string;
  peakViewers?: number;
  startedAtLabel?: string;
  endedAtLabel?: string;
  createdAt?: string;
}

export interface FbRecordingMeta {
  recordingId: string;
  sessionId: string;
  title: string;
  pageName: string;
  durationSeconds: number;
  fileSizeBytes: number;
  mimeType: string;
  storageLocation: 'local_indexeddb' | 'firebase_storage';
  storageUrl?: string;
  createdAtMs: number;
}

export interface FbUserStreamingSettings {
  ownerUid: string;
  defaultOrientation: VideoOrientation;
  defaultQuality: VideoQuality;
  autoAdaptiveBitrate: boolean;
  recordLocallyByDefault: boolean;
  countdownSeconds: number;
  lowerThirdName: string;
  lowerThirdOrg: string;
  watermarkText: string;
  suspended: boolean;
}

export const FB_CATEGORIES = [
  'Islamic Lecture',
  'Friday Khutbah',
  'Qur\'an Recitation & Tafsir',
  'Ramadan Programme',
  'Islamic Education',
  'Youth & Family Talk',
  'Community Announcement',
  'Live Q&A Session',
  'Charity & Da\'wah',
  'General Broadcast',
] as const;

export const DEFAULT_STUDIO_SCENES: FbStudioScene[] = [
  {
    id: 'scene-cam',
    name: 'Main Camera',
    mode: 'camera',
    bgColor: '#043D20',
    headline: '',
    showLowerThird: true,
    showWatermark: true,
    showTextOverlay: false,
    showImageOverlay: true,
  },
  {
    id: 'scene-screen',
    name: 'Screen Share',
    mode: 'screen',
    bgColor: '#062C1B',
    headline: '',
    showLowerThird: true,
    showWatermark: true,
    showTextOverlay: false,
    showImageOverlay: false,
  },
  {
    id: 'scene-starting',
    name: 'Starting Soon',
    mode: 'graphic',
    bgColor: '#043D20',
    headline: 'Assalamu Alaikum — Starting Shortly',
    showLowerThird: true,
    showWatermark: true,
    showTextOverlay: true,
    showImageOverlay: true,
  },
  {
    id: 'scene-break',
    name: 'Short Break',
    mode: 'graphic',
    bgColor: '#0A4E2D',
    headline: 'We Will Be Right Back, In Sha Allah',
    showLowerThird: false,
    showWatermark: true,
    showTextOverlay: true,
    showImageOverlay: true,
  },
];

export const QUALITY_DIMENSIONS: Record<VideoQuality, { w: number; h: number; bitrate: number }> = {
  '360p': { w: 640, h: 360, bitrate: 900_000 },
  '480p': { w: 854, h: 480, bitrate: 1_500_000 },
  '720p': { w: 1280, h: 720, bitrate: 2_800_000 },
  '1080p': { w: 1920, h: 1080, bitrate: 4_500_000 },
};

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}
