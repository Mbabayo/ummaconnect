import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytesResumable } from 'firebase/storage';
import {
  Eye,
  EyeOff,
  Headphones,
  Loader2,
  Mic2,
  PlusCircle,
  Trash2,
  Upload,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType, storage } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { AUDIO_CATEGORIES, type AudioCategory } from '../../data/audioCatalog';

interface AdminAudioRow {
  id: string;
  title: string;
  arabicTitle: string;
  speaker: string;
  country: string;
  category: AudioCategory;
  audioUrl: string;
  coverUrl: string;
  speakerPhotoUrl: string;
  description: string;
  allowDownload: boolean;
  published: boolean;
}

interface AdminReciterRow {
  id: string;
  name: string;
  arabicName: string;
  style: string;
  country: string;
  initials: string;
  photoUrl: string;
  baseUrl: string;
  verified: boolean;
}

export function AudioAdminPanel() {
  const { isAdmin, showToast } = useApp();
  const [tracks, setTracks] = useState<AdminAudioRow[]>([]);
  const [reciters, setReciters] = useState<AdminReciterRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState<number | null>(null);

  // Track form
  const [title, setTitle] = useState('');
  const [arabicTitle, setArabicTitle] = useState('');
  const [speaker, setSpeaker] = useState('');
  const [country, setCountry] = useState('Nigeria');
  const [category, setCategory] = useState<AudioCategory>('Islamic Lectures');
  const [audioUrl, setAudioUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [description, setDescription] = useState('');
  const [allowDownload, setAllowDownload] = useState(true);
  const [published, setPublished] = useState(true);

  // Reciter form
  const [recName, setRecName] = useState('');
  const [recArabic, setRecArabic] = useState('');
  const [recStyle, setRecStyle] = useState('Murattal');
  const [recCountry, setRecCountry] = useState('Saudi Arabia');
  const [recPhotoUrl, setRecPhotoUrl] = useState('');
  const [recBaseUrl, setRecBaseUrl] = useState('');

  const loadAudioAdmin = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [tSnap, rSnap] = await Promise.all([
        getDocs(query(collection(db, 'audioCatalog'), limit(50))),
        getDocs(query(collection(db, 'audioReciters'), limit(30))),
      ]);
      setTracks(
        tSnap.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            title: String(d.title ?? ''),
            arabicTitle: String(d.arabicTitle ?? ''),
            speaker: String(d.speaker ?? ''),
            country: String(d.country ?? ''),
            category: (d.category as AudioCategory) || 'Islamic Lectures',
            audioUrl: String(d.audioUrl ?? ''),
            coverUrl: String(d.coverUrl ?? ''),
            speakerPhotoUrl: String(d.speakerPhotoUrl ?? ''),
            description: String(d.description ?? ''),
            allowDownload: Boolean(d.allowDownload ?? true),
            published: Boolean(d.published ?? true),
          };
        })
      );
      setReciters(
        rSnap.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            name: String(d.name ?? ''),
            arabicName: String(d.arabicName ?? ''),
            style: String(d.style ?? 'Murattal'),
            country: String(d.country ?? ''),
            initials: String(d.initials ?? 'UC'),
            photoUrl: String(d.photoUrl ?? ''),
            baseUrl: String(d.baseUrl ?? ''),
            verified: Boolean(d.verified ?? true),
          };
        })
      );
    } catch {
      // handled silently if empty
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAudioAdmin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  if (!isAdmin) return null;

  const handleFileUpload = (file: File | null) => {
    if (!file) return;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `audio-catalog/${Date.now()}_${safeName}`;
    const task = uploadBytesResumable(storageRef(storage, path), file, {
      contentType: file.type || 'audio/mpeg',
    });
    setUploading(0);
    task.on(
      'state_changed',
      (snap) => {
        const pct = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
        setUploading(pct);
      },
      () => {
        setUploading(null);
        showToast('Storage upload failed — paste a direct HTTPS audio URL instead.');
      },
      () => {
        void getDownloadURL(task.snapshot.ref)
          .then((url) => {
            setAudioUrl(url);
            setUploading(null);
            showToast('Audio file uploaded');
          })
          .catch(() => {
            setUploading(null);
            showToast('Unable to retrieve uploaded file URL');
          });
      }
    );
  };

  const handleCreateTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!audioUrl.startsWith('https://')) {
      showToast('Audio URL must start with https://');
      return;
    }
    const id = `trk_${Date.now()}`;
    try {
      await setDoc(doc(db, 'audioCatalog', id), {
        trackId: id,
        title: title.trim().slice(0, 180),
        arabicTitle: arabicTitle.trim().slice(0, 180),
        speaker: speaker.trim().slice(0, 140),
        country: country.trim().slice(0, 80) || 'International',
        category,
        audioUrl: audioUrl.trim().slice(0, 1000),
        coverUrl: coverUrl.trim().slice(0, 1000),
        description: description.trim().slice(0, 1000),
        allowDownload,
        published,
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setArabicTitle('');
      setSpeaker('');
      setAudioUrl('');
      setCoverUrl('');
      setDescription('');
      showToast('Audio track published to catalog');
      void loadAudioAdmin();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `audioCatalog/${id}`);
    }
  };

  const togglePublish = async (row: AdminAudioRow) => {
    try {
      await updateDoc(doc(db, 'audioCatalog', row.id), {
        published: !row.published,
        updatedAt: serverTimestamp(),
      });
      showToast(row.published ? 'Track unpublished' : 'Track published');
      void loadAudioAdmin();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `audioCatalog/${row.id}`);
    }
  };

  const deleteTrack = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'audioCatalog', id));
      showToast('Track deleted');
      void loadAudioAdmin();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `audioCatalog/${id}`);
    }
  };

  const handleCreateReciter = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `rec_${Date.now()}`;
    const initials = recName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('')
      .slice(0, 3) || 'UC';
    try {
      await setDoc(doc(db, 'audioReciters', id), {
        reciterId: id,
        name: recName.trim().slice(0, 140),
        arabicName: recArabic.trim().slice(0, 140),
        style: recStyle.trim().slice(0, 80) || 'Murattal',
        country: recCountry.trim().slice(0, 80) || 'International',
        initials,
        photoUrl: recPhotoUrl.trim().slice(0, 1000),
        baseUrl: recBaseUrl.trim().slice(0, 500),
        verified: true,
        updatedAt: serverTimestamp(),
      });
      setRecName('');
      setRecArabic('');
      setRecPhotoUrl('');
      setRecBaseUrl('');
      showToast('Reciter profile saved');
      void loadAudioAdmin();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `audioReciters/${id}`);
    }
  };

  const deleteReciter = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'audioReciters', id));
      showToast('Reciter profile deleted');
      void loadAudioAdmin();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `audioReciters/${id}`);
    }
  };

  return (
    <section className="uc-surface rounded-2xl p-6 space-y-6 border uc-border">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold inline-flex items-center gap-2">
          <Headphones className="w-5 h-5 uc-gold-text" /> Audio &amp; Reciters Management
        </h2>
        {loading && <Loader2 className="w-4 h-4 animate-spin uc-text-muted" />}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Publish / Upload Audio Track */}
        <form onSubmit={handleCreateTrack} className="space-y-3 uc-surface-alt rounded-2xl p-4 border uc-border">
          <h3 className="text-sm font-bold inline-flex items-center gap-1.5">
            <PlusCircle className="w-4 h-4 uc-gold-text" /> Add Audio Track
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Audio Title" className="px-3 py-2 text-xs rounded-xl uc-surface border uc-border" />
            <input value={arabicTitle} onChange={(e) => setArabicTitle(e.target.value)} placeholder="Arabic Title (optional)" dir="rtl" className="px-3 py-2 text-xs rounded-xl uc-surface border uc-border font-arabic" />
            <input required value={speaker} onChange={(e) => setSpeaker(e.target.value)} placeholder="Reciter / Speaker Name" className="px-3 py-2 text-xs rounded-xl uc-surface border uc-border" />
            <input required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Country" className="px-3 py-2 text-xs rounded-xl uc-surface border uc-border" />
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value as AudioCategory)} className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border">
            {AUDIO_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input required value={audioUrl} onChange={(e) => setAudioUrl(e.target.value)} placeholder="https://... direct MP3/audio URL" className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border" />
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed uc-border text-xs font-semibold cursor-pointer hover:opacity-80">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading !== null ? `Uploading ${uploading}%...` : 'Or upload audio file'}</span>
            <input type="file" accept="audio/*" className="hidden" onChange={(e) => handleFileUpload(e.target.files?.[0] ?? null)} />
          </label>
          <input value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} placeholder="Cover Artwork HTTPS URL (optional)" className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border" />
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Short description or lesson summary..." className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border" />
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={allowDownload} onChange={(e) => setAllowDownload(e.target.checked)} />
              Allow MP3 Download
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
              Publish Immediately
            </label>
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-bold cursor-pointer">
            Save Audio Track
          </button>
        </form>

        {/* Add Reciter Profile */}
        <form onSubmit={handleCreateReciter} className="space-y-3 uc-surface-alt rounded-2xl p-4 border uc-border">
          <h3 className="text-sm font-bold inline-flex items-center gap-1.5">
            <Mic2 className="w-4 h-4 uc-gold-text" /> Add Reciter Profile
          </h3>
          <input required value={recName} onChange={(e) => setRecName(e.target.value)} placeholder="Reciter Full Name" className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border" />
          <input value={recArabic} onChange={(e) => setRecArabic(e.target.value)} placeholder="Arabic Name" dir="rtl" className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border font-arabic" />
          <div className="grid grid-cols-2 gap-2">
            <input value={recStyle} onChange={(e) => setRecStyle(e.target.value)} placeholder="Style (e.g. Murattal)" className="px-3 py-2 text-xs rounded-xl uc-surface border uc-border" />
            <input required value={recCountry} onChange={(e) => setRecCountry(e.target.value)} placeholder="Country" className="px-3 py-2 text-xs rounded-xl uc-surface border uc-border" />
          </div>
          <input value={recPhotoUrl} onChange={(e) => setRecPhotoUrl(e.target.value)} placeholder="Reciter Photograph URL (HTTPS)" className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border" />
          <input value={recBaseUrl} onChange={(e) => setRecBaseUrl(e.target.value)} placeholder="Optional MP3 folder base URL (for 114 Surahs)" className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border" />
          <button type="submit" className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-bold cursor-pointer">
            Save Reciter Profile
          </button>

          {reciters.length > 0 && (
            <div className="pt-3 border-t uc-border space-y-1.5 max-h-40 overflow-y-auto">
              {reciters.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 text-xs py-1">
                  <span className="font-semibold truncate">{r.name} · {r.country}</span>
                  <button type="button" onClick={() => void deleteReciter(r.id)} className="text-rose-600 p-1 cursor-pointer" aria-label="Delete reciter">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>
      </div>

      {/* Published Audio Catalog List */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold">Managed Audio Tracks ({tracks.length})</h3>
        {tracks.length === 0 ? (
          <p className="text-xs uc-text-muted">No custom tracks published yet. Use the form above to add lectures, Nasheeds, Tafsir, or Khutbahs.</p>
        ) : (
          <div className="divide-y uc-border">
            {tracks.map((tr) => (
              <div key={tr.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{tr.title}</div>
                  <div className="text-xs uc-text-muted truncate">
                    {tr.speaker} · {tr.category} · {tr.published ? 'Published' : 'Draft'} · {tr.allowDownload ? 'Download On' : 'Stream Only'}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void togglePublish(tr)}
                    className="p-2 rounded-lg uc-surface-alt cursor-pointer"
                    title={tr.published ? 'Unpublish' : 'Publish'}
                  >
                    {tr.published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteTrack(tr.id)}
                    className="p-2 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
                    title="Delete track"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
