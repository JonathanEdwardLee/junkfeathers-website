// Live microphone vocal pitch coach for Dumpster Choir Vocal Practice.
// Zero-dependency Web Audio YIN detector tuned for human voice (75 Hz – 1050 Hz).

const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

function detectVocalPitchYin(buffer, sampleRate) {
  let rms = 0;
  for (let i = 0; i < buffer.length; i++) rms += buffer[i] * buffer[i];
  rms = Math.sqrt(rms / buffer.length);
  if (rms < 0.014) return -1;

  const half = Math.floor(buffer.length / 2);
  const minLag = Math.max(16, Math.floor(sampleRate / 1050));
  const maxLag = Math.min(half - 1, Math.floor(sampleRate / 72));
  const diff = new Float32Array(maxLag + 1);

  for (let tau = minLag; tau <= maxLag; tau++) {
    let sum = 0;
    for (let i = 0; i < half; i++) {
      const d = buffer[i] - buffer[i + tau];
      sum += d * d;
    }
    diff[tau] = sum;
  }

  let runningSum = 0;
  let bestTau = -1;
  const threshold = 0.15;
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

  const prev = cmndf[bestTau - 1];
  const cur = cmndf[bestTau];
  const next = cmndf[bestTau + 1];
  const denom = 2 * (2 * cur - next - prev);
  const refinedTau = denom !== 0 ? bestTau + (prev - next) / denom : bestTau;
  if (refinedTau <= 0) return -1;

  return sampleRate / refinedTau;
}

export function midiLabel(midi) {
  if (!Number.isFinite(midi) || midi <= 0) return '—';
  const rounded = Math.round(midi);
  return NOTE_NAMES[((rounded % 12) + 12) % 12] + (Math.floor(rounded / 12) - 1);
}

