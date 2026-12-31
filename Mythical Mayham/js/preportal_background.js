(function () {
  'use strict';

  const avatarFiles = Array.isArray(window.ccPrePortalAvatars)
      ? window.ccPrePortalAvatars.slice().filter(Boolean)
      : [];

  const container = document.getElementById('avatarBackground');
  if (!container || avatarFiles.length === 0) return;

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BASE_SIZE = 110;
  const MIN_MULT = 0.70;
  const MAX_MULT = 1.30;
  const DURATION_MIN = 105;
  const DURATION_MAX = 170;
  const STORAGE_KEY = 'cc_preportal_avatar_scene_v2';
  const SCENE_MAX_AGE_MS = 6 * 60 * 60 * 1000;

  function viewportBucket(width) {
      if (width < 600) return 'mobile';
      if (width < 1100) return 'tablet';
      return 'desktop';
  }

  function maxTilesForWidth(width) {
      if (width < 600) return Math.min(avatarFiles.length, 42);
      if (width < 1100) return Math.min(avatarFiles.length, 72);
      return avatarFiles.length;
  }

  function shuffle(items) {
      for (let i = items.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [items[i], items[j]] = [items[j], items[i]];
      }
      return items;
  }

  function signature() {
      // PHP sorts the list, so the same pre-portal pages produce the same signature.
      return avatarFiles.join('|');
  }

  function readScene(width) {
      try {
          const raw = window.sessionStorage.getItem(STORAGE_KEY);
          if (!raw) return null;
          const scene = JSON.parse(raw);
          if (!scene || scene.version !== 2 || !Array.isArray(scene.items)) return null;
          if (scene.signature !== signature()) return null;
          if (scene.bucket !== viewportBucket(width)) return null;
          if (!Number.isFinite(scene.startedAt) || Date.now() - scene.startedAt > SCENE_MAX_AGE_MS) return null;
          return scene;
      } catch (e) {
          return null;
      }
  }

  function createScene(width) {
      const maxTiles = maxTilesForWidth(width);
      const selected = shuffle(avatarFiles.slice()).slice(0, maxTiles);
      const startedAt = Date.now();

      const scene = {
          version: 2,
          signature: signature(),
          bucket: viewportBucket(width),
          startedAt: startedAt,
          items: selected.map(function (avatar) {
              const duration = DURATION_MIN + Math.random() * (DURATION_MAX - DURATION_MIN);
              return {
                  avatar: avatar,
                  sizeMult: MIN_MULT + Math.random() * (MAX_MULT - MIN_MULT),
                  xNorm: Math.random(),
                  duration: duration,
                  // Start each avatar at a different point in its path.
                  initialPhase: Math.random() * duration
              };
          })
      };

      try {
          window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(scene));
      } catch (e) {
          // sessionStorage can be disabled; the scene still works for this page.
      }

      return scene;
  }

  function getScene(width) {
      return readScene(width) || createScene(width);
  }

  function renderScene() {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const scene = getScene(rect.width);
      const elapsedSeconds = Math.max(0, (Date.now() - scene.startedAt) / 1000);
      container.innerHTML = '';

      scene.items.forEach(function (item) {
          const img = document.createElement('img');
          img.src = '/assets/pfps/' + item.avatar;
          img.alt = '';
          img.className = 'avatar-tile';

          const size = BASE_SIZE * item.sizeMult;
          img.style.width = size + 'px';
          img.style.height = size + 'px';

          const xMax = rect.width + size;
          img.style.left = (item.xNorm * xMax - size * 0.5) + 'px';

          if (reducedMotion) {
              // Deterministic still placement based on the saved phase.
              const progress = (item.initialPhase % item.duration) / item.duration;
              img.style.top = Math.max(0, (1 - progress) * Math.max(1, rect.height - size)) + 'px';
              img.style.animation = 'none';
          } else {
              img.style.top = (rect.height + size) + 'px';
              img.style.animationDuration = item.duration + 's';

              // This is the key to cross-page continuity. The new document rebuilds
              // the same scene at the phase it would have reached had the old page
              // never unloaded.
              const phase = (item.initialPhase + elapsedSeconds) % item.duration;
              img.style.animationDelay = (-phase) + 's';
          }

          container.appendChild(img);
      });
  }

  // Render as soon as layout exists; don't wait for every page asset.
  if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', renderScene, { once: true });
  } else {
      renderScene();
  }

  let resizeTimeout;
  window.addEventListener('resize', function () {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(renderScene, 250);
  });
})();
