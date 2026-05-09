import { useState, useRef } from 'react';
import api from '../api/axios';
import axios from 'axios';
import { Video, Monitor, Camera, Layers, Square, Upload, Check, X, Loader2 } from 'lucide-react';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fmtSec = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function getSupportedMimeType() {
  const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
  return types.find(t => MediaRecorder.isTypeSupported(t)) || '';
}

function compositeStreams(screenStream, webcamStream) {
  const canvas = document.createElement('canvas');
  canvas.width = 1280; canvas.height = 720;
  const ctx = canvas.getContext('2d');
  const sv = Object.assign(document.createElement('video'), { srcObject: screenStream, autoplay: true, muted: true });
  const wv = Object.assign(document.createElement('video'), { srcObject: webcamStream, autoplay: true, muted: true });
  function draw() { ctx.drawImage(sv, 0, 0, 1280, 720); ctx.drawImage(wv, 1280 - 260 - 12, 720 - 195 - 12, 260, 195); requestAnimationFrame(draw); }
  sv.onplay = draw;
  const out = canvas.captureStream(30);
  screenStream.getAudioTracks().forEach(t => out.addTrack(t));
  return out;
}

export default function Recorder({ workspaceId, channelId, onSuccess, onClose }) {
  const [phase, setPhase] = useState('idle'); // idle|countdown|recording|preview|uploading|done
  const [countdown, setCountdown] = useState(3);
  const [duration, setDuration] = useState(0);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const blobRef = useRef(null);
  const timerRef = useRef(null);

  const startRecording = async (mode) => {
    setError('');
    try {
      let stream;
      if (mode === 'screen') {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
      } else if (mode === 'webcam') {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } else {
        const screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
        const cam = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 }, audio: false });
        stream = compositeStreams(screen, cam);
      }

      setPhase('countdown');
      for (let i = 3; i > 0; i--) { setCountdown(i); await sleep(1000); }

      setPhase('recording');
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream, { mimeType: getSupportedMimeType() });
      recorder.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        blobRef.current = blob;
        setPreviewUrl(URL.createObjectURL(blob));
        setPhase('preview');
      };
      recorder.start(1000);
      recorderRef.current = recorder;
      timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
    } catch (err) {
      setError(err.message.includes('Permission') ? 'Screen/camera permission denied.' : err.message);
      setPhase('idle');
    }
  };

  const stopRecording = () => {
    clearInterval(timerRef.current);
    recorderRef.current?.stop();
    recorderRef.current?.stream.getTracks().forEach(t => t.stop());
  };

  const discard = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null); setDuration(0); setProgress(0); setPhase('idle');
  };

  const upload = async () => {
    setPhase('uploading');
    const ext = blobRef.current.type.includes('webm') ? 'webm' : 'mp4';
    const file = new File([blobRef.current], `recording.${ext}`, { type: blobRef.current.type });

    try {
      const { data: sig } = await api.post('/videos/upload-signature', { workspaceId });
      const form = new FormData();
      form.append('file', file);
      form.append('api_key', sig.apiKey);
      form.append('timestamp', sig.timestamp);
      form.append('signature', sig.signature);
      form.append('folder', sig.folder);
      form.append('resource_type', 'video');

      const cloudRes = await axios.post(
        `https://api.cloudinary.com/v1_1/${sig.cloudName}/video/upload`,
        form,
        { onUploadProgress: e => setProgress(Math.round(e.loaded * 100 / e.total)) }
      );

      const { data: video } = await api.post('/videos/confirm', {
        cloudinaryPublicId: cloudRes.data.public_id,
        cloudinaryUrl: cloudRes.data.secure_url,
        duration: cloudRes.data.duration,
        workspaceId,
        channelId: channelId || null,
        title: `Recording ${new Date().toLocaleString()}`,
      });

      setPhase('done');
      setTimeout(() => { onSuccess?.(video); onClose?.(); }, 1500);
    } catch (err) {
      setError(err.message); setPhase('preview');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="glass rounded-2xl w-full max-w-lg shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-red-500/20 rounded-lg flex items-center justify-center">
              <Video className="w-4 h-4 text-red-400" />
            </div>
            <h2 className="font-semibold text-white">Record Video</h2>
          </div>
          {phase === 'idle' && (
            <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/5">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="p-6">
          {phase === 'idle' && (
            <div className="space-y-4">
              <p className="text-gray-400 text-sm text-center">Choose recording mode</p>
              {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { mode: 'screen', icon: Monitor, label: 'Screen', color: 'text-blue-400' },
                  { mode: 'webcam', icon: Camera, label: 'Webcam', color: 'text-green-400' },
                  { mode: 'both', icon: Layers, label: 'Screen + Cam', color: 'text-primary-400' },
                ].map(({ mode, icon: Icon, label, color }) => (
                  <button key={mode} onClick={() => startRecording(mode)}
                    className="flex flex-col items-center gap-2 p-4 rounded-xl bg-surface-800/60 hover:bg-surface-700/60 border border-white/8 hover:border-primary-500/30 transition-all duration-200">
                    <Icon className={`w-6 h-6 ${color}`} />
                    <span className="text-xs text-gray-400 font-medium">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {phase === 'countdown' && (
            <div className="flex flex-col items-center justify-center py-8 gap-3">
              <p className="text-gray-400 text-sm">Starting in...</p>
              <div className="text-7xl font-bold text-primary-400 animate-pulse">{countdown}</div>
            </div>
          )}

          {phase === 'recording' && (
            <div className="flex flex-col items-center gap-5 py-4">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
                <span className="text-2xl font-mono font-bold text-white">{fmtSec(duration)}</span>
              </div>
              <p className="text-gray-500 text-sm">Recording in progress...</p>
              <button onClick={stopRecording}
                className="flex items-center gap-2 px-5 py-2.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 rounded-xl transition-all duration-200">
                <Square className="w-4 h-4" fill="currentColor" />Stop Recording
              </button>
            </div>
          )}

          {phase === 'preview' && (
            <div className="space-y-4">
              <video src={previewUrl} controls className="w-full rounded-xl bg-black max-h-56 object-contain" />
              {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}
              <div className="flex gap-3">
                <button onClick={upload} className="btn-primary flex-1 flex items-center justify-center gap-2">
                  <Upload className="w-4 h-4" />Upload
                </button>
                <button onClick={discard} className="btn-secondary flex items-center gap-2 px-4">
                  <X className="w-4 h-4" />Discard
                </button>
              </div>
            </div>
          )}

          {phase === 'uploading' && (
            <div className="space-y-4 py-4">
              <div className="flex items-center justify-center gap-3">
                <Loader2 className="w-5 h-5 text-primary-400 animate-spin" />
                <span className="text-gray-300 text-sm">Uploading {progress}%...</span>
              </div>
              <div className="w-full h-2 bg-surface-800 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-primary-600 to-primary-400 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          {phase === 'done' && (
            <div className="flex flex-col items-center gap-3 py-6">
              <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center">
                <Check className="w-6 h-6 text-green-400" />
              </div>
              <p className="text-white font-medium">Recording uploaded!</p>
              <p className="text-gray-500 text-sm">AI processing starting...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
