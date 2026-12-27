import { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  HardDrive,
  Play,
  Share2,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  deleteLocalVideoRecording,
  getLocalVideoRecordingBlob,
  listLocalVideoRecordings,
} from '../../lib/fbLiveStorage';
import {
  formatBytes,
  formatDuration,
  type FbHistoryRecord,
  type FbRecordingMeta,
} from '../../lib/fbLiveTypes';

interface FbLiveHistoryPanelProps {
  history: FbHistoryRecord[];
  onDeleteHistory: (historyId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function FbLiveHistoryPanel({
  history,
  onDeleteHistory,
  onNotify,
}: FbLiveHistoryPanelProps) {
  const [recordings, setRecordings] = useState<FbRecordingMeta[]>([]);
  const [playingMeta, setPlayingMeta] = useState<FbRecordingMeta | null>(null);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);

  const loadRecordings = async () => {
    try {
      const list = await listLocalVideoRecordings();
      setRecordings(list);
    } catch {
      // ignore IndexedDB errors
    }
  };

  useEffect(() => {
    loadRecordings();
  }, [history.length]);

  useEffect(() => {
    return () => {
      if (playingUrl) URL.revokeObjectURL(playingUrl);
    };
  }, [playingUrl]);

  const handlePlay = async (rec: FbRecordingMeta) => {
    const blob = await getLocalVideoRecordingBlob(rec.recordingId);
    if (!blob) {
      onNotify('Recording file not found on this device.');
      return;
    }
    if (playingUrl) URL.revokeObjectURL(playingUrl);
    setPlayingMeta(rec);
    setPlayingUrl(URL.createObjectURL(blob));
  };

  const handleDownload = async (rec: FbRecordingMeta) => {
    const blob = await getLocalVideoRecordingBlob(rec.recordingId);
    if (!blob) {
      onNotify('Recording file not available locally.');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const ext = rec.mimeType.includes('mp4') ? 'mp4' : 'webm';
    a.download = `${rec.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDeleteRecording = async (recordingId: string) => {
    await deleteLocalVideoRecording(recordingId);
    if (playingMeta?.recordingId === recordingId) {
      if (playingUrl) URL.revokeObjectURL(playingUrl);
      setPlayingMeta(null);
      setPlayingUrl(null);
    }
    onNotify('Recording deleted from device storage.');
    loadRecordings();
  };

  const handleShare = async (item: FbHistoryRecord) => {
    const shareText = `${item.title} — Broadcast via UMMAH CONNECT Live Studio${item.fbVideoUrl ? `\n${item.fbVideoUrl}` : ''}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: item.title, text: shareText, url: item.fbVideoUrl });
      } else {
        await navigator.clipboard.writeText(shareText);
        onNotify('Broadcast link & details copied to clipboard.');
      }
    } catch {
      // user cancelled share
    }
  };

  const totalStorage = recordings.reduce((acc, r) => acc + r.fileSizeBytes, 0);
  const totalSeconds = history.reduce((acc, h) => acc + h.durationSeconds, 0);

  return (
    <div className="space-y-6">
      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="uc-surface rounded-2xl p-4 border uc-border">
          <p className="text-xs uc-text-muted font-semibold">Total Broadcasts</p>
          <p className="text-2xl font-extrabold text-[#044726] mt-1">{history.length}</p>
        </div>
        <div className="uc-surface rounded-2xl p-4 border uc-border">
          <p className="text-xs uc-text-muted font-semibold">Total Live Airtime</p>
          <p className="text-2xl font-extrabold text-[#044726] mt-1">{formatDuration(totalSeconds)}</p>
        </div>
        <div className="uc-surface rounded-2xl p-4 border uc-border">
          <p className="text-xs uc-text-muted font-semibold flex items-center gap-1">
            <HardDrive className="w-3.5 h-3.5" /> Local Recordings Storage
          </p>
          <p className="text-2xl font-extrabold text-[#044726] mt-1">{formatBytes(totalStorage)}</p>
        </div>
      </div>

      {/* Inline Replay Player */}
      {playingMeta && playingUrl && (
        <div className="uc-surface rounded-2xl p-4 border-2 border-[#0B5D3B] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#044726]">{playingMeta.title}</h3>
              <p className="text-xs uc-text-muted">
                {playingMeta.pageName} · {formatDuration(playingMeta.durationSeconds)} · {formatBytes(playingMeta.fileSizeBytes)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (playingUrl) URL.revokeObjectURL(playingUrl);
                setPlayingMeta(null);
                setPlayingUrl(null);
              }}
              className="p-2 rounded-xl uc-surface-alt hover:bg-slate-200 cursor-pointer"
              aria-label="Close video player"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <video
            src={playingUrl}
            controls
            autoPlay
            className="w-full max-h-[420px] rounded-xl bg-black"
          />
        </div>
      )}

      {/* Local Saved Video Recordings */}
      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-[#044726] flex items-center gap-2">
          <Video className="w-4 h-4 text-[#C99A2E]" /> Saved Video Recordings (Device Cache)
        </h2>
        {recordings.length === 0 ? (
          <div className="uc-surface rounded-2xl p-6 text-center text-xs uc-text-muted border border-dashed uc-border">
            No local recordings yet. Enable <strong>Record Locally</strong> in the Studio before going live to save replays here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recordings.map((rec) => (
              <article key={rec.recordingId} className="uc-surface rounded-2xl p-4 border uc-border space-y-3">
                <div>
                  <h3 className="text-sm font-bold truncate">{rec.title}</h3>
                  <p className="text-xs uc-text-muted">
                    {rec.pageName} · {formatDuration(rec.durationSeconds)} · {formatBytes(rec.fileSizeBytes)}
                  </p>
                  <p className="text-[11px] uc-text-muted mt-0.5">
                    {new Date(rec.createdAtMs).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePlay(rec)}
                    className="px-3 py-1.5 rounded-xl bg-[#0B5D3B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" /> Replay
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(rec)}
                    className="px-3 py-1.5 rounded-xl bg-amber-400 text-emerald-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRecording(rec.recordingId)}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Broadcast History Ledger */}
      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-[#044726]">Broadcast History</h2>
        {history.length === 0 ? (
          <div className="uc-surface rounded-2xl p-6 text-center text-xs uc-text-muted border border-dashed uc-border">
            Your past Facebook Live broadcasts will appear here automatically after you go live.
          </div>
        ) : (
          <div className="space-y-2.5">
            {history.map((item) => (
              <article
                key={item.historyId}
                className="uc-surface rounded-2xl p-4 border uc-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold truncate">{item.title}</h3>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        item.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs uc-text-muted mt-0.5">
                    {item.pageNames.join(', ') || 'Facebook Page'} · {item.category} · {item.quality} ({item.orientation}) · {formatDuration(item.durationSeconds)}
                  </p>
                  {item.startedAtLabel && (
                    <p className="text-[11px] uc-text-muted mt-0.5">{item.startedAtLabel}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {item.fbVideoUrl && (
                    <a
                      href={item.fbVideoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-[#1877F2] text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      Watch <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleShare(item)}
                    className="px-3 py-1.5 rounded-xl uc-surface-alt border uc-border text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" /> Share
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHistory(item.historyId)}
                    className="p-2 rounded-xl text-rose-700 hover:bg-rose-50 cursor-pointer"
                    title="Delete history entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
