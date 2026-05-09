import { useEffect, useRef, useState } from 'react';

// Cloudinary videos play natively via HTML5 video
// For future HLS support, hls.js is imported but only used for .m3u8 URLs
export default function VideoPlayer({ videoUrl, thumbnailUrl, onTimeUpdate }) {
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;

    // If it's an HLS manifest, use hls.js
    if (videoUrl.includes('.m3u8')) {
      import('hls.js').then(({ default: Hls }) => {
        if (Hls.isSupported()) {
          const hls = new Hls();
          hls.loadSource(videoUrl);
          hls.attachMedia(video);
          return () => hls.destroy();
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
          video.src = videoUrl;
        }
      });
    } else {
      video.src = videoUrl;
    }
  }, [videoUrl]);

  const seekTo = (seconds) => {
    if (videoRef.current) videoRef.current.currentTime = seconds;
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      if (!videoRef.current) return;
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const v = videoRef.current;
      if (e.code === 'Space') { e.preventDefault(); v.paused ? v.play() : v.pause(); }
      if (e.code === 'ArrowLeft') v.currentTime -= 5;
      if (e.code === 'ArrowRight') v.currentTime += 5;
      if (e.code === 'KeyF') v.requestFullscreen?.();
      if (e.code === 'KeyM') v.muted = !v.muted;
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <div className="relative w-full bg-black rounded-xl overflow-hidden group">
      <video
        ref={videoRef}
        id="video-player"
        controls
        poster={thumbnailUrl}
        className="w-full max-h-[540px] object-contain"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => onTimeUpdate?.(Math.floor(e.target.currentTime * 1000))}
      />
      {/* Keyboard hint */}
      <div className="absolute bottom-14 right-3 opacity-0 group-hover:opacity-100 transition-opacity text-xs text-white/40 pointer-events-none select-none">
        Space · ←→ ±5s · F fullscreen · M mute
      </div>
    </div>
  );
}

// Export seekTo as a ref pattern via VideoPlayer's video element
