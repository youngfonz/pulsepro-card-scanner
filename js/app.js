import { startCamera, capturePhoto, stopCamera } from "./camera.js";
import { recognizeText } from "./ocr.js";
import { parseContactInfo } from "./parser.js";

// DOM references
const screens = {
  idle: document.getElementById("idle-screen"),
  camera: document.getElementById("camera-screen"),
  processing: document.getElementById("processing-screen"),
  results: document.getElementById("results-screen"),
};

const scanBtn = document.getElementById("scan-btn");
const fileInput = document.getElementById("file-input");
const fileInputCamera = document.getElementById("file-input-camera");
const cameraCanvas = document.getElementById("camera-canvas");
const captureBtn = document.getElementById("capture-btn");
const cancelBtn = document.getElementById("cancel-btn");
const capturedPreview = document.getElementById("captured-preview");
const ocrProgress = document.getElementById("ocr-progress");
const progressLabel = document.getElementById("progress-label");
const rawTextEl = document.getElementById("raw-text");
const scanAnotherBtn = document.getElementById("scan-another-btn");

const FIELDS = ["name", "title", "company", "email", "phone", "address"];

// State management
function setState(state) {
  Object.entries(screens).forEach(([key, el]) => {
    el.classList.toggle("hidden", key !== state);
  });
}

// Process an image through OCR and display results
async function processImage(imageDataUrl) {
  setState("processing");
  capturedPreview.src = imageDataUrl;
  ocrProgress.value = 0;
  progressLabel.textContent = "Initializing...";

  try {
    const rawText = await recognizeText(imageDataUrl, (status, progress) => {
      ocrProgress.value = progress;
      progressLabel.textContent =
        status === "recognizing text"
          ? `Scanning... ${Math.round(progress * 100)}%`
          : status;
    });

    const contact = parseContactInfo(rawText);
    displayResults(contact, rawText);
  } catch (err) {
    console.error("OCR failed:", err);
    progressLabel.textContent = "Something went wrong. Please try again.";
  }
}

function displayResults(contact, rawText) {
  FIELDS.forEach((field) => {
    const fieldEl = document.getElementById(`field-${field}`);
    const valueEl = fieldEl.querySelector(".field-value");
    if (contact[field]) {
      valueEl.textContent = contact[field];
      fieldEl.classList.remove("hidden-field");
    } else {
      valueEl.textContent = "";
      fieldEl.classList.add("hidden-field");
    }
  });

  rawTextEl.textContent = rawText;
  setState("results");
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Event handlers
scanBtn.addEventListener("click", async () => {
  setState("camera");
  try {
    await startCamera(cameraCanvas);
  } catch (err) {
    console.error("Camera access failed:", err);
    setState("idle");
    alert(
      "Could not access camera. Please check permissions or use the upload option."
    );
  }
});

const cardGuide = document.querySelector(".card-guide");

captureBtn.addEventListener("click", () => {
  const imageDataUrl = capturePhoto(cardGuide);
  stopCamera();
  processImage(imageDataUrl);
});

cancelBtn.addEventListener("click", () => {
  stopCamera();
  setState("idle");
});

async function handleFileUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  stopCamera();
  const imageDataUrl = await readFileAsDataUrl(file);
  processImage(imageDataUrl);
  e.target.value = "";
}

fileInput.addEventListener("change", handleFileUpload);
fileInputCamera.addEventListener("change", handleFileUpload);

scanAnotherBtn.addEventListener("click", () => {
  setState("idle");
});

// Copy to clipboard
document.querySelectorAll(".btn-copy").forEach((btn) => {
  btn.addEventListener("click", () => {
    const value = btn.parentElement.querySelector(".field-value").textContent;
    if (!value) return;
    navigator.clipboard.writeText(value).then(() => {
      btn.classList.add("copied");
      setTimeout(() => btn.classList.remove("copied"), 1200);
    });
  });
});

// Start on idle
setState("idle");
