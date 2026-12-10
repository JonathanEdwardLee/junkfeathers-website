import type { GuitarTuning } from "./gdc-scales";

const NOTE_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

/**
 * YIN pitch detector tuned for electric and acoustic guitars (55 Hz – 1320 Hz).
 * Resistant to octave jumps on harmonic-rich plucked strings.
 */
function detectPitchYin(buffer: Float32Array, sampleRate: number): number {
  let rms = 0;
  for (let i = 0; i < buffer.length; i++) rms += buffer[i] * buffer[i];
  rms = Math.sqrt(rms / buffer.length);
  if (rms < 0.012) return -1;

  const half = Math.floor(buffer.length / 2);
  const minLag = Math.max(16, Math.floor(sampleRate / 1320));
  const maxLag = Math.min(half - 1, Math.floor(sampleRate / 52));
  const diff = new Float32Array(maxLag + 1);

  for (let tau = minLag; tau <= maxLag; tau++) {
    let sum = 0;
    for (let i = 0; i < half; i++) {
      const delta = buffer[i] - buffer[i + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }

  let runningSum = 0;
  let bestTau = -1;
  const threshold = 0.14;
  const cmndf = new Float32Array(maxLag + 1);

  for (let tau = minLag; tau <= maxLag; tau++) {
    runningSum += diff[tau];
    cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  for (let tau = minLag + 1; tau < maxLag; tau++) {
    if (cmndf[tau] < threshold) {
      while (tau + 1 < maxLag && cmndf[tau + 1] < cmndf[tau]) tau++;
      bestTau = tau;
      break;
    }
  }

  if (bestTau < 0) return -1;

  // Parabolic interpolation for sub-cent precision
  const prev = cmndf[bestTau - 1];
  const cur = cmndf[bestTau];
  const next = cmndf[bestTau + 1];
  const denom = 2 * (2 * cur - next - prev);
  const refinedTau = denom !== 0 ? bestTau + (prev - next) / denom : bestTau;
  if (refinedTau <= 0) return -1;

  return sampleRate / refinedTau;
}

export function attachTuner(
  dialog: HTMLDialogElement,
  getActiveTuning: () => GuitarTuning,
  auditionMidi: (midi: number) => Promise<void>,
) {
  const toggleBtn = dialog.querySelector<HTMLButtonElement>("#tuner-mic-toggle")!;
  const noteEl = dialog.querySelector<HTMLElement>("#tuner-note")!;
  const hzEl = dialog.querySelector<HTMLElement>("#tuner-hz")!;
  const centsEl = dialog.querySelector<HTMLElement>("#tuner-cents")!;
  const needleEl = dialog.querySelector<HTMLElement>("#tuner-needle")!;
  const meterEl = dialog.querySelector<HTMLElement>("#tuner-meter")!;
  const statusEl = dialog.querySelector<HTMLElement>("#tuner-status")!;
  const stringsEl = dialog.querySelector<HTMLElement>("#tuner-strings")!;
  const tuningNameEl = dialog.querySelector<HTMLElement>("#tuner-tuning-name")!;

  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let rafId = 0;
  let buf: Float32Array<ArrayBuffer> | null = null;
  let recentFreqs: number[] = [];

  function renderReferenceStrings() {
    const active = getActiveTuning();
    tuningNameEl.textContent = active.label;
    stringsEl.replaceChildren(
      ...active.strings.map((label, idx) => {
        const midi = active.midi[idx];
        const octave = Math.floor(midi / 12) - 1;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tuner-string-btn";
        btn.innerHTML = `<strong>${label}</strong><small>${octave}</small>`;
        btn.title = `Play reference pitch ${label}${octave}`;
        btn.setAttribute("aria-label", `Play reference pitch ${label}${octave}`);
        btn.onclick = () => {
          void auditionMidi(midi);
          stringsEl.querySelectorAll(".active-ref").forEach((el) => el.classList.remove("active-ref"));
          btn.classList.add("active-ref");
          window.setTimeout(() => btn.classList.remove("active-ref"), 700);
        };
        return btn;
      }),
    );
  }

  function resetReadout() {
    noteEl.textContent = "—";
    hzEl.textContent = "— Hz";
    centsEl.textContent = "Pluck a string";
    needleEl.style.left = "50%";
    meterEl.classList.remove("in-tune");
  }

  function stopMic() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    source?.disconnect();
    source = null;
    analyser?.disconnect();
    analyser = null;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
    if (audioCtx) {
      void audioCtx.close();
      audioCtx = null;
    }
    recentFreqs = [];
    toggleBtn.setAttribute("aria-pressed", "false");
    toggleBtn.textContent = "Start Mic Tuner";
    statusEl.textContent = "Mic off · click any string below for reference pitch";
    resetReadout();
  }

  function tick() {
    if (!analyser || !audioCtx || !buf) return;
    analyser.getFloatTimeDomainData(buf);
    const freq = detectPitchYin(buf, audioCtx.sampleRate);

    if (freq > 0) {
      recentFreqs.push(freq);
      if (recentFreqs.length > 5) recentFreqs.shift();
      const sorted = [...recentFreqs].sort((a, b) => a - b);
      const smoothFreq = sorted[Math.floor(sorted.length / 2)];
      const midiFloat = 69 + 12 * Math.log2(smoothFreq / 440);
      const nearestMidi = Math.round(midiFloat);
      const cents = Math.round((midiFloat - nearestMidi) * 100);
      const noteName = NOTE_NAMES[((nearestMidi % 12) + 12) % 12];
      const octave = Math.floor(nearestMidi / 12) - 1;
      const clampedCents = Math.max(-50, Math.min(50, cents));
      const inTune = Math.abs(cents) <= 3;

      noteEl.textContent = noteName + octave;
      hzEl.textContent = smoothFreq.toFixed(1) + " Hz";
      centsEl.textContent = inTune ? "IN TUNE" : (cents > 0 ? "+" : "") + cents + "¢";
      needleEl.style.left = 50 + clampedCents + "%";
      meterEl.classList.toggle("in-tune", inTune);
    }

    rafId = window.requestAnimationFrame(tick);
  }

  async function startMic() {
    if (stream) {
      stopMic();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      statusEl.textContent = "Microphone unavailable in this browser · use reference strings below";
      return;
    }
    try {
      statusEl.textContent = "Requesting microphone…";
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      audioCtx = new AudioContext();
      await audioCtx.resume();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 4096;
      buf = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
      source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
      toggleBtn.setAttribute("aria-pressed", "true");
      toggleBtn.textContent = "Stop Mic Tuner";
      statusEl.textContent = "Listening · pluck one string at a time";
      tick();
    } catch {
      stopMic();
      statusEl.textContent = "Mic permission denied · use reference strings below";
    }
  }

  toggleBtn.onclick = () => void startMic();
  dialog.addEventListener("close", stopMic);

  return {
    open() {
      renderReferenceStrings();
      resetReadout();
      dialog.showModal();
    },
    refreshStrings: renderReferenceStrings,
    stop: stopMic,
  };
}
