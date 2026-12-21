import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";

const WASM_CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

const MODES = {
  arm_raises: {
    id: "arm_raises",
    label: "Arm Raises",
    shortCue: "Stand or sit tall, then lift your arms slowly out to shoulder height and lower back down.",
    countsReps: true
  },
  sit_to_stand: {
    id: "sit_to_stand",
    label: "Sit-to-Stand",
    shortCue: "Use a sturdy chair. Lean gently forward, stand up tall, then lower slowly back to seated.",
    countsReps: true
  },
  side_reaches: {
    id: "side_reaches",
    label: "Side Reaches",
    shortCue: "Stay centered and gently reach one arm up and across, alternating sides smoothly.",
    countsReps: true
  },
  posture_check: {
    id: "posture_check",
    label: "Posture Check",
    shortCue: "Stand or sit tall facing the camera with relaxed shoulders and a level chin.",
    countsReps: false
  }
};

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function visible(lm) {
  return lm && (lm.visibility === undefined || lm.visibility >= 0.45);
}

function angleDeg(a, b, c) {
  const abx = a.x - b.x;
  const aby = a.y - b.y;
  const cbx = c.x - b.x;
  const cby = c.y - b.y;
  const dot = abx * cbx + aby * cby;
  const magA = Math.hypot(abx, aby);
  const magC = Math.hypot(cbx, cby);
  if (!magA || !magC) return null;
  const cos = clamp(dot / (magA * magC), -1, 1);
  return Math.acos(cos) * (180 / Math.PI);
}

function smooth(prev, next, alpha) {
  if (prev === null || !Number.isFinite(prev)) return next;
  return prev * (1 - alpha) + next * alpha;
}

function speakText(text) {
  try {
    if (typeof window.speechSynthesis === "undefined") return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text));
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}

function formatDuration(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? (m + "m " + String(r).padStart(2, "0") + "s") : (r + "s");
}

