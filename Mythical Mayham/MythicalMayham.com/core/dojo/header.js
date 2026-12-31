/* Shared Reflex display v2.2.1. Animation never changes the authoritative balance. */
(() => {
  "use strict";
  const boot = document.getElementById("dojo-header-boot");
  if (!boot) return;
  let state = JSON.parse(boot.textContent);
  const characterId = state.character_id;
  const current = document.getElementById("tReflex");
  const maximum = document.getElementById("tMaxReflex");
  const timer = document.getElementById("reflex_timer");
  const clock = window.CCServerClock;
  let refreshing = false;
  let visual = null;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");

  function displayAmount(amount, animate) {
    const previous = visual;
    if (animate && previous?.target === amount) return;
    const animation = { value: previous?.value ?? amount, target: amount };
    visual = animation;
    const from = animation.value;
    const paint = () => {
      const value = String(Math.round(animation.value));
      if (current.textContent !== value) current.textContent = value;
    };
    if (
      !animate ||
      !previous ||
      reducedMotion?.matches ||
      document.hidden ||
      from === amount
    ) {
      animation.value = amount;
      paint();
      return;
    }
    const start = performance.now();
    function frame(now) {
      if (visual !== animation) return;
      const progress = Math.min(1, Math.max(0, (now - start) / 600));
      animation.value =
        progress === 1 ? amount : from + (amount - from) * progress;
      paint();
      if (progress < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function render(instant = clock.now(), animate = true) {
    const now =
      instant === null ? state.server_time : Math.floor(instant / 1000);
    const ticks =
      state.next_at === null
        ? 0
        : Math.max(0, Math.floor((now - state.next_at) / state.interval) + 1);
    const amount = Math.min(state.capacity, state.current + ticks);
    const remaining =
      state.next_at === null || instant === null
        ? null
        : clock.secondsUntil(
            (state.next_at + ticks * state.interval) * 1000,
            instant,
          );
    displayAmount(amount, animate);
    maximum.textContent = String(state.capacity);
    timer.textContent =
      amount === state.capacity
        ? "Full Reflex"
        : remaining === null
          ? "Syncing…"
          : `+1 Reflex in ${clock.format(remaining)}`;
  }

  function accept(next, animate = true) {
    if (
      !next ||
      next.character_id !== characterId ||
      !Number.isInteger(next.current) ||
      !Number.isInteger(next.revision) ||
      !Number.isFinite(next.server_time)
    )
      return;
    if (
      next.revision < state.revision ||
      (next.revision === state.revision && next.server_time < state.server_time)
    )
      return;
    state = next;
    if (!animate) render(clock.now(), false);
    clock.repaint();
    if (clock.now() === null) render();
  }
  window.CCDojoHeader = { accept };

  async function refresh() {
    if (refreshing || document.hidden) return;
    refreshing = true;
    const started = clock.mark();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch("dojo_api.php?view=reflex", {
        cache: "no-store",
        credentials: "same-origin",
        signal: controller.signal,
      });
      const body = await response.json();
      if (response.ok && body.success) {
        accept(body.data);
        clock.sync(body.server_time_ms, started);
      }
    } catch {
      /* Retain the last confirmed balance until the next refresh. */
    } finally {
      clearTimeout(timeout);
      refreshing = false;
    }
  }

  function openDojo() {
    if (typeof window.setCurrentNavTab === "function")
      window.setCurrentNavTab("dojo");
    if (typeof window.setPage === "function") window.setPage("dojo");
  }
  const cell = document.getElementById("allReflex");
  cell.addEventListener("click", openDojo);
  cell.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openDojo();
    }
  });
  const nav = document.getElementById("dojo");
  nav.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openDojo();
    }
  });
  let unsubscribe = clock.subscribe(render);
  window.addEventListener("pagehide", () => {
    unsubscribe?.();
    unsubscribe = null;
  });
  window.addEventListener("pageshow", () => {
    if (!unsubscribe) unsubscribe = clock.subscribe(render);
    void refresh();
  });
  setInterval(refresh, 60000);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void refresh();
  });
  render();
})();