export function createVocalCoach({ canvas, noteEl, centsEl, scoreEl, needleEl, meterEl, statusEl, micBtn }) {
  const ctx2d = canvas.getContext('2d');
  let stream = null;
  let audioCtx = null;
  let analyser = null;
  let source = null;
  let buf = null;
  let active = false;
  let recent = [];
  let targetMidi = null;
  let partColor = '#ffffff';
  let history = []; // { target: number|null, sung: number|null, color: string }
  const MAX_POINTS = 140;
  let targetFrames = 0;
  let onPitchFrames = 0;

  function resetScore() {
    targetFrames = 0;
    onPitchFrames = 0;
    history = [];
    scoreEl.textContent = '—';
    drawIdle();
  }

  function resetReadout(msg) {
    noteEl.textContent = '—';
    centsEl.textContent = msg || 'Sing along with the guide';
    needleEl.style.left = '50%';
    meterEl.classList.remove('in-tune');
  }

  function drawIdle() {
    const w = canvas.width;
    const h = canvas.height;
    ctx2d.fillStyle = '#040404';
    ctx2d.fillRect(0, 0, w, h);

    // Subtle OLED grid
    ctx2d.strokeStyle = '#1b1b1b';
    ctx2d.lineWidth = 1;
    for (let y = 18; y < h; y += 18) {
      ctx2d.beginPath();
      ctx2d.moveTo(0, y + 0.5);
      ctx2d.lineTo(w, y + 0.5);
      ctx2d.stroke();
    }

    // Center target band
    ctx2d.fillStyle = 'rgba(255,255,255,0.04)';
    ctx2d.fillRect(0, h / 2 - 10, w, 20);
    ctx2d.strokeStyle = '#333';
    ctx2d.beginPath();
    ctx2d.moveTo(0, Math.floor(h / 2) + 0.5);
    ctx2d.lineTo(w, Math.floor(h / 2) + 0.5);
    ctx2d.stroke();

    ctx2d.fillStyle = '#666';
    ctx2d.font = '11px monospace';
    ctx2d.textAlign = 'center';
    ctx2d.fillText(
      active ? 'LISTENING · SING YOUR PART' : 'ENABLE MIC FOR LIVE VOCAL PITCH COACH',
      w / 2,
      h / 2 + 4,
    );
  }

  function stop() {
    active = false;
    try {
      source?.disconnect();
      stream?.getTracks().forEach(t => t.stop());
      if (audioCtx && audioCtx.state !== 'closed') audioCtx.close().catch(() => {});
    } catch {}
    source = null;
    analyser = null;
    stream = null;
    audioCtx = null;
    buf = null;
    recent = [];
    micBtn.setAttribute('aria-pressed', 'false');
    micBtn.textContent = 'Enable mic';
    statusEl.textContent = 'Mic off · Use headphones for cleanest pitch tracking';
    resetReadout('Enable mic to track your voice');
    drawIdle();
  }

  async function start() {
    if (active) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      statusEl.textContent = 'Microphone unavailable in this browser.';
      return;
    }
    micBtn.disabled = true;
    statusEl.textContent = 'Requesting microphone…';
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioCtor();
      await audioCtx.resume();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
      buf = new Float32Array(analyser.fftSize);
      recent = [];
      active = true;
      micBtn.setAttribute('aria-pressed', 'true');
      micBtn.textContent = 'Mic on';
      statusEl.textContent = 'Mic live · Match the target lane';
      resetReadout('Sing a note…');
    } catch (err) {
      stop();
      statusEl.textContent = err?.name === 'NotAllowedError'
        ? 'Mic permission denied. Allow microphone access to use Vocal Pitch Coach.'
        : 'Could not start microphone.';
    } finally {
      micBtn.disabled = false;
    }
  }

  function setTarget(midi, color) {
    targetMidi = Number.isFinite(midi) && midi > 0 ? midi : null;
    if (color) partColor = color;
  }

  function tick() {
    if (!active || !analyser || !buf || !audioCtx) return;

    analyser.getFloatTimeDomainData(buf);
    const hz = detectVocalPitchYin(buf, audioCtx.sampleRate);
    let sungMidi = null;

    if (hz > 72 && hz < 1050) {
      recent.push(hz);
      if (recent.length > 4) recent.shift();
      const sorted = recent.slice().sort((a, b) => a - b);
      const smoothHz = sorted[Math.floor(sorted.length / 2)];
      sungMidi = 69 + 12 * Math.log2(smoothHz / 440);
    } else if (recent.length) {
      recent.shift();
    }

    let pointColor = '#888';
    if (sungMidi !== null) {
      const nearest = Math.round(sungMidi);
      noteEl.textContent = midiLabel(nearest);
      if (targetMidi !== null) {
        const diffSemis = sungMidi - targetMidi;
        const cents = Math.round(diffSemis * 100);
        const absCents = Math.abs(cents);
        targetFrames++;
        if (absCents <= 35) {
          onPitchFrames++;
          pointColor = '#7dffb3';
          meterEl.classList.add('in-tune');
          centsEl.textContent = `${cents >= 0 ? '+' : ''}${cents}¢ · ON PITCH`;
        } else if (absCents <= 75) {
          pointColor = '#ffd166';
          meterEl.classList.remove('in-tune');
          centsEl.textContent = cents < 0 ? `${cents}¢ · Slightly flat` : `+${cents}¢ · Slightly sharp`;
        } else {
          pointColor = '#ff6b6b';
          meterEl.classList.remove('in-tune');
          centsEl.textContent = cents < 0 ? 'Low · Sing higher' : 'High · Sing lower';
        }
        const pct = Math.max(4, Math.min(96, 50 + (Math.max(-100, Math.min(100, cents)) / 100) * 46));
        needleEl.style.left = pct.toFixed(1) + '%';
        scoreEl.textContent = Math.round((onPitchFrames / targetFrames) * 100) + '%';
      } else {
        const cents = Math.round((sungMidi - nearest) * 100);
        pointColor = Math.abs(cents) <= 20 ? '#7dffb3' : '#cccccc';
        meterEl.classList.toggle('in-tune', Math.abs(cents) <= 20);
        centsEl.textContent = `${cents >= 0 ? '+' : ''}${cents}¢`;
        const pct = Math.max(4, Math.min(96, 50 + (Math.max(-50, Math.min(50, cents)) / 50) * 46));
        needleEl.style.left = pct.toFixed(1) + '%';
      }
    } else {
      meterEl.classList.remove('in-tune');
    }

    history.push({ target: targetMidi, sung: sungMidi, color: pointColor });
    if (history.length > MAX_POINTS) history.shift();
    renderLane();
  }

  function renderLane() {
    const w = canvas.width;
    const h = canvas.height;
    ctx2d.fillStyle = '#040404';
    ctx2d.fillRect(0, 0, w, h);

    // Center window around active target or last sung note (span ±7 semitones)
    let center = targetMidi;
    if (center === null) {
      for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].target !== null) { center = history[i].target; break; }
        if (history[i].sung !== null) { center = Math.round(history[i].sung); break; }
      }
    }
    if (center === null) center = 60;

    const span = 7; // semitones above and below center
    const toY = midi => h / 2 - ((midi - center) / span) * (h * 0.44);

    // Semitone guide lines
    ctx2d.strokeStyle = '#171717';
    ctx2d.lineWidth = 1;
    for (let s = -6; s <= 6; s += 2) {
      const y = Math.round(toY(center + s)) + 0.5;
      ctx2d.beginPath();
      ctx2d.moveTo(0, y);
      ctx2d.lineTo(w, y);
      ctx2d.stroke();
    }

    const stepX = w / MAX_POINTS;

    // Draw target note lane (±35 cents band + center bar)
    for (let i = 0; i < history.length; i++) {
      const pt = history[i];
      if (pt.target === null) continue;
      const x = i * stepX;
      const y = toY(pt.target);
      const bandH = Math.max(8, (0.7 / span) * (h * 0.44));
      ctx2d.fillStyle = partColor + '28';
      ctx2d.fillRect(x, y - bandH / 2, stepX + 1, bandH);
      ctx2d.fillStyle = partColor;
      ctx2d.fillRect(x, y - 1, stepX + 1, 2);
    }

    // Draw sung pitch dots/segments
    for (let i = 0; i < history.length; i++) {
      const pt = history[i];
      if (pt.sung === null) continue;
      const x = i * stepX;
      const y = Math.max(4, Math.min(h - 4, toY(pt.sung)));
      ctx2d.fillStyle = pt.color;
      ctx2d.fillRect(x, y - 2, Math.max(3, stepX), 4);
    }

    // Target label on right edge
    if (targetMidi !== null) {
      ctx2d.fillStyle = partColor;
      ctx2d.font = 'bold 11px monospace';
      ctx2d.textAlign = 'right';
      ctx2d.fillText('TARGET ' + midiLabel(targetMidi), w - 6, 14);
    }
  }

  micBtn.onclick = () => {
    if (active) stop();
    else void start();
  };

  drawIdle();
  return { start, stop, tick, setTarget, resetScore, isActive: () => active };
}