function initPoseTracker() {
  const poseScroll = document.getElementById("poseScroll");
  const gateView = document.getElementById("privacyGateView");
  const liveView = document.getElementById("liveStudioView");
  const summaryView = document.getElementById("summaryView");
  const gateChecks = [
    document.getElementById("checkDeviceOnly"),
    document.getElementById("checkNoUpload"),
    document.getElementById("checkSafeSpace")
  ];
  const startCameraBtn = document.getElementById("startCameraBtn");
  const modeButtons = Array.from(document.querySelectorAll("[data-pose-mode]"));
  const activeModeCue = document.getElementById("activeModeCue");

  const videoEl = document.getElementById("poseVideo");
  const canvasEl = document.getElementById("poseCanvas");
  const ctx = canvasEl.getContext("2d");
  const statusBanner = document.getElementById("cameraStatusOverlay");

  const repCountEl = document.getElementById("liveRepCount");
  const repStatBox = document.getElementById("repStatBox");
  const scoreEl = document.getElementById("liveFormScore");
  const cueEl = document.getElementById("liveCoachCue");

  const stopBtn = document.getElementById("stopSessionBtn");
  const resetCountBtn = document.getElementById("resetCountBtn");
  const toggleSkeletonBtn = document.getElementById("toggleSkeletonBtn");
  const toggleVoiceBtn = document.getElementById("toggleVoiceBtn");
  const flipCameraBtn = document.getElementById("flipCameraBtn");

  const sumModeEl = document.getElementById("sumMode");
  const sumDurationEl = document.getElementById("sumDuration");
  const sumRepsEl = document.getElementById("sumReps");
  const sumScoreEl = document.getElementById("sumScore");
  const sumRangeEl = document.getElementById("sumRange");
  const sumPaceEl = document.getElementById("sumPace");
  const sumSymmetryEl = document.getElementById("sumSymmetry");
  const sumRangeBar = document.getElementById("sumRangeBar");
  const sumPaceBar = document.getElementById("sumPaceBar");
  const sumSymmetryBar = document.getElementById("sumSymmetryBar");
  const saveSummaryBtn = document.getElementById("saveSummaryBtn");
  const saveStatusMsg = document.getElementById("saveStatusMsg");
  const restartSessionBtn = document.getElementById("restartSessionBtn");

  const urlParams = new URLSearchParams(window.location.search);
  const paramMode = urlParams.get("mode");
  let activeMode = MODES[paramMode] ? paramMode : "arm_raises";

  let activeUser = null;
  let landmarker = null;
  let mediaStream = null;
  let rafId = 0;
  let isRunning = false;
  let showSkeleton = true;
  let voiceEnabled = false;
  let facingMode = "user";
  let lastVideoTime = -1;
  let sessionStartMs = 0;

  let repCount = 0;
  let phase = "rest";
  let repStartedMs = 0;
  let peakLeft = 0;
  let peakRight = 0;
  let smoothedPrimary = null;
  let smoothedLeft = null;
  let smoothedRight = null;
  let rangeScores = [];
  let paceScores = [];
  let symScores = [];
  let postureSamples = [];
  let lastCueText = "";
  let lastCueMs = 0;
  let lastSummary = null;

  function setCue(text, force) {
    const now = Date.now();
    if (!force && text === lastCueText) return;
    if (!force && now - lastCueMs < 900) return;
    lastCueText = text;
    lastCueMs = now;
    cueEl.textContent = text;
  }

  function updateModeUi() {
    const info = MODES[activeMode] || MODES.arm_raises;
    modeButtons.forEach(function (btn) {
      const selected = btn.dataset.poseMode === activeMode;
      btn.classList.toggle("is-active", selected);
      btn.setAttribute("aria-pressed", selected ? "true" : "false");
    });
    activeModeCue.textContent = info.shortCue;
    repStatBox.style.opacity = info.countsReps ? "1" : "0.5";
    resetCounters();
  }

  function resetCounters() {
    repCount = 0;
    phase = "rest";
    repStartedMs = 0;
    peakLeft = 0;
    peakRight = 0;
    smoothedPrimary = null;
    smoothedLeft = null;
    smoothedRight = null;
    rangeScores = [];
    paceScores = [];
    symScores = [];
    postureSamples = [];
    sessionStartMs = Date.now();
    repCountEl.textContent = MODES[activeMode].countsReps ? "0" : "—";
    scoreEl.textContent = "—";
    setCue(MODES[activeMode].shortCue, true);
  }

  function computeAverage(arr) {
    if (!arr.length) return 0;
    let total = 0;
    for (let i = 0; i < arr.length; i += 1) total += arr[i];
    return Math.round(total / arr.length);
  }

  function updateLiveScore() {
    const info = MODES[activeMode];
    if (!info.countsReps) {
      const avg = computeAverage(postureSamples.slice(-20));
      scoreEl.textContent = avg ? String(avg) : "—";
      return;
    }
    if (!rangeScores.length) {
      scoreEl.textContent = "—";
      return;
    }
    const avg = Math.round((computeAverage(rangeScores) + computeAverage(paceScores) + computeAverage(symScores)) / 3);
    scoreEl.textContent = String(clamp(avg, 0, 100));
  }

  function finalizeRep(rangeScore, paceScore, symmetryScore, cueLabel) {
    repCount += 1;
    rangeScores.push(clamp(Math.round(rangeScore), 50, 100));
    paceScores.push(clamp(Math.round(paceScore), 50, 100));
    symScores.push(clamp(Math.round(symmetryScore), 50, 100));
    repCountEl.textContent = String(repCount);
    updateLiveScore();
    setCue(cueLabel || ("Nice gentle rep " + repCount + "!"), true);
    if (voiceEnabled) {
      speakText(String(repCount));
    }
    peakLeft = 0;
    peakRight = 0;
  }

  function evaluatePace(durationMs) {
    // Calm controlled senior pace: 2.0s–6.5s is ideal
    if (durationMs >= 1800 && durationMs <= 6500) return 96;
    if (durationMs >= 1100 && durationMs <= 8500) return 82;
    if (durationMs < 1100) return 68;
    return 76;
  }

  function analyzeLandmarks(lm) {
    const now = Date.now();
    const lShoulder = lm[11];
    const rShoulder = lm[12];
    const lElbow = lm[13];
    const rElbow = lm[14];
    const lWrist = lm[15];
    const rWrist = lm[16];
    const lHip = lm[23];
    const rHip = lm[24];
    const lKnee = lm[25];
    const rKnee = lm[26];
    const lAnkle = lm[27];
    const rAnkle = lm[28];

    if (!visible(lShoulder) || !visible(rShoulder) || !visible(lHip) || !visible(rHip)) {
      setCue("Step back gently so your shoulders and hips are in view.");
      return;
    }

    if (activeMode === "arm_raises") {
      const lTarget = visible(lWrist) ? lWrist : lElbow;
      const rTarget = visible(rWrist) ? rWrist : rElbow;
      if (!visible(lTarget) || !visible(rTarget)) {
        setCue("Keep both arms inside the frame.");
        return;
      }
      const lAng = angleDeg(lHip, lShoulder, lTarget);
      const rAng = angleDeg(rHip, rShoulder, rTarget);
      if (lAng === null || rAng === null) return;
      smoothedLeft = smooth(smoothedLeft, lAng, 0.3);
      smoothedRight = smooth(smoothedRight, rAng, 0.3);
      smoothedPrimary = (smoothedLeft + smoothedRight) / 2;

      if (phase === "rest") {
        if (smoothedPrimary > 56) {
          phase = "up";
          repStartedMs = now;
          peakLeft = smoothedLeft;
          peakRight = smoothedRight;
          setCue("Lift gently up to shoulder height.");
        }
      } else if (phase === "up") {
        peakLeft = Math.max(peakLeft, smoothedLeft);
        peakRight = Math.max(peakRight, smoothedRight);
        if (smoothedPrimary > 92) {
          phase = "peak";
          setCue("Lovely! Now lower slowly back down.");
        }
      } else if (phase === "peak") {
        peakLeft = Math.max(peakLeft, smoothedLeft);
        peakRight = Math.max(peakRight, smoothedRight);
        if (smoothedPrimary < 52) {
          const avgPeak = (peakLeft + peakRight) / 2;
          const rangeScore = clamp((avgPeak / 108) * 100, 58, 100);
          const diff = Math.abs(peakLeft - peakRight);
          const symScore = clamp(100 - diff * 1.4, 58, 100);
          const paceScore = evaluatePace(now - repStartedMs);
          phase = "rest";
          finalizeRep(rangeScore, paceScore, symScore, "Smooth arm raise counted: " + (repCount + 1));
        }
      }
      return;
    }

    if (activeMode === "sit_to_stand") {
      if (!visible(lKnee) || !visible(rKnee) || !visible(lAnkle) || !visible(rAnkle)) {
        setCue("Step back a little so your knees and ankles fit in the portrait view.");
        return;
      }
      const lKneeAng = angleDeg(lHip, lKnee, lAnkle);
      const rKneeAng = angleDeg(rHip, rKnee, rAnkle);
      if (lKneeAng === null || rKneeAng === null) return;
      smoothedLeft = smooth(smoothedLeft, lKneeAng, 0.28);
      smoothedRight = smooth(smoothedRight, rKneeAng, 0.28);
      smoothedPrimary = (smoothedLeft + smoothedRight) / 2;

      if (phase === "rest") {
        if (smoothedPrimary < 130) {
          phase = "down";
          repStartedMs = now;
          peakLeft = smoothedLeft;
          peakRight = smoothedRight;
          setCue("Steady—now stand tall when ready.");
        } else {
          setCue("Gently lower toward your chair to begin a rep.");
        }
      } else if (phase === "down") {
        peakLeft = Math.min(peakLeft, smoothedLeft);
        peakRight = Math.min(peakRight, smoothedRight);
        if (smoothedPrimary > 155) {
          const standHeight = Math.max(smoothedLeft, smoothedRight);
          const rangeScore = clamp(((standHeight - 115) / 58) * 100, 62, 100);
          const diff = Math.abs(smoothedLeft - smoothedRight);
          const symScore = clamp(100 - diff * 1.6, 60, 100);
          const paceScore = evaluatePace(now - repStartedMs);
          phase = "rest";
          finalizeRep(rangeScore, paceScore, symScore, "Great stand! Rep " + (repCount + 1) + " counted.");
        }
      }
      return;
    }

    if (activeMode === "side_reaches") {
      if (!visible(lWrist) || !visible(rWrist)) {
        setCue("Keep both wrists in view while reaching gently.");
        return;
      }
      const shoulderWidth = Math.max(0.08, Math.hypot(lShoulder.x - rShoulder.x, lShoulder.y - rShoulder.y));
      const lLift = (lShoulder.y - lWrist.y) / shoulderWidth;
      const rLift = (rShoulder.y - rWrist.y) / shoulderWidth;
      smoothedLeft = smooth(smoothedLeft, lLift, 0.3);
      smoothedRight = smooth(smoothedRight, rLift, 0.3);
      const activeLift = Math.max(smoothedLeft, smoothedRight);

      if (phase === "rest") {
        if (activeLift > 0.35) {
          phase = "reach";
          repStartedMs = now;
          peakLeft = Math.max(0, smoothedLeft);
          peakRight = Math.max(0, smoothedRight);
          setCue("Hold gently, then return smoothly to center.");
        }
      } else if (phase === "reach") {
        peakLeft = Math.max(peakLeft, smoothedLeft);
        peakRight = Math.max(peakRight, smoothedRight);
        if (activeLift < 0.08) {
          const maxLift = Math.max(peakLeft, peakRight);
          const rangeScore = clamp((maxLift / 0.85) * 100, 62, 100);
          const symScore = clamp(88 + (Math.min(peakLeft, peakRight) > 0.1 ? 8 : 0), 75, 98);
          const paceScore = evaluatePace(now - repStartedMs);
          phase = "rest";
          finalizeRep(rangeScore, paceScore, symScore, "Gentle side reach counted: " + (repCount + 1));
        }
      }
      return;
    }

    // Posture check (no reps counted)
    const shoulderDiffY = Math.abs(lShoulder.y - rShoulder.y);
    const levelScore = clamp(100 - shoulderDiffY * 420, 50, 100);
    const midShoulderX = (lShoulder.x + rShoulder.x) / 2;
    const midHipX = (lHip.x + rHip.x) / 2;
    const stackScore = clamp(100 - Math.abs(midShoulderX - midHipX) * 420, 55, 100);
    const centerScore = clamp(100 - Math.abs(midShoulderX - 0.5) * 180, 55, 100);
    const combined = Math.round((levelScore + stackScore + centerScore) / 3);
    postureSamples.push(combined);
    if (postureSamples.length > 300) postureSamples.shift();
    updateLiveScore();

    if (shoulderDiffY > 0.045) {
      setCue("Gently level both shoulders and soften your jaw.");
    } else if (Math.abs(midShoulderX - 0.5) > 0.18) {
      setCue("Shift slightly toward the center of the frame.");
    } else {
      setCue("Steady, tall posture! Keep breathing calmly.");
    }
  }

  function drawSkeleton(lm) {
    const w = canvasEl.width;
    const h = canvasEl.height;
    ctx.clearRect(0, 0, w, h);
    if (!showSkeleton || !lm) return;

    const connections = PoseLandmarker.POSE_CONNECTIONS || [];
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(3, Math.round(w * 0.008));
    ctx.strokeStyle = "rgba(255, 250, 245, 0.9)";

    for (let i = 0; i < connections.length; i += 1) {
      const conn = connections[i];
      const a = lm[conn.start];
      const b = lm[conn.end];
      if (!visible(a) || !visible(b)) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * w, a.y * h);
      ctx.lineTo(b.x * w, b.y * h);
      ctx.stroke();
    }

    const jointRadius = Math.max(4, Math.round(w * 0.011));
    for (let j = 11; j < lm.length; j += 1) {
      const p = lm[j];
      if (!visible(p)) continue;
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, jointRadius, 0, Math.PI * 2);
      ctx.fillStyle = "#b44312";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#fffaf5";
      ctx.stroke();
    }
  }

  function renderLoop() {
    if (!isRunning) return;
    if (videoEl.readyState >= 2 && landmarker) {
      const vTime = videoEl.currentTime;
      if (vTime !== lastVideoTime) {
        lastVideoTime = vTime;
        if (canvasEl.width !== videoEl.videoWidth || canvasEl.height !== videoEl.videoHeight) {
          canvasEl.width = videoEl.videoWidth || 720;
          canvasEl.height = videoEl.videoHeight || 1280;
        }
        try {
          const result = landmarker.detectForVideo(videoEl, performance.now());
          const pose = result && result.landmarks && result.landmarks[0];
          if (pose) {
            statusBanner.hidden = true;
            drawSkeleton(pose);
            analyzeLandmarks(pose);
          } else {
            ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
            setCue("Move gently into frame so we can see your shoulders and hips.");
          }
        } catch (err) {}
      }
    }
    rafId = window.requestAnimationFrame(renderLoop);
  }

  function stopCameraAndLoop() {
    isRunning = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach(function (track) {
        try { track.stop(); } catch (e) {}
      });
      mediaStream = null;
    }
    try {
      videoEl.pause();
      videoEl.srcObject = null;
    } catch (e) {}
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
  }

  async function ensureLandmarker() {
    if (landmarker) return landmarker;
    statusBanner.hidden = false;
    statusBanner.textContent = "Loading on-device pose tracker (stays 100% in your browser)...";
    const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
    landmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: "GPU"
      },
      runningMode: "VIDEO",
      numPoses: 1
    });
    return landmarker;
  }

  async function startSession() {
    if (!gateChecks.every(function (cb) { return cb && cb.checked; })) return;
    startCameraBtn.disabled = true;
    startCameraBtn.textContent = "Starting camera...";

    gateView.hidden = true;
    summaryView.hidden = true;
    liveView.hidden = false;
    const gateBar = document.getElementById("poseGateStepBar");
    if (gateBar) gateBar.hidden = true;
    if (poseScroll) poseScroll.scrollTop = 0;
    statusBanner.hidden = false;
    statusBanner.textContent = "Requesting camera access...";
    resetCounters();

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Camera preview is not supported in this browser.");
      }

      mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facingMode,
          width: { ideal: 720 },
          height: { ideal: 1280 }
        },
        audio: false
      });

      videoEl.srcObject = mediaStream;
      videoEl.classList.toggle("is-mirrored", facingMode === "user");
      canvasEl.classList.toggle("is-mirrored", facingMode === "user");
      await videoEl.play();

      await ensureLandmarker();
      statusBanner.hidden = true;
      sessionStartMs = Date.now();
      isRunning = true;
      renderLoop();
    } catch (err) {
      stopCameraAndLoop();
      let friendly = "We could not open your camera.";
      const name = (err && err.name) || "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        friendly = "Camera permission was blocked. Please allow camera access in your browser settings and try again.";
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        friendly = "No camera was found on this device. You can still follow Wellora exercise videos anytime.";
      } else if (err && /model|wasm|fetch|network/i.test(String(err.message || ""))) {
        friendly = "The on-device posture tracker could not finish downloading. Please check your internet connection and try again.";
      } else if (err && err.message) {
        friendly = err.message;
      }
      statusBanner.hidden = false;
      statusBanner.textContent = friendly;
    } finally {
      startCameraBtn.disabled = !gateChecks.every(function (cb) { return cb && cb.checked; });
      startCameraBtn.textContent = "Start Camera Preview";
    }
  }

  function finishSession() {
    const durationSeconds = sessionStartMs ? Math.max(1, Math.round((Date.now() - sessionStartMs) / 1000)) : 0;
    stopCameraAndLoop();

    const info = MODES[activeMode];
    let rangeScore = computeAverage(rangeScores);
    let paceScore = computeAverage(paceScores);
    let symScore = computeAverage(symScores);
    let avgScore = 0;

    if (info.countsReps) {
      avgScore = repCount > 0 ? Math.round((rangeScore + paceScore + symScore) / 3) : 0;
    } else {
      const postureAvg = computeAverage(postureSamples);
      avgScore = postureAvg;
      rangeScore = postureAvg;
      paceScore = postureAvg;
      symScore = postureAvg;
    }

    lastSummary = {
      mode: info.id,
      modeLabel: info.label,
      reps: info.countsReps ? repCount : 0,
      avgScore: clamp(avgScore, 0, 100),
      rangeScore: clamp(rangeScore, 0, 100),
      paceScore: clamp(paceScore, 0, 100),
      symmetryScore: clamp(symScore, 0, 100),
      durationSeconds: durationSeconds
    };

    sumModeEl.textContent = info.label;
    sumDurationEl.textContent = formatDuration(durationSeconds);
    sumRepsEl.textContent = info.countsReps ? String(repCount) : "—";
    sumScoreEl.textContent = avgScore ? (avgScore + " / 100") : "—";
    sumRangeEl.textContent = lastSummary.rangeScore ? (lastSummary.rangeScore + "%") : "—";
    sumPaceEl.textContent = lastSummary.paceScore ? (lastSummary.paceScore + "%") : "—";
    sumSymmetryEl.textContent = lastSummary.symmetryScore ? (lastSummary.symmetryScore + "%") : "—";
    sumRangeBar.style.width = lastSummary.rangeScore + "%";
    sumPaceBar.style.width = lastSummary.paceScore + "%";
    sumSymmetryBar.style.width = lastSummary.symmetryScore + "%";
    saveSummaryBtn.disabled = false;
    saveSummaryBtn.textContent = "Save to Progress";
    saveStatusMsg.textContent = "";

    liveView.hidden = true;
    summaryView.hidden = false;
    if (poseScroll) poseScroll.scrollTop = 0;
  }

  function syncGateButton() {
    startCameraBtn.disabled = !gateChecks.every(function (cb) { return cb && cb.checked; });
  }

  gateChecks.forEach(function (cb) {
    if (cb) cb.addEventListener("change", syncGateButton);
  });

  modeButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      activeMode = MODES[btn.dataset.poseMode] ? btn.dataset.poseMode : "arm_raises";
      updateModeUi();
    });
  });

  startCameraBtn.addEventListener("click", startSession);
  stopBtn.addEventListener("click", finishSession);
  resetCountBtn.addEventListener("click", resetCounters);
  toggleSkeletonBtn.addEventListener("click", function () {
    showSkeleton = !showSkeleton;
    toggleSkeletonBtn.textContent = showSkeleton ? "Hide Outline" : "Show Outline";
    if (!showSkeleton) ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
  });
  toggleVoiceBtn.addEventListener("click", function () {
    voiceEnabled = !voiceEnabled;
    toggleVoiceBtn.textContent = voiceEnabled ? "Voice: On" : "Voice: Off";
  });
  flipCameraBtn.addEventListener("click", async function () {
    facingMode = facingMode === "user" ? "environment" : "user";
    if (isRunning) {
      stopCameraAndLoop();
      await startSession();
    }
  });
  saveSummaryBtn.addEventListener("click", function () {
    if (!lastSummary || !window.WelloraCare) return;
    window.WelloraCare.savePoseSession(activeUser, lastSummary);
    saveSummaryBtn.disabled = true;
    saveSummaryBtn.textContent = "Saved to Progress";
    saveStatusMsg.textContent = "Numeric summary saved on this device. No video or photos were stored.";
  });
  let poseGateStepper = null;
  const poseGateBar = document.getElementById("poseGateStepBar");
  const poseGateStep1 = document.getElementById("poseGateStep1");
  const poseGateStep2 = document.getElementById("poseGateStep2");
  if (window.WelloraStepper && poseGateBar && poseGateStep1 && poseGateStep2) {
    poseGateStepper = window.WelloraStepper.create({
      scrollEl: poseScroll,
      mountInto: poseGateBar,
      ariaLabel: "Camera setup steps",
      steps: [
        { el: poseGateStep1, title: "Choose Activity" },
        { el: poseGateStep2, title: "Privacy Checks" }
      ]
    });
  }

  restartSessionBtn.addEventListener("click", function () {
    summaryView.hidden = true;
    liveView.hidden = true;
    gateView.hidden = false;
    if (poseGateBar) poseGateBar.hidden = false;
    if (poseGateStepper) poseGateStepper.goTo(0, true);
    if (poseScroll) poseScroll.scrollTop = 0;
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && isRunning) {
      stopCameraAndLoop();
      statusBanner.hidden = false;
      statusBanner.textContent = "Camera paused automatically when you switched away. Tap Stop & Finish or restart anytime.";
    }
  });
  window.addEventListener("pagehide", stopCameraAndLoop);
  window.addEventListener("beforeunload", stopCameraAndLoop);

  async function init() {
    updateModeUi();
    try {
      if (typeof window.createWelloraSupabaseClient === "function") {
        const client = window.createWelloraSupabaseClient();
        const res = await client.auth.getSession();
        activeUser = res && res.data && res.data.session ? res.data.session.user : null;
      }
    } catch (e) {}
    if (window.WelloraCare) {
      window.WelloraCare.applyCalmMode(activeUser);
    }
  }

  init();
}

initPoseTracker();
