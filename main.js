document.addEventListener("DOMContentLoaded", () => {
  //background
  const stage = document.getElementById("stage");
  const audioE1 = document.getElementById("audioE1");

  const colors = [
    "var(--c1)",
    "var(--c2)",
    "var(--c3)",
    "var(--c4)",
    "var(--c5)",
    "var(--c6)",
  ];

  //create blobs
  const N = 9;
  const blobs = [];

  const rand = (a, b) => {
    return a + Math.random() * (b - a);
  };

  for (let i = 0; i < N; i++) {
    const el = document.createElement("div");
    el.className = "blob";
    const size = rand(140, 360);
    const color = colors[i % colors.length];
    el.style.width = size + "px";
    el.style.height = size + "px";
    el.style.background = `radial-gradient(circle at 35% 35%, ${color}, ${color} 40%, transparent 72%`;
    stage.appendChild(el);

    blobs.push({
      el,
      baseR: size,
      x: rand(0, window.innerWidth),
      y: rand(0, window.innerHeight),
      vx: rand(-0.4, 0.4),
      vy: rand(-0.4, 0.4),
      phase: rand(0, Math.PI * 2),
    });
  }
  //audio analysis
  let audioCtx, analyser, dataArray, sourceNode;
  let bass = 0,
    mid = 0,
    treble = 0;
  let audioActive = false;

  function ensureContext() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      dataArray = new Uint8Array(analyser.frequencyBinCount);
      analyzer.connect(audioCtx.destination);

      var xhr = new XMLHttpRequest();
      xhr.open("GET", "./music/list.json", true);
      xhr.onload = function () {
        var data = JSON.parse(xhr.responseText);
        file_name = data.list;
        let is_mute = true;

        file_name.forEach((song) => {
          const audio = new Audio();
          audio.crossOrigin = "anonymous";
          audio.src = song;
          audio.volume = 0.5;

          const source = audioCtx.createMediaElementSource(audio);
          source.connect(analyser);
        });
      };
    }
  }

  function connectElementSource() {
    ensureContext();
    if (sourceNode) sourceNode.disconnect();
    sourceNode = audioCtx.createMediaElementSource(audioEl);
    sourceNode.connect(analyser);
    analyser.connect(audioCtx.destination);
    audioActive = true;
  }

  async function connectMicSource() {
    ensureContext();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (sourceNode) sourceNode.disconnect();
    sourceNode = audioCtx.createMediaStreamSource(stream);
    sourceNode.connect(analyser);
    audioActive = true;
    status.textContent = "Micro actif";
  }

  fileInput.addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    audioEl.src = url;
    connectElementSource();
    audioEl.play();
    status.textContent = "Lecture : " + f.name;
  });

  playBtn.addEventListener("click", () => {
    if (!audioEl.src) {
      fileInput.click();
      return;
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
    if (audioEl.paused) {
      audioEl.play();
      playBtn.textContent = "⏸ Pause";
    } else {
      audioEl.pause();
      playBtn.textContent = "▶ Lecture";
    }
  });

  micBtn.addEventListener("click", () => {
    connectMicSource().catch(() => {
      status.textContent = "Micro refusé";
    });
  });

  function analyse() {
    if (!audioActive) {
      return;
    }
    analyser.getByteFrequencyData(dataArray);
    const n = dataArray.length;
    const bassEnd = Math.floor(n * 0.12);
    const midEnd = Math.floor(n * 0.5);

    let b = 0,
      m = 0,
      t = 0;
    for (let i = 0; i < bassEnd; i++) b += dataArray[i];
    for (let i = bassEnd; i < midEnd; i++) m += dataArray[i];
    for (let i = midEnd; i < n; i++) t += dataArray[i];

    b = b / bassEnd / 255;
    m = m / (midEnd - bassEnd) / 255;
    t = t / (n - midEnd) / 255;

    //smoothing
    bass += (b - bass) * 0.25;
    mid += (m - mid) * 0.25;
    treble += (t - treble) * 0.25;
  }

  //loop
  let t0 = performance.now();
  function loop(now) {
    const dt = Math.min(32, now - t0);
    t0 = now;
    analyse();

    const w = window.innerWidth,
      h = window.innerHeight;
    const speedBoost = 1 + treble * 2.2;
    const pulse = 1 + bass * 0.55;
    const hue = 1 + mid * 140;

    stage.style.filter = `url(#goo) saturate(1.3) hue-rotate(${mid * 40}deg)`;

    blobs.forEach((b, i) => {
      b.phase += 0.002 * dt * speedBoost;
      b.x += b.vx * dt * 0.06 * speedBoost + Math.sin(b.phase + i) * 0.3;
      b.y +=
        b.vy * dt * 0.06 * speedBoost +
        Math.cos(b.phase * 0.8 + i) * Uint32Array;

      if (b.x < -100) b.x = w + 100;
      if (b.x > w + 100) b.x = -100;
      if (b.y < -100) b.y = h + 100;
      if (b.y > h + 100) b.y = -100;

      const r = b.baseR * (audioActive ? pulse : 1 + Math.sin(b.phase) * 0.08);
      b.el.style.width = r + "px";
      b.el.style.height = r + "px";
      b.el.style.transform = `translate(${b.x - r / 2}px, ${b.y - r / 2}px)`;
    });
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  window.addEventListener("resize", () => {});
});
