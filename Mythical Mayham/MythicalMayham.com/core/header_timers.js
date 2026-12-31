/* Existing health/energy/catnip schedules, rendered from the shared server clock. */
(() => {
  "use strict";
  const boot = document.getElementById("header-timers-boot");
  if (!boot || !window.CCServerClock) return;
  const config = JSON.parse(boot.textContent);
  const clock = window.CCServerClock;
  // These are the existing header intervals. All are anchored to whole-minute ticks.
  const schedules = [
    {
      id: "health_timer",
      interval: 300,
      amount: config.health_label,
      resource: "health",
      current: "current_health",
      maximum: "max_health",
      full: "Full health!",
      animation: "allHealth",
    },
    {
      id: "energy_timer",
      interval: 180,
      amount: config.energy_label,
      resource: "energy",
      current: "current_energy",
      maximum: "max_energy",
      full: "Full energy!",
      animation: "allEnergy",
    },
    {
      id: "catnip_timer",
      interval: 3600,
      amount: "Refreshes in: ",
      animation: "catnip",
    },
  ];
  const stats = {};
  const seen = new Map();
  let generation = 0;
  let fetching = false;
  let controller = null;
  let refreshAfterFetch = false;

  function acceptStats(data, fromRequest = false) {
    if (!data) return;
    if (!fromRequest) generation++;
    for (const key of [
      "current_health",
      "max_health",
      "current_energy",
      "max_energy",
    ]) {
      if (data[key] != null) stats[key] = normalizeExactInteger(data[key]);
    }
    // The same confirmed response supplies effective caps and rounded regen amounts.
    // A fight hydrate without rate metadata leaves the last known rate intact.
    for (const schedule of schedules) {
      const rounded = data.dojo_regen?.[schedule.resource]?.rounded;
      if (typeof rounded !== 'string' || !/^\d+$/.test(rounded)) continue;
      const amount = rounded.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      schedule.amount = '+' + amount +
        ' ' + (schedule.resource === 'health' ? 'Health' : 'Energy') + ' in: ';
    }
    clock.repaint();
  }

  async function fetchData() {
    if (fetching) {
      refreshAfterFetch = true;
      return;
    }
    fetching = true;
    const started = clock.mark();
    const snapshot = generation;
    controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch("fetch_last_updates.php", {
        cache: "no-store",
        credentials: "same-origin",
        signal: controller.signal,
      });
      if (!response.ok) throw Error("Header clock request failed.");
      const data = await response.json();
      if (snapshot === generation) acceptStats(data, true);
      clock.sync(data.server_time_ms, started);
    } catch {
      /* Keep the last calibrated clock and confirmed amounts; retry on next refresh. */
    } finally {
      clearTimeout(timeout);
      fetching = false;
      if (refreshAfterFetch) {
        refreshAfterFetch = false;
        void fetchData();
      }
    }
  }

  function render(instant) {
    let refreshStats = false;
    for (const schedule of schedules) {
      const element = document.getElementById(schedule.id);
      if (!element) continue;
      const period = Math.floor(instant / (schedule.interval * 1000));
      const previous = seen.get(schedule.id);
      if (previous === undefined || period > previous)
        seen.set(schedule.id, period);
      if (previous !== undefined && period > previous && !document.hidden) {
        refreshStats = true;
        if (typeof statUpdatedAnimation === "function")
          statUpdatedAnimation(schedule.animation, 3);
      }
      const full =
        schedule.current &&
        stats[schedule.current] !== undefined &&
        stats[schedule.current] === stats[schedule.maximum];
      element.textContent = full
        ? schedule.full
        : schedule.amount +
          clock.format(
            clock.secondsUntil(
              clock.nextBoundary(schedule.interval, instant),
              instant,
            ),
          );
    }
    // One existing stats request when multiple resource boundaries coincide.
    if (refreshStats) {
      if (typeof fetchCharacterStats === "function") {
        Promise.resolve(fetchCharacterStats()).catch(() => {});
      }
      void fetchData();
    }
  }

  window.receiveHeaderStats = (data) => acceptStats(data);
  window.receiveRegenFromFight = (hydrate) => {
    if (!hydrate) return;
    acceptStats({
      current_health: hydrate.attacker?.health?.current,
      max_health: hydrate.attacker?.health?.max,
      current_energy: hydrate.attacker?.energy?.current,
      max_energy: hydrate.attacker?.energy?.max,
    });
    // Per-cat *_last_update fields do not determine the shared schedule.
  };
  window.updateCountdownTimers = () => clock.repaint();
  window.fetchData = fetchData;
  for (const schedule of schedules) {
    const node = document.getElementById(schedule.id);
    if (node) node.textContent = "Syncing…";
  }
  let unsubscribe = clock.subscribe(render);
  void fetchData();
  const poll = setInterval(() => {
    if (!document.hidden) void fetchData();
  }, 60000);
  window.addEventListener("focus", () => {
    void fetchData();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void fetchData();
  });
  window.addEventListener("pageshow", () => {
    if (!unsubscribe) unsubscribe = clock.subscribe(render);
    void fetchData();
  });
  window.addEventListener("pagehide", (event) => {
    unsubscribe?.();
    unsubscribe = null;
    if (!event.persisted) {
      clearInterval(poll);
      refreshAfterFetch = false;
      controller?.abort();
    }
  });
})();
