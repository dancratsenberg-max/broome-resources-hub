(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const video = id('cam');
  const canvas = id('cv');
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  const status = id('status');
  const result = id('result');
  const found = id('found');
  const openLink = id('open');
  const start = id('start');
  const stop = id('stop');
  const photo = id('photo');
  let stream = null;
  let frame = null;
  let generation = 0;

  function stopCamera() {
    generation++;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
    video.style.display = 'none';
    start.disabled = false;
    stop.style.display = 'none';
  }

  function showResult(value) {
    found.textContent = value;
    result.style.display = 'block';
    openLink.removeAttribute('href');
    openLink.hidden = true;
    if (/^https?:\/\//i.test(value) && !/[\u0000-\u001f\u007f]/.test(value)) {
      try {
        const url = new URL(value);
        if (!url.username && !url.password && ['http:','https:'].includes(url.protocol)) {
          openLink.href = url.href;
          openLink.hidden = false;
        }
      } catch {}
    }
    status.textContent = 'Code read.';
  }

  function decode(image, width, height, maxSide) {
    if (!ctx || !width || !height) return null;
    const ratio = Math.min(1,maxSide / Math.max(width,height));
    canvas.width = Math.max(1,Math.round(width * ratio));
    canvas.height = Math.max(1,Math.round(height * ratio));
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const pixels = ctx.getImageData(0,0,canvas.width,canvas.height);
    return window.jsQR(pixels.data,pixels.width,pixels.height);
  }

  function step() {
    try {
      if (video.readyState >= video.HAVE_ENOUGH_DATA) {
        const code = decode(video,video.videoWidth,video.videoHeight,1200);
        if (code?.data) {
          stopCamera();
          showResult(code.data);
          return;
        }
      }
      frame = requestAnimationFrame(step);
    } catch {
      stopCamera();
      status.textContent = 'Could not read the camera image. Try a photo instead.';
    }
  }

  start.addEventListener('click',async () => {
    if (!ctx || typeof window.jsQR !== 'function') {
      status.textContent = 'The scanning tool could not load.';
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      status.textContent = 'The camera is unavailable here. Try the photo option.';
      return;
    }
    stopCamera();
    const ticket = generation;
    start.disabled = true;
    stop.style.display = '';
    status.textContent = 'Waiting for camera permission…';
    try {
      const candidate = await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
      if (ticket !== generation || document.hidden) {
        candidate.getTracks().forEach(track => track.stop());
        if (ticket === generation) stopCamera();
        return;
      }
      stream = candidate;
      video.srcObject = stream;
      video.style.display = 'block';
      await video.play();
      if (ticket !== generation) return;
      status.textContent = 'Camera on. Hold the code steady in the picture.';
      step();
    } catch {
      if (ticket === generation) {
        stopCamera();
        status.textContent = 'The camera did not open. Check camera permission or use a photo.';
      }
    }
  });

  stop.addEventListener('click',() => {
    stopCamera();
    status.textContent = 'Camera off.';
  });
  window.addEventListener('pagehide',stopCamera);
  document.addEventListener('visibilitychange',() => {
    if (document.hidden && (stream || start.disabled)) {
      stopCamera();
      status.textContent = 'Camera off. Start it again when you return.';
    }
  });

  photo.addEventListener('change',() => {
    const file = photo.files?.[0];
    photo.value = '';
    if (!file) return;
    stopCamera();
    const ticket = generation;
    if (!ctx || typeof window.jsQR !== 'function') {
      status.textContent = 'The scanning tool could not load.';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      status.textContent = 'Choose an image smaller than 10 MB.';
      return;
    }
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      try {
        if (ticket !== generation) return;
        const code = decode(image,image.naturalWidth,image.naturalHeight,1800);
        if (code?.data) showResult(code.data);
        else status.textContent = 'No QR code found. Try a closer, sharper photo.';
      } catch {
        status.textContent = 'The image could not be read.';
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      if (ticket === generation) status.textContent = 'The image could not be opened.';
    };
    image.src = url;
  });
})();
