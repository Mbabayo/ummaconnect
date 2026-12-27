import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  ListMusic,
  Mic2,
  Play,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { getCountryFlag, type AudioTrack } from '../../data/audioCatalog';
import { AudioArtwork, AudioEqualizer } from './AudioPlayerArtwork';

export function AudioQueueSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    queue,
    currentTrack,
    playing,
    playTrack,
    removeFromQueue,
    reorderQueue,
    clearQueue,
    saveQueueAsPlaylist,
    allReciters,
    reciterId,
    setReciterId,
  } = useAudioPlayer();

  const [tab, setTab] = useState<'queue' | 'reciters'>('queue');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [playlistName, setPlaylistName] = useState('');
  const [savingPl, setSavingPl] = useState(false);

  if (!open) return null;

  const handleDrop = (targetIdx: number) => {
    if (dragIdx !== null && dragIdx !== targetIdx) {
      reorderQueue(dragIdx, targetIdx);
    }
    setDragIdx(null);
  };

  const handleSavePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playlistName.trim()) return;
    saveQueueAsPlaylist(playlistName.trim());
    setPlaylistName('');
    setSavingPl(false);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
      role="dialog"
      aria-label="Listening queue and reciters"
    >
      <div className="w-full max-w-xl max-h-[85vh] flex flex-col rounded-t-3xl md:rounded-3xl uc-audio-navy-shell border border-amber-400/30 shadow-2xl overflow-hidden">
        {/* Grab handle on mobile */}
        <div className="w-12 h-1.5 rounded-full bg-white/25 mx-auto mt-2.5 md:hidden" />

        {/* Header */}
        <div className="px-4 py-3.5 flex items-center justify-between gap-2 border-b border-white/10">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/10">
            <button
              type="button"
              onClick={() => setTab('queue')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                tab === 'queue'
                  ? 'bg-[#10B981] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ListMusic className="w-3.5 h-3.5" /> Queue ({queue.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('reciters')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                tab === 'reciters'
                  ? 'bg-[#10B981] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Mic2 className="w-3.5 h-3.5" /> Switch Reciter
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close queue"
            className="p-2 rounded-full hover:bg-white/10 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tab === 'queue' ? (
            <>
              {/* Queue Action Strip */}
              {queue.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSavingPl((v) => !v)}
                    className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save as Playlist
                  </button>
                  <button
                    type="button"
                    onClick={clearQueue}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear Queue
                  </button>
                </div>
              )}

              {savingPl && (
                <form onSubmit={handleSavePlaylist} className="flex gap-2">
                  <input
                    required
                    value={playlistName}
                    onChange={(e) => setPlaylistName(e.target.value)}
                    placeholder="Playlist name..."
                    className="flex-1 px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#FACC15] text-[#051226] text-xs font-extrabold cursor-pointer"
                  >
                    Save
                  </button>
                </form>
              )}

              {queue.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <ListMusic className="w-10 h-10 text-emerald-400/60 mx-auto" />
                  <p className="text-sm font-semibold text-white">Your listening queue is empty</p>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto">
                    Add Surahs, Ruqyah, Adhkar, or lectures from Audio Discovery to listen continuously.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {queue.map((item: AudioTrack, idx: number) => {
                    const isActive = item.id === currentTrack.id;
                    return (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={() => setDragIdx(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDrop(idx)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-2xl border transition-colors ${
                          isActive
                            ? 'bg-[#0B5D3B]/60 border-[#22C55E]/70'
                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        <span
                          className="text-slate-400 cursor-grab active:cursor-grabbing shrink-0"
                          title="Drag to reorder"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>
                        <button
                          type="button"
                          onClick={() => playTrack(item, true)}
                          className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <AudioArtwork
                            src={item.coverUrl}
                            category={item.category}
                            alt={item.title}
                            rounded="rounded-xl"
                            className="w-11 h-11 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold text-white truncate flex items-center gap-2">
                              <span className="truncate">{item.title}</span>
                              {isActive && <AudioEqualizer playing={playing} bars={3} />}
                            </div>
                            <div className="text-xs text-slate-300 truncate">
                              {item.speaker} · {item.category}
                            </div>
                          </div>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => reorderQueue(idx, idx - 1)}
                            aria-label="Move up"
                            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === queue.length - 1}
                            onClick={() => reorderQueue(idx, idx + 1)}
                            aria-label="Move down"
                            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromQueue(item.id)}
                            aria-label={`Remove ${item.title} from queue`}
                            className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-slate-300">
                Switch reciter immediately without leaving playback:
              </p>
              <div className="grid grid-cols-1 gap-2">
                {allReciters.map((r) => {
                  const active = r.id === reciterId;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setReciterId(r.id, true);
                        onClose();
                      }}
                      className={`flex items-center justify-between gap-3 p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0B5D3B]/75 border-[#FACC15]/70 text-white'
                          : 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                            active
                              ? 'bg-[#FACC15] text-[#051226]'
                              : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                          }`}
                        >
                          {r.initials}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold truncate">{r.name}</div>
                          <div className="text-xs text-slate-300 truncate">
                            {getCountryFlag(r.country)} {r.country} · {r.style}
                          </div>
                        </div>
                      </div>
                      <Play className={`w-4 h-4 shrink-0 ${active ? 'text-[#FACC15]' : 'text-emerald-300'}`} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
