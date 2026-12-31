/* One server-calibrated clock and display tick for the header and its child pages. */
(() => {
  "use strict";
  if (window.CCServerClock) return;
  try {
    if (window.parent !== window && window.parent.CCServerClock) {
      window.CCServerClock = window.parent.CCServerClock;
      return;
    }
  } catch {
    /* Standalone/cross-origin page gets its own calibrated clock. */
  }

  const listeners = new Set();
  let anchorServer = null;
  let anchorLocal = 0;
  let newestRequest = -Infinity;
  let bestRoundTrip = Infinity;
  let lastSample = -Infinity;
  let timer = null;
  const mark = () => performance.now();
  const now = () =>
    anchorServer === null ? null : anchorServer + mark() - anchorLocal;

  function repaint() {
    clearTimeout(timer);
    const instant = now();
    if (instant === null) return;
    // Every listener receives exactly the same instant and rounding basis.
    for (const callback of [...listeners]) {
      try {
        callback(instant);
      } catch (error) {
        console.error("Countdown display:", error);
      }
    }
    const current = now();
    if (listeners.size)
      timer = setTimeout(repaint, Math.max(4, 1000 - (current % 1000) + 1));
  }

  function sync(serverTimeMs, started) {
    const received = mark();
    const timestamp = Number(serverTimeMs);
    if (
      !Number.isFinite(timestamp) ||
      timestamp <= 0 ||
      !Number.isFinite(started) ||
      started > received ||
      started < newestRequest
    )
      return false;
    const roundTrip = received - started;
    // Prefer quick samples. A slow response must not drag an established clock back.
    if (
      anchorServer !== null &&
      received - lastSample < 60000 &&
      roundTrip > bestRoundTrip * 1.5 + 20
    )
      return false;
    bestRoundTrip =
      received - lastSample >= 60000
        ? roundTrip
        : Math.min(bestRoundTrip, roundTrip);
    anchorServer = timestamp + roundTrip / 2;
    anchorLocal = received;
    newestRequest = started;
    lastSample = received;
    repaint();
    return true;
  }

  function subscribe(callback) {
    listeners.add(callback);
    repaint();
    return () => {
      listeners.delete(callback);
      if (!listeners.size) clearTimeout(timer);
    };
  }
  const secondsUntil = (targetMs, instant = now()) =>
    instant === null
      ? null
      : Math.max(0, Math.ceil((targetMs - instant) / 1000));
  const nextBoundary = (intervalSeconds, instant = now()) =>
    instant === null
      ? null
      : (Math.floor(instant / (intervalSeconds * 1000)) + 1) *
        intervalSeconds *
        1000;
  const format = (seconds) =>
    `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  window.CCServerClock = {
    mark,
    now,
    sync,
    subscribe,
    repaint,
    secondsUntil,
    nextBoundary,
    format,
  };
  document.addEventListener("visibilitychange", repaint);
  window.addEventListener("pageshow", repaint);
  window.addEventListener("pagehide", () => clearTimeout(timer));
})();
