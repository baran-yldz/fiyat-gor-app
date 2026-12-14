const dialog = document.getElementById("scan-dialog");

function beep() {
  const audio = new AudioContext();
  const tone = audio.createOscillator();
  tone.frequency.value = 880;
  tone.connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 0.12);
  tone.onended = () => audio.close();
}

// Opens the camera. Resolves with the barcode, or null if the user closes it.
export async function scanBarcode() {
  const { Html5Qrcode, Html5QrcodeSupportedFormats: Format } = window;
  const scanner = new Html5Qrcode("reader", {
    formatsToSupport: [Format.EAN_8, Format.EAN_13, Format.UPC_A, Format.UPC_E, Format.CODE_128],
    verbose: false,
  });
  dialog.showModal();

  try {
    let finish;
    const result = new Promise((resolve) => (finish = resolve));
    dialog.addEventListener("close", () => finish(null), { once: true });

    await scanner.start(
      { facingMode: "environment" },
      { fps: 15, qrbox: { width: 250, height: 100 } },
      (text) => finish(text.trim()),
      () => {} // called for every frame without a barcode
    );

    const barcode = await result;
    await scanner.stop();
    if (barcode) beep();
    return barcode;
  } finally {
    dialog.close();
  }
}

document.getElementById("stop-button").addEventListener("click", () => dialog.close());
