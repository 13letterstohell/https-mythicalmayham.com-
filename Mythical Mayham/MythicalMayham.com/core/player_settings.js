/* Player preferences shared by the portal header and its fight frames. */
(() => {
    'use strict';

    function inheritedSettings() {
        try {
            let frame = window;
            while (frame !== frame.parent) {
                frame = frame.parent;
                if (frame.CCPlayerSettings) return frame.CCPlayerSettings;
            }
        } catch (_) { /* A standalone frame may have a cross-origin parent. */ }
        return null;
    }

    function createSettings() {
        const keys = {
            muted: 'muteSound',
            animations: 'cc.fight.animations'
        };
        const values = { muted: false, animations: true };
        let notify = () => {};

        function read(key) {
            try {
                const saved = window.localStorage.getItem(keys[key]);
                values[key] = key === 'muted' ? Boolean(saved) : saved !== 'off';
            } catch (_) { /* Keep this tab's in-memory choice. */ }
        }

        for (const key of Object.keys(keys)) read(key);
        window.addEventListener('storage', event => {
            for (const key of Object.keys(keys)) {
                if (event.key === keys[key] || event.key === null) read(key);
            }
            notify();
        });

        return {
            get muted() { return values.muted; },
            get animations() { return values.animations; },
            set(key, enabled) {
                if (!Object.prototype.hasOwnProperty.call(keys, key)) return;
                values[key] = Boolean(enabled);
                let saved = true;
                try {
                    if (key === 'muted') {
                        if (enabled) window.localStorage.setItem(keys[key], 'true');
                        else window.localStorage.removeItem(keys[key]);
                    } else {
                        if (enabled) window.localStorage.removeItem(keys[key]);
                        else window.localStorage.setItem(keys[key], 'off');
                    }
                } catch (_) { saved = false; }
                notify();
                return saved;
            },
            onPanelChange(listener) { notify = listener; }
        };
    }

    const settings = window.CCPlayerSettings || inheritedSettings() || createSettings();
    window.CCPlayerSettings = settings;

    function bindPanel() {
        const open = document.getElementById('cc-settings-open');
        if (!open) return;
        const panel = document.getElementById('cc-player-settings');
        const close = panel.querySelector('[data-settings-close]');
        const inputs = Array.from(panel.querySelectorAll('input[data-setting]'));
        const notice = panel.querySelector('[role="status"]');
        function render() {
            for (const input of inputs) {
                input.checked = input.dataset.setting === 'audio' ? !settings.muted : settings[input.dataset.setting];
            }
        }
        function positionPanel() {
            panel.style.setProperty('--row-bottom', open.getBoundingClientRect().bottom + 'px');
        }
        function closed() {
            window.removeEventListener('resize', positionPanel);
            open.setAttribute('aria-expanded', 'false');
            open.focus();
        }
        const native = typeof panel.showModal === 'function';
        function dismiss() {
            if (native) panel.close();
            else { panel.removeAttribute('open'); closed(); }
        }
        open.addEventListener('click', () => {
            if (panel.hasAttribute('open')) return;
            render();
            positionPanel();
            window.addEventListener('resize', positionPanel);
            if (native) panel.showModal();
            else panel.setAttribute('open', '');
            open.setAttribute('aria-expanded', 'true');
            close.focus();
        });
        close.addEventListener('click', dismiss);
        panel.addEventListener('close', closed);
        panel.addEventListener('keydown', event => {
            if (!native && event.key === 'Escape') dismiss();
        });
        panel.addEventListener('click', event => {
            if (event.target !== panel) return;
            const rect = panel.getBoundingClientRect();
            if (event.clientX < rect.left || event.clientX >= rect.right ||
                event.clientY < rect.top || event.clientY >= rect.bottom) dismiss();
        });
        panel.addEventListener('change', event => {
            const input = event.target;
            if (!inputs.includes(input)) return;
            // Fight frames and older tabs still use the original muteSound preference.
            const saved = input.dataset.setting === 'audio'
                ? settings.set('muted', !input.checked)
                : settings.set(input.dataset.setting, input.checked);
            notice.textContent = saved ? '' : 'Browser storage is unavailable. This choice lasts for this tab.';
        });
        settings.onPanelChange(render);
        render();
        open.hidden = false;
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindPanel, {once:true});
    else bindPanel();
})();
