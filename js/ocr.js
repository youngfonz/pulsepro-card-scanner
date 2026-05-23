let worker = null;

async function initWorker(onProgress) {
  worker = await Tesseract.createWorker("eng", 1, {
    logger: (info) => {
      if (onProgress && typeof info.progress === "number") {
        onProgress(info.status, info.progress);
      }
    },
  });
  await worker.setParameters({
    tessedit_pageseg_mode: "6",
  });
}

function preprocessImage(imageDataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      // Grayscale + find min/max for contrast stretching
      let min = 255;
      let max = 0;
      for (let i = 0; i < data.length; i += 4) {
        const gray =
          0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        data[i] = data[i + 1] = data[i + 2] = gray;
        if (gray < min) min = gray;
        if (gray > max) max = gray;
      }

      // Contrast stretch + binarize
      const range = max - min || 1;
      for (let i = 0; i < data.length; i += 4) {
        const v = ((data[i] - min) / range) * 255;
        data[i] = data[i + 1] = data[i + 2] = v < 128 ? 0 : 255;
      }

      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    img.src = imageDataUrl;
  });
}

export async function recognizeText(imageSource, onProgress) {
  if (!worker) {
    await initWorker(onProgress);
  }
  const processed = await preprocessImage(imageSource);
  const {
    data: { text },
  } = await worker.recognize(processed);
  return text;
}
