import {
  QUALITY_DIMENSIONS,
  type FbStudioOverlays,
  type FbStudioScene,
  type VideoOrientation,
  type VideoQuality,
} from './fbLiveTypes';

// ============================================================
// UMMAH CONNECT – LIVE STUDIO CANVAS + AUDIO COMPOSITOR ENGINE
// ============================================================
// Combines live camera/screen video, scenes, text/image overlays,
// watermark, lower third, countdown, mic gain & background music
// into a single broadcast-ready MediaStream for both preview,
// real-time RTMPS server upload, and local WebM recording.

export class FbLiveStudioEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;

  private cameraStream: MediaStream | null = null;
  private screenStream: MediaStream | null = null;
  private cameraVideo: HTMLVideoElement;
  private screenVideo: HTMLVideoElement;
  private overlayImg: HTMLImageElement | null = null;
  private loadedOverlayUrl: string | null = null;

  private audioCtx: AudioContext | null = null;
  private mixedAudioDest: MediaStreamAudioDestinationNode | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micGain: GainNode | null = null;
  private musicEl: HTMLAudioElement | null = null;
  private musicSource: MediaElementAudioSourceNode | null = null;
  private musicGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserBuf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));
  private keepAliveOsc: OscillatorNode | null = null;
  private bgPumpTimer: number | null = null;
  private bgWorker: Worker | null = null;
  private pipVideo: HTMLVideoElement | null = null;
  private pipStream: MediaStream | null = null;
  private onPipChangeFn: ((active: boolean) => void) | null = null;

  private liveRecorder: MediaRecorder | null = null;
  private localRecorder: MediaRecorder | null = null;
  private localChunks: Blob[] = [];
  private uploadQueue: Blob[] = [];
  private isUploading = false;
  private activeSessionId: string | null = null;
  private getTokenFn: (() => Promise<string>) | null = null;
  private onChunkStatsFn: ((stats: { bitrateKbps: number; bytesSent: number; error?: string; reconnects?: number }) => void) | null = null;
  private totalBytesSent = 0;
  private reconnectCount = 0;

  private orientation: VideoOrientation = 'landscape';
  private quality: VideoQuality = '720p';
  private facingMode: 'user' | 'environment' = 'user';
  private videoDeviceId: string | undefined;
  private audioDeviceId: string | undefined;
  private videoPaused = false;
  private micMuted = false;
  private micVolume = 1.0;
  private musicVolume = 0.3;
  private countdownValue: number | null = null;
  private torchOn = false;

  private scene: FbStudioScene;
  private overlays: FbStudioOverlays;
  private isLive = false;

  constructor(canvas: HTMLCanvasElement, initialScene: FbStudioScene, initialOverlays: FbStudioOverlays) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    this.ctx = ctx;
    this.scene = initialScene;
    this.overlays = initialOverlays;

    this.cameraVideo = document.createElement('video');
    this.cameraVideo.playsInline = true;
    this.cameraVideo.muted = true;
    this.cameraVideo.autoplay = true;

    this.screenVideo = document.createElement('video');
    this.screenVideo.playsInline = true;
    this.screenVideo.muted = true;
    this.screenVideo.autoplay = true;

    this.applyCanvasResolution();
    this.startRenderLoop();
  }

  private applyCanvasResolution() {
    const dims = QUALITY_DIMENSIONS[this.quality];
    if (this.orientation === 'portrait') {
      this.canvas.width = dims.h;
      this.canvas.height = dims.w;
    } else {
      this.canvas.width = dims.w;
      this.canvas.height = dims.h;
    }
  }

  public setOrientation(orientation: VideoOrientation) {
    this.orientation = orientation;
    this.applyCanvasResolution();
  }

  public setQuality(quality: VideoQuality) {
    this.quality = quality;
    this.applyCanvasResolution();
  }

  public setScene(scene: FbStudioScene) {
    this.scene = scene;
  }

  public setOverlays(overlays: FbStudioOverlays) {
    this.overlays = overlays;
    if (overlays.imageOverlayUrl && overlays.imageOverlayUrl !== this.loadedOverlayUrl) {
      this.loadedOverlayUrl = overlays.imageOverlayUrl;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.overlayImg = img;
      };
      img.onerror = () => {
        this.overlayImg = null;
      };
      img.src = overlays.imageOverlayUrl;
    } else if (!overlays.imageOverlayUrl) {
      this.overlayImg = null;
      this.loadedOverlayUrl = null;
    }
  }

  public setCountdown(val: number | null) {
    this.countdownValue = val;
  }

  public setVideoPaused(paused: boolean) {
    this.videoPaused = paused;
  }

  public setLiveFlag(live: boolean) {
    this.isLive = live;
  }

  public isPiPSupported(): boolean {
    return (
      typeof document !== 'undefined' &&
      'pictureInPictureEnabled' in document &&
      Boolean(document.pictureInPictureEnabled) &&
      typeof HTMLVideoElement !== 'undefined' &&
      'requestPictureInPicture' in HTMLVideoElement.prototype
    );
  }

  public isPiPActive(): boolean {
    return typeof document !== 'undefined' && Boolean(this.pipVideo && document.pictureInPictureElement === this.pipVideo);
  }

  public setOnPiPChange(cb: ((active: boolean) => void) | null) {
    this.onPipChangeFn = cb;
  }

  public async togglePictureInPicture(): Promise<{ ok: boolean; active: boolean; error?: string }> {
    if (!this.isPiPSupported()) {
      return {
        ok: false,
        active: false,
        error: 'Floating Picture-in-Picture is not supported in this browser. Try Chrome or Edge, or use split-screen mode.',
      };
    }

    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        this.onPipChangeFn?.(false);
        return { ok: true, active: false };
      }

      if (!this.pipVideo) {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.autoplay = true;
        video.width = 320;
        video.height = 180;
        video.style.position = 'fixed';
        video.style.width = '1px';
        video.style.height = '1px';
        video.style.opacity = '0';
        video.style.pointerEvents = 'none';
        video.style.bottom = '0';
        video.style.right = '0';
        video.addEventListener('enterpictureinpicture', () => this.onPipChangeFn?.(true));
        video.addEventListener('leavepictureinpicture', () => this.onPipChangeFn?.(false));
        document.body.appendChild(video);
        this.pipVideo = video;
      }

      if (!this.pipStream || !this.pipStream.active) {
        this.pipStream = this.canvas.captureStream(30);
      }
      this.pipVideo.srcObject = this.pipStream;
      this.renderFrame();
      await this.pipVideo.play();
      await this.pipVideo.requestPictureInPicture();
      this.startBackgroundTicker();
      this.onPipChangeFn?.(true);
      return { ok: true, active: true };
    } catch (err) {
      return {
        ok: false,
        active: false,
        error: err instanceof Error ? err.message : 'Could not open floating Picture-in-Picture window.',
      };
    }
  }

  private startBackgroundTicker() {
    if (this.bgWorker) return;
    try {
      const code = 'let t=null;onmessage=e=>{if(e.data==="start"){if(t)clearInterval(t);t=setInterval(()=>postMessage(1),50);}else if(e.data==="stop"){if(t)clearInterval(t);t=null;}};';
      const blobUrl = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
      const worker = new Worker(blobUrl);
      URL.revokeObjectURL(blobUrl);
      worker.onmessage = () => {
        if (document.hidden && (this.isLive || this.isPiPActive())) {
          this.renderFrame();
        }
      };
      worker.postMessage('start');
      this.bgWorker = worker;
    } catch {
      if (this.bgPumpTimer !== null) window.clearInterval(this.bgPumpTimer);
      this.bgPumpTimer = window.setInterval(() => {
        if (document.hidden && (this.isLive || this.isPiPActive())) {
          this.renderFrame();
        }
      }, 100);
    }
  }

  private stopBackgroundTicker() {
    if (this.bgWorker) {
      try {
        this.bgWorker.postMessage('stop');
        this.bgWorker.terminate();
      } catch {
        // ignore
      }
      this.bgWorker = null;
    }
    if (this.bgPumpTimer !== null) {
      window.clearInterval(this.bgPumpTimer);
      this.bgPumpTimer = null;
    }
  }

  private ensureAudioGraph() {
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      this.mixedAudioDest = this.audioCtx.createMediaStreamDestination();
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyserBuf = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.analyser.connect(this.mixedAudioDest);

      // Keep a silent audio carrier flowing so MediaRecorder always emits an audio track
      // (Facebook Live RTMPS expects both H.264 video and AAC audio streams).
      const silentGain = this.audioCtx.createGain();
      silentGain.gain.value = 0;
      const osc = this.audioCtx.createOscillator();
      osc.frequency.value = 440;
      osc.connect(silentGain);
      silentGain.connect(this.mixedAudioDest);
      osc.start();
      this.keepAliveOsc = osc;
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  }

  public async startCamera(opts?: {
    facingMode?: 'user' | 'environment';
    deviceId?: string;
    audioDeviceId?: string;
  }): Promise<{ torchSupported: boolean; error?: string }> {
    if (opts?.facingMode) this.facingMode = opts.facingMode;
    if (opts?.deviceId !== undefined) this.videoDeviceId = opts.deviceId;
    if (opts?.audioDeviceId !== undefined) this.audioDeviceId = opts.audioDeviceId;

    this.stopCameraTracks();
    const dims = QUALITY_DIMENSIONS[this.quality];
    const targetW = this.orientation === 'portrait' ? dims.h : dims.w;
    const targetH = this.orientation === 'portrait' ? dims.w : dims.h;

    const videoConstraint: MediaTrackConstraints = this.videoDeviceId
      ? { deviceId: { exact: this.videoDeviceId }, width: { ideal: targetW }, height: { ideal: targetH } }
      : { facingMode: { ideal: this.facingMode }, width: { ideal: targetW }, height: { ideal: targetH } };

    const audioConstraint: MediaTrackConstraints | boolean = this.audioDeviceId
      ? { deviceId: { exact: this.audioDeviceId }, echoCancellation: true, noiseSuppression: true, autoGainControl: false }
      : { echoCancellation: true, noiseSuppression: true, autoGainControl: false };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: audioConstraint,
      });
      this.cameraStream = stream;
      this.cameraVideo.srcObject = stream;
      await this.cameraVideo.play().catch(() => {});

      this.ensureAudioGraph();
      this.connectMicFromStream(stream);

      const vt = stream.getVideoTracks()[0];
      const caps = vt && typeof vt.getCapabilities === 'function' ? (vt.getCapabilities() as { torch?: boolean }) : {};
      return { torchSupported: Boolean(caps.torch) };
    } catch (err) {
      return {
        torchSupported: false,
        error: err instanceof Error ? err.message : 'Camera or microphone permission was denied.',
      };
    }
  }

  private connectMicFromStream(stream: MediaStream) {
    if (!this.audioCtx || !this.analyser) return;
    if (this.micSource) {
      try {
        this.micSource.disconnect();
      } catch {
        // ignore
      }
      this.micSource = null;
    }
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return;

    this.micSource = this.audioCtx.createMediaStreamSource(new MediaStream([audioTracks[0]]));
    this.micGain = this.audioCtx.createGain();
    this.micGain.gain.value = this.micMuted ? 0 : this.micVolume;
    this.micSource.connect(this.micGain);
    this.micGain.connect(this.analyser);
  }

  public setMicMuted(muted: boolean) {
    this.micMuted = muted;
    if (this.micGain && this.audioCtx) {
      this.micGain.gain.setTargetAtTime(muted ? 0 : this.micVolume, this.audioCtx.currentTime, 0.03);
    }
    if (this.cameraStream) {
      this.cameraStream.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
    }
  }

  public setMicVolume(vol: number) {
    this.micVolume = Math.max(0, Math.min(2, vol));
    if (this.micGain && !this.micMuted && this.audioCtx) {
      this.micGain.gain.setTargetAtTime(this.micVolume, this.audioCtx.currentTime, 0.03);
    }
  }

  public async loadBackgroundMusic(file: File | null) {
    this.ensureAudioGraph();
    if (this.musicEl) {
      this.musicEl.pause();
      this.musicEl.src = '';
    }
    if (!file) return;
    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    audio.loop = true;
    audio.crossOrigin = 'anonymous';
    this.musicEl = audio;
    if (this.audioCtx && this.analyser) {
      this.musicSource = this.audioCtx.createMediaElementSource(audio);
      this.musicGain = this.audioCtx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicSource.connect(this.musicGain);
      this.musicGain.connect(this.analyser);
      // Also route gently to local speakers so presenter can monitor
      this.musicGain.connect(this.audioCtx.destination);
    }
  }

  public async toggleMusicPlay(play: boolean) {
    if (!this.musicEl) return;
    this.ensureAudioGraph();
    if (play) {
      await this.musicEl.play().catch(() => {});
    } else {
      this.musicEl.pause();
    }
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.audioCtx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.audioCtx.currentTime, 0.03);
    }
  }

  public setSpeakerMuted(muted: boolean) {
    if (this.musicEl) {
      this.musicEl.muted = muted;
    }
  }

  public async setTorch(on: boolean): Promise<boolean> {
    const vt = this.cameraStream?.getVideoTracks()[0];
    if (!vt || typeof vt.applyConstraints !== 'function') return false;
    try {
      await vt.applyConstraints({
        advanced: [{ torch: on } as MediaTrackConstraintSet],
      });
      this.torchOn = on;
      return true;
    } catch {
      return false;
    }
  }

  public getTorchState(): boolean {
    return this.torchOn;
  }

  public async startScreenShare(): Promise<{ ok: boolean; error?: string }> {
    try {
      this.stopScreenShare();
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30 } },
        audio: false,
      });
      this.screenStream = stream;
      this.screenVideo.srcObject = stream;
      await this.screenVideo.play().catch(() => {});
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        this.stopScreenShare();
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Screen sharing cancelled or not supported.' };
    }
  }

  public stopScreenShare() {
    if (this.screenStream) {
      this.screenStream.getTracks().forEach((t) => t.stop());
      this.screenStream = null;
      this.screenVideo.srcObject = null;
    }
  }

  public isScreenSharing(): boolean {
    return Boolean(this.screenStream && this.screenStream.active);
  }

  public getAudioLevel(): number {
    if (!this.analyser || this.micMuted) return 0;
    this.analyser.getByteTimeDomainData(this.analyserBuf);
    let sum = 0;
    for (let i = 0; i < this.analyserBuf.length; i += 1) {
      const v = (this.analyserBuf[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / this.analyserBuf.length);
    return Math.min(1, rms * 3.5);
  }

  private pickSupportedMimeType(): string {
    const candidates = [
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9,opus',
      'video/webm',
      'video/mp4',
    ];
    for (const mime of candidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    }
    return '';
  }

  private buildCompositeStream(): MediaStream {
    this.ensureAudioGraph();
    const videoStream = this.canvas.captureStream(30);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    if (this.mixedAudioDest) {
      tracks.push(...this.mixedAudioDest.stream.getAudioTracks());
    }
    return new MediaStream(tracks);
  }

  public startEncoding(opts: {
    sessionId: string;
    recordLocally: boolean;
    getToken: () => Promise<string>;
    onStats: (stats: { bitrateKbps: number; bytesSent: number; error?: string; reconnects?: number }) => void;
  }): { ok: boolean; mimeType: string; error?: string } {
    this.activeSessionId = opts.sessionId;
    this.getTokenFn = opts.getToken;
    this.onChunkStatsFn = opts.onStats;
    this.totalBytesSent = 0;
    this.reconnectCount = 0;
    this.uploadQueue = [];
    this.localChunks = [];

    const stream = this.buildCompositeStream();
    const mimeType = this.pickSupportedMimeType();
    const targetBitrate = QUALITY_DIMENSIONS[this.quality].bitrate;

    try {
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: targetBitrate,
        audioBitsPerSecond: 128_000,
      });

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.uploadQueue.push(ev.data);
          this.drainUploadQueue();
          if (opts.recordLocally) {
            this.localChunks.push(ev.data);
          }
        }
      };

      recorder.onerror = () => {
        this.onChunkStatsFn?.({
          bitrateKbps: 0,
          bytesSent: this.totalBytesSent,
          error: 'Browser video encoder encountered an error. Check camera/mic permissions and retry.',
          reconnects: this.reconnectCount,
        });
      };

      recorder.start(1000);
      this.liveRecorder = recorder;
      this.isLive = true;
      this.startBackgroundTicker();

      return { ok: true, mimeType: mimeType || 'video/webm' };
    } catch (err) {
      return {
        ok: false,
        mimeType: 'video/webm',
        error: err instanceof Error ? err.message : 'Unable to start browser video encoder.',
      };
    }
  }

  private async drainUploadQueue() {
    if (this.isUploading || !this.activeSessionId || !this.getTokenFn) return;
    this.isUploading = true;

    while (this.uploadQueue.length > 0 && this.activeSessionId) {
      const blob = this.uploadQueue.shift()!;
      try {
        const token = await this.getTokenFn();
        const resp = await fetch(`/api/fb-live/stream/${this.activeSessionId}/chunk`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/octet-stream',
          },
          body: blob,
        });
        if (!resp.ok) {
          const data = (await resp.json().catch(() => ({}))) as { error?: string };
          this.reconnectCount += 1;
          this.onChunkStatsFn?.({
            bitrateKbps: 0,
            bytesSent: this.totalBytesSent,
            error: data.error || `Upload status ${resp.status}`,
            reconnects: this.reconnectCount,
          });
          if (resp.status === 404 || resp.status === 502) {
            break;
          }
        } else {
          const data = (await resp.json()) as { bitrateKbps?: number };
          this.totalBytesSent += blob.size;
          this.onChunkStatsFn?.({
            bitrateKbps: data.bitrateKbps || Math.round((blob.size * 8) / 1000),
            bytesSent: this.totalBytesSent,
            reconnects: this.reconnectCount,
          });
        }
      } catch (err) {
        this.reconnectCount += 1;
        this.onChunkStatsFn?.({
          bitrateKbps: 0,
          bytesSent: this.totalBytesSent,
          error: err instanceof Error ? err.message : 'Network interruption',
          reconnects: this.reconnectCount,
        });
      }
    }

    this.isUploading = false;
  }

  public async stopEncoding(): Promise<{ blob: Blob | null; mimeType: string; bytesSent: number; reconnectCount: number }> {
    this.isLive = false;
    if (!this.isPiPActive()) {
      this.stopBackgroundTicker();
    }
    const rec = this.liveRecorder;
    const mimeType = rec?.mimeType || 'video/webm';
    this.liveRecorder = null;

    if (rec && rec.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        rec.addEventListener('stop', () => resolve(), { once: true });
        try {
          rec.stop();
        } catch {
          resolve();
        }
      });
    }

    if (this.localRecorder && this.localRecorder.state !== 'inactive') {
      try {
        this.localRecorder.stop();
      } catch {
        // ignore
      }
    }
    this.localRecorder = null;
    this.activeSessionId = null;

    const blob = this.localChunks.length > 0 ? new Blob(this.localChunks, { type: mimeType }) : null;
    const out = {
      blob,
      mimeType,
      bytesSent: this.totalBytesSent,
      reconnectCount: this.reconnectCount,
    };
    this.localChunks = [];
    return out;
  }

  private startRenderLoop() {
    const draw = () => {
      this.renderFrame();
      this.rafId = requestAnimationFrame(draw);
    };
    this.rafId = requestAnimationFrame(draw);
  }

  private drawCover(video: HTMLVideoElement, w: number, h: number, mirror: boolean) {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return;
    const scale = Math.max(w / vw, h / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;

    this.ctx.save();
    if (mirror) {
      this.ctx.translate(w, 0);
      this.ctx.scale(-1, 1);
    }
    this.ctx.drawImage(video, dx, dy, dw, dh);
    this.ctx.restore();
  }

  private drawContain(video: HTMLVideoElement, w: number, h: number) {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return;
    const scale = Math.min(w / vw, h / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    this.ctx.drawImage(video, dx, dy, dw, dh);
  }

  private renderFrame() {
    const { ctx } = this;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // 1. Background
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, this.scene.bgColor || '#043D20');
    grad.addColorStop(1, '#021F11');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 2. Scene Video Source
    if (!this.videoPaused) {
      if (this.scene.mode === 'screen' && this.screenStream && this.screenVideo.readyState >= 2) {
        this.drawContain(this.screenVideo, w, h);
        // Picture-in-picture camera bubble in corner if camera active
        if (this.cameraStream && this.cameraVideo.readyState >= 2) {
          const pipW = Math.round(w * 0.22);
          const pipH = Math.round(pipW * 0.75);
          const px = w - pipW - 24;
          const py = h - pipH - 24;
          ctx.save();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 4;
          ctx.strokeRect(px - 2, py - 2, pipW + 4, pipH + 4);
          ctx.beginPath();
          ctx.rect(px, py, pipW, pipH);
          ctx.clip();
          ctx.drawImage(this.cameraVideo, px, py, pipW, pipH);
          ctx.restore();
        }
      } else if (this.scene.mode === 'camera' && this.cameraStream && this.cameraVideo.readyState >= 2) {
        this.drawCover(this.cameraVideo, w, h, this.facingMode === 'user');
      } else {
        // Graphic Scene (Starting Soon / Break / No camera yet)
        ctx.strokeStyle = 'rgba(250,204,21,0.14)';
        ctx.lineWidth = 2;
        ctx.strokeRect(28, 28, w - 56, h - 56);

        ctx.fillStyle = '#FACC15';
        ctx.textAlign = 'center';
        ctx.font = `700 ${Math.round(Math.min(w, h) * 0.032)}px system-ui, sans-serif`;
        ctx.fillText('UMMAH CONNECT LIVE STUDIO', w / 2, h * 0.42);

        if (this.scene.headline) {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `800 ${Math.round(Math.min(w, h) * 0.056)}px system-ui, sans-serif`;
          ctx.fillText(this.scene.headline, w / 2, h * 0.52, w - 120);
        }
      }
    } else {
      ctx.fillStyle = 'rgba(4,61,32,0.88)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FACC15';
      ctx.textAlign = 'center';
      ctx.font = `800 ${Math.round(Math.min(w, h) * 0.06)}px system-ui, sans-serif`;
      ctx.fillText('VIDEO PAUSED', w / 2, h / 2);
    }

    // 3. Watermark (Top Left)
    if (this.overlays.showWatermark && this.scene.showWatermark && this.overlays.watermarkText) {
      const pad = Math.round(w * 0.025);
      const fs = Math.max(14, Math.round(Math.min(w, h) * 0.025));
      ctx.font = `700 ${fs}px system-ui, sans-serif`;
      const tw = ctx.measureText(this.overlays.watermarkText).width;
      ctx.fillStyle = 'rgba(4,61,32,0.75)';
      ctx.fillRect(pad, pad, tw + 24, fs + 16);
      ctx.fillStyle = '#FACC15';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.overlays.watermarkText, pad + 12, pad + (fs + 16) / 2);
    }

    // 4. Image Overlay / Logo (Top Right)
    if (this.overlayImg && this.scene.showImageOverlay) {
      const targetW = Math.round(w * this.overlays.imageOverlaySize);
      const ratio = this.overlayImg.naturalHeight / Math.max(1, this.overlayImg.naturalWidth);
      const targetH = Math.round(targetW * ratio);
      const pad = Math.round(w * 0.025);
      ctx.drawImage(this.overlayImg, w - targetW - pad, pad, targetW, targetH);
    }

    // 5. LIVE Badge on canvas while broadcasting
    if (this.isLive) {
      const fs = Math.max(13, Math.round(Math.min(w, h) * 0.024));
      const pad = Math.round(w * 0.025);
      const bx = this.overlays.showWatermark ? pad : pad;
      const by = this.overlays.showWatermark ? pad + fs + 28 : pad;
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(bx, by, fs * 4.2, fs + 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${fs}px system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('● LIVE', bx + 10, by + (fs + 14) / 2);
    }

    // 6. Custom Text Overlay Banner
    if (this.scene.showTextOverlay && this.overlays.textOverlay.trim()) {
      const fs = Math.max(18, Math.round(Math.min(w, h) * 0.036));
      ctx.font = `700 ${fs}px system-ui, sans-serif`;
      const y =
        this.overlays.textOverlayPosition === 'top'
          ? h * 0.14
          : this.overlays.textOverlayPosition === 'bottom'
            ? h * 0.72
            : h * 0.5;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, y - fs * 0.9, w, fs * 1.8);
      ctx.fillStyle = this.overlays.textOverlayColor || '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.overlays.textOverlay.trim(), w / 2, y, w - 64);
    }

    // 7. Emerald & Gold Lower Third
    if (this.overlays.showLowerThird && this.scene.showLowerThird && (this.overlays.lowerThirdPresenter || this.overlays.lowerThirdTitle)) {
      const padX = Math.round(w * 0.03);
      const barH = Math.max(58, Math.round(h * 0.11));
      const barY = h - barH - Math.round(h * 0.045);
      const barW = Math.min(w - padX * 2, Math.round(w * 0.68));

      // Emerald backing + Gold left accent stripe
      ctx.fillStyle = 'rgba(4, 61, 32, 0.92)';
      ctx.fillRect(padX, barY, barW, barH);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(padX, barY, 8, barH);

      const titleFs = Math.max(15, Math.round(barH * 0.34));
      const subFs = Math.max(12, Math.round(barH * 0.24));
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${titleFs}px system-ui, sans-serif`;
      ctx.fillText(
        this.overlays.lowerThirdTitle || this.overlays.lowerThirdPresenter,
        padX + 20,
        barY + Math.round(barH * 0.16),
        barW - 32,
      );

      ctx.fillStyle = '#FDE047';
      ctx.font = `600 ${subFs}px system-ui, sans-serif`;
      const metaLine = [this.overlays.lowerThirdPresenter, this.overlays.lowerThirdOrg].filter(Boolean).join(' • ');
      if (metaLine) {
        ctx.fillText(metaLine, padX + 20, barY + Math.round(barH * 0.56), barW - 32);
      }
    }

    // 8. Pre-Broadcast Countdown Overlay
    if (this.countdownValue !== null && this.countdownValue > 0) {
      ctx.fillStyle = 'rgba(2, 31, 17, 0.72)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FACC15';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(Math.min(w, h) * 0.28)}px system-ui, sans-serif`;
      ctx.fillText(String(this.countdownValue), w / 2, h / 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.round(Math.min(w, h) * 0.04)}px system-ui, sans-serif`;
      ctx.fillText('GOING LIVE IN…', w / 2, h * 0.28);
    }
  }

  private stopCameraTracks() {
    if (this.cameraStream) {
      this.cameraStream.getTracks().forEach((t) => t.stop());
      this.cameraStream = null;
      this.cameraVideo.srcObject = null;
    }
  }

  public dispose() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.stopEncoding().catch(() => {});
    this.stopCameraTracks();
    this.stopScreenShare();
    if (this.musicEl) {
      this.musicEl.pause();
      this.musicEl.src = '';
    }
    this.stopBackgroundTicker();
    if (this.pipVideo) {
      try {
        if (document.pictureInPictureElement === this.pipVideo) {
          document.exitPictureInPicture().catch(() => {});
        }
      } catch {
        // ignore
      }
      this.pipVideo.srcObject = null;
      this.pipVideo.remove();
      this.pipVideo = null;
    }
    if (this.pipStream) {
      this.pipStream.getTracks().forEach((t) => t.stop());
      this.pipStream = null;
    }
    if (this.keepAliveOsc) {
      try {
        this.keepAliveOsc.stop();
      } catch {
        // ignore
      }
      this.keepAliveOsc = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
