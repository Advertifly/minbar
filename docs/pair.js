// Capture video only while the setup dialog is scanning. Decode on-device.
export async function scanSetup(video, signal) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {facingMode:{ideal:'environment'}, width:{ideal:1280}}, audio:false
  });
  const stop = () => {
    stream.getTracks().forEach(t => t.stop());
    if (video.srcObject === stream) video.srcObject = null;
  };
  signal.addEventListener('abort', stop, {once:true});
  try {
    if (signal.aborted) return;
    video.srcObject = stream;
    video.muted = true;
    await Promise.all([video.play(), import('./assets/scanner.js')]);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    canvas.width = canvas.height = 600;
    while (!signal.aborted) {
      if (stream.getVideoTracks()[0].readyState === 'ended') throw Error('Camera stopped');
      const w = video.videoWidth, h = video.videoHeight;
      const side = Math.min(w,h);
      if (side && video.readyState >= 2) {
        ctx.drawImage(video, (w-side)/2, (h-side)/2, side,side, 0,0,600,600);
        const frame = ctx.getImageData(0,0,600,600);
        const qr = window.jsQR(frame.data,600,600,{inversionAttempts:'dontInvert'});
        const match = qr?.data.match(/^minbar:1:([\w.-]{20,512})$/);
        if (match) return match[1];
      }
      await new Promise(resolve => setTimeout(resolve,160));
    }
  } finally {
    signal.removeEventListener('abort',stop);
    stop();
  }
}
