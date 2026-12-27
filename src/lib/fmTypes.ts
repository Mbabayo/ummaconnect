export type FmCategoryId =
  | 'islamic_lectures'
  | 'quran_recitation'
  | 'news'
  | 'education'
  | 'interviews'
  | 'discussions'
  | 'community_radio'
  | 'entertainment'
  | 'other';

export interface FmCategoryOption {
  id: FmCategoryId;
  label: string;
  shortLabel: string;
  badgeClass: string;
}

export const FM_CATEGORIES: readonly FmCategoryOption[] = [
  { id: 'islamic_lectures', label: 'Islamic Lectures', shortLabel: 'Islamic', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { id: 'quran_recitation', label: "Qur'an Recitation", shortLabel: "Qur'an", badgeClass: 'bg-purple-100 text-purple-800 border-purple-200' },
  { id: 'news', label: 'News', shortLabel: 'News', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200' },
  { id: 'education', label: 'Education', shortLabel: 'Education', badgeClass: 'bg-teal-100 text-teal-800 border-teal-200' },
  { id: 'discussions', label: 'Discussions', shortLabel: 'Talks', badgeClass: 'bg-amber-100 text-amber-900 border-amber-200' },
  { id: 'interviews', label: 'Interviews', shortLabel: 'Interviews', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  { id: 'community_radio', label: 'Community Radio', shortLabel: 'Community', badgeClass: 'bg-lime-100 text-lime-900 border-lime-200' },
  { id: 'entertainment', label: 'Entertainment', shortLabel: 'Nasheed', badgeClass: 'bg-rose-100 text-rose-800 border-rose-200' },
  { id: 'other', label: 'Other', shortLabel: 'Other', badgeClass: 'bg-slate-100 text-slate-800 border-slate-200' },
];

export type FmRecordingPermission =
  | 'public_download'
  | 'public_stream'
  | 'approved_only'
  | 'private';

export const FM_PERMISSION_OPTIONS: readonly {
  id: FmRecordingPermission;
  label: string;
  desc: string;
}[] = [
  { id: 'public_download', label: 'Public Play & Download', desc: 'Anyone can listen and download audio file' },
  { id: 'public_stream', label: 'Public Play Only', desc: 'Anyone can listen online; download disabled' },
  { id: 'approved_only', label: 'Approved Users Only', desc: 'Only verified signed-in members can listen' },
  { id: 'private', label: 'Private (Owner Only)', desc: 'Visible only to you and Super Admins' },
];

export const DEFAULT_BROADCASTING_RULES =
  'By broadcasting on UMMAH CONNECT LIVE FM, you agree to share beneficial, respectful, and lawful content grounded in Islamic ethics. Hate speech, misinformation, unauthorized copyrighted music, harassment, and unlawful content are strictly prohibited and may result in immediate broadcast termination and account suspension.';

export interface FmProfile {
  uid: string;
  fullName: string;
  username: string;
  email?: string;
  phone?: string;
  photoURL?: string;
  country: string;
  state: string;
  city: string;
  bio?: string;
  suspended: boolean;
  rulesAcceptedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FmApplicationStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface FmApplication {
  uid: string;
  fullName: string;
  email?: string;
  stationName: string;
  stationUsername: string;
  logoUrl?: string;
  description: string;
  category: string;
  country: string;
  state: string;
  city: string;
  contactInfo: string;
  rulesAccepted: boolean;
  status: FmApplicationStatus;
  reviewNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FmStation {
  stationId: string;
  ownerUid: string;
  ownerName: string;
  name: string;
  username: string;
  logoUrl?: string;
  coverUrl?: string;
  description: string;
  category: string;
  country: string;
  state: string;
  city: string;
  contactInfo?: string;
  socialUrl?: string;
  accentColor?: string;
  isLive: boolean;
  activeBroadcastId?: string;
  followersCount: number;
  totalListeners: number;
  totalBroadcasts: number;
  totalListeningMinutes: number;
  status: 'active' | 'suspended';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FmBroadcast {
  broadcastId: string;
  stationId: string;
  stationName: string;
  stationUsername: string;
  stationLogoUrl?: string;
  hostUid: string;
  hostName: string;
  title: string;
  description: string;
  category: string;
  coverUrl?: string;
  country: string;
  state: string;
  city: string;
  roomName: string;
  transport: 'cloud_relay' | 'webrtc' | 'livekit';
  recordEnabled: boolean;
  recordingPermission: FmRecordingPermission;
  status: 'live' | 'paused' | 'ended';
  listenerCount: number;
  peakListeners: number;
  durationSeconds: number;
  startedAt?: unknown;
  endedAt?: unknown;
  updatedAt?: unknown;
}

export interface FmRecording {
  recordingId: string;
  broadcastId: string;
  stationId: string;
  stationName: string;
  stationUsername: string;
  stationLogoUrl?: string;
  hostUid: string;
  hostName: string;
  title: string;
  description: string;
  category: string;
  coverUrl?: string;
  dateLabel: string;
  startTimeLabel: string;
  endTimeLabel: string;
  durationSeconds: number;
  fileSizeBytes: number;
  mimeType: string;
  storagePath?: string;
  storageUrl?: string;
  localOnly: boolean;
  permission: FmRecordingPermission;
  playCount: number;
  downloadCount: number;
  status: 'active' | 'hidden';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FmSchedule {
  scheduleId: string;
  stationId: string;
  stationName: string;
  ownerUid: string;
  title: string;
  description?: string;
  category: string;
  scheduledFor: string;
  durationMinutes: number;
  status: 'scheduled' | 'live' | 'completed' | 'cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FmFollower {
  id: string;
  stationId: string;
  stationName: string;
  followerUid: string;
  followerName?: string;
  notifyLive: boolean;
  notifyRecordings: boolean;
  notifySchedules: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FmNotification {
  id: string;
  recipientUid: string;
  senderUid: string;
  type: 'application' | 'live' | 'recording' | 'schedule' | 'moderation';
  title: string;
  body: string;
  targetId?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface FmReport {
  id: string;
  reporterUid: string;
  targetType: 'broadcast' | 'station' | 'recording' | 'user';
  targetId: string;
  targetLabel: string;
  reason: string;
  details?: string;
  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FmSettings {
  maxRecordingMinutes: number;
  maxStorageMbPerStation: number;
  allowNewApplications: boolean;
  requireEmailVerification: boolean;
  defaultBitrateKbps: number;
  broadcastingRulesText?: string;
  maintenanceMode: boolean;
}

export const DEFAULT_FM_SETTINGS: FmSettings = {
  maxRecordingMinutes: 240,
  maxStorageMbPerStation: 1024,
  allowNewApplications: true,
  requireEmailVerification: true,
  defaultBitrateKbps: 64,
  broadcastingRulesText: DEFAULT_BROADCASTING_RULES,
  maintenanceMode: false,
};

export interface FmServerConfig {
  cloudRelayEnabled: boolean;
  transportDefault: 'cloud_relay' | 'webrtc';
  storageBucketConfigured: boolean;
  defaultBitrateKbps: number;
  lowBandwidthBitrateKbps?: number;
  activeRoomsCount?: number;
}

export function getCategoryMeta(categoryId?: string): FmCategoryOption {
  const norm = (categoryId || '').toLowerCase();
  const found = FM_CATEGORIES.find(
    (c) => c.id === norm || c.label.toLowerCase() === norm || c.shortLabel.toLowerCase() === norm
  );
  return found ?? FM_CATEGORIES[FM_CATEGORIES.length - 1];
}

export function formatListenerCount(n: number): string {
  const val = Math.max(0, Number(n) || 0);
  if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `${(val / 1000).toFixed(1)}K`;
  return String(val);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationShort(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.max(1, Math.round(s / 60));
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem ? `${h} hr ${rem} min` : `${h} hr`;
  }
  return `${mins} min`;
}

export function formatBytes(bytes: number): string {
  const b = Math.max(0, Number(bytes) || 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function sanitizeSafeHttpUrl(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    return '';
  } catch {
    return '';
  }
}

export function slugifyStationId(username: string): string {
  const clean = username
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 32);
  return clean ? `st_${clean}` : `st_${Date.now()}`;
}

export function toFirestoreSafeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export function formatDateTimeLabel(d: Date): {
  dateLabel: string;
  timeLabel: string;
} {
  return {
    dateLabel: d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    timeLabel: d.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }),
  };
}
