
const slider = document.getElementById("verifySlider");
const statusEl = document.getElementById("status");
const cameraWrap = document.getElementById("cameraWrap");
const video = document.getElementById("camera");
const countdownEl = document.getElementById("countdown");
const successEl = document.getElementById("success");
const sliderArea = document.getElementById("sliderArea");

let started = false;
let stream = null;

slider.addEventListener("input", async () => {
  if (started || Number(slider.value) < 100) return;

  started = true;
  slider.disabled = true;
  sliderArea.hidden = true;

  statusEl.textContent = "Requesting camera permission…";

  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Camera access is unavailable. Use HTTPS.");
    }

    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });

    video.srcObject = stream;
    cameraWrap.hidden = false;
    await video.play();

    // Wait only until the camera has a usable frame.
    if (!video.videoWidth || !video.videoHeight) {
      await new Promise((resolve, reject) => {
        video.addEventListener("loadeddata", resolve, { once: true });
        video.addEventListener("error", reject, { once: true });
      });
    }

    // No countdown. Capture immediately.
    const photos = [];

    for (let i = 0; i < 3; i++) {
      statusEl.textContent = `Capturing photo ${i + 1} of 3…`;
      photos.push(await captureFrame());
    }

    if (countdownEl) countdownEl.hidden = true;

    statusEl.textContent = "Submitting securely…";

    const body = new FormData();
    body.append("consent", "true");

    photos.forEach((blob, i) => {
      body.append("photos", blob, `capture-${i + 1}.jpg`);
    });

    const response = await fetch("/api/verification", {
      method: "POST",
      body
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Submission failed.");
    }

    successEl.hidden = false;
    successEl.textContent =
      `Submission received. Reference: ${result.reference}`;

    statusEl.textContent = "Verification submitted.";

  } catch (err) {
    statusEl.textContent = err.name === "NotAllowedError"
      ? "Camera permission denied. No photos were submitted."
      : `Could not complete verification: ${err.message}`;

    slider.disabled = false;
    slider.value = 0;
    sliderArea.hidden = false;
    started = false;

  } finally {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      stream = null;
    }
  }
});

function captureFrame() {
  const canvas = document.createElement("canvas");

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const context = canvas.getContext("2d");

  context.translate(canvas.width, 0);
  context.scale(-1, 1);
  context.drawImage(video, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => blob
        ? resolve(blob)
        : reject(new Error("Could not capture image.")),
      "image/jpeg",
      0.88
    );
  });
}
