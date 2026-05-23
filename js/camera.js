let stream = null;
let animFrameId = null;
let hiddenVideo = null;
let canvasEl = null;
let coverParams = null;

export async function startCamera(canvasElement) {
  canvasEl = canvasElement;
  hiddenVideo = document.getElementById("camera-source");

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "environment",
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
    });
    hiddenVideo.srcObject = stream;
    await new Promise((resolve) => {
      hiddenVideo.onloadedmetadata = resolve;
    });
    await hiddenVideo.play();
    renderLoop();
  } catch (err) {
    stream = null;
    throw err;
  }
}

function renderLoop() {
  animFrameId = requestAnimationFrame(renderLoop);

  if (!hiddenVideo || hiddenVideo.readyState < 2) return;

  const vw = hiddenVideo.videoWidth;
  const vh = hiddenVideo.videoHeight;
  const displayW = canvasEl.clientWidth;
  const displayH = canvasEl.clientHeight;

  if (displayW === 0 || displayH === 0) return;

  // Sync canvas internal resolution to CSS display size (1:1 mapping)
  if (canvasEl.width !== displayW || canvasEl.height !== displayH) {
    canvasEl.width = displayW;
    canvasEl.height = displayH;
  }

  // Compute object-fit:cover source rectangle
  const videoAspect = vw / vh;
  const canvasAspect = displayW / displayH;

  let sx, sy, sw, sh;
  if (videoAspect > canvasAspect) {
    sh = vh;
    sw = vh * canvasAspect;
    sx = (vw - sw) / 2;
    sy = 0;
  } else {
    sw = vw;
    sh = vw / canvasAspect;
    sx = 0;
    sy = (vh - sh) / 2;
  }

  coverParams = { sx, sy, sw, sh };

  const ctx = canvasEl.getContext("2d");
  ctx.drawImage(hiddenVideo, sx, sy, sw, sh, 0, 0, displayW, displayH);
}

export function capturePhoto(guideElement) {
  if (!hiddenVideo || !canvasEl || !coverParams) {
    throw new Error("Camera not started");
  }

  const { sx, sy, sw, sh } = coverParams;
  const cw = canvasEl.width;
  const ch = canvasEl.height;

  // Guide position relative to the canvas
  const canvasRect = canvasEl.getBoundingClientRect();
  const guideRect = guideElement.getBoundingClientRect();

  const gx = guideRect.left - canvasRect.left;
  const gy = guideRect.top - canvasRect.top;
  const gw = guideRect.width;
  const gh = guideRect.height;

  // Map canvas pixels to source video pixels
  const srcX = sx + (gx / cw) * sw;
  const srcY = sy + (gy / ch) * sh;
  const srcW = (gw / cw) * sw;
  const srcH = (gh / ch) * sh;

  // Draw cropped region from source video at full resolution
  const captureCanvas = document.createElement("canvas");
  captureCanvas.width = Math.round(srcW);
  captureCanvas.height = Math.round(srcH);
  const ctx = captureCanvas.getContext("2d");
  ctx.drawImage(
    hiddenVideo,
    srcX, srcY, srcW, srcH,
    0, 0, captureCanvas.width, captureCanvas.height
  );

  return captureCanvas.toDataURL("image/jpeg", 0.92);
}

export function stopCamera() {
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
    stream = null;
  }
  if (hiddenVideo) {
    hiddenVideo.srcObject = null;
  }
  coverParams = null;
  canvasEl = null;
}
