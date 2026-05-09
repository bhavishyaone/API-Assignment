import { useState, useRef } from 'react';
import api from '../api/axios';
import axios from 'axios';
import { Upload, X, CheckCircle, Loader2, Film } from 'lucide-react';

const ALLOWED_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const MAX_SIZE_MB = 500;

export default function VideoUpload({ workspaceId, channelId, onSuccess, onClose }) {
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('idle'); // idle | uploading | confirming | done | error
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const inputRef = useRef();

  const validateFile = (f) => {
    if (!ALLOWED_TYPES.includes(f.type)) {
      setError('Only MP4, WebM, and MOV files are supported.');
      return false;
    }
    if (f.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`File must be under ${MAX_SIZE_MB}MB.`);
      return false;
    }
    return true;
  };

  const handleFile = (f) => {
    if (!validateFile(f)) return;
    setFile(f);
    setError('');
    setTitle(f.name.replace(/\.[^.]+$/, ''));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const handleUpload = async () => {
    if (!file) return;
    setStatus('uploading');
    setError('');

    try {
      // 1. Get Cloudinary signature from server
      const { data: sigData } = await api.post('/videos/upload-signature', { workspaceId });

      // 2. Upload directly to Cloudinary (browser → Cloudinary)
      const formData = new FormData();
      formData.append('file', file);
      formData.append('api_key', sigData.apiKey);
      formData.append('timestamp', sigData.timestamp);
      formData.append('signature', sigData.signature);
      formData.append('folder', sigData.folder);
      formData.append('resource_type', 'video');

      const cloudRes = await axios.post(
        `https://api.cloudinary.com/v1_1/${sigData.cloudName}/video/upload`,
        formData,
        {
          onUploadProgress: (e) => {
            setProgress(Math.round((e.loaded * 100) / e.total));
          },
        }
      );

      // 3. Confirm with server — create Video record
      setStatus('confirming');
      const { data: video } = await api.post('/videos/confirm', {
        cloudinaryPublicId: cloudRes.data.public_id,
        cloudinaryUrl: cloudRes.data.secure_url,
        thumbnailUrl: cloudRes.data.secure_url.replace('/upload/', '/upload/so_auto,w_640,h_360,c_fill,f_jpg/').replace(/\.[^.]+$/, '.jpg'),
        duration: cloudRes.data.duration || null,
        workspaceId,
        channelId: channelId || null,
        title: title || file.name,
      });

      setStatus('done');
      setTimeout(() => {
        onSuccess?.(video);
        onClose?.();
      }, 1200);

    } catch (err) {
      console.error('Upload error:', err);
      setError(err.response?.data?.error || 'Upload failed. Please try again.');
      setStatus('error');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="glass rounded-2xl w-full max-w-lg shadow-2xl animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary-600/30 rounded-lg flex items-center justify-center">
              <Upload className="w-4 h-4 text-primary-400" />
            </div>
            <h2 className="font-semibold text-white">Upload Video</h2>
          </div>
          <button id="upload-close" onClick={onClose} className="text-gray-500 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/5">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Drop zone */}
          {!file ? (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-200
                ${dragging ? 'border-primary-500 bg-primary-500/10' : 'border-white/10 hover:border-primary-500/50 hover:bg-white/5'}`}
            >
              <Film className={`w-10 h-10 mx-auto mb-3 transition-colors ${dragging ? 'text-primary-400' : 'text-gray-600'}`} />
              <p className="text-sm font-medium text-gray-300">Drop your video here, or <span className="text-primary-400">browse</span></p>
              <p className="text-xs text-gray-600 mt-1">MP4, WebM, MOV — up to {MAX_SIZE_MB}MB</p>
              <input ref={inputRef} type="file" accept="video/*" className="hidden" onChange={(e) => e.target.files[0] && handleFile(e.target.files[0])} />
            </div>
          ) : (
            <div className="bg-surface-800 rounded-xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 bg-primary-600/20 rounded-lg flex items-center justify-center flex-shrink-0">
                <Film className="w-5 h-5 text-primary-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{file.name}</p>
                <p className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
              </div>
              {status === 'idle' && (
                <button onClick={() => { setFile(null); setProgress(0); }} className="text-gray-500 hover:text-red-400 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* Title input */}
          {file && status === 'idle' && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Video title</label>
              <input
                id="video-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter a title..."
                className="input-field"
              />
            </div>
          )}

          {/* Progress */}
          {(status === 'uploading' || status === 'confirming') && (
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-gray-400">
                <span>{status === 'confirming' ? 'Saving...' : 'Uploading...'}</span>
                <span>{status === 'uploading' ? `${progress}%` : ''}</span>
              </div>
              <div className="w-full h-2 bg-surface-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary-600 to-primary-400 rounded-full transition-all duration-300"
                  style={{ width: status === 'confirming' ? '100%' : `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Done */}
          {status === 'done' && (
            <div className="flex items-center gap-2 text-green-400 justify-center py-2 animate-fade-in">
              <CheckCircle className="w-5 h-5" />
              <span className="text-sm font-medium">Upload complete!</span>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm animate-fade-in">
              {error}
            </div>
          )}

          {/* Actions */}
          {file && status === 'idle' && (
            <button
              id="upload-submit"
              onClick={handleUpload}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              Upload Video
            </button>
          )}

          {(status === 'uploading' || status === 'confirming') && (
            <button disabled className="btn-primary w-full flex items-center justify-center gap-2 opacity-60">
              <Loader2 className="w-4 h-4 animate-spin" />
              {status === 'uploading' ? 'Uploading...' : 'Saving...'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
