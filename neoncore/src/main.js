// src/main.js

const STATE = {
  MENU: 0,
  SHOP: 1,
  PLAYING: 2,
  LEVEL_UP: 3,
  GAME_OVER: 4,
  PAUSED: 5,
  CHARACTER: 6,
  ARSENAL: 7,
  SANCTUM_HUB: 8
};

let currentState = STATE.MENU;
let lastTime = 0;
let appBackgrounded = false;
let rafLoopScheduled = false;
let lastPlayFrameAt = 0;
let lastMenuFrameAt = 0;
let menuSideSlotsDirty = true;
const MIN_PLAY_FRAME_MS = 1000 / 62;
const MIN_MENU_FRAME_MS = 1000 / 30;
let game = null;
let currentPerkChoices = [];
let revivesUsed = 0; // Track revives in the current run
let currentRerollCount = 0;
let currentRerollChoices = 3;
let currentLevelUpIgnoreMinLevel = false;
let currentPerkTab = 'void';
let hasDoubledCurrency = false;
let currentCarouselSlot = 1;

function _ensureNeonNoticeUi() {
  if (typeof document === 'undefined' || !document.head || !document.body) return null;
  if (!document.getElementById('neonNoticeStyles')) {
    const style = document.createElement('style');
    style.id = 'neonNoticeStyles';
    style.textContent = `
      #neonNoticeHost {
        position: fixed;
        top: calc(env(safe-area-inset-top, 0px) + 18px);
        left: 50%;
        transform: translateX(-50%);
        z-index: 12000;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        width: min(92vw, 440px);
        pointer-events: none;
      }
      .nc-notice-card {
        position: relative;
        width: 100%;
        pointer-events: auto;
        background: linear-gradient(155deg, rgba(8, 17, 36, 0.96), rgba(4, 9, 22, 0.94));
        border: 1px solid var(--nc-tone, #00ffff);
        border-radius: 12px;
        padding: 13px 16px 15px 16px;
        color: #e6f6ff;
        font-family: 'Orbitron', 'Rajdhani', system-ui, -apple-system, sans-serif;
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.65), 0 0 18px color-mix(in srgb, var(--nc-tone, #00ffff) 28%, transparent);
        overflow: hidden;
        cursor: pointer;
        opacity: 0;
        transform: translateY(-10px) scale(0.98);
        transition: opacity 0.2s ease, transform 0.2s ease;
      }
      .nc-notice-card.show {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
      .nc-notice-title {
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 1.6px;
        text-transform: uppercase;
        color: var(--nc-tone, #00ffff);
        margin-bottom: 5px;
      }
      .nc-notice-msg {
        font-size: 15px;
        line-height: 1.45;
        color: #dceeff;
        font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
        font-weight: 500;
      }
      .nc-notice-bar {
        position: absolute;
        left: 0;
        bottom: 0;
        height: 3px;
        width: 100%;
        background: var(--nc-tone, #00ffff);
        transform-origin: left center;
        animation: ncNoticeDrain var(--nc-dur, 3200ms) linear forwards;
      }
      @keyframes ncNoticeDrain {
        from { transform: scaleX(1); }
        to { transform: scaleX(0); }
      }
      #neonConfirmBackdrop {
        position: fixed;
        inset: 0;
        z-index: 12500;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        background: rgba(2, 6, 16, 0.78);
        backdrop-filter: blur(8px);
      }
      .nc-confirm-dialog {
        width: min(94vw, 520px);
        background: linear-gradient(160deg, rgba(10, 20, 42, 0.98), rgba(5, 10, 24, 0.97));
        border: 1px solid var(--nc-tone, #ff3366);
        border-radius: 14px;
        padding: 24px 22px 20px 22px;
        color: #eef7ff;
        box-shadow: 0 22px 60px rgba(0, 0, 0, 0.75), 0 0 24px color-mix(in srgb, var(--nc-tone, #ff3366) 28%, transparent);
      }
      .nc-confirm-title {
        font-family: 'Orbitron', system-ui, sans-serif;
        font-size: 18px;
        font-weight: 800;
        letter-spacing: 1.4px;
        text-transform: uppercase;
        color: var(--nc-tone, #ff3366);
        margin-bottom: 10px;
      }
      .nc-confirm-msg {
        font-size: 16px;
        line-height: 1.5;
        color: #cfe6ff;
        margin-bottom: 22px;
      }
      .nc-confirm-actions {
        display: flex;
        gap: 10px;
        justify-content: flex-end;
      }
      .nc-confirm-btn {
        min-height: 44px;
        padding: 10px 20px;
        border-radius: 8px;
        font-family: 'Orbitron', system-ui, sans-serif;
        font-size: 14px;
        font-weight: 700;
        letter-spacing: 1px;
        cursor: pointer;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(15, 28, 52, 0.85);
        color: #cbd5e1;
      }
      .nc-confirm-btn.primary {
        border-color: var(--nc-tone, #ff3366);
        background: color-mix(in srgb, var(--nc-tone, #ff3366) 22%, rgba(8, 16, 32, 0.95));
        color: #ffffff;
      }
    `;
    document.head.appendChild(style);
  }
  let host = document.getElementById('neonNoticeHost');
  if (!host) {
    host = document.createElement('div');
    host.id = 'neonNoticeHost';
    host.setAttribute('aria-live', 'polite');
    document.body.appendChild(host);
  }
  return host;
}

function showNeonNotice(message, opts = {}) {
  const toneColors = {
    info: '#00ffff',
    warn: '#ffb703',
    danger: '#ff3366',
    success: '#22ffaa'
  };
  const tone = opts.tone || 'warn';
  const toneColor = toneColors[tone] || toneColors.warn;
  const title = opts.title || (tone === 'danger' ? 'SYSTEM ALERT' : (tone === 'info' ? 'SYSTEM NOTICE' : 'NOTICE'));
  const duration = Math.max(1400, Number(opts.duration) || 3200);
  if (typeof NeonAudio !== 'undefined' && NeonAudio && typeof NeonAudio.playClick === 'function') {
    try { NeonAudio.playClick(); } catch (_) {}
  }
  const host = _ensureNeonNoticeUi();
  if (!host) return null;
  while (host.children.length >= 2) {
    host.removeChild(host.firstChild);
  }
  const card = document.createElement('div');
  card.className = 'nc-notice-card';
  card.style.setProperty('--nc-tone', toneColor);
  card.style.setProperty('--nc-dur', `${duration}ms`);

  const titleEl = document.createElement('div');
  titleEl.className = 'nc-notice-title';
  titleEl.textContent = title;
  const msgEl = document.createElement('div');
  msgEl.className = 'nc-notice-msg';
  msgEl.textContent = String(message || '');
  const barEl = document.createElement('div');
  barEl.className = 'nc-notice-bar';

  card.appendChild(titleEl);
  card.appendChild(msgEl);
  card.appendChild(barEl);
  host.appendChild(card);

  const dismiss = () => {
    if (!card.parentNode) return;
    card.classList.remove('show');
    setTimeout(() => {
      if (card.parentNode) card.parentNode.removeChild(card);
    }, 200);
  };
  card.addEventListener('click', dismiss);
  requestAnimationFrame(() => card.classList.add('show'));
  setTimeout(dismiss, duration);
  return card;
}

function showNeonConfirm(opts = {}) {
  const host = _ensureNeonNoticeUi();
  if (!host || typeof document === 'undefined' || !document.body) {
    return Promise.resolve(false);
  }
  const prev = document.getElementById('neonConfirmBackdrop');
  if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

  const toneColors = {
    info: '#00ffff',
    warn: '#ffb703',
    danger: '#ff3366'
  };
  const toneColor = toneColors[opts.tone || 'danger'] || toneColors.danger;

  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.id = 'neonConfirmBackdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');

    const dialog = document.createElement('div');
    dialog.className = 'nc-confirm-dialog';
    dialog.style.setProperty('--nc-tone', toneColor);

    const titleEl = document.createElement('div');
    titleEl.className = 'nc-confirm-title';
    titleEl.textContent = opts.title || 'CONFIRM ACTION';

    const msgEl = document.createElement('div');
    msgEl.className = 'nc-confirm-msg';
    msgEl.textContent = String(opts.message || '');

    const actions = document.createElement('div');
    actions.className = 'nc-confirm-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'nc-confirm-btn';
    cancelBtn.textContent = opts.cancelLabel || 'CANCEL';

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'nc-confirm-btn primary';
    confirmBtn.textContent = opts.confirmLabel || 'CONFIRM';

    actions.appendChild(cancelBtn);
    actions.appendChild(confirmBtn);
    dialog.appendChild(titleEl);
    dialog.appendChild(msgEl);
    dialog.appendChild(actions);
    backdrop.appendChild(dialog);
    document.body.appendChild(backdrop);

    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('keydown', onKey);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      resolve(Boolean(ok));
    };
    const onKey = (ev) => {
      if (ev.code === 'Escape') finish(false);
    };
    window.addEventListener('keydown', onKey);
    cancelBtn.addEventListener('click', () => finish(false));
    confirmBtn.addEventListener('click', () => finish(true));
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) finish(false);
    });
  });
}

if (typeof window !== 'undefined') {
  window.showNeonNotice = showNeonNotice;
  window.showNeonConfirm = showNeonConfirm;
}

function _applyNativeShellSafeAreaFix(force = false) {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.documentElement) return false;
  const isNative = Boolean(force || window.OtterAdsChannel || window.OtterStorageChannel || window.OtterHapticsChannel);
  if (!isNative) return false;
  document.documentElement.classList.add('nc-native-shell');
  if (document.head && !document.getElementById('neonNativeShellFix')) {
    const style = document.createElement('style');
    style.id = 'neonNativeShellFix';
    style.textContent = `
      html.nc-native-shell #inGameHud {
        padding-top: 0px !important;
        padding-bottom: 0px !important;
      }
      html.nc-native-shell #inGameHud .hud-top {
        padding-top: 4px !important;
      }
      html.nc-native-shell #shopMenu:not(.hidden),
      html.nc-native-shell #arsenalMenu:not(.hidden),
      html.nc-native-shell #sanctumHubMenu:not(.hidden),
      html.nc-native-shell #mainMenu:not(.hidden),
      html.nc-native-shell #pauseMenu:not(.hidden),
      html.nc-native-shell #levelUpMenu:not(.hidden) {
        padding-top: 12px !important;
        padding-bottom: 12px !important;
      }
      html.nc-native-shell #menuCurrencyBadge { top: 10px !important; }
      html.nc-native-shell .btn-floating { top: 12px !important; }
      html.nc-native-shell #neonNoticeHost { top: 12px !important; }
    `;
    document.head.appendChild(style);
  }
  return true;
}

if (typeof window !== 'undefined') {
  window._applyNativeShellSafeAreaFix = _applyNativeShellSafeAreaFix;
  _applyNativeShellSafeAreaFix(false);
}

let _adReqSeq = 0;
const _pendingAdCallbacks = new Map();

if (typeof window !== 'undefined') {
  window.__onOtterAdResult = (requestId, granted) => {
    const entry = _pendingAdCallbacks.get(requestId);
    if (!entry) return;
    _pendingAdCallbacks.delete(requestId);
    if (entry.timer) clearTimeout(entry.timer);
    entry.resolve(Boolean(granted));
  };
}

const NeonAds = {
  WEB_INTERSTITIAL_COOLDOWN_MS: 7 * 60 * 1000,
  _lastWebInterstitialAt: 0,
  _adPlaybackSuspended: false,
  _savedMasterGain: null,

  isNativeApp() {
    return (
      typeof window !== 'undefined' &&
      Boolean(window.OtterAdsChannel && typeof window.OtterAdsChannel.postMessage === 'function')
    );
  },

  isWebH5AdsReady() {
    return typeof window !== 'undefined' && typeof window.adBreak === 'function';
  },

  isRewardedAvailable() {
    return this.isNativeApp() || this.isWebH5AdsReady();
  },

  syncWebAdConfig() {
    if (this.isNativeApp() || typeof window === 'undefined' || typeof window.adConfig !== 'function') return;
    try {
      const muted = typeof Meta !== 'undefined' && Boolean(Meta.isSoundMuted && Meta.isSoundMuted());
      window.adConfig({
        preloadAdBreaks: 'on',
        sound: muted ? 'off' : 'on'
      });
    } catch (_) {}
  },

  _setAdPlaybackSuspended(active) {
    const shouldSuspend = Boolean(active);
    if (shouldSuspend) {
      if (this._adPlaybackSuspended) return;
      this._adPlaybackSuspended = true;
      if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.pause === 'function') {
        NeonMusic.pause();
      }
      if (typeof NeonAudio !== 'undefined') {
        if (NeonAudio.master && NeonAudio.master.gain) {
          this._savedMasterGain = NeonAudio.master.gain.value;
          NeonAudio.master.gain.value = 0;
        }
        if (NeonAudio.ctx && NeonAudio.ctx.state === 'running' && typeof NeonAudio.ctx.suspend === 'function') {
          NeonAudio.ctx.suspend().catch(() => {});
        }
      }
      if (typeof Input !== 'undefined') {
        Input.paused = true;
        if (Input.reset) Input.reset();
      }
      return;
    }

    if (!this._adPlaybackSuspended) return;
    this._adPlaybackSuspended = false;
    if (typeof NeonAudio !== 'undefined') {
      const muted = typeof NeonAudio._isMuted === 'function' && NeonAudio._isMuted();
      if (NeonAudio.master && NeonAudio.master.gain && this._savedMasterGain !== null) {
        NeonAudio.master.gain.value = muted ? 0 : this._savedMasterGain;
      }
      this._savedMasterGain = null;
      if (!muted && NeonAudio.ctx && NeonAudio.ctx.state === 'suspended' && typeof NeonAudio.ctx.resume === 'function') {
        NeonAudio.ctx.resume().catch(() => {});
      }
    }
    if (typeof Input !== 'undefined') {
      Input.paused = !(typeof currentState !== 'undefined' && typeof STATE !== 'undefined' && currentState === STATE.PLAYING);
      if (Input.reset) Input.reset();
    }
    if (typeof performance !== 'undefined') {
      lastTime = performance.now();
    }
    if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.syncPlayback === 'function') {
      NeonMusic.syncPlayback();
    }
  },

  async showRewarded(placement) {
    if (typeof Input !== 'undefined' && Input.reset) Input.reset();

    if (this.isNativeApp()) {
      const requestId = `ad_${++_adReqSeq}`;
      const granted = await new Promise((resolve) => {
        const timer = setTimeout(() => {
          _pendingAdCallbacks.delete(requestId);
          resolve(false);
        }, 65000);
        _pendingAdCallbacks.set(requestId, { resolve, timer });
        try {
          window.OtterAdsChannel.postMessage(
            JSON.stringify({ action: 'showRewarded', placement, requestId })
          );
        } catch (_) {
          clearTimeout(timer);
          _pendingAdCallbacks.delete(requestId);
          resolve(false);
        }
      });
      lastTime = performance.now();
      return Boolean(granted);
    }

    if (this.isWebH5AdsReady()) {
      if (typeof window !== 'undefined' && window.__neonAdSenseScriptFailed) {
        if (typeof showNeonNotice === 'function') {
          showNeonNotice('Werbung aktuell nicht verfügbar (AdBlocker aktiv?)', 'info');
        }
        return false;
      }
      this.syncWebAdConfig();
      const result = await new Promise((resolve) => {
        let settled = false;
        let adStarted = false;
        let initTimer = null;
        let maxTimer = null;
        const finish = (ok, reason = 'done') => {
          if (settled) return;
          settled = true;
          if (initTimer) clearTimeout(initTimer);
          if (maxTimer) clearTimeout(maxTimer);
          this._setAdPlaybackSuspended(false);
          resolve({ ok: Boolean(ok), reason });
        };
        initTimer = setTimeout(() => {
          if (!adStarted) finish(false, 'unavailable');
        }, 4500);
        maxTimer = setTimeout(() => finish(false, 'timeout'), 65000);
        try {
          window.adBreak({
            type: 'reward',
            name: placement,
            beforeAd: () => {
              adStarted = true;
              if (initTimer) clearTimeout(initTimer);
              this._setAdPlaybackSuspended(true);
            },
            afterAd: () => {
              this._setAdPlaybackSuspended(false);
            },
            beforeReward: (showAdFn) => {
              adStarted = true;
              if (initTimer) clearTimeout(initTimer);
              if (typeof showAdFn === 'function') showAdFn();
              else finish(false, 'unavailable');
            },
            adViewed: () => finish(true, 'viewed'),
            adDismissed: () => finish(false, 'dismissed'),
            adBreakDone: (info) => {
              this._setAdPlaybackSuspended(false);
              if (!settled) {
                finish(
                  Boolean(info && info.breakStatus === 'viewed'),
                  (info && info.breakStatus) || 'done'
                );
              }
            }
          });
        } catch (_) {
          finish(false, 'error');
        }
      });
      if (!result.ok && result.reason !== 'dismissed' && typeof showNeonNotice === 'function') {
        showNeonNotice('Werbespot gerade nicht verfügbar — bitte später erneut versuchen.', 'info');
      }
      NeonAnalytics.track('neoncore_ad_rewarded', {
        placement: String(placement || ''),
        status: result.ok ? 'viewed' : String(result.reason || 'failed')
      });
      lastTime = performance.now();
      return Boolean(result.ok);
    }

    return false;
  },

  async maybeShowInterstitial(placement) {
    if (this.isNativeApp()) {
      const requestId = `int_${++_adReqSeq}`;
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          _pendingAdCallbacks.delete(requestId);
          resolve(false);
        }, 45000);
        _pendingAdCallbacks.set(requestId, { resolve, timer });
        try {
          window.OtterAdsChannel.postMessage(
            JSON.stringify({ action: 'showInterstitial', placement, requestId })
          );
        } catch (_) {
          clearTimeout(timer);
          _pendingAdCallbacks.delete(requestId);
          resolve(false);
        }
      });
      lastTime = performance.now();
      return;
    }

    if (this.isWebH5AdsReady()) {
      if (typeof window !== 'undefined' && window.__neonAdSenseScriptFailed) return;
      const now = Date.now();
      if (this._lastWebInterstitialAt && (now - this._lastWebInterstitialAt) < this.WEB_INTERSTITIAL_COOLDOWN_MS) {
        return;
      }
      this.syncWebAdConfig();
      await new Promise((resolve) => {
        let settled = false;
        let adStarted = false;
        let initTimer = null;
        let maxTimer = null;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (initTimer) clearTimeout(initTimer);
          if (maxTimer) clearTimeout(maxTimer);
          this._setAdPlaybackSuspended(false);
          resolve();
        };
        initTimer = setTimeout(() => {
          if (!adStarted) finish();
        }, 4500);
        maxTimer = setTimeout(finish, 20000);
        try {
          window.adBreak({
            type: 'next',
            name: placement,
            beforeAd: () => {
              adStarted = true;
              if (initTimer) clearTimeout(initTimer);
              this._setAdPlaybackSuspended(true);
            },
            afterAd: () => {
              this._setAdPlaybackSuspended(false);
            },
            adBreakDone: (info) => {
              if (info && (info.breakStatus === 'viewed' || info.breakStatus === 'dismissed')) {
                this._lastWebInterstitialAt = Date.now();
              }
              NeonAnalytics.track('neoncore_ad_interstitial', {
                placement: String(placement || ''),
                status: (info && info.breakStatus) ? String(info.breakStatus) : 'done'
              });
              finish();
            }
          });
        } catch (_) {
          finish();
        }
      });
      lastTime = performance.now();
    }
  },

  syncAdButtonsUI() {
    const avail = this.isRewardedAvailable();
    if (btnStartAd) btnStartAd.style.display = avail ? '' : 'none';
    if (btnReroll) btnReroll.style.display = avail ? '' : 'none';
    if (typeof btnAdCrystal !== 'undefined' && btnAdCrystal) btnAdCrystal.style.display = avail ? '' : 'none';
    if (typeof btnBrokerAdCrystal !== 'undefined' && btnBrokerAdCrystal) btnBrokerAdCrystal.style.display = avail ? '' : 'none';
    if (btnDoubleCurrencyAd) {
      btnDoubleCurrencyAd.style.display = avail && !hasDoubledCurrency ? 'block' : 'none';
      const matterAmt = (typeof game !== 'undefined' && game) ? Math.floor(game.currencyCollected || 0) : 0;
      btnDoubleCurrencyAd.innerText = matterAmt > 0 ? `MATTER x2 (+${matterAmt}) (Ad)` : 'MATTER x2 (Ad)';
    }
    if (btnRevive) {
      btnRevive.innerText = revivesUsed === 0 && avail ? 'REVIVE (Ad)' : 'REVIVE (1 Crystal)';
    }
  }
};

const NeonAudio = {
  ctx: null,
  master: null,
  compressor: null,
  combatBus: null,
  priorityBus: null,
  noiseBuffer: null,
  _noiseBufferCtx: null,
  activeVoices: 0,
  maxActiveVoices: 24,
  xpChainIndex: 0,
  lastXpTime: 0,
  lastShotTime: 0,
  lastHitTime: 0,
  lastKillTime: 0,
  lastCritTime: 0,
  lastStreakTime: 0,
  lastDropTime: 0,
  currentBiome: 'void',
  _lastBiomeTransitionTime: -10000,
  _lastImpactTime: -10000,
  _lastRegularImpactTime: -10000,
  _lastShatterImpactTime: -10000,
  _lastTelegraphTime: -10000,
  _lastShieldBreakTime: -10000,
  _lastWarpTickTime: -10000,
  _lastGrazeCueTime: -10000,
  _lastLowHullTime: -10000,
  _lastDescentCueTime: -10000,
  _procLastTimes: null,
  _cueLastTimes: null,
  _bossTelegraphLastTimes: null,
  _bossExecLastTimes: null,
  _turretCueLastTimes: null,
  _eventCueLastTimes: null,
  _enemyThreatLastTimes: null,
  _hazardCueLastTimes: null,
  _shieldCueLastTimes: null,
  _reactionCueLastTimes: null,

  _BOSS_TELEGRAPH_SPECS: {
    teleport:      { duck: 0.32, haptic: 'light',  tones: [[520, 190, 0.22, 'sine', 0.18, 0, 0.025], [920, 340, 0.2, 'triangle', 0.14, 0.05, 0.025]] },
    shatter:       { duck: 0.26, haptic: 'heavy',  tones: [[780, 160, 0.28, 'sawtooth', 0.24, 0, 0.025], [220, 620, 0.24, 'triangle', 0.2, 0.04, 0.025]] },
    expose:        { duck: 0.26, haptic: 'heavy',  tones: [[160, 52, 0.26, 'sawtooth', 0.26, 0, 0.025], [660, 990, 0.2, 'triangle', 0.2, 0.05, 0.025]] },
    slam:          { duck: 0.26, haptic: 'heavy',  tones: [[160, 52, 0.26, 'sawtooth', 0.26, 0, 0.025], [660, 990, 0.2, 'triangle', 0.2, 0.05, 0.025]] },
    attack:        { duck: 0.32, haptic: 'medium', tones: [[240, 560, 0.22, 'sawtooth', 0.18, 0, 0.025], [140, 110, 0.25, 'triangle', 0.14, 0.04, 0.025]] },
    beam_charge:   { duck: 0.32, haptic: 'medium', gateExtraTone: true, noise: ['highpass', 2200, 4400, 3.2, 0.22, 0.085], tones: [[680, 1760, 0.26, 'sawtooth', 0.15, 0, 0.02], [1020, 2640, 0.24, 'sine', 0.11, 0.035, 0.02]] },
    donut_charge:  { duck: 0.32, haptic: 'medium', gateExtraTone: true, noise: ['bandpass', 900, 2400, 4.8, 0.24, 0.085],  tones: [[330, 660, 0.26, 'triangle', 0.16, 0, 0.02],  [495, 990, 0.24, 'sine', 0.12, 0.04, 0.02]] },
    dash_charge:   { duck: 0.32, haptic: 'medium', gateExtraTone: true, noise: ['bandpass', 1400, 3200, 2.8, 0.18, 0.08],  tones: [[195, 520, 0.22, 'sawtooth', 0.19, 0, 0.02],  [390, 780, 0.18, 'triangle', 0.13, 0.045, 0.02]] },
    fan_charge:    { duck: 0.32, haptic: 'light',  gateExtraTone: true, noise: ['highpass', 2600, 3800, 4.0, 0.14, 0.075], tones: [[840, 1260, 0.12, 'triangle', 0.14, 0, 0.015], [1120, 1680, 0.12, 'sine', 0.12, 0.055, 0.015]] },
    circle_charge: { duck: 0.32, haptic: 'medium', gateExtraTone: true, noise: ['lowpass', 1800, 650, 2.4, 0.24, 0.095],   tones: [[135, 310, 0.25, 'triangle', 0.20, 0, 0.02],  [270, 540, 0.22, 'sawtooth', 0.13, 0.045, 0.02]] }
  },

  _BOSS_EXEC_SPECS: {
    line_beam:     { bus: 'priority', duck: 0.38, duckDur: 0.26, haptic: 'medium', gateExtraTone: true, noise: ['highpass', 3400, 950, 2.6, 0.14, 0.12], tones: [[1480, 210, 0.22, 'sawtooth', 0.19, 0, 0.02], [440, 110, 0.18, 'triangle', 0.13, 0.015, 0.015]] },
    ring_donut:    { bus: 'priority', duck: 0.38, duckDur: 0.26, haptic: 'medium', gateExtraTone: true, noise: ['bandpass', 2200, 520, 4.2, 0.18, 0.11], tones: [[185, 58, 0.26, 'sine', 0.24, 0, 0.015],      [620, 260, 0.18, 'triangle', 0.13, 0.02, 0.02]] },
    circle:        { bus: 'priority', duck: 0.35, duckDur: 0.28, haptic: 'heavy',  gateExtraTone: true, noise: ['lowpass', 1400, 240, 1.8, 0.20, 0.14], tones: [[110, 36, 0.28, 'sine', 0.26, 0, 0.015],      [260, 72, 0.20, 'sawtooth', 0.15, 0.01, 0.02]] },
    cone_fan:      { bus: 'combat',   noise: ['highpass', 2400, 1100, 3.0, 0.075, 0.095], tones: [[740, 320, 0.085, 'triangle', 0.12, 0, 0.02],   [1110, 480, 0.075, 'sine', 0.09, 0.012, 0.02]] },
    line_dash:     { bus: 'combat',   noise: ['bandpass', 1650, 380, 2.2, 0.16, 0.115],   tones: [[155, 68, 0.15, 'sawtooth', 0.14, 0, 0.02],     [310, 136, 0.12, 'triangle', 0.09, 0.015, 0.02]] },
    teleport_rift: { bus: 'combat',   noise: ['bandpass', 2800, 920, 4.5, 0.14, 0.085],   tones: [[1046.5, 392.0, 0.16, 'sine', 0.12, 0, 0.02],   [1567.98, 523.25, 0.15, 'triangle', 0.09, 0.025, 0.02]] }
  },

  _TURRET_CUE_SPECS: {
    fire: {
      bus: 'combat',
      cd: 75,
      noise: ['bandpass', 2100, 900, 3.2, 0.045, 0.075],
      tones: [
        [560, 290, 0.035, 'square', 0.085, 0, 0.015],
        [620, 320, 0.035, 'triangle', 0.08, 0.024, 0.015],
        [680, 350, 0.035, 'triangle', 0.075, 0.048, 0.015]
      ]
    },
    reboot: {
      bus: 'combat',
      cd: 120,
      tones: [
        [440, 659.25, 0.11, 'triangle', 0.11, 0, 0.01],
        [659.25, 987.77, 0.14, 'sine', 0.10, 0.055, 0.01]
      ]
    }
  },

  _PROC_SPECS: {
    thunderstrike:    { cd: 110, degA: 4, multA: 2.0, degB: 0, multB: 1.0,  dur: 0.14, wave: 'sawtooth', noiseDur: 0.045, noiseScale0: 1.55, noiseScale1: 0.55, q: 2.6, gainT: 0.12,  gainN: 0.09 },
    smite:            { cd: 110, degA: 2, multA: 2.0, degB: 4, multB: 2.0,  dur: 0.15, wave: 'sine',     noiseDur: 0.06,  noiseScale0: 1.35, noiseScale1: 1.85, q: 3.0, gainT: 0.12,  gainN: 0.07 },
    frost_nova:       { cd: 120, degA: 3, multA: 2.0, degB: 1, multB: 1.0,  dur: 0.16, wave: 'triangle', noiseDur: 0.08,  noiseScale0: 1.45, noiseScale1: 0.72, q: 4.5, gainT: 0.11,  gainN: 0.08 },
    blood_nova:       { cd: 120, degA: 1, multA: 1.0, degB: 0, multB: 0.5,  dur: 0.15, wave: 'triangle', noiseDur: 0.11,  noiseScale0: 0.70, noiseScale1: 0.35, q: 2.0, gainT: 0.14,  gainN: 0.085 },
    poison_nova:      { cd: 110, degA: 1, multA: 1.0, degB: 3, multB: 1.25, dur: 0.13, wave: 'triangle', noiseDur: 0.08,  noiseScale0: 0.80, noiseScale1: 1.55, q: 4.8, gainT: 0.11,  gainN: 0.075 },
    combustion:       { cd: 100, degA: 2, multA: 1.0, degB: 0, multB: 0.75, dur: 0.13, wave: 'sawtooth', noiseDur: 0.075, noiseScale0: 1.15, noiseScale1: 0.42, q: 1.8, gainT: 0.11,  gainN: 0.085 },
    black_hole:       { cd: 140, degA: 4, multA: 0.75,degB: 0, multB: 0.5,  dur: 0.22, wave: 'sine',     noiseDur: 0.18,  noiseScale0: 0.90, noiseScale1: 0.32, q: 3.4, gainT: 0.15,  gainN: 0.09 },
    culling_execute:  { cd: 95,  degA: 4, multA: 2.0, degB: 0, multB: 0.5,  dur: 0.11, wave: 'sawtooth', noiseDur: 0.045, noiseScale0: 1.65, noiseScale1: 0.50, q: 3.0, gainT: 0.13,  gainN: 0.09 },
    pure_resonance:   { cd: 125, degA: 0, multA: 1.0, degB: 2, multB: 1.0,  dur: 0.19, wave: 'triangle', noiseDur: 0.07,  noiseScale0: 1.25, noiseScale1: 1.65, q: 3.6, gainT: 0.115, gainN: 0.075, harmonic: true },
    meteor_fall:      { cd: 160, degA: 4, multA: 1.75,degB: 0, multB: 0.55, dur: 0.24, wave: 'triangle', filterType: 'bandpass', lockWave: true, noiseDur: 0.19,  noiseScale0: 2.05, noiseScale1: 0.42, q: 3.2, gainT: 0.105, gainN: 0.085 },
    meteor_impact:    { cd: 120, degA: 0, multA: 0.55,degB: 0, multB: 0.22, dur: 0.22, wave: 'sine',     filterType: 'lowpass',  lockWave: true, noiseDur: 0.14,  noiseScale0: 1.35, noiseScale1: 0.25, q: 1.4, gainT: 0.16,  gainN: 0.11 },
    corpse_explosion: { cd: 90,  degA: 2, multA: 0.90,degB: 0, multB: 0.42, dur: 0.15, wave: 'sawtooth', filterType: 'bandpass',                 noiseDur: 0.11,  noiseScale0: 1.40, noiseScale1: 0.38, q: 2.4, gainT: 0.135, gainN: 0.095 },
    storm_arc:        { cd: 95,  degA: 1, multA: 1.50,degB: 4, multB: 2.00, dur: 0.11, wave: 'triangle',                                         noiseDur: 0.045, noiseScale0: 2.40, noiseScale1: 0.85, q: 6.2, gainT: 0.115, gainN: 0.08 },
    starforge_lance:  { cd: 120, degA: 2, multA: 2.00,degB: 4, multB: 2.50, dur: 0.14, wave: 'triangle', filterType: 'highpass',                 noiseDur: 0.055, noiseScale0: 2.20, noiseScale1: 3.40, q: 3.5, gainT: 0.115, gainN: 0.08 }
  },

  _REACTION_CUE_SPECS: {
    superconduct:         { cd: 150, elA: 'storm', elB: 'frost', degA: 4, multA: 2.00, degB: 2, multB: 1.50, waveA: 'sawtooth', waveB: 'triangle', durA: 0.12, durB: 0.18, delayB: 0.026, gainA: 0.105, gainB: 0.10,  filterType: 'highpass', noiseDur: 0.055, noiseScale0: 1.75, noiseScale1: 0.68, q: 4.2, gainN: 0.085 },
    volatile_detonate:    { cd: 165, elA: 'fire',  elB: 'toxin', degA: 2, multA: 1.00, degB: 0, multB: 0.75, waveA: 'sawtooth', waveB: 'triangle', durA: 0.14, durB: 0.19, delayB: 0.028, gainA: 0.115, gainB: 0.105, filterType: 'bandpass', noiseDur: 0.095, noiseScale0: 1.50, noiseScale1: 0.40, q: 2.4, gainN: 0.095 },
    eclipse:              { cd: 175, elA: 'holy',  elB: 'blood', degA: 3, multA: 1.50, degB: 4, multB: 1.00, waveA: 'sine',     waveB: 'triangle', durA: 0.18, durB: 0.22, delayB: 0.036, gainA: 0.11,  gainB: 0.11,  filterType: 'bandpass', noiseDur: 0.085, noiseScale0: 1.25, noiseScale1: 0.58, q: 3.4, gainN: 0.075 },
    thermal_detonation:   { cd: 155, elA: 'fire',  elB: 'frost', degA: 2, multA: 1.25, degB: 1, multB: 1.50, waveA: 'sawtooth', waveB: 'sine',     durA: 0.13, durB: 0.17, delayB: 0.024, gainA: 0.105, gainB: 0.095, filterType: 'bandpass', noiseDur: 0.085, noiseScale0: 1.85, noiseScale1: 0.52, q: 3.0, gainN: 0.09  },
    bio_conductance:      { cd: 145, elA: 'storm', elB: 'toxin', degA: 1, multA: 1.50, degB: 3, multB: 1.75, waveA: 'triangle', waveB: 'sawtooth', durA: 0.10, durB: 0.14, delayB: 0.022, gainA: 0.10,  gainB: 0.09,  filterType: 'bandpass', noiseDur: 0.055, noiseScale0: 1.90, noiseScale1: 0.95, q: 5.4, gainN: 0.08  },
    tectonic_rupture:     { cd: 170, elA: 'earth', elB: 'frost', degA: 0, multA: 0.75, degB: 2, multB: 1.00, waveA: 'sawtooth', waveB: 'triangle', durA: 0.16, durB: 0.21, delayB: 0.030, gainA: 0.125, gainB: 0.10,  filterType: 'lowpass',  noiseDur: 0.115, noiseScale0: 1.35, noiseScale1: 0.30, q: 1.8, gainN: 0.105 },
    plasma_overload:      { cd: 140, elA: 'fire',  elB: 'storm', degA: 4, multA: 1.50, degB: 2, multB: 2.00, waveA: 'sawtooth', waveB: 'triangle', durA: 0.12, durB: 0.16, delayB: 0.020, gainA: 0.11,  gainB: 0.095, filterType: 'highpass', noiseDur: 0.065, noiseScale0: 2.10, noiseScale1: 0.78, q: 3.6, gainN: 0.09  },
    virulent_hemorrhage:  { cd: 180, elA: 'blood', elB: 'toxin', degA: 1, multA: 0.90, degB: 3, multB: 1.15, waveA: 'triangle', waveB: 'sine',     durA: 0.15, durB: 0.20, delayB: 0.038, gainA: 0.115, gainB: 0.095, filterType: 'lowpass',  noiseDur: 0.105, noiseScale0: 0.95, noiseScale1: 0.42, q: 2.6, gainN: 0.085 },
    solar_flare:          { cd: 160, elA: 'holy',  elB: 'fire',  degA: 4, multA: 1.50, degB: 2, multB: 2.00, waveA: 'sine',     waveB: 'triangle', durA: 0.15, durB: 0.20, delayB: 0.028, gainA: 0.105, gainB: 0.10,  filterType: 'highpass', noiseDur: 0.075, noiseScale0: 1.65, noiseScale1: 2.35, q: 3.2, gainN: 0.08  },
    crystalline_shrapnel: { cd: 150, elA: 'frost', elB: 'earth', degA: 3, multA: 1.50, degB: 1, multB: 1.25, waveA: 'triangle', waveB: 'sine',     durA: 0.11, durB: 0.16, delayB: 0.024, gainA: 0.10,  gainB: 0.09,  filterType: 'bandpass', noiseDur: 0.065, noiseScale0: 1.80, noiseScale1: 0.72, q: 4.8, gainN: 0.085 }
  },

  _EVENT_CUE_SPECS: {
    courier_spawn:        { bus: 'priority', cd: 250, duck: 0.42, duckDur: 0.30, haptic: 'light',  noise: ['highpass', 2400, 4200, 4.0, 0.08, 0.06], tones: [[784.0, 1174.66, 0.14, 'triangle', 0.14, 0, 0.01], [1174.66, 1567.98, 0.18, 'sine', 0.12, 0.055, 0.01]] },
    courier_intercept:    { bus: 'priority', cd: 220, duck: 0.36, duckDur: 0.36, haptic: 'medium', tones: [[659.25, 659.25, 0.10, 'triangle', 0.14, 0, 0.008], [987.77, 987.77, 0.12, 'triangle', 0.15, 0.055, 0.008], [1318.51, 1567.98, 0.24, 'sine', 0.17, 0.11, 0.008]] },
    courier_escape:       { bus: 'combat',   cd: 250, noise: ['lowpass', 1200, 320, 2.2, 0.14, 0.075], tones: [[493.88, 293.66, 0.18, 'triangle', 0.11, 0, 0.01], [349.23, 196.0, 0.22, 'sine', 0.09, 0.065, 0.01]] },
    nemesis_inbound:      { bus: 'priority', cd: 400, duck: 0.28, duckDur: 0.48, haptic: 'heavy',  noise: ['bandpass', 620, 280, 2.6, 0.18, 0.13], tones: [[123.47, 92.5, 0.32, 'sawtooth', 0.20, 0, 0.01], [185.0, 130.81, 0.28, 'triangle', 0.16, 0.075, 0.01]] },
    nemesis_slain:        { bus: 'priority', cd: 300, duck: 0.26, duckDur: 0.50, haptic: 'heavy',  noise: ['highpass', 1900, 650, 2.4, 0.16, 0.11], tones: [[293.66, 587.33, 0.26, 'sawtooth', 0.16, 0, 0.01], [880.0, 1174.66, 0.34, 'sine', 0.18, 0.07, 0.01]] },
    bounty_start:         { bus: 'priority', cd: 250, duck: 0.44, duckDur: 0.28, haptic: 'light',  tones: [[587.33, 587.33, 0.08, 'sine', 0.13, 0, 0.006], [880.0, 1108.73, 0.16, 'triangle', 0.14, 0.055, 0.006]] },
    bounty_clear:         { bus: 'priority', cd: 250, duck: 0.34, duckDur: 0.38, haptic: 'medium', tones: [[523.25, 523.25, 0.12, 'triangle', 0.14, 0, 0.006], [659.25, 659.25, 0.14, 'triangle', 0.15, 0.055, 0.006], [1046.5, 1318.51, 0.26, 'sine', 0.17, 0.115, 0.006]] },
    bounty_expire:        { bus: 'combat',   cd: 250, noise: ['bandpass', 950, 420, 3.0, 0.12, 0.06], tones: [[392.0, 311.13, 0.15, 'triangle', 0.10, 0, 0.01], [293.66, 220.0, 0.18, 'sine', 0.085, 0.07, 0.01]] },
    arena_field_activate: { bus: 'combat',   cd: 180, noise: ['bandpass', 1550, 2900, 4.4, 0.14, 0.085], tones: [[220.0, 440.0, 0.18, 'sawtooth', 0.10, 0, 0.01], [330.0, 659.25, 0.16, 'triangle', 0.09, 0.035, 0.01]] },
    arena_layout_lock:    { bus: 'priority', cd: 250, duck: 0.32, duckDur: 0.34, haptic: 'heavy',  noise: ['lowpass', 780, 160, 1.9, 0.18, 0.15], tones: [[110.0, 48.0, 0.26, 'sawtooth', 0.22, 0, 0.01], [246.94, 110.0, 0.20, 'triangle', 0.15, 0.025, 0.01]] },
    extract_safe:         { bus: 'priority', cd: 350, duck: 0.26, duckDur: 0.55, haptic: 'medium', tones: [[440.0, 440.0, 0.18, 'sine', 0.16, 0, 0.006], [659.25, 659.25, 0.22, 'triangle', 0.16, 0.085, 0.006], [880.0, 1318.51, 0.38, 'sine', 0.19, 0.17, 0.006]] },
    extract_complete:     { bus: 'priority', cd: 350, duck: 0.30, duckDur: 0.45, haptic: 'medium', tones: [[349.23, 523.25, 0.20, 'triangle', 0.15, 0, 0.006], [523.25, 783.99, 0.30, 'sine', 0.16, 0.09, 0.006]] },
    system_failure:       { bus: 'priority', cd: 350, duck: 0.24, duckDur: 0.55, haptic: 'heavy',  noise: ['lowpass', 1600, 180, 1.6, 0.22, 0.14], tones: [[261.63, 130.81, 0.34, 'sawtooth', 0.19, 0, 0.01], [196.0, 73.42, 0.42, 'triangle', 0.17, 0.11, 0.01]] }
  },

  _ENEMY_THREAT_SPECS: {
    blast:          { bus: 'combat', cd: 75,  noise: ['bandpass', 1280, 280, 2.2, 0.11, 0.10],  tones: [[118, 38, 0.16, 'sine', 0.19, 0, 0.015]] },
    thermal_nova:   { bus: 'combat', cd: 110, noise: ['highpass', 2600, 680, 2.4, 0.12, 0.09],  tones: [[210, 78, 0.15, 'sawtooth', 0.13, 0, 0.015]] },
    phase_blink:    { bus: 'combat', cd: 100, noise: ['highpass', 3400, 1150, 3.6, 0.08, 0.075], tones: [[1380, 520, 0.09, 'triangle', 0.11, 0, 0.015]] },
    mortar_launch:  { bus: 'combat', cd: 100, noise: ['lowpass', 720, 210, 1.8, 0.075, 0.09],   tones: [[175, 64, 0.11, 'triangle', 0.14, 0, 0.015]] },
    commander_shot: { bus: 'combat', cd: 95,  noise: ['bandpass', 1950, 640, 2.8, 0.065, 0.085], tones: [[520, 135, 0.10, 'sawtooth', 0.12, 0, 0.015]] }
  },

  _HAZARD_CUE_SPECS: {
    magma_vent: {
      telegraph: { bus: 'combat', cd: 320, noise: ['lowpass', 620, 1180, 1.8, 0.12, 0.06],   tones: [[110, 165, 0.13, 'sawtooth', 0.075, 0, 0.015]] },
      active:    { bus: 'combat', cd: 180, noise: ['lowpass', 1450, 320, 1.6, 0.15, 0.11],   tones: [[165, 68,  0.15, 'sawtooth', 0.125, 0, 0.015]] }
    },
    arc_pylon: {
      telegraph: { bus: 'combat', cd: 320, noise: ['highpass', 2200, 3600, 2.8, 0.10, 0.055], tones: [[587, 880, 0.11, 'triangle', 0.07,  0, 0.015]] },
      active:    { bus: 'combat', cd: 180, noise: ['highpass', 3200, 1100, 2.6, 0.12, 0.105], tones: [[784, 246, 0.13, 'square',   0.095, 0, 0.02]] }
    },
    solar_flare: {
      telegraph: { bus: 'combat', cd: 320, noise: ['highpass', 1620, 2900, 2.4, 0.12, 0.05],  tones: [[440, 659, 0.14, 'sine',     0.075, 0, 0.01]] },
      active:    { bus: 'combat', cd: 180, noise: ['highpass', 2600, 1480, 2.2, 0.15, 0.095], tones: [[880, 523, 0.15, 'triangle', 0.115, 0, 0.01]] }
    },
    seismic_fault: {
      telegraph: { bus: 'combat', cd: 320, noise: ['lowpass', 340, 520, 2.0, 0.13, 0.07],    tones: [[74,  98,  0.14, 'triangle', 0.09,  0, 0.01]] },
      active:    { bus: 'combat', cd: 180, noise: ['lowpass', 480, 140, 1.8, 0.16, 0.12],    tones: [[98,  42,  0.16, 'sawtooth', 0.14,  0, 0.015]] }
    }
  },

  _SHIELD_CUE_SPECS: {
    online:   { bus: 'combat',   cd: 900,  tones: [[329.63, 493.88, 0.14, 'triangle', 0.085, 0, 0.008], [493.88, 659.25, 0.12, 'sine', 0.06, 0.04, 0.008]] },
    restored: { bus: 'priority', cd: 1400, tones: [[659.25, 659.25, 0.16, 'triangle', 0.13,  0, 0.006], [987.77, 1318.51, 0.22, 'sine', 0.12, 0.055, 0.006]] }
  },

  BIOME_AUDIO_PROFILES: {
    void: { rootHz: 293.66, scale: [1, 1.1892, 1.3348, 1.4983, 1.7818], wave: 'sine', filterType: 'lowpass', cutoffHz: 950 },
    singularity_descent: { rootHz: 110.0, scale: [1, 1.0595, 1.4142, 1.4983, 1.8877], wave: 'sawtooth', filterType: 'bandpass', cutoffHz: 680 },
    fire: { rootHz: 164.81, scale: [1, 1.0595, 1.2599, 1.4983, 1.5874], wave: 'sawtooth', filterType: 'lowpass', cutoffHz: 1450 },
    frost: { rootHz: 523.25, scale: [1, 1.1225, 1.2599, 1.4142, 1.4983], wave: 'triangle', filterType: 'bandpass', cutoffHz: 2600 },
    storm: { rootHz: 392.0, scale: [1, 1.1225, 1.1892, 1.4983, 1.6818], wave: 'square', filterType: 'highpass', cutoffHz: 1950 },
    toxin: { rootHz: 246.94, scale: [1, 1.1225, 1.2599, 1.4142, 1.6818], wave: 'triangle', filterType: 'bandpass', cutoffHz: 1120 },
    blood: { rootHz: 146.83, scale: [1, 1.1892, 1.3348, 1.5874, 1.8877], wave: 'triangle', filterType: 'lowpass', cutoffHz: 540 },
    holy: { rootHz: 440.0, scale: [1, 1.2599, 1.4983, 1.7818, 2.0], wave: 'sine', filterType: 'highpass', cutoffHz: 1620 },
    earth: { rootHz: 98.0, scale: [1, 1.1892, 1.3348, 1.4983, 1.6818], wave: 'sawtooth', filterType: 'lowpass', cutoffHz: 420 }
  },

  _mapElementId(id) {
    const raw = typeof id === 'string' ? id.trim().toLowerCase() : '';
    return raw === 'ice' ? 'frost' : (raw === 'lightning' ? 'storm' : (raw === 'poison' ? 'toxin' : raw));
  },

  _resolveBiomeId(id) {
    const mapped = this._mapElementId(id);
    if (mapped && this.BIOME_AUDIO_PROFILES[mapped]) return mapped;
    return (typeof this.currentBiome === 'string' && this.BIOME_AUDIO_PROFILES[this.currentBiome]) ? this.currentBiome : 'void';
  },

  setBiome(sectorId) {
    this.currentBiome = this._resolveBiomeId(sectorId);
    return this.currentBiome;
  },

  playBiomeTransition(sectorId, ring = 0) {
    if (this._isMuted()) return;
    const now = this._nowMs();
    if (now - this._lastBiomeTransitionTime < 1800) return;
    this._lastBiomeTransitionTime = now;
    const biomeId = this.setBiome(sectorId);
    const profile = this.BIOME_AUDIO_PROFILES[biomeId] || this.BIOME_AUDIO_PROFILES.void;
    this.duckCombat(0.45, 0.32);
    const r = Math.max(0, Math.min(4, Number.isFinite(Number(ring)) ? Number(ring) : 0));
    const ringMult = 1 + r * 0.04;
    const root = profile.rootHz * ringMult;
    const interval = (Array.isArray(profile.scale) && profile.scale[2]) ? profile.scale[2] : 1.4983;
    this._tone(root, root * 1.015, 0.30, profile.wave, 0.14, 0, 'priority', 0.01);
    this._tone(root * interval, root * interval * 1.02, 0.34, 'triangle', 0.11, 0.045, 'priority', 0.01);
    const cutEnd = Math.max(80, profile.cutoffHz * (profile.filterType === 'highpass' ? 0.68 : 1.38) * (1 + r * 0.04));
    this._noiseBurst(profile.filterType, profile.cutoffHz, cutEnd, 2.2, 0.24, 0.09, 'priority', 0);
  },

  _nowMs() {
    return Date.now();
  },

  _isMuted() {
    return typeof Meta !== 'undefined' && Boolean(Meta.isSoundMuted && Meta.isSoundMuted());
  },

  _hasCombatHeadroom() {
    const cap = this.maxActiveVoices || 24;
    return (this.activeVoices || 0) < (cap - 4);
  },

  _getBiomeProfile() {
    const biomeId = this._resolveBiomeId(this.currentBiome);
    return this.BIOME_AUDIO_PROFILES[biomeId] || this.BIOME_AUDIO_PROFILES.void;
  },

  _normalizeCueRoot(rootHz) {
    const hz = Number.isFinite(rootHz) && rootHz > 0 ? rootHz : 293.66;
    return hz < 130 ? hz * 2 : hz;
  },

  _ensureCtx() {
    if (typeof window === 'undefined' || this._isMuted()) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.22;
        this.master.connect(this.ctx.destination);

        let mixTarget = this.master;
        this.compressor = null;
        if (typeof this.ctx.createDynamicsCompressor === 'function') {
          try {
            const comp = this.ctx.createDynamicsCompressor();
            if (comp.threshold) comp.threshold.value = -14;
            if (comp.knee) comp.knee.value = 12;
            if (comp.ratio) comp.ratio.value = 6;
            if (comp.attack) comp.attack.value = 0.004;
            if (comp.release) comp.release.value = 0.14;
            comp.connect(this.master);
            this.compressor = comp;
            mixTarget = comp;
          } catch (_) {
            this.compressor = null;
            mixTarget = this.master;
          }
        }

        this.combatBus = this.ctx.createGain();
        this.combatBus.gain.value = 0.85;
        this.combatBus.connect(mixTarget);

        this.priorityBus = this.ctx.createGain();
        this.priorityBus.gain.value = 1.0;
        this.priorityBus.connect(mixTarget);
      }
      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch (_) {
      return null;
    }
  },

  _getBus(targetBus = 'combat') {
    if (targetBus === 'priority') return this.priorityBus || this.master;
    return this.combatBus || this.master;
  },

  computeStereoPan(worldX, refX, halfWidth = 600) {
    if (!Number.isFinite(worldX) || !Number.isFinite(refX)) return 0;
    const hw = Number.isFinite(halfWidth) && halfWidth > 1 ? halfWidth : 600;
    const raw = (worldX - refX) / hw;
    return Math.max(-0.85, Math.min(0.85, raw));
  },

  _clampGainScale(gainScale, floor = 0.20) {
    const val = Number.isFinite(gainScale) ? gainScale : 1.0;
    return Math.max(floor, Math.min(1.0, val));
  },

  computeSpatialMix(worldX, worldY, refX, refY, halfWidth = 600, maxDist = 920) {
    if (!Number.isFinite(worldX) || !Number.isFinite(worldY) || !Number.isFinite(refX) || !Number.isFinite(refY)) {
      return { pan: 0, gainScale: 1.0 };
    }
    const pan = this.computeStereoPan(worldX, refX, halfWidth);
    const innerR = 160;
    const md = (Number.isFinite(maxDist) && maxDist > innerR) ? maxDist : 920;
    const dist = Math.hypot(worldX - refX, worldY - refY);
    if (dist <= innerR) return { pan, gainScale: 1.0 };
    if (dist >= md) return { pan, gainScale: 0.28 };
    const t = (dist - innerR) / (md - innerR);
    const smooth = t * t * (3 - 2 * t);
    return { pan, gainScale: 1.0 - (1.0 - 0.28) * smooth };
  },

  _connectPannedOutput(ctx, srcNode, targetBus = 'combat', pan = 0) {
    const destBus = this._getBus(targetBus);
    if (!destBus) return;
    const clampedPan = Number.isFinite(pan) ? Math.max(-0.85, Math.min(0.85, pan)) : 0;
    if (Math.abs(clampedPan) >= 0.03 && ctx && typeof ctx.createStereoPanner === 'function') {
      try {
        const panner = ctx.createStereoPanner();
        if (panner && panner.pan) {
          if (typeof panner.pan.setValueAtTime === 'function') {
            panner.pan.setValueAtTime(clampedPan, Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0);
          } else {
            panner.pan.value = clampedPan;
          }
          srcNode.connect(panner);
          panner.connect(destBus);
          return;
        }
      } catch (_) {}
    }
    srcNode.connect(destBus);
  },

  _acquireVoiceSlot() {
    const cap = this.maxActiveVoices || 24;
    if (this.activeVoices >= cap) return null;
    this.activeVoices += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
  },

  _getNoiseBuffer() {
    const ctx = this._ensureCtx();
    if (!ctx) return null;
    if (this.noiseBuffer && this._noiseBufferCtx === ctx) return this.noiseBuffer;
    if (typeof ctx.createBuffer !== 'function') return null;
    try {
      const sampleRate = Math.max(8000, Number(ctx.sampleRate) || 44100);
      const length = Math.max(1, Math.floor(sampleRate * 0.18));
      const buffer = ctx.createBuffer(1, length, sampleRate);
      if (buffer && typeof buffer.getChannelData === 'function') {
        const data = buffer.getChannelData(0);
        if (data) {
          for (let i = 0; i < data.length; i++) {
            data[i] = Math.random() * 2 - 1;
          }
        }
      }
      this.noiseBuffer = buffer;
      this._noiseBufferCtx = ctx;
      return this.noiseBuffer;
    } catch (_) {
      return null;
    }
  },

  duckCombat(level = 0.28, durationSec = 0.45) {
    if (this._isMuted()) return;
    const ctx = this._ensureCtx();
    if (!ctx || !this.combatBus || !this.combatBus.gain) return;
    try {
      const t0 = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
      const targetGain = Math.max(0.0001, Math.min(0.85, Number.isFinite(level) ? level : 0.28));
      const dur = Math.max(0.05, Number.isFinite(durationSec) ? durationSec : 0.45);
      const dipTime = t0 + Math.min(0.025, dur * 0.15);
      const g = this.combatBus.gain;
      const curVal = Math.max(0.0001, Number.isFinite(g.value) ? g.value : 0.85);
      if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(t0);
      if (typeof g.setValueAtTime === 'function') g.setValueAtTime(curVal, t0);
      if (typeof g.linearRampToValueAtTime === 'function') {
        g.linearRampToValueAtTime(targetGain, dipTime);
      } else {
        g.value = targetGain;
      }
      if (typeof g.exponentialRampToValueAtTime === 'function') {
        g.exponentialRampToValueAtTime(0.85, t0 + dur);
      } else if (typeof g.linearRampToValueAtTime === 'function') {
        g.linearRampToValueAtTime(0.85, t0 + dur);
      }
    } catch (_) {}
  },

  unlock() {
    this._ensureCtx();
    if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.syncPlayback === 'function') {
      NeonMusic.syncPlayback();
    }
  },

  _tone(freqStart, freqEnd, durationSec, type = 'sine', gainPeak = 0.25, delaySec = 0, targetBus = 'combat', pitchJitter = 0.02, pan = 0) {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const releaseVoice = this._acquireVoiceSlot();
    if (!releaseVoice) return;
    try {
      const dur = Math.max(0.015, Number.isFinite(durationSec) ? durationSec : 0.1);
      const delay = Math.max(0, Number.isFinite(delaySec) ? delaySec : 0);
      const peak = Math.max(0.0001, Math.min(1.0, Number.isFinite(gainPeak) ? gainPeak : 0.25));
      const jitter = Math.max(0, Math.min(0.15, Number.isFinite(pitchJitter) ? pitchJitter : 0.02));
      const pitchMult = jitter > 0 ? (1 + (Math.random() * 2 - 1) * jitter) : 1;
      const f0 = Math.max(30, (Number.isFinite(freqStart) ? freqStart : 220) * pitchMult);
      const f1 = Math.max(30, (Number.isFinite(freqEnd) ? freqEnd : f0) * pitchMult);
      const baseTime = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
      const t0 = baseTime + delay;
      const attack = Math.min(0.008, dur * 0.35);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(f0, t0);
      if (f1 !== f0) {
        osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      this._connectPannedOutput(ctx, gain, targetBus, pan);
      osc.onended = releaseVoice;
      osc.start(t0);
      osc.stop(t0 + dur + 0.01);
    } catch (_) {
      releaseVoice();
    }
  },

  _noiseBurst(filterType = 'lowpass', freqStart = 1200, freqEnd = 400, q = 1.5, durationSec = 0.06, gainPeak = 0.12, bus = 'combat', delaySec = 0, pan = 0) {
    if (this._isMuted()) return;
    const ctx = this._ensureCtx();
    if (!ctx || !this.master || typeof ctx.createBufferSource !== 'function') return;
    const buffer = this._getNoiseBuffer();
    if (!buffer) return;
    const releaseVoice = this._acquireVoiceSlot();
    if (!releaseVoice) return;
    try {
      const dur = Math.max(0.015, Math.min(1.0, Number.isFinite(durationSec) ? durationSec : 0.06));
      const delay = Math.max(0, Number.isFinite(delaySec) ? delaySec : 0);
      const f0 = Math.max(30, Number.isFinite(freqStart) ? freqStart : 1200);
      const f1 = Math.max(30, Number.isFinite(freqEnd) ? freqEnd : f0);
      const qVal = Math.max(0.1, Math.min(30, Number.isFinite(q) ? q : 1.5));
      const peak = Math.max(0.0001, Math.min(1.0, Number.isFinite(gainPeak) ? gainPeak : 0.12));
      const baseTime = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
      const t0 = baseTime + delay;
      const attack = Math.min(0.006, dur * 0.3);

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      if (dur > 0.18) src.loop = true;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      if (typeof ctx.createBiquadFilter === 'function') {
        const filter = ctx.createBiquadFilter();
        filter.type = filterType || 'lowpass';
        if (filter.Q) {
          if (typeof filter.Q.setValueAtTime === 'function') filter.Q.setValueAtTime(qVal, t0);
          else filter.Q.value = qVal;
        }
        if (filter.frequency) {
          filter.frequency.setValueAtTime(f0, t0);
          if (f1 !== f0) {
            filter.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
          }
        }
        src.connect(filter);
        filter.connect(gain);
      } else {
        src.connect(gain);
      }

      this._connectPannedOutput(ctx, gain, bus, pan);
      src.onended = releaseVoice;
      src.start(t0);
      src.stop(t0 + dur + 0.01);
    } catch (_) {
      releaseVoice();
    }
  },

  haptic(level = 'light') {
    if (this._isMuted()) return;
    if (
      typeof window !== 'undefined' &&
      window.OtterHapticsChannel &&
      typeof window.OtterHapticsChannel.postMessage === 'function'
    ) {
      try {
        window.OtterHapticsChannel.postMessage(JSON.stringify({ level }));
      } catch (_) {}
    }
  },

  playShoot(element = 'none') {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    const now = this._nowMs();
    if (now - this.lastShotTime < 85) return;
    this.lastShotTime = now;
    const alias = element === 'ice' ? 'frost' : (element === 'lightning' ? 'storm' : (element === 'poison' ? 'toxin' : element));
    switch (alias) {
      case 'fire':
        this._noiseBurst('lowpass', 1100, 320, 1.4, 0.065, 0.08, 'combat');
        this._tone(265, 130, 0.055, 'sawtooth', 0.065, 0, 'combat', 0.03);
        break;
      case 'frost':
        this._noiseBurst('bandpass', 2800, 1900, 7.5, 0.05, 0.075, 'combat');
        this._tone(880, 740, 0.05, 'sine', 0.06, 0, 'combat', 0.025);
        this._tone(1245, 1080, 0.045, 'triangle', 0.045, 0.004, 'combat', 0.025);
        break;
      case 'storm':
        this._noiseBurst('highpass', 2400, 900, 2.2, 0.032, 0.095, 'combat');
        this._tone(780, 185, 0.042, 'square', 0.05, 0, 'combat', 0.035);
        break;
      case 'toxin':
        this._noiseBurst('bandpass', 620, 1350, 6.5, 0.07, 0.09, 'combat');
        this._tone(240, 340, 0.055, 'triangle', 0.055, 0, 'combat', 0.03);
        break;
      case 'blood':
        this._tone(190, 62, 0.075, 'triangle', 0.11, 0, 'combat', 0.025);
        this._noiseBurst('lowpass', 480, 160, 2.0, 0.045, 0.06, 'combat');
        break;
      case 'holy':
        this._tone(523.25, 587.33, 0.065, 'sine', 0.065, 0, 'combat', 0.015);
        this._tone(783.99, 880.0, 0.065, 'triangle', 0.045, 0.008, 'combat', 0.015);
        break;
      case 'earth':
        this._noiseBurst('lowpass', 360, 110, 1.8, 0.085, 0.105, 'combat');
        this._tone(145, 58, 0.08, 'sawtooth', 0.07, 0, 'combat', 0.025);
        break;
      default:
        this._tone(320, 210, 0.042, 'triangle', 0.08, 0, 'combat', 0.03);
        break;
    }
  },

  playXpPickup() {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    const now = this._nowMs();
    if (now - this.lastXpTime > 450) {
      this.xpChainIndex = 0;
    } else if (now - this.lastXpTime < 28) {
      return;
    } else {
      this.xpChainIndex = Math.min(11, this.xpChainIndex + 1);
    }
    this.lastXpTime = now;

    // D-minor pentatonic escalation for magnetic vacuum cascades
    const scale = [587.33, 659.25, 698.46, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1396.91, 1567.98, 1760.0, 2093.0];
    const freq = scale[this.xpChainIndex] || 880.0;
    this._tone(freq, freq * 1.03, 0.075, 'triangle', 0.16, 0, 'combat', 0);
  },

  playCrit(element = null, pan = 0) {
    if (this._isMuted()) return;
    const now = this._nowMs();
    if (now - this.lastCritTime < 75) return;
    this.lastCritTime = now;
    if (this._hasCombatHeadroom()) {
      this._noiseBurst('highpass', 3200, 1800, 2.2, 0.026, 0.055, 'priority', 0, pan);
    }
    const mapped = this._mapElementId(element);
    const profile = (mapped && mapped !== 'none') ? this.BIOME_AUDIO_PROFILES[mapped] : null;
    if (!profile) {
      this._tone(1046.5, 1567.98, 0.055, 'triangle', 0.16, 0, 'priority', 0.025, pan);
      this._tone(1567.98, 2093.0, 0.065, 'sine', 0.13, 0.012, 'priority', 0.025, pan);
      return;
    }
    const base = profile.rootHz < 220 ? profile.rootHz * 4 : (profile.rootHz < 380 ? profile.rootHz * 2 : profile.rootHz);
    const deg1 = (Array.isArray(profile.scale) && profile.scale[2]) ? profile.scale[2] : 1.3348;
    const deg2 = (Array.isArray(profile.scale) && profile.scale[3]) ? profile.scale[3] : 1.4983;
    const wave1 = profile.wave === 'square' ? 'triangle' : (profile.wave || 'triangle');
    this._tone(base, base * deg1, 0.055, wave1, 0.16, 0, 'priority', 0.025, pan);
    this._tone(base * deg1, base * deg2 * 1.5, 0.065, 'sine', 0.13, 0.012, 'priority', 0.025, pan);
  },

  playStreakMilestone(streak = 15) {
    if (this._isMuted()) return;
    const now = this._nowMs();
    if (now - this.lastStreakTime < 120) return;
    this.lastStreakTime = now;
    const s = Number(streak) || 15;
    const tier = s >= 50 ? 3 : (s >= 40 ? 2 : (s >= 25 ? 1 : 0));
    const roots = [587.33, 698.46, 880.0, 1174.66];
    const root = roots[tier];
    this._tone(root, root * 1.01, 0.14, 'triangle', 0.17, 0, 'priority', 0);
    this._tone(root * 1.5, root * 1.5, 0.18, 'sine', 0.15, 0.045, 'priority', 0);
    if (tier >= 2) {
      this._tone(root * 2.0, root * 2.0, 0.22, 'sine', 0.12, 0.09, 'priority', 0);
    }
    if (tier >= 3) {
      this.duckCombat(0.45, 0.25);
    }
    this.haptic(tier >= 2 ? 'medium' : 'light');
  },

  playSignatureDrop(quality = 'signature') {
    if (this._isMuted()) return;
    const now = this._nowMs();
    if (now - this.lastDropTime < 180) return;
    this.lastDropTime = now;
    const q = quality === 'mythic' ? 'mythic' : (quality === 'harmonic' ? 'harmonic' : 'signature');
    this.duckCombat(0.35, 0.55);
    if (!this._isMuted() && typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.duck === 'function') {
      NeonMusic.duck(0.62, 0.55);
    }
    this._tone(146.83, 73.42, 0.34, 'triangle', q === 'mythic' ? 0.28 : 0.24, 0, 'priority', 0);
    const notes = q === 'mythic'
      ? [293.66, 349.23, 440.0, 587.33, 1174.66]
      : (q === 'signature' ? [293.66, 349.23, 440.0, 587.33, 880.0] : [293.66, 349.23, 440.0, 587.33]);
    notes.forEach((n, idx) => {
      this._tone(n, n * 1.005, 0.26, idx % 2 === 0 ? 'triangle' : 'sine', 0.17, idx * 0.055, 'priority', 0);
    });
    this.haptic(q === 'harmonic' ? 'medium' : 'heavy');
  },

  playPhaseShift(phase = 2) {
    if (this._isMuted()) return;
    const p = Math.max(1, Number(phase) || 2);
    this.duckCombat(0.24, 0.60);
    if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.duck === 'function') {
      NeonMusic.duck(0.62, 0.60);
    }
    this._tone(p >= 3 ? 130 : 110, 42, 0.55, 'sawtooth', 0.24, 0, 'priority', 0.01);
    this._noiseBurst('bandpass', 420, 1600, 4.5, 0.32, 0.14, 'priority', 0);
    const chord = p >= 3 ? [293.66, 415.30, 587.33] : [293.66, 349.23, 440.0];
    chord.forEach((freq, idx) => {
      this._tone(freq, freq * (p >= 3 ? 1.04 : 1.015), 0.38, 'triangle', 0.15, 0.08 + idx * 0.03, 'priority', 0);
    });
    this.haptic('heavy');
  },

  playKill(isElite = false, isBoss = false, pan = 0, gainScale = 1.0) {
    if (this._isMuted()) return;
    if (!isBoss && !this._hasCombatHeadroom()) return;
    const now = this._nowMs();
    if (!isElite && !isBoss && now - this.lastKillTime < 38) return;
    this.lastKillTime = now;
    const gScale = this._clampGainScale(gainScale, isBoss ? 0.75 : 0.20);
    const targetBus = isBoss ? 'priority' : 'combat';
    if (isBoss) {
      this.duckCombat(0.28, 0.45);
    }
    this._tone(isBoss ? 140 : 115, 44, isBoss ? 0.22 : 0.08, 'sine', (isBoss ? 0.35 : 0.15) * gScale, 0, targetBus, 0.02, pan);
    if (isBoss) {
      this._tone(587.33, 880.0, 0.24, 'triangle', 0.26 * gScale, 0.04, 'priority', 0.015, pan);
      this.haptic('heavy');
    } else if (isElite) {
      this._tone(440.0, 659.25, 0.14, 'triangle', 0.18 * gScale, 0.02, 'combat', 0.015, pan);
      this.haptic('medium');
    }
  },

  playDamage() {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    const now = this._nowMs();
    if (now - this.lastHitTime < 240) return;
    this.lastHitTime = now;
    this._tone(115, 52, 0.11, 'sawtooth', 0.22, 0, 'combat', 0.02);
    this.haptic('light');
  },

  playLevelUp() {
    if (this._isMuted()) return;
    const notes = [293.66, 349.23, 440.0, 587.33];
    notes.forEach((n, idx) => {
      this._tone(n, n, 0.22, 'triangle', 0.2, idx * 0.055, 'priority', 0);
    });
    this.haptic('medium');
  },

  playRelicOrShrine() {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    this._tone(330, 990, 0.24, 'triangle', 0.24, 0, 'combat', 0.01);
    this._tone(660, 1320, 0.2, 'sine', 0.14, 0.08, 'combat', 0.01);
    this.haptic('medium');
  },

  playBossPrelude() {
    if (this._isMuted()) return;
    this.duckCombat(0.22, 0.70);
    if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.duck === 'function') {
      NeonMusic.duck(0.62, 0.70);
    }
    this._tone(110, 52, 0.65, 'sawtooth', 0.22, 0, 'priority', 0.01);
    this._tone(165, 82, 0.55, 'triangle', 0.14, 0.12, 'priority', 0.01);
    this.haptic('heavy');
  },

  playSwarmFormation() {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    this._tone(240, 480, 0.18, 'triangle', 0.15, 0, 'combat', 0.02);
    this._tone(360, 540, 0.18, 'sine', 0.12, 0.09, 'combat', 0.02);
    this.haptic('light');
  },

  playReviveShockwave() {
    if (this._isMuted()) return;
    this.duckCombat(0.24, 0.50);
    this._tone(180, 42, 0.35, 'sawtooth', 0.32, 0, 'priority', 0.01);
    this._tone(440, 880, 0.3, 'triangle', 0.25, 0.06, 'priority', 0.01);
    this.haptic('heavy');
  },

  _checkBurstCooldown(mapKey, kind, cooldownMs) {
    const now = this._nowMs();
    if (!this[mapKey]) this[mapKey] = Object.create(null);
    const last = Number.isFinite(this[mapKey][kind]) ? this[mapKey][kind] : -10000;
    if (now - last < cooldownMs) return false;
    this[mapKey][kind] = now;
    return true;
  },

  _playLayeredSpec(spec, pan = 0, gainScale = 1.0) {
    if (!spec) return;
    const gScale = this._clampGainScale(gainScale);
    const bus = spec.bus || 'priority';
    const hasHeadroom = this._hasCombatHeadroom();
    if (spec.duck) {
      this.duckCombat(spec.duck, spec.duckDur || 0.40);
    }
    if (spec.noise) {
      const [fType, f0, f1, q, dur, gain] = spec.noise;
      this._noiseBurst(fType, f0, f1, q, dur, gain * gScale, bus, 0, pan);
    }
    if (Array.isArray(spec.tones)) {
      for (let i = 0; i < spec.tones.length; i++) {
        if (i > 0 && spec.gateExtraTone && !hasHeadroom) continue;
        const [f0, f1, dur, wave, gain, delay, jitter] = spec.tones[i];
        this._tone(f0, f1, dur, wave, gain * gScale, delay, bus, jitter, pan);
      }
    }
    if (spec.haptic) {
      this.haptic(spec.haptic);
    }
  },

  playBossTelegraph(kind = 'attack', pan = 0) {
    if (this._isMuted()) return;
    const raw = (typeof kind === 'string' && kind.trim()) ? kind.trim().toLowerCase() : 'attack';
    const k = Object.prototype.hasOwnProperty.call(this._BOSS_TELEGRAPH_SPECS, raw) ? raw : 'attack';
    if (!this._checkBurstCooldown('_bossTelegraphLastTimes', k, 85)) return;
    this._playLayeredSpec(this._BOSS_TELEGRAPH_SPECS[k], pan);
  },

  playBossExecution(kind = 'circle', pan = 0) {
    if (this._isMuted()) return;
    const raw = (typeof kind === 'string' && kind.trim()) ? kind.trim().toLowerCase() : 'circle';
    const k = Object.prototype.hasOwnProperty.call(this._BOSS_EXEC_SPECS, raw) ? raw : 'circle';
    const spec = this._BOSS_EXEC_SPECS[k];
    if (spec.bus === 'combat' && !this._hasCombatHeadroom()) return;
    if (!this._checkBurstCooldown('_bossExecLastTimes', k, 85)) return;
    this._playLayeredSpec(spec, pan);
  },

  playArenaTurretCue(kind = 'fire', pan = 0) {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    const k = (typeof kind === 'string' && kind.trim().toLowerCase() === 'reboot') ? 'reboot' : 'fire';
    const spec = this._TURRET_CUE_SPECS[k];
    if (!this._checkBurstCooldown('_turretCueLastTimes', k, spec.cd)) return;
    this._playLayeredSpec(spec, pan);
  },

  playEventCue(kind, pan = 0) {
    if (this._isMuted()) return;
    const k = typeof kind === 'string' ? kind.trim().toLowerCase() : '';
    if (!k || !Object.prototype.hasOwnProperty.call(this._EVENT_CUE_SPECS, k)) return;
    const spec = this._EVENT_CUE_SPECS[k];
    if (spec.bus === 'combat' && !this._hasCombatHeadroom()) return;
    if (!this._checkBurstCooldown('_eventCueLastTimes', k, spec.cd || 220)) return;
    this._playLayeredSpec(spec, pan);
  },

  playHitFeedback(kind = 'armor', pan = 0, element = null, gainScale = 1.0) {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    const now = this._nowMs();
    if (kind === 'shatter') {
      if (now - this._lastShatterImpactTime < 65) return;
      this._lastShatterImpactTime = now;
    } else if (kind === 'impact') {
      if (now - this._lastRegularImpactTime < 75) return;
      this._lastRegularImpactTime = now;
    } else {
      if (now - this._lastImpactTime < 65) return;
      this._lastImpactTime = now;
    }
    const gScale = this._clampGainScale(gainScale);
    if (kind === 'shield') {
      this._noiseBurst('bandpass', 2400, 1450, 7.0, 0.055, 0.095 * gScale, 'combat', 0, pan);
      this._tone(920, 620, 0.06, 'triangle', 0.10 * gScale, 0, 'combat', 0.025, pan);
    } else if (kind === 'weakspot') {
      this._tone(740, 1480, 0.055, 'sawtooth', 0.14 * gScale, 0, 'priority', 0.02, pan);
      this._tone(1480, 2217.46, 0.065, 'sine', 0.12 * gScale, 0.012, 'priority', 0.02, pan);
    } else if (kind === 'shatter') {
      this._noiseBurst('highpass', 2800, 1200, 4.5, 0.075, 0.10 * gScale, 'combat', 0, pan);
      this._tone(1318.51, 880, 0.07, 'triangle', 0.11 * gScale, 0, 'combat', 0.03, pan);
      this._tone(1760, 1046.5, 0.065, 'sine', 0.085 * gScale, 0.014, 'combat', 0.03, pan);
    } else if (kind === 'impact') {
      const mappedEl = this._mapElementId(element);
      const elProfile = (mappedEl && mappedEl !== 'none' && this.BIOME_AUDIO_PROFILES[mappedEl]) ? this.BIOME_AUDIO_PROFILES[mappedEl] : null;
      if (elProfile) {
        const deg = (Array.isArray(elProfile.scale) && elProfile.scale[1]) ? elProfile.scale[1] : 1.1225;
        const wave = elProfile.wave === 'square' ? 'triangle' : (elProfile.wave || 'triangle');
        const fStart = elProfile.rootHz;
        const isBrightUp = elProfile.filterType === 'bandpass' || (elProfile.filterType === 'highpass' && wave === 'sine');
        const fEnd = isBrightUp ? (fStart * deg) : (fStart * (elProfile.filterType === 'lowpass' ? 0.58 : 0.72));
        const dur = elProfile.filterType === 'lowpass' ? 0.043 : 0.040;
        const gain = elProfile.filterType === 'lowpass' ? 0.074 : 0.070;
        this._tone(fStart, fEnd, dur, wave, gain * gScale, 0, 'combat', 0.025, pan);
      } else {
        this._tone(185, 96, 0.042, 'triangle', 0.072 * gScale, 0, 'combat', 0.025, pan);
      }
    } else {
      this._noiseBurst('lowpass', 520, 180, 2.2, 0.06, 0.11 * gScale, 'combat', 0, pan);
      this._tone(135, 68, 0.07, 'sine', 0.13 * gScale, 0, 'combat', 0.02, pan);
    }
  },

  playPlayerShieldBreak() {
    if (this._isMuted()) return;
    const now = this._nowMs();
    if (now - this._lastShieldBreakTime < 180) return;
    this._lastShieldBreakTime = now;
    this.duckCombat(0.35, 0.35);
    this._noiseBurst('highpass', 3200, 720, 3.0, 0.16, 0.14, 'priority', 0);
    this._tone(880, 196, 0.22, 'sawtooth', 0.22, 0, 'priority', 0.015);
    this._tone(587.33, 146.83, 0.26, 'triangle', 0.18, 0.035, 'priority', 0.015);
    this.haptic('medium');
  },

  playEnemyTelegraph(kind = 'aim_lock', pan = 0) {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    const now = this._nowMs();
    if (now - this._lastTelegraphTime < 220) return;
    this._lastTelegraphTime = now;
    if (kind === 'fuse') {
      this._tone(520, 980, 0.075, 'triangle', 0.11, 0, 'combat', 0.015, pan);
      this._tone(780, 1320, 0.065, 'sine', 0.085, 0.045, 'combat', 0.015, pan);
    } else {
      this._tone(1180, 1680, 0.045, 'sine', 0.095, 0, 'combat', 0.01, pan);
      this._tone(1680, 1680, 0.035, 'triangle', 0.07, 0.032, 'combat', 0.01, pan);
    }
  },

  playEnemyThreat(kind = 'blast', pan = 0, gainScale = 1.0) {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    const k = typeof kind === 'string' ? kind.trim().toLowerCase() : '';
    if (!k || !Object.prototype.hasOwnProperty.call(this._ENEMY_THREAT_SPECS, k)) return;
    const spec = this._ENEMY_THREAT_SPECS[k];
    if (!this._checkBurstCooldown('_enemyThreatLastTimes', k, spec.cd)) return;
    this._playLayeredSpec(spec, pan, gainScale);
  },

  playHazardCue(kind, stage = 'active', pan = 0, gainScale = 1.0) {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    const k = typeof kind === 'string' ? kind.trim().toLowerCase() : '';
    if (!k || !Object.prototype.hasOwnProperty.call(this._HAZARD_CUE_SPECS, k)) return;
    const st = typeof stage === 'string' ? stage.trim().toLowerCase() : '';
    const entry = this._HAZARD_CUE_SPECS[k];
    if (!st || !Object.prototype.hasOwnProperty.call(entry, st)) return;
    const spec = entry[st];
    if (!this._checkBurstCooldown('_hazardCueLastTimes', `${k}:${st}`, spec.cd)) return;
    this._playLayeredSpec(spec, pan, gainScale);
  },

  playShieldCue(kind = 'restored') {
    if (this._isMuted()) return;
    const k = typeof kind === 'string' ? kind.trim().toLowerCase() : '';
    if (!k || !Object.prototype.hasOwnProperty.call(this._SHIELD_CUE_SPECS, k)) return;
    const spec = this._SHIELD_CUE_SPECS[k];
    if (spec.bus === 'combat' && !this._hasCombatHeadroom()) return;
    if (!this._checkBurstCooldown('_shieldCueLastTimes', k, spec.cd)) return;
    this._playLayeredSpec(spec, 0);
  },

  playLowHullPulse(hpRatio = 0.2) {
    if (this._isMuted()) return;
    const ratio = Number(hpRatio);
    if (!Number.isFinite(ratio) || ratio <= 0 || ratio > 0.25) return;
    const now = this._nowMs();
    if (now - (this._lastLowHullTime || -10000) < 1600) return;
    this._lastLowHullTime = now;
    this._tone(82, 48, 0.14, 'sine', 0.16, 0, 'priority', 0);
    this._tone(523.25, 440.0, 0.08, 'triangle', 0.075, 0.055, 'priority', 0);
  },

  playDescentWaveCue(depth = 1, isWardenWave = false) {
    if (this._isMuted()) return;
    const now = this._nowMs();
    if (now - (this._lastDescentCueTime || -10000) < 800) return;
    this._lastDescentCueTime = now;
    const d = Math.max(1, Math.min(25, Math.floor(Number(depth) || 1)));
    const base = 196.0 * (1 + Math.min(0.45, (d - 1) * 0.03));
    if (isWardenWave) {
      this.duckCombat(0.32, 0.45);
      this._tone(base * 0.5, base * 0.75, 0.28, 'sawtooth', 0.18, 0, 'priority', 0.01);
      this._tone(base * 1.5, base * 2.0, 0.24, 'triangle', 0.16, 0.06, 'priority', 0.01);
    } else {
      this._tone(base, base * 1.4983, 0.18, 'triangle', 0.14, 0, 'priority', 0.01);
      this._tone(base * 1.4983, base * 2.0, 0.16, 'sine', 0.10, 0.045, 'priority', 0.01);
    }
  },

  playAbilityProc(kind, element = null, pan = 0, gainScale = 1.0) {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    const k = typeof kind === 'string' && kind.trim() ? kind.trim().toLowerCase() : 'combustion';
    const spec = this._PROC_SPECS[k] || this._PROC_SPECS.combustion;
    const now = this._nowMs();
    if (!this._procLastTimes) this._procLastTimes = Object.create(null);
    const last = Number.isFinite(this._procLastTimes[k]) ? this._procLastTimes[k] : -10000;
    if (now - last < spec.cd) return;
    this._procLastTimes[k] = now;

    const gScale = this._clampGainScale(gainScale);
    const profile = this._getBiomeProfile();
    const mappedEl = this._mapElementId(element);
    const elProfile = (mappedEl && this.BIOME_AUDIO_PROFILES[mappedEl]) ? this.BIOME_AUDIO_PROFILES[mappedEl] : null;

    if (spec.harmonic) {
      const resProfile = elProfile || profile;
      const resBase = this._normalizeCueRoot(resProfile.rootHz);
      const resScale = Array.isArray(resProfile.scale) && resProfile.scale.length >= 4 ? resProfile.scale : this.BIOME_AUDIO_PROFILES.void.scale;
      const fA = Math.max(40, resBase * (resScale[spec.degA % resScale.length] || 1) * spec.multA);
      const fB = Math.max(40, resBase * (resScale[spec.degB % resScale.length] || 1.4983) * spec.multB);
      const resWave = (resProfile.wave && resProfile.wave !== 'square') ? resProfile.wave : (spec.wave || 'triangle');
      const r0 = Math.max(60, resProfile.cutoffHz * spec.noiseScale0);
      const r1 = Math.max(60, resProfile.cutoffHz * (resProfile.filterType === 'highpass' ? 0.72 : spec.noiseScale1));
      this._noiseBurst(resProfile.filterType, r0, r1, spec.q, spec.noiseDur, spec.gainN * gScale, 'combat', 0, pan);
      this._tone(fA, fA * 1.01, spec.dur, resWave, spec.gainT * gScale, 0, 'combat', 0.008, pan);
      this._tone(fB, fB * 1.02, spec.dur * 1.08, 'sine', spec.gainT * 0.85 * gScale, 0.032, 'combat', 0.008, pan);
      return;
    }

    const base = this._normalizeCueRoot(profile.rootHz);
    const scale = Array.isArray(profile.scale) && profile.scale.length >= 4 ? profile.scale : this.BIOME_AUDIO_PROFILES.void.scale;
    const rA = scale[spec.degA % scale.length] || 1;
    const rB = scale[spec.degB % scale.length] || 1;
    const fStart = Math.max(40, base * rA * spec.multA);
    const fEnd = Math.max(35, base * rB * spec.multB);
    const bodyWave = spec.lockWave
      ? (spec.wave || 'triangle')
      : ((elProfile && elProfile.wave && elProfile.wave !== 'square') ? elProfile.wave : (spec.wave || profile.wave || 'triangle'));
    const noiseFilterType = spec.filterType || profile.filterType;
    const baseCut = elProfile ? (profile.cutoffHz * 0.7 + elProfile.cutoffHz * 0.3) : profile.cutoffHz;
    const c0 = Math.max(60, baseCut * spec.noiseScale0);
    const c1 = Math.max(60, baseCut * spec.noiseScale1);

    this._noiseBurst(noiseFilterType, c0, c1, spec.q, spec.noiseDur, spec.gainN * gScale, 'combat', 0, pan);
    this._tone(fStart, fEnd, spec.dur, bodyWave, spec.gainT * gScale, 0, 'combat', 0.01, pan);
  },

  playReactionCue(kind, pan = 0, gainScale = 1.0) {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    const k = typeof kind === 'string' ? kind.trim().toLowerCase() : '';
    if (!k || !Object.prototype.hasOwnProperty.call(this._REACTION_CUE_SPECS, k)) return;
    const spec = this._REACTION_CUE_SPECS[k];
    if (!this._checkBurstCooldown('_reactionCueLastTimes', k, spec.cd)) return;

    const gScale = this._clampGainScale(gainScale, 0.20);
    const biomeProfile = this._getBiomeProfile();
    const profA = this.BIOME_AUDIO_PROFILES[spec.elA] || biomeProfile;
    const profB = this.BIOME_AUDIO_PROFILES[spec.elB] || biomeProfile;
    const fallbackScale = this.BIOME_AUDIO_PROFILES.void.scale;
    const scaleA = Array.isArray(profA.scale) && profA.scale.length >= 4 ? profA.scale : fallbackScale;
    const biomeScale = Array.isArray(biomeProfile.scale) && biomeProfile.scale.length >= 4 ? biomeProfile.scale : fallbackScale;

    const baseA = this._normalizeCueRoot(profA.rootHz);
    const fA0 = Math.max(40, baseA * (scaleA[spec.degA % scaleA.length] || 1) * spec.multA);
    const fA1 = Math.max(35, fA0 * (profA.filterType === 'highpass' ? 0.88 : 0.72));
    const fusedCut = profA.cutoffHz * 0.45 + profB.cutoffHz * 0.35 + biomeProfile.cutoffHz * 0.20;
    const c0 = Math.max(60, fusedCut * spec.noiseScale0);
    const c1 = Math.max(60, fusedCut * spec.noiseScale1);

    this._noiseBurst(spec.filterType, c0, c1, spec.q, spec.noiseDur, spec.gainN * gScale, 'combat', 0, pan);
    this._tone(fA0, fA1, spec.durA, spec.waveA, spec.gainA * gScale, 0, 'combat', 0.01, pan);

    if (!this._hasCombatHeadroom()) return;
    const biomeBase = this._normalizeCueRoot(biomeProfile.rootHz);
    const fB0 = Math.max(40, biomeBase * (biomeScale[spec.degB % biomeScale.length] || 1) * spec.multB);
    const fB1 = Math.max(40, fB0 * 1.012);
    this._tone(fB0, fB1, spec.durB, spec.waveB, spec.gainB * gScale, spec.delayB, 'combat', 0.008, pan);
  },

  playCounterplayCue(kind) {
    if (this._isMuted()) return;
    const k = typeof kind === 'string' ? kind.trim().toLowerCase() : '';
    const isCombatBus = k === 'evade' || k === 'vacuum';
    if (isCombatBus && !this._hasCombatHeadroom()) return;

    const cooldowns = { expose_dodge: 140, ward_save: 180, evade: 180, overcharge: 140, vacuum: 140 };
    const cd = cooldowns[k];
    if (!cd) return;

    const now = this._nowMs();
    if (!this._cueLastTimes) this._cueLastTimes = Object.create(null);
    const last = Number.isFinite(this._cueLastTimes[k]) ? this._cueLastTimes[k] : -10000;
    if (now - last < cd) return;
    this._cueLastTimes[k] = now;

    const profile = this._getBiomeProfile();
    const base = this._normalizeCueRoot(profile.rootHz);
    const scale = Array.isArray(profile.scale) && profile.scale.length >= 4 ? profile.scale : this.BIOME_AUDIO_PROFILES.void.scale;
    const deg2 = scale[1] || 1.1892;
    const deg3 = scale[2] || 1.3348;
    const deg4 = scale[3] || 1.4983;
    const deg5 = scale[4] || 1.7818;

    if (k === 'expose_dodge') {
      this.duckCombat(0.38, 0.28);
      this._tone(base * deg3, base * deg3 * 1.01, 0.065, 'triangle', 0.19, 0, 'priority', 0);
      this._tone(base * deg5 * 1.5, base * 2.0, 0.12, 'sine', 0.17, 0.045, 'priority', 0);
      this.haptic('medium');
    } else if (k === 'ward_save') {
      this.duckCombat(0.35, 0.30);
      this._noiseBurst(profile.filterType, Math.max(120, profile.cutoffHz * 0.85), Math.max(200, profile.cutoffHz * 1.45), 2.2, 0.18, 0.10, 'priority', 0);
      this._tone(base * 0.5, base, 0.22, 'triangle', 0.22, 0, 'priority', 0);
      this._tone(base * deg2, base * deg4 * 1.5, 0.24, 'sine', 0.16, 0.035, 'priority', 0);
      this.haptic('medium');
    } else if (k === 'evade') {
      this._noiseBurst('bandpass', Math.max(400, profile.cutoffHz * 0.7), Math.max(900, profile.cutoffHz * 1.5), 3.2, 0.075, 0.09, 'combat', 0);
      this._tone(base * 1.2, base * 2.0, 0.07, 'sine', 0.10, 0, 'combat', 0.015);
    } else if (k === 'overcharge') {
      const arpSteps = [0, 1, 2, 4];
      for (let i = 0; i < arpSteps.length; i++) {
        const ratio = scale[arpSteps[i] % scale.length] || 1;
        const freq = base * ratio * (i === 3 ? 1.5 : 1);
        this._tone(freq, freq * 1.02, 0.11, i % 2 === 0 ? 'triangle' : 'sine', 0.14, i * 0.038, 'priority', 0);
      }
    } else if (k === 'vacuum') {
      this._noiseBurst('bandpass', Math.max(240, profile.cutoffHz * 0.4), Math.max(900, profile.cutoffHz * 1.35), 3.6, 0.15, 0.08, 'combat', 0);
      this._tone(base * 0.75, base * deg4 * 1.5, 0.18, 'sine', 0.14, 0, 'combat', 0);
    }
  },

  playWarpTick(frac = 0, kind = 'return_portal') {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    const now = this._nowMs();
    const last = Number.isFinite(this._lastWarpTickTime) ? this._lastWarpTickTime : -10000;
    if (now - last < 220) return;
    this._lastWarpTickTime = now;

    const profile = this._getBiomeProfile();
    const base = this._normalizeCueRoot(profile.rootHz);
    const scale = Array.isArray(profile.scale) && profile.scale.length >= 4 ? profile.scale : this.BIOME_AUDIO_PROFILES.void.scale;
    const clamped = Math.max(0, Math.min(1, Number.isFinite(Number(frac)) ? Number(frac) : 0));
    const stepCount = scale.length * 2;
    const stepIdx = Math.min(stepCount - 1, Math.floor(clamped * (stepCount - 1) + 1e-6));
    const octMult = stepIdx >= scale.length ? 2 : 1;
    const ratio = scale[stepIdx % scale.length] || 1;
    const freq = Math.max(60, base * ratio * octMult);
    this._tone(freq, freq * 1.015, 0.085, kind === 'overdrive' ? 'triangle' : 'sine', 0.10 + clamped * 0.05, 0, 'combat', 0);
  },

  playWarpComplete(kind = 'warp') {
    if (this._isMuted()) return;
    const profile = this._getBiomeProfile();
    const base = this._normalizeCueRoot(profile.rootHz);
    const scale = Array.isArray(profile.scale) && profile.scale.length >= 4 ? profile.scale : this.BIOME_AUDIO_PROFILES.void.scale;
    const deg3 = scale[2] || 1.3348;
    const deg5 = scale[4] || 1.7818;
    const isOverdrive = kind === 'overdrive';
    this.duckCombat(0.42, 0.30);
    const dropStart = Math.max(70, Math.min(220, base * 0.65));
    this._tone(dropStart * 1.5, dropStart * 0.5, 0.24, 'triangle', 0.22, 0, 'priority', 0);
    this._tone(base * deg3, base * deg5 * (isOverdrive ? 2.0 : 1.5), 0.22, 'sine', 0.16, 0.04, 'priority', 0);
    this._tone(base * deg5, base * 2.0, 0.24, 'triangle', 0.13, 0.085, 'priority', 0);
    this._noiseBurst(profile.filterType, Math.max(120, profile.cutoffHz * 0.8), Math.max(240, profile.cutoffHz * 1.55), 2.4, 0.16, 0.075, 'priority', 0.03);
    this.haptic('medium');
  },

  playGrazeCue(streak = 1) {
    if (this._isMuted() || !this._hasCombatHeadroom()) return;
    const now = this._nowMs();
    const last = Number.isFinite(this._lastGrazeCueTime) ? this._lastGrazeCueTime : -10000;
    if (now - last < 105) return;
    this._lastGrazeCueTime = now;

    const profile = this._getBiomeProfile();
    const scale = Array.isArray(profile.scale) && profile.scale.length >= 5 ? profile.scale : this.BIOME_AUDIO_PROFILES.void.scale;
    const clampedStreak = Math.max(1, Math.min(5, Math.floor(Number(streak) || 1)));
    const ratio = scale[clampedStreak - 1] || 1;
    const fStart = Math.max(120, this._normalizeCueRoot(profile.rootHz) * ratio * 1.5);
    this._tone(fStart, fStart * 1.06, 0.045, clampedStreak >= 3 ? 'triangle' : 'sine', 0.075 + clampedStreak * 0.008, 0, 'combat', 0);
  }
};

const NeonMusic = (() => {
  const MAX_MUSIC_VOICES = 10;
  const BPM = 173;
  const STEP_DUR = 60 / BPM / 4;
  const LOOKAHEAD_SEC = 0.12;
  const SCHEDULER_INTERVAL_MS = 40;
  const DEFAULT_PROFILE = {
    rootHz: 293.66,
    scale: [1, 1.1892, 1.3348, 1.4983, 1.7818],
    cutoffHz: 950
  };
  const HARMONIC_MARKOV = [
    [0.20, 0.25, 0.25, 0.20, 0.10],
    [0.30, 0.10, 0.30, 0.15, 0.15],
    [0.20, 0.20, 0.15, 0.30, 0.15],
    [0.35, 0.10, 0.20, 0.15, 0.20],
    [0.45, 0.15, 0.15, 0.15, 0.10]
  ];
  const ARP_MARKOV = [
    [0.10, 0.30, 0.25, 0.25, 0.10],
    [0.25, 0.10, 0.35, 0.20, 0.10],
    [0.20, 0.20, 0.10, 0.30, 0.20],
    [0.25, 0.15, 0.20, 0.10, 0.30],
    [0.40, 0.15, 0.20, 0.15, 0.10]
  ];
  const RHYTHM_MARKOV = [
    [0.30, 0.35, 0.25, 0.10],
    [0.30, 0.20, 0.35, 0.15],
    [0.25, 0.30, 0.20, 0.25],
    [0.45, 0.25, 0.20, 0.10]
  ];
  const RHYTHM_PATTERNS = [
    { kicks: [0, 10], ghosts: [7, 9, 15], hatProb: 0.72 },
    { kicks: [0, 6, 10], ghosts: [7, 11, 15], hatProb: 0.80 },
    { kicks: [0, 3, 10], ghosts: [7, 9, 14, 15], hatProb: 0.86 },
    { kicks: [0, 10, 14], ghosts: [7, 9, 11, 13, 15], hatProb: 0.92 }
  ];

  let _graphCtx = null;
  let _graphMaster = null;
  let _musicBus = null;
  let _musicFilter = null;
  let _duckGain = null;
  let _reeseFilter = null;
  let _stems = { sub: null, pad: null, arp: null, drums: null, reese: null };
  let _stemTargets = { sub: 0.0001, pad: 0.0001, arp: 0.0001, drums: 0.0001, reese: 0.0001 };
  let _drumBuffersCtx = null;
  let _drumBuffers = null;
  let _musicVoices = [];

  let _schedulerId = null;
  let _paused = false;
  let _nextStepTime = 0;
  let _currentStep = 0;
  let _barIndex = 0;
  let _harmonicDeg = 0;
  let _arpDeg = 0;
  let _rhythmPattern = 0;

  let _scene = 'sanctum';
  let _biomeId = 'void';
  let _intensity = 0.1;
  let _bossPhase = 1;
  let _descentDepth = 1;
  let _bossDropPending = false;
  let _bossDropReady = false;
  let _bossRiserActive = false;

  const _getAudio = () => (
    (typeof window !== 'undefined' && window.NeonAudio)
      ? window.NeonAudio
      : (typeof NeonAudio !== 'undefined' ? NeonAudio : null)
  );

  const _isMuted = () => {
    const na = _getAudio();
    if (na && typeof na._isMuted === 'function') return Boolean(na._isMuted());
    return typeof Meta !== 'undefined' && Boolean(Meta && Meta.isSoundMuted && Meta.isSoundMuted());
  };

  const _isPlayableState = () => {
    if (_isMuted()) return false;
    if (typeof currentState === 'undefined' || typeof STATE === 'undefined' || currentState !== STATE.PLAYING) return false;
    if (typeof NeonAds !== 'undefined' && NeonAds && NeonAds._adPlaybackSuspended) return false;
    if (typeof document !== 'undefined' && document && document.visibilityState === 'hidden') return false;
    return true;
  };

  const _clampGain = (v) => Math.max(0.0001, Math.min(1.0, Number.isFinite(v) ? v : 0.0001));
  const _clampFreq = (v) => Math.max(25, Math.min(18000, Number.isFinite(v) ? v : 440));
  const _clampQ = (v) => Math.max(0.1, Math.min(20, Number.isFinite(v) ? v : 1));

  const _setParam = (param, val, t, minFloor = 0.0001) => {
    if (!param) return;
    const safeVal = Math.max(minFloor, Number.isFinite(val) ? val : minFloor);
    const safeT = Number.isFinite(t) ? t : 0;
    if (typeof param.setValueAtTime === 'function') param.setValueAtTime(safeVal, safeT);
    else param.value = safeVal;
  };

  const _rampLinear = (param, target, dur, t0, minFloor = 0.0001) => {
    if (!param) return;
    const safeT0 = Number.isFinite(t0) ? t0 : 0;
    const safeDur = Math.max(0.01, Number.isFinite(dur) ? dur : 0.04);
    const safeTarget = Math.max(minFloor, Number.isFinite(target) ? target : minFloor);
    const curVal = Math.max(minFloor, Number.isFinite(param.value) ? param.value : safeTarget);
    if (typeof param.cancelScheduledValues === 'function') param.cancelScheduledValues(safeT0);
    _setParam(param, curVal, safeT0, minFloor);
    if (typeof param.linearRampToValueAtTime === 'function') {
      param.linearRampToValueAtTime(safeTarget, safeT0 + safeDur);
    } else {
      param.value = safeTarget;
    }
  };

  const _pickMarkov = (matrix, stateIdx) => {
    const row = matrix[stateIdx] || matrix[0];
    const r = Math.random();
    let acc = 0;
    for (let i = 0; i < row.length; i++) {
      acc += row[i];
      if (r <= acc) return i;
    }
    return row.length - 1;
  };

  const _resolveBiomeProfile = (rawBiomeId) => {
    const na = _getAudio();
    const targetId = _scene === 'descent' ? 'singularity_descent' : (rawBiomeId || 'void');
    let resolved = targetId;
    if (na && typeof na._resolveBiomeId === 'function') {
      resolved = na._resolveBiomeId(targetId);
    } else if (typeof targetId === 'string') {
      const s = targetId.trim().toLowerCase();
      resolved = s === 'ice' ? 'frost' : (s === 'lightning' ? 'storm' : (s === 'poison' ? 'toxin' : (s || 'void')));
    }
    const profiles = na && na.BIOME_AUDIO_PROFILES ? na.BIOME_AUDIO_PROFILES : null;
    const p = (profiles && profiles[resolved]) || (profiles && profiles.void) || DEFAULT_PROFILE;
    const rootHz = Number.isFinite(p.rootHz) && p.rootHz > 0 ? p.rootHz : DEFAULT_PROFILE.rootHz;
    const scale = Array.isArray(p.scale) && p.scale.length >= 4 ? p.scale : DEFAULT_PROFILE.scale;
    const cutoffHz = Number.isFinite(p.cutoffHz) && p.cutoffHz > 0 ? p.cutoffHz : DEFAULT_PROFILE.cutoffHz;
    return { biomeId: resolved, rootHz, scale, cutoffHz };
  };

  const _normalizeBassHz = (rootHz) => {
    let f = Number.isFinite(rootHz) && rootHz > 0 ? rootHz : 110;
    while (f > 130) f *= 0.5;
    while (f < 65) f *= 2;
    return f;
  };

  const _pruneMusicVoices = (nowTime) => {
    const t = Number.isFinite(nowTime) ? nowTime : 0;
    let write = 0;
    for (let i = 0; i < _musicVoices.length; i++) {
      const entry = _musicVoices[i];
      if (!entry || entry.released || entry.endTime <= t) continue;
      _musicVoices[write++] = entry;
    }
    _musicVoices.length = write;
  };

  const _acquireMusicVoice = (endTime, ctx) => {
    const now = ctx && Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
    _pruneMusicVoices(now);
    if (_musicVoices.length >= MAX_MUSIC_VOICES) return null;
    const entry = {
      endTime: Number.isFinite(endTime) ? endTime : (now + 0.25),
      released: false
    };
    _musicVoices.push(entry);
    return () => {
      if (entry.released) return;
      entry.released = true;
      const curNow = ctx && Number.isFinite(ctx.currentTime) ? ctx.currentTime : now;
      _pruneMusicVoices(curNow);
    };
  };

  const _ensureDrumBuffers = (ctx) => {
    if (_drumBuffers && _drumBuffersCtx === ctx) return _drumBuffers;
    if (!ctx || typeof ctx.createBuffer !== 'function') return null;
    try {
      const sr = Math.max(8000, Number(ctx.sampleRate) || 44100);
      let seed = 0x9e3779b9;
      const nextRand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return (seed / 4294967296) * 2 - 1;
      };

      const makeBuf = (durSec, fillFn) => {
        const len = Math.max(1, Math.floor(sr * durSec));
        const buf = ctx.createBuffer(1, len, sr);
        if (buf && typeof buf.getChannelData === 'function') {
          const data = buf.getChannelData(0);
          if (data) fillFn(data, len, sr);
        }
        return buf;
      };

      const kick = makeBuf(0.14, (data, len, rate) => {
        let phase = 0;
        for (let i = 0; i < len; i++) {
          const t = i / rate;
          const freq = 44 + 98 * Math.exp(-t * 36);
          phase += (2 * Math.PI * freq) / rate;
          const env = Math.exp(-t * 22);
          const click = i < rate * 0.004 ? (1 - i / (rate * 0.004)) * 0.35 : 0;
          data[i] = Math.max(-1, Math.min(1, Math.sin(phase) * env * 0.92 + click));
        }
      });

      const snare = makeBuf(0.15, (data, len, rate) => {
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const t = i / rate;
          const body = Math.sin(2 * Math.PI * (185 - t * 220) * t) * Math.exp(-t * 32) * 0.55;
          const white = nextRand();
          lp = lp * 0.35 + white * 0.65;
          const snap = (white - lp * 0.4) * Math.exp(-t * 18) * 0.72;
          data[i] = Math.max(-1, Math.min(1, body + snap));
        }
      });

      const hat = makeBuf(0.055, (data, len, rate) => {
        let prev = 0;
        for (let i = 0; i < len; i++) {
          const t = i / rate;
          const white = nextRand();
          const hp = white - prev * 0.78;
          prev = white;
          const metal = Math.sin(2 * Math.PI * 6400 * t) * 0.22;
          data[i] = Math.max(-1, Math.min(1, (hp * 0.78 + metal) * Math.exp(-t * 68)));
        }
      });

      _drumBuffers = { kick, snare, hat };
      _drumBuffersCtx = ctx;
      return _drumBuffers;
    } catch (_) {
      return null;
    }
  };

  const _syncExposedRefs = () => {
    api.musicBus = _musicBus;
    api.musicFilter = _musicFilter;
    api.duckGain = _duckGain;
    api.reeseFilter = _reeseFilter;
    api.stems = _stems;
  };

  const _ensureGraph = () => {
    if (_isMuted()) return false;
    const na = _getAudio();
    if (!na || !na.ctx || !na.master || typeof na.ctx.createGain !== 'function') return false;
    const ctx = na.ctx;
    const master = na.master;
    if (_graphCtx === ctx && _graphMaster === master && _musicBus && _duckGain) {
      return true;
    }
    if (_graphCtx !== ctx) {
      _musicVoices.length = 0;
      _nextStepTime = 0;
      _drumBuffers = null;
      _drumBuffersCtx = null;
    }
    try {
      const now = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
      const musicBus = ctx.createGain();
      _setParam(musicBus.gain, 0.30, now);

      let musicFilter = null;
      if (typeof ctx.createBiquadFilter === 'function') {
        musicFilter = ctx.createBiquadFilter();
        musicFilter.type = 'lowpass';
        _setParam(musicFilter.frequency, 4800, now, 30);
        _setParam(musicFilter.Q, 0.85, now, 0.1);
        musicBus.connect(musicFilter);
        musicFilter.connect(master);
      } else {
        musicBus.connect(master);
      }

      const duckGain = ctx.createGain();
      _setParam(duckGain.gain, 1.0, now);
      duckGain.connect(musicBus);

      const makeStem = () => {
        const g = ctx.createGain();
        _setParam(g.gain, 0.0001, now);
        g.connect(duckGain);
        return g;
      };

      const sub = makeStem();
      const pad = makeStem();
      const arp = makeStem();
      const drums = makeStem();
      const reese = makeStem();

      let reeseFilter = null;
      if (typeof ctx.createBiquadFilter === 'function') {
        reeseFilter = ctx.createBiquadFilter();
        reeseFilter.type = 'lowpass';
        _setParam(reeseFilter.frequency, 650, now, 30);
        _setParam(reeseFilter.Q, 4.5, now, 0.1);
        reeseFilter.connect(reese);
      }

      _graphCtx = ctx;
      _graphMaster = master;
      _musicBus = musicBus;
      _musicFilter = musicFilter;
      _duckGain = duckGain;
      _reeseFilter = reeseFilter;
      _stems = { sub, pad, arp, drums, reese };
      _syncExposedRefs();
      return true;
    } catch (_) {
      return false;
    }
  };

  const _computeSceneMix = () => {
    const depthNorm = Math.min(1, Math.max(0, (_descentDepth - 1) / 14));
    const inten = Math.max(0, Math.min(1, _intensity));
    if (_scene === 'sanctum') {
      return {
        stems: { sub: 0.38, pad: 0.34, arp: 0.42, drums: 0.0001, reese: 0.0001 },
        musicCutoff: 450,
        reeseCutoff: 400,
        reeseQ: 4.5,
        fadeSec: 1.5
      };
    }
    if (_scene === 'exploration') {
      return {
        stems: { sub: 0.36, pad: 0.52, arp: 0.36, drums: 0.0001, reese: 0.0001 },
        musicCutoff: 1800,
        reeseCutoff: 500,
        reeseQ: 4.5,
        fadeSec: 1.5
      };
    }
    if (_scene === 'boss') {
      if (_bossPhase === 0 || (_bossDropPending && !_bossDropReady)) {
        return {
          stems: { sub: 0.38, pad: 0.40, arp: 0.44, drums: 0.0001, reese: 0.18 },
          musicCutoff: _bossRiserActive ? 3200 : 1200,
          reeseCutoff: 950,
          reeseQ: 5.5,
          fadeSec: 0.45
        };
      }
      const pBoost = _bossPhase >= 3 ? 1.0 : (_bossPhase === 2 ? 0.55 : 0.15);
      return {
        stems: {
          sub: 0.62,
          pad: 0.38,
          arp: _bossPhase >= 3 ? 0.62 : (_bossPhase === 2 ? 0.50 : 0.40),
          drums: 0.0001,
          reese: _bossPhase >= 3 ? 0.46 : 0.38
        },
        musicCutoff: 4800 + pBoost * 2200,
        reeseCutoff: 980 + pBoost * 1100,
        reeseQ: _bossPhase >= 3 ? 8.5 : (_bossPhase === 2 ? 6.8 : 5.0),
        fadeSec: 0.18
      };
    }
    if (_scene === 'descent') {
      return {
        stems: {
          sub: 0.60,
          pad: 0.42,
          arp: 0.36 + depthNorm * 0.24,
          drums: 0.0001,
          reese: 0.34 + depthNorm * 0.10
        },
        musicCutoff: 2400 + depthNorm * 3400,
        reeseCutoff: 540 + depthNorm * 1350,
        reeseQ: 4.4 + depthNorm * 3.4,
        fadeSec: 1.4
      };
    }
    // combat
    return {
      stems: {
        sub: 0.56,
        pad: 0.40,
        arp: 0.32 + inten * 0.18,
        drums: 0.0001,
        reese: 0.32
      },
      musicCutoff: 3800 + inten * 2000,
      reeseCutoff: 760 + inten * 620,
      reeseQ: 4.5 + inten * 1.2,
      fadeSec: 1.4
    };
  };

  const _applySceneMix = (immediate = false, fadeOverride = null) => {
    const mix = _computeSceneMix();
    _stemTargets = { ...mix.stems };
    if (!_graphCtx || !_musicBus) return;
    const ctx = _graphCtx;
    const now = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
    const fade = immediate ? 0.025 : (Number.isFinite(fadeOverride) ? fadeOverride : mix.fadeSec);
    for (const key of Object.keys(_stems)) {
      const node = _stems[key];
      if (node && node.gain) {
        _rampLinear(node.gain, _clampGain(mix.stems[key]), fade, now, 0.0001);
      }
    }
    if (_musicFilter && _musicFilter.frequency) {
      _rampLinear(_musicFilter.frequency, _clampFreq(mix.musicCutoff), Math.min(fade, 0.8), now, 30);
    }
    if (_reeseFilter) {
      if (_reeseFilter.frequency && mix.stems.reese <= 0.01) {
        _rampLinear(_reeseFilter.frequency, _clampFreq(mix.reeseCutoff), Math.min(fade, 0.6), now, 30);
      }
      if (_reeseFilter.Q) _setParam(_reeseFilter.Q, _clampQ(mix.reeseQ), now, 0.1);
    }
  };

  const _silenceStems = () => {
    if (!_graphCtx) return;
    const now = Number.isFinite(_graphCtx.currentTime) ? _graphCtx.currentTime : 0;
    for (const key of Object.keys(_stems)) {
      const node = _stems[key];
      if (node && node.gain) {
        _rampLinear(node.gain, 0.0001, 0.035, now, 0.0001);
      }
    }
  };

  const _scheduleOscVoice = (ctx, freqStart, freqEnd, type, destNode, t0, dur, gainPeak, attackSec = 0.01, sustainRatio = 0) => {
    if (!ctx || !destNode || typeof ctx.createOscillator !== 'function') return false;
    const safeDur = Math.max(0.025, Number.isFinite(dur) ? dur : 0.15);
    const stopAt = t0 + safeDur + 0.02;
    const release = _acquireMusicVoice(stopAt, ctx);
    if (!release) return false;
    try {
      const f0 = _clampFreq(freqStart);
      const f1 = _clampFreq(freqEnd);
      const peak = _clampGain(gainPeak);
      const atk = Math.max(0.003, Math.min(attackSec, safeDur * 0.4));

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      _setParam(osc.frequency, f0, t0, 25);
      if (f1 !== f0 && typeof osc.frequency.exponentialRampToValueAtTime === 'function') {
        osc.frequency.exponentialRampToValueAtTime(f1, t0 + safeDur);
      }
      _setParam(gain.gain, 0.0001, t0, 0.0001);
      if (typeof gain.gain.linearRampToValueAtTime === 'function') {
        gain.gain.linearRampToValueAtTime(peak, t0 + atk);
      } else {
        gain.gain.value = peak;
      }
      const hasSustain = Number.isFinite(sustainRatio) && sustainRatio > 0 && safeDur > atk + 0.04;
      if (hasSustain && typeof gain.gain.linearRampToValueAtTime === 'function') {
        const sustainLevel = Math.max(0.0001, Math.min(peak, peak * sustainRatio));
        const sustainEnd = Math.max(t0 + atk + 0.01, t0 + safeDur * 0.72);
        gain.gain.linearRampToValueAtTime(sustainLevel, sustainEnd);
      }
      if (typeof gain.gain.exponentialRampToValueAtTime === 'function') {
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);
      } else if (typeof gain.gain.linearRampToValueAtTime === 'function') {
        gain.gain.linearRampToValueAtTime(0.0001, t0 + safeDur);
      }
      osc.connect(gain);
      gain.connect(destNode);
      osc.onended = release;
      osc.start(t0);
      osc.stop(stopAt);
      return true;
    } catch (_) {
      release();
      return false;
    }
  };

  const _scheduleBufferHit = (ctx, buffer, destNode, t0, dur, gainPeak, filterType = null, filterFreq = 0, filterQ = 1) => {
    if (!ctx || !buffer || !destNode || typeof ctx.createBufferSource !== 'function') return false;
    const safeDur = Math.max(0.02, Number.isFinite(dur) ? dur : 0.1);
    const stopAt = t0 + safeDur + 0.02;
    const release = _acquireMusicVoice(stopAt, ctx);
    if (!release) return false;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      const peak = _clampGain(gainPeak);
      _setParam(gain.gain, 0.0001, t0, 0.0001);
      if (typeof gain.gain.linearRampToValueAtTime === 'function') {
        gain.gain.linearRampToValueAtTime(peak, t0 + 0.003);
      } else {
        gain.gain.value = peak;
      }
      if (typeof gain.gain.exponentialRampToValueAtTime === 'function') {
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);
      }

      if (filterType && typeof ctx.createBiquadFilter === 'function') {
        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        _setParam(filter.frequency, _clampFreq(filterFreq), t0, 30);
        _setParam(filter.Q, _clampQ(filterQ), t0, 0.1);
        src.connect(filter);
        filter.connect(gain);
      } else {
        src.connect(gain);
      }
      gain.connect(destNode);
      src.onended = release;
      src.start(t0);
      src.stop(stopAt);
      return true;
    } catch (_) {
      release();
      return false;
    }
  };

  const _scheduleReeseAndSub = (ctx, reeseFreq, t0, dur, subLevel, reeseLevel) => {
    const subFreq = Math.max(25, reeseFreq * 0.5);
    if (subLevel > 0.01 && _stems.sub) {
      _scheduleOscVoice(ctx, subFreq, subFreq, 'sine', _stems.sub, t0, dur, 0.42, 0.015);
    }
    if (reeseLevel > 0.01 && _stems.reese) {
      const now = Number.isFinite(ctx.currentTime) ? ctx.currentTime : t0;
      _pruneMusicVoices(now);
      if (_musicVoices.length + 2 > MAX_MUSIC_VOICES) return;
      const ratioPos = Math.pow(2, 9 / 1200);
      const ratioNeg = Math.pow(2, -9 / 1200);
      const reeseTarget = _reeseFilter || _stems.reese;
      _scheduleOscVoice(ctx, reeseFreq * ratioNeg, reeseFreq * ratioNeg, 'sawtooth', reeseTarget, t0, dur, 0.24, 0.02);
      _scheduleOscVoice(ctx, reeseFreq * ratioPos, reeseFreq * ratioPos, 'sawtooth', reeseTarget, t0, dur, 0.24, 0.02);
      if (_reeseFilter && _reeseFilter.frequency) {
        const mix = _computeSceneMix();
        const peakCut = _clampFreq(mix.reeseCutoff * (_bossPhase >= 2 && _scene === 'boss' ? 1.55 : 1.32));
        if (typeof _reeseFilter.frequency.cancelScheduledValues === 'function') {
          _reeseFilter.frequency.cancelScheduledValues(t0);
        }
        _setParam(_reeseFilter.frequency, _clampFreq(mix.reeseCutoff * 0.65), t0, 30);
        if (typeof _reeseFilter.frequency.exponentialRampToValueAtTime === 'function') {
          _reeseFilter.frequency.exponentialRampToValueAtTime(peakCut, t0 + dur * 0.45);
          _reeseFilter.frequency.exponentialRampToValueAtTime(_clampFreq(mix.reeseCutoff * 0.72), t0 + dur);
        }
      }
    }
  };

  const _scheduleStep = (ctx, step, t0) => {
    const profile = _resolveBiomeProfile(_biomeId);
    const scale = profile.scale;
    const bassRoot = _normalizeBassHz(profile.rootHz);
    const degRatio = scale[_harmonicDeg % scale.length] || 1;
    const activeBassFreq = bassRoot * degRatio;
    const halfBarDur = STEP_DUR * 6.4;

    if (step === 0) {
      _barIndex += 1;
      if (_scene === 'boss' && _bossPhase >= 1 && _bossDropPending) {
        _bossDropPending = false;
        _bossRiserActive = false;
        _bossDropReady = true;
        _applySceneMix(false, 0.08);
      }
      _harmonicDeg = _pickMarkov(HARMONIC_MARKOV, _harmonicDeg);
      _rhythmPattern = _pickMarkov(RHYTHM_MARKOV, _rhythmPattern);
    }

    if (_scene === 'sanctum') {
      if (step === 0) {
        _scheduleOscVoice(ctx, Math.max(25, activeBassFreq * 0.5), Math.max(25, activeBassFreq * 0.5), 'sine', _stems.sub, t0, STEP_DUR * 14, 0.28, 0.08, 0.60);
        _scheduleOscVoice(ctx, activeBassFreq * 2, activeBassFreq * 2, 'triangle', _stems.pad, t0, STEP_DUR * 14, 0.16, 0.18, 0.60);
      }
      if (step % 4 === 0 || (step % 2 === 0 && Math.random() < 0.35)) {
        _arpDeg = _pickMarkov(ARP_MARKOV, _arpDeg);
        const arpHz = bassRoot * 4 * (scale[_arpDeg % scale.length] || 1);
        _scheduleOscVoice(ctx, arpHz, arpHz, 'sine', _stems.arp, t0, STEP_DUR * 3.4, 0.18, 0.02);
      }
      return;
    }

    if (_scene === 'exploration') {
      if (step === 0) {
        _scheduleOscVoice(ctx, Math.max(25, activeBassFreq * 0.5), Math.max(25, activeBassFreq * 0.5), 'sine', _stems.sub, t0, STEP_DUR * 14, 0.26, 0.06, 0.60);
        _scheduleOscVoice(ctx, activeBassFreq * 2, activeBassFreq * 2, 'triangle', _stems.pad, t0, STEP_DUR * 14, 0.18, 0.15, 0.60);
      }
      if (step === 0 || step === 6 || step === 10 || (step === 12 && Math.random() < 0.65)) {
        _arpDeg = _pickMarkov(ARP_MARKOV, _arpDeg);
        const pingHz = bassRoot * 4 * (scale[_arpDeg % scale.length] || 1);
        _scheduleOscVoice(ctx, pingHz, pingHz * 1.005, 'triangle', _stems.arp, t0, STEP_DUR * 2.8, 0.16, 0.015);
      }
      if ((step === 6 || step === 14) && _stemTargets.drums > 0.02) {
        const bufs = _ensureDrumBuffers(ctx);
        if (bufs) {
          _scheduleBufferHit(ctx, bufs.hat, _stems.drums, t0, 0.045, 0.12, 'highpass', 3600, 1.2);
        }
      }
      return;
    }

    const bufs = _ensureDrumBuffers(ctx);
    const inPreludeRiser = _scene === 'boss' && (_bossPhase === 0 || (_bossDropPending && !_bossDropReady));

    if (inPreludeRiser) {
      if (step === 0 || step === 8) {
        const riseF = bassRoot * (1 + step * 0.02);
        _scheduleOscVoice(ctx, riseF * 0.5, riseF * 0.65, 'sine', _stems.sub, t0, halfBarDur, 0.28, 0.04);
      }
      if (step % 2 === 0 && bufs && _stemTargets.drums > 0.02) {
        const cut = 700 + (step / 14) * 3800;
        _scheduleBufferHit(ctx, bufs.hat, _stems.drums, t0, 0.04, 0.16, 'bandpass', cut, 2.4);
      }
      if (step % 4 === 0) {
        _arpDeg = _pickMarkov(ARP_MARKOV, _arpDeg);
        const riserHz = bassRoot * 4 * (scale[_arpDeg % scale.length] || 1) * (1 + step * 0.015);
        _scheduleOscVoice(ctx, riserHz, riserHz * 1.08, 'triangle', _stems.arp, t0, STEP_DUR * 2.4, 0.16, 0.01);
      }
      return;
    }

    // Active high-energy groove: combat, boss (phase >= 1), or descent
    if (step === 0 || step === 8) {
      const slideFactor = step === 8 ? (scale[(_harmonicDeg + 1) % scale.length] / degRatio) : 1;
      _scheduleReeseAndSub(ctx, activeBassFreq * slideFactor, t0, halfBarDur, _stemTargets.sub, _stemTargets.reese);
    }

    if (bufs && _stemTargets.drums > 0.02) {
      const pat = RHYTHM_PATTERNS[_rhythmPattern] || RHYTHM_PATTERNS[0];
      const depthNorm = _scene === 'descent' ? Math.min(1, Math.max(0, (_descentDepth - 1) / 14)) : 0;
      const ghostBoost = _scene === 'boss'
        ? (_bossPhase >= 3 ? 0.35 : (_bossPhase === 2 ? 0.20 : 0.08))
        : depthNorm * 0.28;

      if (pat.kicks.includes(step)) {
        _scheduleBufferHit(ctx, bufs.kick, _stems.drums, t0, 0.13, 0.62);
      }
      if (step === 4 || step === 12) {
        _scheduleBufferHit(ctx, bufs.snare, _stems.drums, t0, 0.14, 0.48);
      } else if ((pat.ghosts.includes(step) || (_bossPhase >= 3 && step % 2 === 1)) && Math.random() < (0.45 + ghostBoost)) {
        _scheduleBufferHit(ctx, bufs.snare, _stems.drums, t0, 0.085, 0.18, 'bandpass', 2100, 1.8);
      }
      const isFill = step >= 13 && Math.random() < (0.35 + ghostBoost);
      if (isFill || step % 2 === 0 || Math.random() < (pat.hatProb - 0.35 + ghostBoost)) {
        _scheduleBufferHit(ctx, bufs.hat, _stems.drums, t0, 0.045, step % 4 === 0 ? 0.19 : 0.12);
      }
    }

    const arpTrigger = (_scene === 'boss' && _bossPhase >= 2)
      ? (step === 0 || step === 3 || step === 6 || step === 8 || step === 11 || step === 14)
      : (step === 0 || step === 4 || step === 8 || step === 12);
    if (arpTrigger && _stemTargets.arp > 0.02) {
      _arpDeg = _pickMarkov(ARP_MARKOV, _arpDeg);
      const octMult = (_scene === 'boss' && _bossPhase >= 3 && (step === 3 || step === 11)) ? 8 : 4;
      const leadHz = bassRoot * octMult * (scale[_arpDeg % scale.length] || 1);
      const leadWave = (_scene === 'boss' && _bossPhase >= 2) ? 'sawtooth' : 'triangle';
      _scheduleOscVoice(ctx, leadHz, leadHz, leadWave, _stems.arp, t0, STEP_DUR * 1.5, 0.16, 0.008);
    }
  };

  const _stepScheduler = () => {
    if (!_isPlayableState()) {
      if (_isMuted() || (typeof currentState !== 'undefined' && typeof STATE !== 'undefined' && (currentState === STATE.MENU || currentState === STATE.GAME_OVER))) {
        api.stop();
      } else {
        api.pause();
      }
      return false;
    }
    if (!_ensureGraph() || !_graphCtx) return false;
    const ctx = _graphCtx;
    const now = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
    if (_nextStepTime <= 0 || _nextStepTime < now - 0.15) {
      _nextStepTime = now + 0.015;
    }
    let stepsScheduled = 0;
    while (_nextStepTime < now + LOOKAHEAD_SEC && stepsScheduled < 16) {
      _scheduleStep(ctx, _currentStep, _nextStepTime);
      _nextStepTime += STEP_DUR;
      _currentStep = (_currentStep + 1) & 15;
      stepsScheduled += 1;
    }
    return stepsScheduled > 0;
  };

  const api = {
    maxMusicVoices: MAX_MUSIC_VOICES,
    musicBus: null,
    musicFilter: null,
    duckGain: null,
    reeseFilter: null,
    stems: _stems,

    _ensureGraph() {
      return _ensureGraph();
    },

    _stepScheduler() {
      return _stepScheduler();
    },

    setContext(ctxObj = {}) {
      if (!ctxObj || typeof ctxObj !== 'object') return;
      const nextScene = typeof ctxObj.scene === 'string' && ctxObj.scene ? ctxObj.scene : _scene;
      const prevScene = _scene;
      const prevBossPhase = _bossPhase;
      const prevDepth = _descentDepth;
      const prevBiome = _biomeId;

      _scene = nextScene;
      if (typeof ctxObj.biomeId === 'string' && ctxObj.biomeId) _biomeId = ctxObj.biomeId;
      if (Number.isFinite(ctxObj.intensity)) _intensity = Math.max(0, Math.min(1, ctxObj.intensity));
      if (Number.isFinite(ctxObj.bossPhase)) _bossPhase = Math.max(0, Math.min(3, Math.floor(ctxObj.bossPhase)));
      if (Number.isFinite(ctxObj.descentDepth)) _descentDepth = Math.max(1, Math.floor(ctxObj.descentDepth));

      if (_scene === 'boss') {
        if (_bossPhase === 0) {
          _bossDropPending = true;
          _bossDropReady = false;
          _bossRiserActive = true;
        } else if (prevScene !== 'boss' && !_bossDropPending) {
          _bossDropReady = true;
          _bossRiserActive = false;
        } else if (prevScene === 'boss' && prevBossPhase === 0 && _bossPhase >= 1) {
          _bossDropPending = true;
          _bossRiserActive = true;
        }
      } else {
        _bossDropPending = false;
        _bossDropReady = false;
        _bossRiserActive = false;
      }

      if (_schedulerId !== null && _graphCtx && (
        prevScene !== _scene ||
        prevBossPhase !== _bossPhase ||
        prevDepth !== _descentDepth ||
        prevBiome !== _biomeId
      )) {
        _applySceneMix(false);
      }
    },

    syncPlayback() {
      if (!_isPlayableState()) {
        if (_isMuted() || (typeof currentState !== 'undefined' && typeof STATE !== 'undefined' && (currentState === STATE.MENU || currentState === STATE.GAME_OVER))) {
          this.stop();
        } else {
          this.pause();
        }
        return false;
      }
      if (!_ensureGraph()) return false;
      _paused = false;
      _applySceneMix(true);
      if (_schedulerId === null) {
        _nextStepTime = (Number.isFinite(_graphCtx.currentTime) ? _graphCtx.currentTime : 0) + 0.015;
        _schedulerId = setInterval(_stepScheduler, SCHEDULER_INTERVAL_MS);
      }
      _stepScheduler();
      return true;
    },

    pause() {
      _paused = true;
      if (_schedulerId !== null) {
        clearInterval(_schedulerId);
        _schedulerId = null;
      }
      _nextStepTime = 0;
      _silenceStems();
    },

    stop() {
      _paused = false;
      if (_schedulerId !== null) {
        clearInterval(_schedulerId);
        _schedulerId = null;
      }
      _nextStepTime = 0;
      _currentStep = 0;
      _barIndex = 0;
      _bossDropPending = false;
      _bossDropReady = false;
      _bossRiserActive = false;
      _silenceStems();
    },

    duck(level = 0.62, durationSec = 0.55) {
      if (_isMuted() || !_ensureGraph() || !_duckGain || !_duckGain.gain || !_graphCtx) return;
      try {
        const t0 = Number.isFinite(_graphCtx.currentTime) ? _graphCtx.currentTime : 0;
        const target = Math.max(0.05, Math.min(1.0, Number.isFinite(level) ? level : 0.62));
        const dur = Math.max(0.08, Number.isFinite(durationSec) ? durationSec : 0.55);
        const dipAt = t0 + Math.min(0.03, dur * 0.15);
        const g = _duckGain.gain;
        const curVal = Math.max(0.05, Number.isFinite(g.value) ? g.value : 1.0);
        if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(t0);
        _setParam(g, curVal, t0, 0.0001);
        if (typeof g.linearRampToValueAtTime === 'function') {
          g.linearRampToValueAtTime(target, dipAt);
        } else {
          g.value = target;
        }
        if (typeof g.exponentialRampToValueAtTime === 'function') {
          g.exponentialRampToValueAtTime(1.0, t0 + dur);
        } else if (typeof g.linearRampToValueAtTime === 'function') {
          g.linearRampToValueAtTime(1.0, t0 + dur);
        }
      } catch (_) {}
    },

    isRunning() {
      return _schedulerId !== null && !_paused;
    },

    getActiveVoiceCount() {
      if (_graphCtx) {
        _pruneMusicVoices(Number.isFinite(_graphCtx.currentTime) ? _graphCtx.currentTime : 0);
      }
      return _musicVoices.length;
    },

    getState() {
      return {
        scene: _scene,
        biomeId: _biomeId,
        intensity: _intensity,
        bossPhase: _bossPhase,
        descentDepth: _descentDepth,
        running: _schedulerId !== null,
        paused: _paused,
        currentStep: _currentStep,
        barIndex: _barIndex,
        harmonicDeg: _harmonicDeg,
        rhythmPattern: _rhythmPattern,
        bossDropPending: _bossDropPending,
        bossDropReady: _bossDropReady,
        activeVoices: this.getActiveVoiceCount(),
        maxMusicVoices: MAX_MUSIC_VOICES,
        stems: { ..._stemTargets }
      };
    }
  };

  return api;
})();

const NeonAnalytics = {
  track(eventName, params = {}) {
    if (typeof window === 'undefined' || !eventName) return;
    if (typeof NeonAds !== 'undefined' && NeonAds.isNativeApp()) return;
    try {
      if (typeof window.otterTrackEvent === 'function') {
        window.otterTrackEvent(eventName, params);
      } else if (typeof window.gtag === 'function') {
        window.gtag('event', eventName, params);
      }
    } catch (_) {}
  }
};

if (typeof window !== 'undefined') {
  window.NeonAds = NeonAds;
  window.NeonAnalytics = NeonAnalytics;
  window.NeonAudio = NeonAudio;
  window.NeonMusic = NeonMusic;
  window.__onOtterBridgeReady = () => {
    _applyNativeShellSafeAreaFix(true);
    NeonAds.syncAdButtonsUI();
    if (typeof document !== 'undefined') {
      const badge = document.getElementById('ncWebBuildBadge');
      if (badge && badge.parentNode) badge.parentNode.removeChild(badge);
    }
  };
}

function initWebLiveUpdateBadge() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (NeonAds.isNativeApp()) return;
  const mainMenu = document.getElementById('mainMenu');
  if (!mainMenu || document.getElementById('ncWebBuildBadge')) return;

  if (document.head && !document.getElementById('ncWebBuildBadgeStyle')) {
    const style = document.createElement('style');
    style.id = 'ncWebBuildBadgeStyle';
    style.textContent = `
      .nc-web-build-badge {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        margin: -2px auto 12px auto;
        padding: 8px 18px;
        max-width: min(94vw, 720px);
        border-radius: 999px;
        background: rgba(0, 22, 34, 0.78);
        border: 1px solid rgba(0, 255, 255, 0.38);
        box-shadow: 0 0 14px rgba(0, 255, 255, 0.14);
        color: #cffafe;
        font-size: clamp(13px, 0.85vw, 15px);
        line-height: 1.35;
        text-align: center;
        backdrop-filter: blur(6px);
      }
      .nc-web-build-badge-top {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-wrap: wrap;
        gap: 6px;
        font-weight: 700;
        letter-spacing: 0.06em;
      }
      .nc-web-build-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #34d399;
        box-shadow: 0 0 8px #34d399;
        animation: ncWebPulse 1.8s ease-in-out infinite;
        flex-shrink: 0;
      }
      .nc-web-build-meta {
        color: #93c5fd;
        font-weight: 500;
        letter-spacing: 0.02em;
      }
      .nc-web-build-note {
        font-size: clamp(13px, 0.85vw, 15px);
        color: rgba(207, 250, 254, 0.84);
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .nc-web-build-home {
        color: #67e8f9;
        text-decoration: none;
        border-bottom: 1px dotted rgba(103, 232, 249, 0.55);
      }
      .nc-web-build-home:hover { color: #ffffff; }
      .nc-web-build-links {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-wrap: wrap;
        gap: 12px;
        font-size: clamp(13px, 0.85vw, 15px);
        opacity: 0.92;
        margin-top: 2px;
      }
      @keyframes ncWebPulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.45; transform: scale(0.85); }
      }
    `;
    document.head.appendChild(style);
  }

  const badge = document.createElement('div');
  badge.id = 'ncWebBuildBadge';
  badge.className = 'nc-web-build-badge';

  const renderBadge = (info) => {
    badge.textContent = '';
    const top = document.createElement('div');
    top.className = 'nc-web-build-badge-top';

    const dot = document.createElement('span');
    dot.className = 'nc-web-build-dot';
    top.appendChild(dot);

    const label = document.createElement('span');
    label.textContent = (info && info.channel) ? String(info.channel) : 'LIVE WEB • TÄGLICHE UPDATES';
    top.appendChild(label);

    if (info && info.updatedDate) {
      const meta = document.createElement('span');
      meta.className = 'nc-web-build-meta';
      const timePart = info.updatedTime ? ` ${info.updatedTime}` : '';
      meta.textContent = `• Update: ${info.updatedDate}${timePart}`;
      top.appendChild(meta);
    }

    const homeLink = document.createElement('a');
    homeLink.className = 'nc-web-build-home';
    homeLink.href = '../';
    homeLink.textContent = 'otterabs.dev';
    top.appendChild(homeLink);

    badge.appendChild(top);

    if (info && info.headline) {
      const rawHeadline = String(info.headline).trim();
      if (rawHeadline) {
        const note = document.createElement('div');
        note.className = 'nc-web-build-note';
        note.title = rawHeadline;
        note.textContent = rawHeadline.length > 58 ? `${rawHeadline.slice(0, 55)}...` : rawHeadline;
        badge.appendChild(note);
      }
    }

    const legalRow = document.createElement('div');
    legalRow.className = 'nc-web-build-links';
    const legalLinks = [
      { href: '../impressum.html', label: 'Impressum' },
      { href: '../privacy.html', label: 'Datenschutz' }
    ];
    for (const item of legalLinks) {
      const a = document.createElement('a');
      a.className = 'nc-web-build-home';
      a.href = item.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = item.label;
      legalRow.appendChild(a);
    }
    badge.appendChild(legalRow);
  };

  renderBadge(null);

  const titleEl = mainMenu.querySelector('h1.title');
  if (titleEl && titleEl.parentNode === mainMenu) {
    mainMenu.insertBefore(badge, titleEl.nextSibling);
  } else {
    mainMenu.insertBefore(badge, mainMenu.firstChild);
  }

  if (typeof fetch === 'function') {
    fetch(`./build-info.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => (res && res.ok ? res.json() : null))
      .then((info) => {
        if (info && !NeonAds.isNativeApp()) {
          renderBadge(info);
        }
      })
      .catch(() => {});
  }
}

// DOM Elements
const canvas = document.getElementById('gameCanvas');
const uiMainMenu = document.getElementById('mainMenu');
const uiShopMenu = document.getElementById('shopMenu');
const uiInGameHud = document.getElementById('inGameHud');
const uiLevelUp = document.getElementById('levelUpMenu');
const uiGameOver = document.getElementById('gameOverMenu');

const btnStartGame = document.getElementById('btnStartGame');
const btnStartAI = document.getElementById('btnStartAI');
const btnStartAd = document.getElementById('btnStartAd');
const btnOpenShop = document.getElementById('btnOpenShop');
const btnShopBack = document.getElementById('btnShopBack');
const btnBuyPremium = document.getElementById('btnBuyPremium');
const btnSynthCrystal1 = document.getElementById('btnSynthCrystal1');
const btnSynthCrystal5 = document.getElementById('btnSynthCrystal5');
const btnAdCrystal = document.getElementById('btnAdCrystal');
const btnReroll = document.getElementById('btnReroll');
const btnDoubleCurrencyAd = document.getElementById('btnDoubleCurrencyAd');
const btnRevive = document.getElementById('btnRevive');
const btnToMenu = document.getElementById('btnToMenu');

const txtMenuCurrency = document.getElementById('menuCurrency');
const txtMenuPremium = document.getElementById('menuPremium');
const txtMenuBossCores = document.getElementById('menuPerkPoints');
const txtMenuGlobalLevel = document.getElementById('menuGlobalLevel');
const barMenuGlobalXp = document.getElementById('menuGlobalXpBar');
const txtShopCurrency = document.getElementById('shopCurrency');
const txtShopPremium = document.getElementById('shopPremium');
const txtShopPerkPoints = document.getElementById('shopPerkPoints');
const shopContainer = document.getElementById('shopItemsContainer');

const btnOpenCharacter = document.getElementById('btnOpenCharacter');
const uiCharacterMenu = document.getElementById('characterMenu');
const btnCharBack = document.getElementById('btnCharBack');
const txtCharPerkPoints = document.getElementById('charPerkPoints');
const perkTreeContent = document.getElementById('perkTreeContent');
const perkTreeInfo = document.getElementById('perkTreeInfo');
const btnRerollPremium = document.getElementById('btnRerollPremium');

const perkContainer = document.getElementById('perkContainer');
const hudLevel = document.getElementById('hudLevel');
const hudTime = document.getElementById('hudTime');
const hudHpText = document.getElementById('hudHpText');
const hudHpFill = document.getElementById('hudHpFill');
const hudShieldFill = document.getElementById('hudShieldFill');
const hudMatter = document.getElementById('hudMatter');
const btnHudPause = document.getElementById('btnHudPause');
const pauseOverlayBar = document.getElementById('pauseOverlayBar');
const btnPauseResume = document.getElementById('btnPauseResume');
const btnPauseArsenal = document.getElementById('btnPauseArsenal');
const btnExtractRun = document.getElementById('btnExtractRun');
const xpBar = document.getElementById('xpBar');
const goTitle = document.getElementById('goTitle');
const goTime = document.getElementById('goTime');
const goKills = document.getElementById('goKills');
const goStreak = document.getElementById('goStreak');
const goCurrency = document.getElementById('goCurrency');
const goPerkPoints = document.getElementById('goPerkPoints');
const goProgressHint = document.getElementById('goProgressHint');
const goBuildRecap = document.getElementById('goBuildRecap');
const btnFastRetry = document.getElementById('btnFastRetry');

const btnPrevVoid = document.getElementById('btnPrevVoid');
const btnNextVoid = document.getElementById('btnNextVoid');
const btnResetVoid = document.getElementById('btnResetVoid');

// v2.0 + v3.0 Command Hub, Core Arsenal, Sanctum Hub & Neural Lockpick DOM references
const ncUnifiedHubBar = document.getElementById('ncUnifiedHubBar');
const btnOpenHub = document.getElementById('btnOpenHub');
const hubMainBadge = document.getElementById('hubMainBadge');
const hubNavCore = document.getElementById('hubNavCore');
const hubNavPerks = document.getElementById('hubNavPerks');
const hubNavGear = document.getElementById('hubNavGear');
const hubNavSanctum = document.getElementById('hubNavSanctum');
const hubBadgeCore = document.getElementById('hubBadgeCore');
const hubBadgePerks = document.getElementById('hubBadgePerks');
const hubBadgeGear = document.getElementById('hubBadgeGear');
const hubBadgeSanctum = document.getElementById('hubBadgeSanctum');
const btnHubClose = document.getElementById('btnHubClose');
const goQuickBar = document.getElementById('goQuickBar');
const btnGoUpgrades = document.getElementById('btnGoUpgrades');
const goUpgradeBadge = document.getElementById('goUpgradeBadge');
const arsMatterReadout = document.getElementById('arsMatterReadout');
const arsCrystalReadout = document.getElementById('arsCrystalReadout');
const coreAugsMount = document.getElementById('coreAugsMount');
const btnCoreSynth1 = document.getElementById('btnCoreSynth1');
const btnCoreSynth5 = document.getElementById('btnCoreSynth5');
const gearPresetBar = document.getElementById('gearPresetBar');
const btnAutoEquipBest = document.getElementById('btnAutoEquipBest');
const btnSalvageWorse = document.getElementById('btnSalvageWorse');
const btnClaimAllContracts = document.getElementById('btnClaimAllContracts');
const biomeMasterySummaryBar = document.getElementById('biomeMasterySummaryBar');
const biomeMasteryContainer = document.getElementById('biomeMasteryContainer');
const sanctumPhasesMount = document.getElementById('sanctumPhasesMount');

const btnOpenArsenal = document.getElementById('btnOpenArsenal');
const btnOpenSanctumHub = document.getElementById('btnOpenSanctumHub');
const uiArsenalMenu = document.getElementById('arsenalMenu');
const arsUnspentAttr = document.getElementById('arsUnspentAttr');
const tabBtnAttrs = document.getElementById('tabBtnAttrs');
const tabBtnModules = document.getElementById('tabBtnModules');
const tabBtnPhases = document.getElementById('tabBtnPhases');
const arsTabAttrs = document.getElementById('arsTabAttrs');
const attrCardsContainer = document.getElementById('attrCardsContainer');
const btnRespecAttrs = document.getElementById('btnRespecAttrs');
const arsTabModules = document.getElementById('arsTabModules');
const equippedSlotsContainer = document.getElementById('equippedSlotsContainer');
const shardInventoryBar = document.getElementById('shardInventoryBar');
const moduleInventoryContainer = document.getElementById('moduleInventoryContainer');
const arsTabPhases = document.getElementById('arsTabPhases');
const phaseCardsContainer = document.getElementById('phaseCardsContainer');
const fractureKeyContainer = document.getElementById('fractureKeyContainer');
const descentPanel = document.getElementById('descentPanel');
const btnArsenalBack = document.getElementById('btnArsenalBack');

const uiSanctumHubMenu = document.getElementById('sanctumHubMenu');
const hubCurrency = document.getElementById('hubCurrency');
const hubPremium = document.getElementById('hubPremium');
const tabBtnArchivist = document.getElementById('tabBtnArchivist');
const tabBtnArtificer = document.getElementById('tabBtnArtificer');
const tabBtnBroker = document.getElementById('tabBtnBroker');
const hubTabArchivist = document.getElementById('hubTabArchivist');
const contractsContainer = document.getElementById('contractsContainer');
const codexContainer = document.getElementById('codexContainer');
const hubTabArtificer = document.getElementById('hubTabArtificer');
const artificerStatusBanner = document.getElementById('artificerStatusBanner');
const artificerModuleSelect = document.getElementById('artificerModuleSelect');
const overclockMinigameBox = document.getElementById('overclockMinigameBox');

let hubReturnTarget = 'menu';
let activeUnifiedHubTab = 'core';
let unifiedHubActive = false;
const overclockCursor = document.getElementById('overclockCursor');
const btnOverclockStrike = document.getElementById('btnOverclockStrike');
const overclockStatus = document.getElementById('overclockStatus');
const artificerActions = document.getElementById('artificerActions');
const hubTabBroker = document.getElementById('hubTabBroker');
const brokerStatusBanner = document.getElementById('brokerStatusBanner');
const btnBrokerCrystal1 = document.getElementById('btnBrokerCrystal1');
const btnBrokerCrystal5 = document.getElementById('btnBrokerCrystal5');
const btnBrokerAdCrystal = document.getElementById('btnBrokerAdCrystal');
const btnBrokerCapsule = document.getElementById('btnBrokerCapsule');
const brokerResultBox = document.getElementById('brokerResultBox');
const signalMatrixGrid = document.getElementById('signalMatrixGrid');
const signalMatrixStatus = document.getElementById('signalMatrixStatus');
const btnMatrixStart = document.getElementById('btnMatrixStart');
const btnMatrixCashout = document.getElementById('btnMatrixCashout');
const btnSanctumBack = document.getElementById('btnSanctumBack');

const vaultHackWidget = document.getElementById('vaultHackWidget');
const vaultHackTitle = document.getElementById('vaultHackTitle');
const vaultHackNodes = document.getElementById('vaultHackNodes');
const vaultHackStatus = document.getElementById('vaultHackStatus');

let activeArsenalTab = 'arsTabAttrs';
let activeHubTab = 'hubTabArchivist';
let activeSocketShard = null;
let selectedArtificerModUid = null;
let sanctumReturnToGame = false;
let arsenalReturnToGame = false;
let overclockPos = 50;
let overclockBonusQuality = false;
let overclockLocked = false;
let overclockRetries = 0;
let overclockRafId = null;

const matrixState = {
  active: false,
  board: [],
  revealed: new Set(),
  pot: null,
  stake: 2
};

let activeVaultHack = null;
let vaultHackHideTimer = null;
let extractArmed = false;
let extractResetTimer = null;
let lastPauseOpenedAt = 0;

function resetExtractButton() {
  extractArmed = false;
  if (extractResetTimer) {
    clearTimeout(extractResetTimer);
    extractResetTimer = null;
  }
  if (btnExtractRun) {
    if (btnExtractRun.classList) btnExtractRun.classList.remove('confirming');
    btnExtractRun.innerText = 'EXTRACT RUN';
  }
}

function resumeFromPause() {
  resetExtractButton();
  if (pauseOverlayBar && pauseOverlayBar.classList) pauseOverlayBar.classList.add('hidden');
  if (typeof Input !== 'undefined') Input.paused = false;
  resumeGame();
}

const runEndSkipGuard = {
  blockClickUntil: 0,
  blockKeyCode: null
};

function _runEndNowMs() {
  return (typeof performance !== 'undefined' && performance && typeof performance.now === 'function')
    ? performance.now()
    : Date.now();
}

function clearRunEndSkipGuard() {
  runEndSkipGuard.blockClickUntil = 0;
  runEndSkipGuard.blockKeyCode = null;
}

function _consumeRunEndSkipInput(codeOrKind, nowMs = _runEndNowMs()) {
  runEndSkipGuard.blockClickUntil = nowMs + 450;
  runEndSkipGuard.blockKeyCode = (codeOrKind && codeOrKind !== 'pointer') ? codeOrKind : null;
}

function _isRunEndSkipBlocked(nowMs = _runEndNowMs()) {
  return nowMs < runEndSkipGuard.blockClickUntil;
}

function beginRunEndTransition(kind = 'collapse') {
  if (!game || game.runEndTransition) return game ? game.runEndTransition : null;
  if (typeof Input !== 'undefined' && Input.reset) Input.reset();
  if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.stop === 'function') {
    NeonMusic.stop();
  }
  const tx = typeof game.startRunEndTransition === 'function'
    ? game.startRunEndTransition(kind)
    : null;
  const cueKind = tx && tx.cueKind ? tx.cueKind : (kind === 'extraction' ? 'extract_complete' : 'system_failure');
  if (
    !game._runEndCuePlayed &&
    typeof NeonAudio !== 'undefined' &&
    NeonAudio &&
    typeof NeonAudio.playEventCue === 'function' &&
    !(typeof NeonAudio._isMuted === 'function' && NeonAudio._isMuted())
  ) {
    game._runEndCuePlayed = true;
    NeonAudio.playEventCue(cueKind);
  }
  if (typeof game.draw === 'function') {
    game.draw();
  }
  return tx;
}

function completeRunEndTransition() {
  if (!game || !game.runEndTransition) return false;
  const isExtracted = game.runEndTransition.kind === 'extraction';
  showGameOver(isExtracted);
  return true;
}

function triggerVoluntaryExtraction() {
  if (game && game.runEndTransition) return;
  resetExtractButton();
  if (pauseOverlayBar && pauseOverlayBar.classList) pauseOverlayBar.classList.add('hidden');
  if (typeof Input !== 'undefined') Input.paused = false;
  currentState = STATE.PLAYING;
  lastTime = _runEndNowMs();
  lastPlayFrameAt = 0;
  beginRunEndTransition('extraction');
  _ensureLoopRunning();
}

async function handleAdCrystalGrant() {
  const ok = await NeonAds.showRewarded('crystal_grant');
  if (!ok) return false;
  Meta.addPremium(2);
  if (game) game.voidFlickerTimer = 0.5;
  if (typeof NeonAudio !== 'undefined') NeonAudio.playRelicOrShrine();
  syncCrystalExchangeUI();
  if (unifiedHubActive) {
    renderArsenal();
    renderSanctumHub();
  } else if (currentState === STATE.SHOP) renderShop();
  else if (currentState === STATE.SANCTUM_HUB) renderSanctumHub();
  updateHubBadges();
  return true;
}

function _formatCompactMatter(val) {
  const num = Math.max(0, Math.floor(Number(val) || 0));
  if (num < 1000) return String(num);
  if (num < 10000) return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `${Math.round(num / 1000)}k`;
}

function syncCrystalExchangeUI() {
  const matter = typeof Meta !== 'undefined' ? Meta.getCurrency() : 0;
  const crystals = typeof Meta !== 'undefined' ? Meta.getPremium() : 0;
  const cost1 = typeof Meta !== 'undefined' && typeof Meta.getCrystalSynthesisCost === 'function'
    ? Meta.getCrystalSynthesisCost(1)
    : 500;
  const cost5 = typeof Meta !== 'undefined' && typeof Meta.getCrystalSynthesisCost === 'function'
    ? Meta.getCrystalSynthesisCost(5)
    : 8200;
  const label1 = `+1 CRYSTAL (${_formatCompactMatter(cost1)}M)`;
  const label5 = `+5 CRYSTALS (${_formatCompactMatter(cost5)}M)`;

  if (txtMenuCurrency) txtMenuCurrency.innerText = matter;
  if (txtMenuPremium) txtMenuPremium.innerText = crystals;
  if (txtShopCurrency) txtShopCurrency.innerText = matter;
  if (txtShopPremium) txtShopPremium.innerText = crystals;
  if (hubCurrency) hubCurrency.textContent = matter;
  if (hubPremium) hubPremium.textContent = crystals;
  if (arsMatterReadout) arsMatterReadout.textContent = matter;
  if (arsCrystalReadout) arsCrystalReadout.textContent = crystals;

  for (const btn of [btnSynthCrystal1, btnCoreSynth1, btnBrokerCrystal1]) {
    if (!btn) continue;
    btn.disabled = matter < cost1;
    btn.textContent = label1;
  }
  for (const btn of [btnSynthCrystal5, btnCoreSynth5, btnBrokerCrystal5]) {
    if (!btn) continue;
    btn.disabled = matter < cost5;
    btn.textContent = label5;
  }
  NeonAds.syncAdButtonsUI();
}

function handleSynthesizeCrystals(crystalGainOrCost, optionalGain) {
  if (typeof Meta === 'undefined' || typeof Meta.synthesizeCrystals !== 'function') return false;
  const crystalGain = arguments.length >= 2 ? Number(optionalGain) : Number(crystalGainOrCost);
  const qty = Math.max(1, Math.floor(crystalGain || 1));
  const res = Meta.synthesizeCrystals(qty);
  if (!res || !res.ok) {
    const needed = res && res.cost ? res.cost : Meta.getCrystalSynthesisCost(qty);
    showNeonNotice(`Need ${needed} Void Matter to synthesize +${qty} Crystal${qty > 1 ? 's' : ''}.`, {
      title: 'INSUFFICIENT MATTER',
      tone: 'warn'
    });
    syncCrystalExchangeUI();
    return false;
  }
  if (game) game.voidFlickerTimer = 0.5;
  if (typeof NeonAudio !== 'undefined') NeonAudio.playRelicOrShrine();
  showNeonNotice(
    `+${res.gained} Crystal${res.gained > 1 ? 's' : ''} synthesized (-${res.cost} M). Next +1 Crystal: ${_formatCompactMatter(res.nextSingleCost)} M.`,
    { title: 'CRYSTAL SYNTHESIZED', tone: 'success' }
  );
  syncCrystalExchangeUI();
  if (unifiedHubActive) {
    renderArsenal();
    renderSanctumHub();
  } else if (currentState === STATE.SHOP) renderShop();
  else if (currentState === STATE.SANCTUM_HUB) renderSanctumHub();
  updateHubBadges();
  return true;
}

function pauseGameWithOverlay() {
  if (game && game.runEndTransition) return;
  currentState = STATE.PAUSED;
  if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.pause === 'function') {
    NeonMusic.pause();
  }
  lastPauseOpenedAt = Date.now();
  resetExtractButton();
  if (uiInGameHud && uiInGameHud.classList) uiInGameHud.classList.add('hidden');
  if (pauseOverlayBar && pauseOverlayBar.classList) pauseOverlayBar.classList.remove('hidden');
  if (typeof Input !== 'undefined') {
    Input.paused = true;
    if (Input.reset) Input.reset();
  }
  if (game && typeof game.openPauseWorldMap === 'function') {
    game.openPauseWorldMap();
  }
  if (game && typeof game.drawPauseWorldMap === 'function') {
    game.drawPauseWorldMap();
    return;
  }
  const ctx = game.ctx;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(0, 0, game.canvas.width, game.canvas.height);
  ctx.fillStyle = 'white';
  ctx.font = '40px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', game.canvas.width / 2, game.canvas.height / 2);
}

if (typeof window !== 'undefined') {
  window.__handleAndroidBack = () => {
    if (game && game.runEndTransition) {
      return 'handled';
    }
    if (unifiedHubActive) {
      closeCommandHub();
      return 'handled';
    }
    if (currentState === STATE.ARSENAL) {
      closeArsenal();
      return 'handled';
    }
    if (currentState === STATE.SANCTUM_HUB) {
      closeSanctumHub();
      return 'handled';
    }
    if (currentState === STATE.SHOP) {
      closeShop();
      return 'handled';
    }
    if (currentState === STATE.CHARACTER) {
      closeCharacter();
      return 'handled';
    }
    if (currentState === STATE.PLAYING) {
      pauseGameWithOverlay();
      return 'handled';
    }
    if (currentState === STATE.PAUSED) {
      resumeFromPause();
      return 'handled';
    }
    return 'exit';
  };
}

function init() {
  const canvas = document.getElementById('gameCanvas');
  Input.init(canvas);
  game = new Game(canvas);
  game.onOpenSanctumEntity = (entityId) => {
    if (entityId === 'arsenalConduit') {
      openArsenal('arsTabModules');
      return;
    }
    const tabMap = {
      archivist: 'hubTabArchivist',
      artificer: 'hubTabArtificer',
      broker: 'hubTabBroker'
    };
    openSanctumHub(tabMap[entityId] || 'hubTabArchivist');
  };
  game.onVaultHackPrompt = (vault) => {
    startVaultHack(vault);
  };

  if (btnStartAI) btnStartAI.style.display = 'none';
  if (btnStartGame) {
    btnStartGame.addEventListener('click', () => {
      startGame();
    });
  }

  if (btnStartAd) btnStartAd.addEventListener('click', startWithAdPerk);
  if (btnOpenShop) btnOpenShop.addEventListener('click', openShop);
  if (btnShopBack) btnShopBack.addEventListener('click', closeShop);
  if (btnOpenCharacter) btnOpenCharacter.addEventListener('click', openCharacter);
  if (btnCharBack) btnCharBack.addEventListener('click', closeCharacter);

  // v2.0 Core Arsenal & Sanctum Hub wiring
  if (btnOpenArsenal) btnOpenArsenal.addEventListener('click', () => openArsenal('arsTabAttrs'));
  if (btnArsenalBack) btnArsenalBack.addEventListener('click', closeArsenal);
  if (tabBtnAttrs) tabBtnAttrs.addEventListener('click', () => switchArsenalTab('arsTabAttrs'));
  if (tabBtnModules) tabBtnModules.addEventListener('click', () => switchArsenalTab('arsTabModules'));
  if (tabBtnPhases) tabBtnPhases.addEventListener('click', () => switchArsenalTab('arsTabPhases'));
  if (btnRespecAttrs) {
    btnRespecAttrs.addEventListener('click', () => {
      if (typeof Meta !== 'undefined' && typeof Meta.respecAttributes === 'function') {
        Meta.respecAttributes();
        renderArsenal();
      }
    });
  }

  if (btnOpenSanctumHub) btnOpenSanctumHub.addEventListener('click', () => openSanctumHub('hubTabArchivist'));
  if (btnSanctumBack) btnSanctumBack.addEventListener('click', closeSanctumHub);
  if (tabBtnArchivist) tabBtnArchivist.addEventListener('click', () => switchSanctumTab('hubTabArchivist'));
  if (tabBtnArtificer) tabBtnArtificer.addEventListener('click', () => switchSanctumTab('hubTabArtificer'));
  if (tabBtnBroker) tabBtnBroker.addEventListener('click', () => switchSanctumTab('hubTabBroker'));
  if (btnOverclockStrike) btnOverclockStrike.addEventListener('click', handleOverclockStrike);
  if (btnBrokerCapsule) btnBrokerCapsule.addEventListener('click', handleBuyBrokerCapsule);
  if (btnMatrixStart) btnMatrixStart.addEventListener('click', startSignalMatrix);
  if (btnMatrixCashout) btnMatrixCashout.addEventListener('click', cashoutSignalMatrix);

  if (typeof document !== 'undefined' && document.querySelectorAll) {
    const matrixCells = document.querySelectorAll('#signalMatrixGrid .nc-matrix-cell');
    matrixCells.forEach((cell) => {
      cell.addEventListener('click', () => {
        const rawIdx = cell.getAttribute ? cell.getAttribute('data-idx') : null;
        const idx = Number(rawIdx);
        if (Number.isInteger(idx)) handleSignalMatrixCell(idx);
      });
    });

    const hackNodes = document.querySelectorAll('#vaultHackNodes .nc-hack-node');
    hackNodes.forEach((node) => {
      node.addEventListener('click', () => {
        const rawIdx = node.getAttribute ? node.getAttribute('data-idx') : null;
        const idx = Number(rawIdx);
        if (Number.isInteger(idx)) handleVaultHackNodeClick(idx);
      });
    });
  }

  if (btnPrevVoid) btnPrevVoid.addEventListener('click', () => rotateCarousel(-1));
  if (btnNextVoid) btnNextVoid.addEventListener('click', () => rotateCarousel(1));
  if (btnResetVoid) btnResetVoid.addEventListener('click', handleResetVoid);

  updateCarouselVisuals();

  // Setup pan and zoom for the perk tree
  setupPanZoom();

  const hasBillingBridge =
    typeof window !== 'undefined' &&
    Boolean(window.OtterBillingChannel && typeof window.OtterBillingChannel.postMessage === 'function');
  if (btnBuyPremium) {
    btnBuyPremium.style.display = hasBillingBridge ? '' : 'none';
    if (hasBillingBridge) {
      btnBuyPremium.addEventListener('click', () => {
        try {
          window.OtterBillingChannel.postMessage(JSON.stringify({ action: 'buyCrystals10' }));
        } catch (_) {}
      });
    }
  }

  if (btnSynthCrystal1) btnSynthCrystal1.addEventListener('click', () => handleSynthesizeCrystals(1));
  if (btnSynthCrystal5) btnSynthCrystal5.addEventListener('click', () => handleSynthesizeCrystals(5));
  if (btnCoreSynth1) btnCoreSynth1.addEventListener('click', () => handleSynthesizeCrystals(1));
  if (btnCoreSynth5) btnCoreSynth5.addEventListener('click', () => handleSynthesizeCrystals(5));
  if (btnAdCrystal) btnAdCrystal.addEventListener('click', handleAdCrystalGrant);
  if (btnBrokerCrystal1) btnBrokerCrystal1.addEventListener('click', () => handleSynthesizeCrystals(1));
  if (btnBrokerCrystal5) btnBrokerCrystal5.addEventListener('click', () => handleSynthesizeCrystals(5));
  if (btnBrokerAdCrystal) btnBrokerAdCrystal.addEventListener('click', handleAdCrystalGrant);

  // v3.0 Command Hub Navigation & Smart Gear Actions
  if (btnOpenHub) btnOpenHub.addEventListener('click', () => openCommandHub('core', 'menu'));
  if (btnGoUpgrades) btnGoUpgrades.addEventListener('click', () => openCommandHub('core', 'gameover'));
  if (hubNavCore) hubNavCore.addEventListener('click', () => switchCommandHubTab('core'));
  if (hubNavPerks) hubNavPerks.addEventListener('click', () => switchCommandHubTab('perks'));
  if (hubNavGear) hubNavGear.addEventListener('click', () => switchCommandHubTab('gear'));
  if (hubNavSanctum) hubNavSanctum.addEventListener('click', () => switchCommandHubTab('sanctum'));
  if (btnHubClose) btnHubClose.addEventListener('click', closeCommandHub);

  if (btnAutoEquipBest) {
    btnAutoEquipBest.addEventListener('click', () => {
      if (typeof NeonSystems === 'undefined' || !NeonSystems.autoEquipBestModules) return;
      const inRunLevel = (arsenalReturnToGame && game && game.player) ? (game.player.level || 0) : 0;
      NeonSystems.autoEquipBestModules(Meta, { inRunLevel });
      renderArsenal();
    });
  }
  if (btnSalvageWorse) {
    btnSalvageWorse.addEventListener('click', () => {
      if (typeof NeonSystems === 'undefined' || !NeonSystems.salvageWorseModules) return;
      const inRunLevel = (arsenalReturnToGame && game && game.player) ? (game.player.level || 0) : 0;
      NeonSystems.salvageWorseModules(Meta, { inRunLevel });
      renderArsenal();
    });
  }
  if (btnClaimAllContracts) {
    btnClaimAllContracts.addEventListener('click', () => {
      if (typeof NeonSystems === 'undefined' || !NeonSystems.claimAllCompletedContracts) return;
      const res = NeonSystems.claimAllCompletedContracts(Meta);
      _onContractClaimedFeedback(res, res && res.totalMatter, res && res.totalAttrPoints, res && res.claimedCount);
      renderSanctumHub();
    });
  }

  if (btnHudPause) {
    btnHudPause.addEventListener('pointerdown', (e) => { if (e.stopPropagation) e.stopPropagation(); });
    btnHudPause.addEventListener('touchstart', (e) => { if (e.stopPropagation) e.stopPropagation(); }, { passive: true });
    btnHudPause.addEventListener('click', (e) => {
      if (e.stopPropagation) e.stopPropagation();
      if (game && game.runEndTransition) return;
      if (currentState === STATE.PLAYING) pauseGameWithOverlay();
      else if (currentState === STATE.PAUSED) resumeFromPause();
    });
  }
  if (btnPauseResume) btnPauseResume.addEventListener('click', resumeFromPause);
  if (btnPauseArsenal) {
    btnPauseArsenal.addEventListener('click', () => {
      resetExtractButton();
      if (pauseOverlayBar && pauseOverlayBar.classList) pauseOverlayBar.classList.add('hidden');
      openArsenal('arsTabModules');
    });
  }
  if (btnExtractRun) {
    btnExtractRun.addEventListener('click', () => {
      if (game && game.runEndTransition) return;
      if (currentState !== STATE.PAUSED && currentState !== STATE.PLAYING) return;
      if (!extractArmed) {
        extractArmed = true;
        if (btnExtractRun.classList) btnExtractRun.classList.add('confirming');
        const bankedM = game ? Math.floor(game.currencyCollected || 0) : 0;
        btnExtractRun.innerText = `CONFIRM? (+${bankedM}M)`;
        if (extractResetTimer) clearTimeout(extractResetTimer);
        extractResetTimer = setTimeout(() => resetExtractButton(), 4500);
      } else {
        triggerVoluntaryExtraction();
      }
    });
  }

  let runRewardsCommitted = false;
  const commitRunRewardsOnce = () => {
    if (runRewardsCommitted) return;
    runRewardsCommitted = true;
    Meta.addCurrency(Math.floor(game.currencyCollected || 0));
    Meta.addPerkPoints(game.perkPointsCollected || 0);
    const rawRunXp = Math.floor(game.totalXpEarned || 0);
    const masterXp = typeof Meta.computeMasterXpFromRun === 'function' ? Meta.computeMasterXpFromRun(rawRunXp) : rawRunXp;
    Meta.addGlobalXp(masterXp);
  };

  let fastRetryPending = false;
  if (btnFastRetry) {
    btnFastRetry.addEventListener('click', async () => {
      if (fastRetryPending) return;
      fastRetryPending = true;
      try {
        commitRunRewardsOnce();
        await NeonAds.maybeShowInterstitial('instant_restart');
        runRewardsCommitted = false;
        startGame({
          dailySeed: (game && game.isDailyRun) ? game.dailySeed : '',
          mode: (game && game.isDescentMode) ? 'descent' : undefined
        });
      } finally {
        fastRetryPending = false;
      }
    });
  }

  if (btnToMenu) {
    btnToMenu.addEventListener('click', async () => {
      commitRunRewardsOnce();
      if ((game.runTime || 0) >= 90) {
        await NeonAds.maybeShowInterstitial('game_over');
      }
      runRewardsCommitted = false;
      showMenu();
    });
  }

  const handleReroll = async (isPremium) => {
    const playerLevel = (game && game.player) ? game.player.level : 1;
    const isBonusLvl = Boolean(currentLevelUpIgnoreMinLevel || (game && game.lastLevelWasBonusPerk));
    const isMilestoneLvl = (typeof isSpecialMilestoneLevel === 'function')
      ? isSpecialMilestoneLevel(playerLevel)
      : (playerLevel >= 5 && playerLevel % 5 === 0);
    if (!isBonusLvl && !isMilestoneLvl) return;
    const eligiblePerks = PerkPool.filter(p => {
      if (!Meta.isPerkUnlocked(p.id)) return false;
      if (p.element && p.element !== 'void' && typeof Meta.isSectorConquered === 'function' && !Meta.isSectorConquered(p.element)) return false;
      if (p.worldHidden && typeof Meta.isMapPerkFound === 'function' && !Meta.isMapPerkFound(p.id)) return false;
      if (!currentLevelUpIgnoreMinLevel && (p.minLevel || 1) > playerLevel) return false;
      if (currentLevelUpIgnoreMinLevel && p.isKeystone) return false;
      const ownedCount = game.statManager.perks.reduce((sum, cp) => sum + (cp.id === p.id ? 1 : 0), 0);
      if (p.unique && ownedCount > 0) return false;
      if (typeof MAX_PERK_STACKS !== 'undefined' && MAX_PERK_STACKS[p.id] !== undefined && ownedCount >= MAX_PERK_STACKS[p.id]) return false;
      return true;
    });
    if (eligiblePerks.length <= currentPerkChoices.length) {
      showNeonNotice("No other perks available to reroll!", { title: "REROLL UNAVAILABLE", tone: "info" });
      return;
    }

    if (isPremium) {
      if (!Meta.spendPremium(1)) {
        showNeonNotice("Not enough Crystals! Collect Crystals from Guardians, Rift Rewards, or daily clears.", { title: "CRYSTALS REQUIRED", tone: "warn" });
        return;
      }
    } else {
      const ok = await NeonAds.showRewarded('perk_reroll');
      if (!ok) return;
    }

    currentRerollCount++;
    if (!isPremium && currentRerollChoices > 1) {
      currentRerollChoices--;
    }
    showLevelUp(isPremium ? 3 : currentRerollChoices, currentRerollCount, currentLevelUpIgnoreMinLevel);
  };

  if (btnReroll) btnReroll.addEventListener('click', () => handleReroll(false));
  if (btnRerollPremium) btnRerollPremium.addEventListener('click', () => handleReroll(true));

  if (btnDoubleCurrencyAd) {
    btnDoubleCurrencyAd.addEventListener('click', async () => {
      if (hasDoubledCurrency) return;
      const ok = await NeonAds.showRewarded('double_matter');
      if (!ok) return;
      game.currencyCollected *= 2;
      goCurrency.innerText = Math.floor(game.currencyCollected);
      hasDoubledCurrency = true;
      btnDoubleCurrencyAd.style.display = 'none';
    });
  }

  if (btnRevive) {
    btnRevive.addEventListener('click', async () => {
      if (revivesUsed === 0 && NeonAds.isRewardedAvailable()) {
        const ok = await NeonAds.showRewarded('revive');
        if (ok) executeRevive();
      } else {
        if (Meta.spendPremium(1)) {
          executeRevive();
        } else {
          showNeonNotice("Not enough Crystals! You need 1 Crystal for an extra Revive.", { title: "CRYSTALS REQUIRED", tone: "warn" });
        }
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (currentState === STATE.PLAYING && game && game.runEndTransition) {
      if (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'KeyI') {
        if (e.preventDefault) e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        if (e.preventDefault) e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
        if (!e.repeat && typeof game.requestRunEndSkip === 'function' && game.requestRunEndSkip()) {
          _consumeRunEndSkipInput(e.code);
          if (typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
          }
          completeRunEndTransition();
        }
        return;
      }
    }
    NeonAudio.unlock();
    if (e.code === 'Escape') {
      if (currentState === STATE.ARSENAL) {
        closeArsenal();
        return;
      }
      if (currentState === STATE.SANCTUM_HUB) {
        closeSanctumHub();
        return;
      }
      if (currentState === STATE.SHOP) {
        closeShop();
        return;
      }
      if (currentState === STATE.CHARACTER) {
        closeCharacter();
        return;
      }
    }
    if (e.code === 'Space' || e.code === 'KeyP' || e.code === 'Escape') {
      if (currentState === STATE.PLAYING) {
        pauseGameWithOverlay();
      } else if (currentState === STATE.PAUSED) {
        resumeFromPause();
      }
    } else if (currentState === STATE.PAUSED && game) {
      if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        if (e.preventDefault) e.preventDefault();
        if (game.zoomPauseMap) game.zoomPauseMap(1.35);
      } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        if (e.preventDefault) e.preventDefault();
        if (game.zoomPauseMap) game.zoomPauseMap(1 / 1.35);
      } else if (e.code === 'Digit0' || e.code === 'Numpad0') {
        if (game.setPauseMapZoomPreset) game.setPauseMapZoomPreset('all');
      } else if (e.code === 'KeyC') {
        if (game.setPauseMapZoomPreset) game.setPauseMapZoomPreset('centerPlayer');
      } else if (e.code === 'KeyZ') {
        if (game.setPauseMapZoomPreset) game.setPauseMapZoomPreset('cycleRadar');
      }
    } else if (e.code === 'KeyI') {
      if (currentState === STATE.PLAYING) {
        openArsenal('arsTabModules');
      } else if (currentState === STATE.ARSENAL && arsenalReturnToGame) {
        closeArsenal();
      }
    } else if (e.code === 'KeyM') {
      const muted = Meta.toggleSoundMuted();
      if (muted) {
        if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.stop === 'function') {
          NeonMusic.stop();
        }
      } else if (currentState === STATE.PLAYING) {
        NeonAudio.unlock();
        if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.syncPlayback === 'function') {
          NeonMusic.syncPlayback();
        }
      }
      if (game && game.floatingTexts && game.player && typeof FloatingText !== 'undefined') {
        game.floatingTexts.push(
          new FloatingText(game.player.x, game.player.y - 36, muted ? 'AUDIO: MUTED' : 'AUDIO: ON', '#aaddff', 1.1, 1.2)
        );
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (!runEndSkipGuard.blockKeyCode || !e || e.code !== runEndSkipGuard.blockKeyCode) return;
    if (e.preventDefault) e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
    runEndSkipGuard.blockKeyCode = null;
  }, true);

  if (uiGameOver && uiGameOver.addEventListener) {
    uiGameOver.addEventListener('click', (e) => {
      if (!_isRunEndSkipBlocked()) return;
      if (e && e.preventDefault) e.preventDefault();
      if (e && e.stopPropagation) e.stopPropagation();
      runEndSkipGuard.blockClickUntil = 0;
    }, true);
  }

  if (canvas && canvas.addEventListener) {
    const toCanvasCoords = (clientX, clientY) => {
      const rect = typeof canvas.getBoundingClientRect === 'function'
        ? canvas.getBoundingClientRect()
        : { left: 0, top: 0, width: canvas.width || 1, height: canvas.height || 1 };
      return {
        x: ((clientX - rect.left) / (rect.width || 1)) * (canvas.width || 1),
        y: ((clientY - rect.top) / (rect.height || 1)) * (canvas.height || 1)
      };
    };

    const mapGesture = {
      dragging: false,
      pinching: false,
      lastX: 0,
      lastY: 0,
      moved: 0,
      pinchDist: 0,
      pinchMidX: 0,
      pinchMidY: 0,
      lastTouchAt: 0
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (currentState === STATE.PLAYING && game && game.runEndTransition) {
        if (e && e.preventDefault) e.preventDefault();
        if (e && e.stopPropagation) e.stopPropagation();
        if (typeof game.requestRunEndSkip === 'function' && game.requestRunEndSkip()) {
          _consumeRunEndSkipInput('pointer');
          completeRunEndTransition();
        }
        return;
      }
      if (currentState === STATE.PLAYING && game && game._radarRect && typeof canvas.getBoundingClientRect === 'function') {
        const pt = toCanvasCoords(e.clientX, e.clientY);
        const rr = game._radarRect;
        if (pt.x >= rr.x - 8 && pt.x <= rr.x + rr.size + 8 && pt.y >= rr.y - 8 && pt.y <= rr.y + rr.size + 20) {
          mapGesture.dragging = false;
          mapGesture.pinching = false;
          pauseGameWithOverlay();
        }
      }
    });

    canvas.addEventListener('touchstart', (e) => {
      if (currentState !== STATE.PAUSED || !game) return;
      if (e.preventDefault) e.preventDefault();
      mapGesture.lastTouchAt = Date.now();
      if (e.touches && e.touches.length >= 2) {
        const p0 = toCanvasCoords(e.touches[0].clientX, e.touches[0].clientY);
        const p1 = toCanvasCoords(e.touches[1].clientX, e.touches[1].clientY);
        mapGesture.pinching = true;
        mapGesture.dragging = false;
        mapGesture.pinchDist = Math.max(10, Math.hypot(p1.x - p0.x, p1.y - p0.y));
        mapGesture.pinchMidX = (p0.x + p1.x) * 0.5;
        mapGesture.pinchMidY = (p0.y + p1.y) * 0.5;
        mapGesture.moved = 999;
      } else if (e.touches && e.touches.length === 1) {
        const p0 = toCanvasCoords(e.touches[0].clientX, e.touches[0].clientY);
        mapGesture.dragging = true;
        mapGesture.pinching = false;
        mapGesture.lastX = p0.x;
        mapGesture.lastY = p0.y;
        mapGesture.moved = 0;
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      if (currentState !== STATE.PAUSED || !game) return;
      if (e.preventDefault) e.preventDefault();
      mapGesture.lastTouchAt = Date.now();
      if (e.touches && e.touches.length >= 2) {
        const p0 = toCanvasCoords(e.touches[0].clientX, e.touches[0].clientY);
        const p1 = toCanvasCoords(e.touches[1].clientX, e.touches[1].clientY);
        const dist = Math.max(10, Math.hypot(p1.x - p0.x, p1.y - p0.y));
        const midX = (p0.x + p1.x) * 0.5;
        const midY = (p0.y + p1.y) * 0.5;
        if (!mapGesture.pinching) {
          mapGesture.pinching = true;
          mapGesture.pinchDist = dist;
          mapGesture.pinchMidX = midX;
          mapGesture.pinchMidY = midY;
        } else {
          if (game.panPauseMapByScreenDelta) {
            game.panPauseMapByScreenDelta(midX - mapGesture.pinchMidX, midY - mapGesture.pinchMidY);
          }
          if (game.zoomPauseMap && mapGesture.pinchDist > 0) {
            game.zoomPauseMap(dist / mapGesture.pinchDist, midX, midY);
          }
          mapGesture.pinchDist = dist;
          mapGesture.pinchMidX = midX;
          mapGesture.pinchMidY = midY;
        }
        mapGesture.moved = 999;
      } else if (e.touches && e.touches.length === 1 && mapGesture.dragging && !mapGesture.pinching) {
        const p0 = toCanvasCoords(e.touches[0].clientX, e.touches[0].clientY);
        const dx = p0.x - mapGesture.lastX;
        const dy = p0.y - mapGesture.lastY;
        mapGesture.moved += Math.hypot(dx, dy);
        if (mapGesture.moved > 5 && game.panPauseMapByScreenDelta) {
          game.panPauseMapByScreenDelta(dx, dy);
        }
        mapGesture.lastX = p0.x;
        mapGesture.lastY = p0.y;
      }
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      if (currentState !== STATE.PAUSED || !game) {
        mapGesture.dragging = false;
        mapGesture.pinching = false;
        return;
      }
      if (e.preventDefault) e.preventDefault();
      mapGesture.lastTouchAt = Date.now();
      const remaining = e.touches ? e.touches.length : 0;
      if (!mapGesture.pinching && mapGesture.dragging && mapGesture.moved <= 10 && remaining === 0) {
        const act = game.handlePauseMapTap ? game.handlePauseMapTap(mapGesture.lastX, mapGesture.lastY) : null;
        if (act === 'close') resumeFromPause();
      }
      if (remaining === 0) {
        mapGesture.dragging = false;
        mapGesture.pinching = false;
      } else if (remaining === 1) {
        const p0 = toCanvasCoords(e.touches[0].clientX, e.touches[0].clientY);
        mapGesture.pinching = false;
        mapGesture.dragging = true;
        mapGesture.lastX = p0.x;
        mapGesture.lastY = p0.y;
        mapGesture.moved = 999;
      }
    }, { passive: false });

    canvas.addEventListener('touchcancel', () => {
      mapGesture.dragging = false;
      mapGesture.pinching = false;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (Date.now() - mapGesture.lastTouchAt < 650) return;
      if (Date.now() - lastPauseOpenedAt < 80) return;
      if (currentState !== STATE.PAUSED || !game) return;
      const pt = toCanvasCoords(e.clientX, e.clientY);
      mapGesture.dragging = true;
      mapGesture.pinching = false;
      mapGesture.lastX = pt.x;
      mapGesture.lastY = pt.y;
      mapGesture.moved = 0;
    });

    canvas.addEventListener('mousemove', (e) => {
      if (Date.now() - mapGesture.lastTouchAt < 650) return;
      if (currentState !== STATE.PAUSED || !game || !mapGesture.dragging) return;
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const dx = pt.x - mapGesture.lastX;
      const dy = pt.y - mapGesture.lastY;
      mapGesture.moved += Math.hypot(dx, dy);
      if (mapGesture.moved > 5 && game.panPauseMapByScreenDelta) {
        game.panPauseMapByScreenDelta(dx, dy);
      }
      mapGesture.lastX = pt.x;
      mapGesture.lastY = pt.y;
    });

    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('mouseup', () => {
        if (!mapGesture.dragging) return;
        const shouldTap = currentState === STATE.PAUSED && game && mapGesture.moved <= 8;
        const tx = mapGesture.lastX;
        const ty = mapGesture.lastY;
        mapGesture.dragging = false;
        if (shouldTap) {
          const act = game.handlePauseMapTap ? game.handlePauseMapTap(tx, ty) : null;
          if (act === 'close') resumeFromPause();
        }
      });
    }

    canvas.addEventListener('wheel', (e) => {
      if (currentState !== STATE.PAUSED || !game) return;
      if (e.preventDefault) e.preventDefault();
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.25 : (1 / 1.25);
      if (game.zoomPauseMap) game.zoomPauseMap(factor, pt.x, pt.y);
    }, { passive: false });
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('pointerdown', () => NeonAudio.unlock());
    document.addEventListener('touchstart', () => NeonAudio.unlock(), { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.pause === 'function') {
          NeonMusic.pause();
        }
        if (NeonAudio && NeonAudio.ctx && NeonAudio.ctx.state === 'running' && typeof NeonAudio.ctx.suspend === 'function') {
          NeonAudio.ctx.suspend().catch(() => {});
        }
      } else {
        if (!appBackgrounded && NeonAudio && NeonAudio.ctx && !NeonAudio._isMuted() && NeonAudio.ctx.state === 'suspended' && typeof NeonAudio.ctx.resume === 'function') {
          NeonAudio.ctx.resume().catch(() => {});
        }
        if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.syncPlayback === 'function') {
          NeonMusic.syncPlayback();
        }
        lastTime = typeof performance !== 'undefined' ? performance.now() : 0;
        lastPlayFrameAt = 0;
        if (game) game._pauseMapDirty = true;
        menuSideSlotsDirty = true;
        _ensureLoopRunning();
      }
    });
  }

  if (typeof window !== 'undefined') {
    window.__onAppLifecyclePause = () => {
      appBackgrounded = true;
      if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.pause === 'function') {
        NeonMusic.pause();
      }
      if (NeonAudio && NeonAudio.ctx && NeonAudio.ctx.state === 'running' && typeof NeonAudio.ctx.suspend === 'function') {
        NeonAudio.ctx.suspend().catch(() => {});
      }
      if (currentState === STATE.PLAYING) {
        pauseGameWithOverlay();
      }
    };

    window.__onAppLifecycleResume = () => {
      appBackgrounded = false;
      lastTime = typeof performance !== 'undefined' ? performance.now() : 0;
      lastPlayFrameAt = 0;
      lastMenuFrameAt = 0;
      menuSideSlotsDirty = true;
      if (game) game._pauseMapDirty = true;
      if (NeonAudio && NeonAudio.ctx && !NeonAudio._isMuted() && NeonAudio.ctx.state === 'suspended' && typeof NeonAudio.ctx.resume === 'function') {
        NeonAudio.ctx.resume().catch(() => {});
      }
      if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.syncPlayback === 'function') {
        NeonMusic.syncPlayback();
      }
      _ensureLoopRunning();
    };
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pagehide', () => {
      if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.stop === 'function') {
        NeonMusic.stop();
      }
    });
    window.addEventListener('load', () => {
      NeonAds.syncWebAdConfig();
      NeonAds.syncAdButtonsUI();
    });
  }

  NeonAds.syncWebAdConfig();
  NeonAds.syncAdButtonsUI();
  initWebLiveUpdateBadge();
  _ensureLoopRunning();
  showMenu();
}

function executeRevive() {
  revivesUsed++;
  game.triggerRevive();
  resumeGame();
}

function showMenu() {
  if (game) {
    game.runEndTransition = null;
    game._runEndCuePlayed = false;
  }
  clearRunEndSkipGuard();
  window.menuEntryTime = Date.now();
  currentState = STATE.MENU;
  menuSideSlotsDirty = true;
  lastMenuFrameAt = 0;
  if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.stop === 'function') {
    NeonMusic.stop();
  }
  resetExtractButton();
  if (pauseOverlayBar && pauseOverlayBar.classList) pauseOverlayBar.classList.add('hidden');
  stopOverclockLoop();
  hideVaultHackWidget();
  if (typeof Input !== 'undefined') {
    Input.paused = false;
    if (Input.reset) Input.reset();
  }
  uiMainMenu.classList.remove('hidden');
  uiShopMenu.classList.add('hidden');
  if (uiCharacterMenu && uiCharacterMenu.classList) uiCharacterMenu.classList.add('hidden');
  if (ncUnifiedHubBar && ncUnifiedHubBar.classList) ncUnifiedHubBar.classList.add('hidden');
  unifiedHubActive = false;
  uiInGameHud.classList.add('hidden');
  uiLevelUp.classList.add('hidden');
  uiGameOver.classList.add('hidden');
  if (uiArsenalMenu) uiArsenalMenu.classList.add('hidden');
  if (uiSanctumHubMenu) uiSanctumHubMenu.classList.add('hidden');
  
  syncCrystalExchangeUI();
  txtMenuBossCores.innerText = Meta.getPerkPoints();
  txtMenuGlobalLevel.innerText = Meta.getGlobalLevel();
  const xp = Meta.data.currentLevelXp || 0;
  const next = Meta.data.xpForNextLevel || 1000;
  barMenuGlobalXp.style.width = `${Math.min(100, (xp / next) * 100)}%`;
  if (typeof updateHubBadges === 'function') updateHubBadges();
}

function rotateCarousel(dir) {
    currentCarouselSlot += dir;
    if (currentCarouselSlot < 1) currentCarouselSlot = 3;
    if (currentCarouselSlot > 3) currentCarouselSlot = 1;
    
    Meta.loadSlot(currentCarouselSlot);
    updateCarouselVisuals();
    showMenu();
}

function updateCarouselVisuals() {
    menuSideSlotsDirty = true;
    for (let i = 1; i <= 3; i++) {
        const el = document.getElementById('voidSlot' + i);
        if (!el) continue;
        
        let pos = "center";
        if (i === currentCarouselSlot) pos = "center";
        else if (i === (currentCarouselSlot % 3) + 1) pos = "right";
        else pos = "left";
        
        el.setAttribute('data-pos', pos);
    }
}

async function handleResetVoid() {
    const confirmed = await showNeonConfirm({
        title: `RESET VOID ${currentCarouselSlot}`,
        message: `Reset Void ${currentCarouselSlot}? All slot progress will be permanently deleted. Crystals are kept.`,
        confirmLabel: 'RESET VOID',
        cancelLabel: 'CANCEL',
        tone: 'danger'
    });
    if (confirmed) {
        Meta.hardResetSlot(currentCarouselSlot);
        showMenu();
        showNeonNotice(`Void ${currentCarouselSlot} has been reset.`, { title: 'VOID RESET', tone: 'info' });
    }
}

function openShop() {
  openCommandHub('core', 'menu');
}

function closeShop() {
  closeCommandHub();
}

function openCharacter() {
  openCommandHub('perks', 'menu');
}

function closeCharacter() {
  closeCommandHub();
}

// We no longer use charContainer or characterUpgrades array for basic rendering.
// We map PerkPool to tree coordinates dynamically based on element and tier.
// --- CONSTELLATION HEX GRID LOGIC ---
  const elementsList = ['void', 'fire', 'frost', 'storm', 'toxin', 'blood', 'holy', 'earth'];
  const icons = { 'void': '🌀', 'fire': '🔥', 'frost': '❄️', 'storm': '⚡', 'toxin': '☠️', 'blood': '🩸', 'holy': '✨', 'earth': '🪨', 'empty': '' };
  const colors = { 'void': '#ffffff', 'fire': '#ff4444', 'frost': '#44aaff', 'storm': '#ddaaff', 'toxin': '#44ff44', 'blood': '#ff0055', 'holy': '#ffffaa', 'earth': '#cc8844', 'empty': '#222' };

  let constellationGenerated = false;
  let screenPositions = {}; 
  let constellationNodesById = {};
  let currentFocusedNodeId = null;
  
  function getDepth(nodesById, id) {
      let depth = 0; let current = nodesById[id];
      while (current && current.parent) { depth++; current = nodesById[current.parent]; }
      return depth;
  }
  
  function hexDistance(q1, r1, q2, r2) { return (Math.abs(q1 - q2) + Math.abs(q1 + r1 - q2 - r2) + Math.abs(r1 - r2)) / 2; }

  function buildConstellationLayout() {
      const canvasArea = document.getElementById('canvasArea');
      if (!canvasArea) return;
      canvasArea.innerHTML = '<svg id="linesSvg"></svg>'; // Clear

      const masteries = [
          { id: 'voidMastery', name: 'The Void', element: 'void', parent: null, reqGlobalLevel: 1, desc: 'Master Core. +4% Damage, +8 Max Hull & +4 Attenuation per Rank. Unlocks Elemental Affinities & deeper Perk Tiers.', costBase: 1, costMult: 1.5 },
          { id: 'fireMastery', name: 'Fire Affinity', element: 'fire', parent: 'voidMastery', reqGlobalLevel: 2, desc: 'Requires Void Core Rank 1+. Boosts Fire damage, Burn power, projectile tint & Fire perk odds.', costBase: 1, costMult: 1.5 },
          { id: 'frostMastery', name: 'Frost Affinity', element: 'frost', parent: 'voidMastery', reqGlobalLevel: 3, desc: 'Requires Void Core Rank 1+. Boosts Frost damage, Chill/Freeze, projectile tint & Frost perk odds.', costBase: 1, costMult: 1.5 },
          { id: 'stormMastery', name: 'Storm Affinity', element: 'storm', parent: 'voidMastery', reqGlobalLevel: 4, desc: 'Requires Void Core Rank 1+. Boosts Storm damage, Chain targets, projectile tint & Storm perk odds.', costBase: 1, costMult: 1.5 },
          { id: 'toxinMastery', name: 'Toxin Affinity', element: 'toxin', parent: 'voidMastery', reqGlobalLevel: 5, desc: 'Requires Void Core Rank 1+. Boosts Toxin damage, Poison power, projectile tint & Toxin perk odds.', costBase: 1, costMult: 1.5 },
          { id: 'bloodMastery', name: 'Blood Affinity', element: 'blood', parent: 'voidMastery', reqGlobalLevel: 6, desc: 'Requires Void Core Rank 1+. Boosts Blood damage, Bleed power, projectile tint & Blood perk odds.', costBase: 1, costMult: 1.5 },
          { id: 'holyMastery', name: 'Holy Affinity', element: 'holy', parent: 'voidMastery', reqGlobalLevel: 7, desc: 'Requires Void Core Rank 1+. Boosts Holy damage, Smite power, projectile tint & Holy perk odds.', costBase: 1, costMult: 1.5 },
          { id: 'earthMastery', name: 'Earth Affinity', element: 'earth', parent: 'voidMastery', reqGlobalLevel: 8, desc: 'Requires Void Core Rank 1+. Boosts Earth damage, Petrify power, projectile tint & Earth perk odds.', costBase: 1, costMult: 1.5 }
      ];
      
      let allPerks = [];
      masteries.forEach(m => {
          allPerks.push({ id: m.id, name: m.name, element: m.element, desc: m.desc, parent: m.parent || null, reqGlobalLevel: m.reqGlobalLevel || 1, costBase: m.costBase, costMult: m.costMult, isMastery: true });
      });
      PerkPool.forEach(p => {
          allPerks.push({ id: p.id, name: p.name, element: p.element || 'void', desc: p.description, parent: p.treeNode ? p.treeNode.parent : null, cost: p.treeNode ? p.treeNode.cost : 1, isMastery: false, reqGlobalLevel: p.reqGlobalLevel || 1, worldHidden: Boolean(p.worldHidden), vaultHint: p.vaultHint || '' });
      });

      const nodesById = {}; allPerks.forEach(p => nodesById[p.id] = p);
      constellationNodesById = nodesById;
      const perksByElement = {}; elementsList.forEach(e => perksByElement[e] = []);
      allPerks.forEach(p => perksByElement[p.element].push(p));
      allPerks.forEach(p => p.treeDepth = getDepth(nodesById, p.id));

      const occupiedGlobal = new Set();
      const allRenderNodes = [];
      
      // BUILD VOID CORE
      const voidNodes = perksByElement['void'];
      const rootId = 'voidMastery';
      const placedVoidNodes = {};
      
      function placeVoidNode(id, q, r) {
          occupiedGlobal.add(`${q},${r}`);
          placedVoidNodes[id] = { q, r, data: nodesById[id] };
          allRenderNodes.push({ q, r, data: nodesById[id], element: 'void' });
      }
      placeVoidNode(rootId, 0, 0);

      const voidQueue = voidNodes.filter(p => p.id !== rootId).sort((a, b) => {
          if (a.treeDepth !== b.treeDepth) return a.treeDepth - b.treeDepth;
          return a.id.localeCompare(b.id);
      });

      const voidSearchSpace = [];
      for (let q = -5; q <= 5; q++) {
          for (let r = Math.max(-5, -q - 5); r <= Math.min(5, -q + 5); r++) {
              voidSearchSpace.push({q, r});
          }
      }

      voidQueue.forEach(node => {
          const parentPos = placedVoidNodes[node.parent] || {q:0, r:0};
          let bestHex = null, bestScore = Infinity;

          voidSearchSpace.forEach(hex => {
              if (occupiedGlobal.has(`${hex.q},${hex.r}`)) return;
              const distToParent = hexDistance(hex.q, hex.r, parentPos.q, parentPos.r);
              const distToCenter = hexDistance(hex.q, hex.r, 0, 0);
              const parentDistToCenter = hexDistance(parentPos.q, parentPos.r, 0, 0);
              let score = distToParent * 10;
              const expectedCenterDist = parentDistToCenter + 1;
              const centerDistDiff = distToCenter - expectedCenterDist;
              if (centerDistDiff < 0) score += Math.abs(centerDistDiff) * 50; 
              else score += centerDistDiff * 5; 
              if (parentDistToCenter > 0) {
                  const parentAngle = Math.atan2(parentPos.r, parentPos.q + parentPos.r/2);
                  const hexAngle = Math.atan2(hex.r, hex.q + hex.r/2);
                  let angleDiff = Math.abs(parentAngle - hexAngle);
                  if (angleDiff > Math.PI) angleDiff = 2 * Math.PI - angleDiff;
                  score += angleDiff * 2;
              }
              if (score < bestScore) { bestScore = score; bestHex = hex; }
          });
          if (bestHex) placeVoidNode(node.id, bestHex.q, bestHex.r);
      });

      // BUILD ELEMENTAL MANTLE
      const MACRO_RADIUS = 5; 
      const availableMantleHexes = [];
      for (let q = -MACRO_RADIUS; q <= MACRO_RADIUS; q++) {
          for (let r = Math.max(-MACRO_RADIUS, -q - MACRO_RADIUS); r <= Math.min(MACRO_RADIUS, -q + MACRO_RADIUS); r++) {
              if (!occupiedGlobal.has(`${q},${r}`)) availableMantleHexes.push({q, r});
          }
      }

      availableMantleHexes.sort((a, b) => {
          const angleA = Math.atan2(3/2 * a.r, Math.sqrt(3) * (a.q + a.r/2));
          const angleB = Math.atan2(3/2 * b.r, Math.sqrt(3) * (b.q + b.r/2));
          return angleA - angleB;
      });

      let mantleIndex = 0;
      const satElements = ['fire', 'frost', 'storm', 'toxin', 'blood', 'holy', 'earth'];
      satElements.forEach(elem => {
          const perks = perksByElement[elem];
          const count = perks.length;
          const assignedHexes = availableMantleHexes.slice(mantleIndex, mantleIndex + count);
          mantleIndex += count;
          assignedHexes.sort((a, b) => hexDistance(a.q, a.r, 0, 0) - hexDistance(b.q, b.r, 0, 0));
          perks.sort((a, b) => {
              if (a.isMastery) return -1;
              if (b.isMastery) return 1;
              return a.treeDepth - b.treeDepth;
          });
          perks.forEach((p, i) => {
              if (assignedHexes[i]) {
                  allRenderNodes.push({ q: assignedHexes[i].q, r: assignedHexes[i].r, data: p, element: elem });
                  occupiedGlobal.add(`${assignedHexes[i].q},${assignedHexes[i].r}`);
              }
          });
      });

      // Omit decorative empty hex DOM nodes to keep Perk Tree crisp at 60 FPS on mobile

      // RENDER
      const HEX_SIZE = 45; 
      const SPACING = 50; 
      const HEX_WIDTH = Math.sqrt(3) * HEX_SIZE;
      const HEX_HEIGHT = 2 * HEX_SIZE;
      const canvasW = Math.sqrt(3) * SPACING * 15; 
      const canvasH = SPACING * 1.5 * 15;
      
      canvasArea.style.width = canvasW + 'px';
      canvasArea.style.height = canvasH + 'px';
      const centerX = canvasW / 2;
      const centerY = canvasH / 2;

      screenPositions = {}; 
      allRenderNodes.forEach(item => {
          const { q, r, data, element } = item;
          const x = centerX + SPACING * Math.sqrt(3) * (q + r / 2);
          const y = centerY + SPACING * 3/2 * r;
          if (data) screenPositions[data.id] = { x, y, data, element };

          const hex = document.createElement('div');
          hex.className = 'hex-node ' + (data ? 'filled' : 'empty');
          hex.style.width = HEX_WIDTH + 'px';
          hex.style.height = HEX_HEIGHT + 'px';
          hex.style.left = x + 'px';
          hex.style.top = y + 'px';

          const c = colors[element];
          if (data) {
              hex.id = 'node-' + data.id;
              hex.style.setProperty('--node-color', c);
              if (data.isMastery) {
                  hex.classList.add('is-mastery');
              }
              hex.innerHTML = `
                  <div class="hex-scale-wrapper">
                      <div class="hex-inner">
                          <span class="icon">${icons[element]}</span>
                          <span class="title" style="color:${c}">${data.name}</span>
                          <div class="hex-level" id="level-${data.id}" style="display:none;"></div>
                      </div>
                  </div>
              `;
              hex.addEventListener('click', (e) => { e.stopPropagation(); handleNodeClick(data.id, c); });
          } else {
              hex.innerHTML = `<div class="hex-scale-wrapper"><div class="hex-inner"></div></div>`;
          }
          canvasArea.appendChild(hex);
      });

      // HIERARCHY LINES
      const linesSvg = document.getElementById('linesSvg');
      Object.values(screenPositions).forEach(node => {
          if (node.data.parent) {
              const pPos = screenPositions[node.data.parent];
              const cPos = node;
              if (pPos && cPos) {
                  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                  line.setAttribute('x1', pPos.x); line.setAttribute('y1', pPos.y);
                  line.setAttribute('x2', cPos.x); line.setAttribute('y2', cPos.y);
                  line.setAttribute('class', 'hierarchy-line');
                  line.id = `line-${node.data.id}`;
                  line.style.stroke = colors[node.element];
                  line.style.opacity = 0.25;
                  linesSvg.appendChild(line);
              }
          }
      });
  }

  function updateCharacterHeaderSummary() {
      if (typeof document === 'undefined' || !txtCharPerkPoints || !txtCharPerkPoints.parentElement) return;
      let summaryEl = document.getElementById('charMasterSummary');
      if (!summaryEl && document.createElement) {
          summaryEl = document.createElement('span');
          summaryEl.id = 'charMasterSummary';
          summaryEl.style.marginLeft = '10px';
          summaryEl.style.color = '#aaddff';
          summaryEl.style.fontSize = '0.98em';
          txtCharPerkPoints.parentElement.appendChild(summaryEl);
      }
      if (summaryEl) {
          const masterLvl = Meta.getGlobalLevel();
          const voidRank = Meta.getUpgradeLevel('voidMastery');
          const usedSlots = typeof Meta.getUnlockedTreePerkCount === 'function' ? Meta.getUnlockedTreePerkCount() : 0;
          const maxSlots = typeof Meta.getMaxUnlockableTreePerks === 'function' ? Meta.getMaxUnlockableTreePerks() : 4;
          summaryEl.innerText = ` • Lv ${masterLvl} • Core ${voidRank} • Slots ${usedSlots}/${maxSlots}`;
      }
  }

  function updateCharacterUI() {
      // Update statuses of all nodes based on strict Meta hierarchy & Master Level gating
      Object.values(screenPositions).forEach(pos => {
          const el = document.getElementById('node-' + pos.data.id);
          if (!el) return;

          const d = pos.data;
          const ev = typeof Meta.evaluateTreeNode === 'function'
            ? Meta.evaluateTreeNode(d, constellationNodesById)
            : { isUnlocked: false, isAvailable: false, canBuy: false, statusClass: 'locked', statusText: 'LOCKED', cost: d.cost || 1 };

          el.classList.remove('locked', 'available', 'unlocked');
          el.classList.add(ev.statusClass || 'locked');

          el.dataset.isUnlocked = String(Boolean(ev.isUnlocked));
          el.dataset.isAvailable = String(Boolean(ev.isAvailable));

          const levelEl = document.getElementById('level-' + d.id);
          if (levelEl) {
              if (d.isMastery && (ev.rank || 0) > 0) {
                  levelEl.style.display = 'block';
                  levelEl.innerText = 'RANK ' + ev.rank;
                  levelEl.style.color = '#ffaa00';
                  levelEl.style.borderColor = '#ffaa00';
              } else if (d.isMastery && d.id === 'voidMastery') {
                  levelEl.style.display = 'block';
                  levelEl.innerText = 'CORE';
                  levelEl.style.color = '#00ffff';
                  levelEl.style.borderColor = '#00ffff';
              } else if (!d.isMastery && ev.isUnlocked) {
                  levelEl.style.display = 'block';
                  levelEl.innerText = 'ACTIVE';
                  levelEl.style.color = '#00ffaa';
                  levelEl.style.borderColor = '#00ffaa';
              } else {
                  levelEl.style.display = 'none';
              }
          }
      });
      updateCharacterHeaderSummary();
  }

  function handleNodeClick(id, color) {
      if (currentFocusedNodeId === id) {
          clearFocus();
          return;
      }
      currentFocusedNodeId = id;
      
      const canvasArea = document.getElementById('canvasArea');
      canvasArea.classList.add('focus-mode');
      canvasArea.style.setProperty('--focus-color', color);

      // Reset previous focus
      document.querySelectorAll('.chain-highlight').forEach(el => el.classList.remove('chain-highlight'));
      document.querySelectorAll('.chain-line-active').forEach(el => {
          el.classList.remove('chain-line-active');
          el.style.opacity = 0.25;
      });

      // Highlight path to root
      let currentId = id;
      while (currentId) {
          const el = document.getElementById('node-' + currentId);
          if (el) el.classList.add('chain-highlight');

          const lineEl = document.getElementById('line-' + currentId);
          if (lineEl) {
              lineEl.classList.add('chain-line-active');
              lineEl.style.stroke = color;
              lineEl.style.opacity = 1;
              document.getElementById('linesSvg').appendChild(lineEl);
          }
          
          const pos = screenPositions[currentId];
          if (!pos) break;
          currentId = pos.data.parent;
      }

      // Populate Details Panel using authoritative Meta tree evaluator
      const pos = screenPositions[id];
      if (!pos) return;
      const d = pos.data;
      const ev = typeof Meta.evaluateTreeNode === 'function'
        ? Meta.evaluateTreeNode(d, constellationNodesById)
        : { isUnlocked: false, isAvailable: false, canBuy: false, statusClass: 'locked', statusText: 'LOCKED', lockReason: '', cost: d.cost || 1 };

      document.getElementById('det-title').innerText = d.name;
      document.getElementById('det-title').style.color = color;

      const detStatus = document.getElementById('det-status');
      detStatus.className = 'skill-status status-' + (ev.statusClass || 'locked');
      detStatus.innerText = ev.statusText || 'LOCKED';

      let descText = d.desc;
      if (d.isMastery) {
          const level = Meta.getUpgradeLevel(d.id);
          const maxR = typeof Meta.getMaxMasteryRank === 'function' ? Meta.getMaxMasteryRank(d.id) : 10;
          descText = `Rank ${level} / ${maxR}\n` + descText;
      }
      if (ev.lockReason) {
          descText += `\n\n[REQUIREMENT]: ${ev.lockReason}`;
      }
      document.getElementById('det-desc').innerText = descText;

      const actionsDiv = document.getElementById('det-actions');
      actionsDiv.innerHTML = '';

      if (ev.canBuy) {
          const cost = ev.cost;
          const btn = document.createElement('button');
          btn.className = 'btn-buy-skill';
          btn.innerHTML = `${d.isMastery && Meta.getUpgradeLevel(d.id) > 0 ? 'UPGRADE RANK' : 'UNLOCK'} (${cost} ${cost === 1 ? 'Point' : 'Points'})`;
          btn.addEventListener('click', () => {
              const res = Meta.purchaseTreeNode(d, constellationNodesById);
              if (res && res.ok) {
                  updateCharacterUI();
                  txtCharPerkPoints.innerText = Meta.getPerkPoints();
                  updateCharacterHeaderSummary();
                  if (typeof updateHubBadges === 'function') updateHubBadges();
                  currentFocusedNodeId = null;
                  handleNodeClick(id, color); // Refresh panel live
              } else if (res && res.reason === 'NO_POINTS') {
                  showNeonNotice('Not enough Perk Points! Level up in runs or defeat Citadel Guardians to earn more.', { title: 'INSUFFICIENT PERK POINTS', tone: 'warn' });
              } else if (res && res.eval && res.eval.lockReason) {
                  showNeonNotice(res.eval.lockReason, { title: 'NODE LOCKED', tone: 'warn' });
                  updateCharacterUI();
                  currentFocusedNodeId = null;
                  handleNodeClick(id, color);
              }
          });
          actionsDiv.appendChild(btn);
      }

      document.getElementById('detailsPanel').classList.add('open');
  }

  function clearFocus() {
      currentFocusedNodeId = null;
      const canvasArea = document.getElementById('canvasArea');
      if (canvasArea) canvasArea.classList.remove('focus-mode');
      document.querySelectorAll('.chain-highlight').forEach(el => el.classList.remove('chain-highlight'));
      document.querySelectorAll('.chain-line-active').forEach(el => {
          el.classList.remove('chain-line-active');
          el.style.opacity = 0.25;
      });
      const panel = document.getElementById('detailsPanel');
      if (panel) panel.classList.remove('open');
  }

  function renderCharacter() {
      txtCharPerkPoints.innerText = Meta.getPerkPoints();
      if (!constellationGenerated) {
          buildConstellationLayout();
          constellationGenerated = true;
          const tc = document.getElementById('treeContainer');
          if(tc) tc.addEventListener('click', clearFocus);
      }
      updateCharacterUI();
      updateCharacterHeaderSummary();
  }

  function setupPanZoom() {
      const container = document.getElementById('treeContainer');
      const canvasArea = document.getElementById('canvasArea');
      if (!container || !canvasArea) return;

      let scale = 0.6, translateX = 0, translateY = 0, isDragging = false, startX = 0, startY = 0;
      let rafPending = false;
      let cachedRect = null;
      const applyTransform = () => {
          rafPending = false;
          canvasArea.style.transform = `translate3d(${translateX.toFixed(1)}px, ${translateY.toFixed(1)}px, 0) scale(${scale})`;
      };
      const scheduleTransform = () => {
          if (typeof requestAnimationFrame !== 'function') {
              applyTransform();
              return;
          }
          if (!rafPending) {
              rafPending = true;
              requestAnimationFrame(applyTransform);
          }
      };

      // Center initially
      window.centerPerkTree = () => {
          const SPACING = 50;
          const canvasW = Math.sqrt(3) * SPACING * 15;
          const canvasH = SPACING * 1.5 * 15;
          const cw = container.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 800) || 800;
          const ch = container.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 600) || 600;
          const fitScale = Math.min(cw / (canvasW * 0.88), ch / (canvasH * 0.88));
          scale = Math.max(0.62, Math.min(1.25, fitScale));
          translateX = (cw - canvasW * scale) / 2;
          translateY = (ch - canvasH * scale) / 2;
          applyTransform();
      };

      setTimeout(window.centerPerkTree, 100);
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
          window.addEventListener('resize', () => {
              const charMenu = document.getElementById('characterMenu');
              if (charMenu && charMenu.classList && !charMenu.classList.contains('hidden')) {
                  window.centerPerkTree();
              }
          });
      }

      const stopPan = () => {
          isDragging = false;
          initialPinchDistance = null;
          cachedRect = null;
          container.style.cursor = 'default';
          if (canvasArea.classList) canvasArea.classList.remove('is-panning');
      };

      container.addEventListener('mousedown', (e) => {
          isDragging = true;
          startX = e.clientX - translateX;
          startY = e.clientY - translateY;
          container.style.cursor = 'grabbing';
      });
      window.addEventListener('mousemove', (e) => {
          if (!isDragging) return;
          if (canvasArea.classList) canvasArea.classList.add('is-panning');
          translateX = e.clientX - startX;
          translateY = e.clientY - startY;
          scheduleTransform();
      });
      window.addEventListener('mouseup', stopPan);

      container.addEventListener('wheel', (e) => {
          e.preventDefault();
          const delta = -e.deltaY * 0.001;
          const newScale = Math.min(Math.max(0.2, scale + delta), 2.5);
          const rect = container.getBoundingClientRect();
          const mouseX = e.clientX - rect.left, mouseY = e.clientY - rect.top;
          translateX = mouseX - (mouseX - translateX) * (newScale / scale);
          translateY = mouseY - (mouseY - translateY) * (newScale / scale);
          scale = newScale;
          scheduleTransform();
      }, { passive: false });

      let initialPinchDistance = null, initialScale = scale, lastTouchX = 0, lastTouchY = 0;
      container.addEventListener('touchstart', (e) => {
          cachedRect = container.getBoundingClientRect();
          if (e.touches.length === 1) {
              isDragging = true;
              lastTouchX = e.touches[0].clientX;
              lastTouchY = e.touches[0].clientY;
          } else if (e.touches.length === 2) {
              isDragging = false;
              initialPinchDistance = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
              initialScale = scale;
              if (canvasArea.classList) canvasArea.classList.add('is-panning');
          }
      }, { passive: false });
      container.addEventListener('touchmove', (e) => {
          e.preventDefault();
          if (e.touches.length === 1 && isDragging) {
              const dx = e.touches[0].clientX - lastTouchX;
              const dy = e.touches[0].clientY - lastTouchY;
              if ((Math.abs(dx) > 2 || Math.abs(dy) > 2) && canvasArea.classList) {
                  canvasArea.classList.add('is-panning');
              }
              translateX += dx;
              translateY += dy;
              lastTouchX = e.touches[0].clientX;
              lastTouchY = e.touches[0].clientY;
              scheduleTransform();
          } else if (e.touches.length === 2 && initialPinchDistance > 0) {
              const currentDistance = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
              const newScale = Math.min(Math.max(0.2, initialScale * (currentDistance / initialPinchDistance)), 2.5);
              const centerX = (e.touches[0].clientX + e.touches[1].clientX) / 2, centerY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
              const rect = cachedRect || container.getBoundingClientRect();
              const mouseX = centerX - rect.left, mouseY = centerY - rect.top;
              translateX = mouseX - (mouseX - translateX) * (newScale / scale);
              translateY = mouseY - (mouseY - translateY) * (newScale / scale);
              scale = newScale;
              scheduleTransform();
          }
      }, { passive: false });
      container.addEventListener('touchend', (e) => {
          if (e.touches.length < 2) initialPinchDistance = null;
          if (e.touches.length === 0) stopPan();
      });
      container.addEventListener('touchcancel', stopPan);
  }
  
  const shopUpgrades = [
  { id: 'baseHp', name: '+15 Start HP', costBase: 15, costMult: 1.4, currencyType: 'currency', reqGlobalLevel: 1 },
  { id: 'baseDamage', name: '+2 Base Damage', costBase: 20, costMult: 1.45, currencyType: 'currency', reqGlobalLevel: 1 },
  { id: 'baseSpeed', name: '+8 Speed', costBase: 15, costMult: 1.4, currencyType: 'currency', reqGlobalLevel: 1 },
  { id: 'magnetism', name: '+15 XP Pickup Range', costBase: 15, costMult: 1.45, currencyType: 'currency', reqGlobalLevel: 1 },
  { id: 'baseFireRate', name: '+8% Fire Rate', costBase: 25, costMult: 1.45, currencyType: 'currency', reqGlobalLevel: 1 },
  { id: 'baseCritChance', name: '+2% Crit Chance', costBase: 30, costMult: 1.5, currencyType: 'currency', reqGlobalLevel: 1 },
  { id: 'basePierce', name: '+1 Pierce', costBase: 150, costMult: 2.2, currencyType: 'currency', reqGlobalLevel: 4, maxLevel: 5 },
  { id: 'baseBounce', name: '+1 Bounce', costBase: 200, costMult: 2.2, currencyType: 'currency', reqGlobalLevel: 6, maxLevel: 5 }
];

function renderShop() {
  syncCrystalExchangeUI();
  txtShopPerkPoints.innerText = Meta.getPerkPoints();
  shopContainer.innerHTML = '';
  
  shopUpgrades.forEach(upg => {
    const level = Meta.getUpgradeLevel(upg.id);
    const isMaxed = upg.maxLevel && level >= upg.maxLevel;
    const cost = (typeof Meta.getShopUpgradeCost === 'function')
      ? Meta.getShopUpgradeCost(upg, level)
      : Math.floor(upg.costBase * Math.pow(upg.costMult, level));
    const isPerkPoint = upg.currencyType === 'perkPoints';
    const playerAmount = isPerkPoint ? Meta.getPerkPoints() : Meta.getCurrency();
    const canAfford = playerAmount >= cost;
    const reqLevel = upg.reqGlobalLevel || 1;
    const meetsReq = Meta.getGlobalLevel() >= reqLevel;
    const canBuy = canAfford && meetsReq && !isMaxed;
    
    const div = document.createElement('div');
    div.className = `shop-item ${canBuy ? '' : 'disabled'}`;
    div.innerHTML = `
      <div class="item-name">${upg.name}</div>
      <div class="item-desc">Level: ${level}${upg.maxLevel ? ` / ${upg.maxLevel}` : ''}</div>
      <div class="item-footer">
        <span>Cost: ${isMaxed ? 'MAX' : `${cost} ${isPerkPoint ? 'Pts' : 'Matter'}`}</span>
        <span class="nc-chip nc-shop-status">${isMaxed ? 'MAXED' : (!meetsReq ? `REQ LVL ${reqLevel}` : (canAfford ? 'UPGRADE' : 'NEED MATTER'))}</span>
      </div>
    `;

    if (canBuy) {
      div.addEventListener('click', () => {
        if (isPerkPoint) {
          if (Meta.spendPerkPoints(cost)) {
            Meta.upgrade(upg.id);
            if (game) game.voidFlickerTimer = 0.5;
            renderShop();
            if (unifiedHubActive) renderAttributesTab();
            updateHubBadges();
          }
        } else if (Meta.spendCurrency(cost)) {
          Meta.upgrade(upg.id);
          if (game) game.voidFlickerTimer = 0.5;
          renderShop();
          if (unifiedHubActive) renderAttributesTab();
          updateHubBadges();
        }
      });
    }

    shopContainer.appendChild(div);
  });

  if (coreAugsMount) {
    coreAugsMount.innerHTML = '';
    const matter = Meta.getCurrency();
    const gLvl = Meta.getGlobalLevel();
    shopUpgrades.forEach((upg) => {
      const level = Meta.getUpgradeLevel(upg.id);
      const isMaxed = upg.maxLevel && level >= upg.maxLevel;
      const cost = (typeof Meta.getShopUpgradeCost === 'function')
        ? Meta.getShopUpgradeCost(upg, level)
        : Math.floor(upg.costBase * Math.pow(upg.costMult, level));
      const reqLevel = upg.reqGlobalLevel || 1;
      const meetsReq = gLvl >= reqLevel;
      const canBuy = !isMaxed && meetsReq && matter >= cost;

      const card = document.createElement('div');
      card.className = `nc-aug-card${canBuy ? ' affordable' : ''}`;
      card.innerHTML = `
        <div class="nc-aug-info">
          <strong>${upg.name}</strong>
          <span>Lv ${level}${upg.maxLevel ? `/${upg.maxLevel}` : ''}</span>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `neon-button small${canBuy ? '' : ' secondary'}`;
      btn.disabled = !canBuy;
      btn.textContent = isMaxed ? 'MAX' : (!meetsReq ? `LV ${reqLevel}` : `${cost}M`);
      btn.addEventListener('click', () => {
        if (Meta.spendCurrency(cost)) {
          Meta.upgrade(upg.id);
          if (game) game.voidFlickerTimer = 0.5;
          renderShop();
          renderAttributesTab();
          updateHubBadges();
        }
      });
      card.appendChild(btn);
      coreAugsMount.appendChild(card);
    });
  }
}

function getEffectiveShieldTotal(s) {
  if (!s) return 0;
  const perkShield = Number.isFinite(s.aegisShieldCapacity)
    ? Math.max(0, s.aegisShieldCapacity)
    : ((s.specialEffects && s.specialEffects.energyShield)
      ? (30 + Math.floor((s.preKeystoneMaxHp || s.maxHp || 100) * 0.25) * (Number(s.specialEffects.energyShield.level) || 0))
      : 0);
  return perkShield + (s.bonusEnergyShield || 0);
}

function simulateArsenalStats(equippedOverride = null, extraPerk = null) {
  if (typeof StatManager === 'undefined' || typeof Meta === 'undefined' || !Meta.data) return null;
  const basePerks = (arsenalReturnToGame && game && game.statManager && Array.isArray(game.statManager.perks))
    ? [...game.statManager.perks]
    : [];
  if (extraPerk) basePerks.push(extraPerk);
  const prevEq = Meta.data.equippedModules;
  if (equippedOverride) Meta.data.equippedModules = equippedOverride;
  let computed = null;
  try {
    const sm = new StatManager();
    sm.perks = basePerks;
    computed = sm.getCurrentStats();
  } finally {
    if (equippedOverride) Meta.data.equippedModules = prevEq;
  }
  return computed;
}

function computeStatsDpsAndEhp(s) {
  if (!s) return { dps: 0, ehp: 0, shield: 0 };
  const projCount = Math.max(1, s.projectileCount || 1);
  const critAvg = 1 + (s.critChance || 0) * ((s.critMultiplier || 2) - 1);
  const procAvg = 1
    + 0.45 * (s.splitChance || 0)
    + 0.45 * (s.forkChance || 0)
    + 0.40 * (s.rockShardChance || 0)
    + 0.30 * (s.ricochetChance || 0);
  const dps = (s.damage || 0) * (s.fireRate || 1) * projCount * critAvg * procAvg;
  const shield = getEffectiveShieldTotal(s);
  const hpPool = Math.max(1, (s.maxHp || 1) + shield);
  const mitFactor = Math.max(0.48, 1 - Math.min(0.52, s.damageMitigation || 0));
  const evadeFactor = Math.max(0.74, 1 - Math.min(0.26, s.phaseEvasion || 0));
  const ehp = (hpPool / (mitFactor * evadeFactor)) + (s.rawAttenuation || 0) * 1.5;
  return { dps, ehp, shield };
}

function buildPerkPreviewBadges(before, after, beforeMetrics, afterMetrics) {
  if (!before || !after) return '';
  const badges = [];
  if (after.maxHp !== before.maxHp) {
    badges.push(`Hull ${Math.round(before.maxHp)}→${Math.round(after.maxHp)}`);
  }
  if (afterMetrics.shield !== beforeMetrics.shield) {
    badges.push(`Shield ${Math.round(beforeMetrics.shield)}→${Math.round(afterMetrics.shield)}`);
  }
  if (beforeMetrics.dps > 0) {
    const dpsPct = Math.round(((afterMetrics.dps - beforeMetrics.dps) / beforeMetrics.dps) * 100);
    if (Math.abs(dpsPct) >= 1) {
      badges.push(`Est DPS ${dpsPct > 0 ? '+' : ''}${dpsPct}%`);
    }
  }
  if (Math.round(after.fireRate * 100) !== Math.round(before.fireRate * 100)) {
    badges.push(`Cadence ${before.fireRate.toFixed(2)}→${after.fireRate.toFixed(2)}/s`);
  }
  if (Math.round(after.speed) !== Math.round(before.speed)) {
    badges.push(`Speed ${Math.round(before.speed)}→${Math.round(after.speed)}`);
  }
  if (Math.round((after.critChance || 0) * 100) !== Math.round((before.critChance || 0) * 100)) {
    badges.push(`Crit ${Math.round((before.critChance || 0) * 100)}%→${Math.round((after.critChance || 0) * 100)}%`);
  }
  const procPairs = [
    ['Split', 'splitChance'],
    ['Fork', 'forkChance'],
    ['Shards', 'rockShardChance'],
    ['Ricochet', 'ricochetChance']
  ];
  for (const [label, key] of procPairs) {
    const bPct = Math.round((before[key] || 0) * 100);
    const aPct = Math.round((after[key] || 0) * 100);
    if (aPct !== bPct) badges.push(`${label} ${bPct}%→${aPct}%`);
  }
  if (Math.round(after.pickupRange) !== Math.round(before.pickupRange)) {
    badges.push(`Magnet ${Math.round(before.pickupRange)}→${Math.round(after.pickupRange)}`);
  }
  if (badges.length === 0) return '';
  return `<div class="nc-perk-preview">${badges.slice(0, 3).map(b => `<span class="nc-perk-preview-badge">${b}</span>`).join('')}</div>`;
}

function startGame(options = {}) {
  if (game) {
    game.runEndTransition = null;
    game._runEndCuePlayed = false;
  }
  clearRunEndSkipGuard();
  revivesUsed = 0;
  hasDoubledCurrency = false;
  sanctumReturnToGame = false;
  arsenalReturnToGame = false;
  resetExtractButton();
  if (pauseOverlayBar && pauseOverlayBar.classList) pauseOverlayBar.classList.add('hidden');
  stopOverclockLoop();
  hideVaultHackWidget();
  if (typeof Input !== 'undefined') {
    if (Input.reset) Input.reset();
    Input.paused = false;
  }
  game.reset({ ...options, consumeFractureKey: true });
  if (game && typeof game.triggerDeploymentTransition === 'function') game.triggerDeploymentTransition();
  if (game) game._analyticsEndTracked = false;
  NeonAnalytics.track('neoncore_run_start', {
    mode: options && options.isAI ? 'ai' : (game && game.isDailyRun ? 'daily' : 'standard')
  });
  currentState = STATE.PLAYING;
  lastTime = performance.now();
  lastPlayFrameAt = 0;
  _resetHudCache();
  if (!NeonAudio._isMuted()) {
    NeonAudio.unlock();
  }
  if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.syncPlayback === 'function') {
    NeonMusic.syncPlayback();
  }

  if (uiMainMenu && uiMainMenu.classList) uiMainMenu.classList.add('hidden');
  if (uiGameOver && uiGameOver.classList) uiGameOver.classList.add('hidden');
  if (uiLevelUp && uiLevelUp.classList) uiLevelUp.classList.add('hidden');
  if (uiShopMenu && uiShopMenu.classList) uiShopMenu.classList.add('hidden');
  if (uiCharacterMenu && uiCharacterMenu.classList) uiCharacterMenu.classList.add('hidden');
  if (uiArsenalMenu && uiArsenalMenu.classList) uiArsenalMenu.classList.add('hidden');
  if (uiSanctumHubMenu && uiSanctumHubMenu.classList) uiSanctumHubMenu.classList.add('hidden');
  unifiedHubActive = false;
  if (ncUnifiedHubBar && ncUnifiedHubBar.classList) ncUnifiedHubBar.classList.add('hidden');
  if (uiInGameHud && uiInGameHud.classList) uiInGameHud.classList.remove('hidden');
  updateHUD();
}

async function startWithAdPerk() {
  const ok = await NeonAds.showRewarded('starter_perk');
  if (!ok) return;
  startGame();
  game.overchargeTimer = 10.0;
  if (typeof FloatingText !== 'undefined' && game.floatingTexts) {
    game.floatingTexts.push(new FloatingText(game.player.x, game.player.y - 40, 'STARTER OVERCHARGE!', '#00ffff', 1.2, 1.8));
  }
  // Immediately show level up screen for the free perk
  showLevelUp(3, 0, true);
}

function showLevelUp(choices = 3, rerolls = 0, ignoreMinLevel = false) {
  if (game && game.runEndTransition) return;
  if (rerolls === 0) {
    currentRerollChoices = 3;
    currentRerollCount = 0;
    currentLevelUpIgnoreMinLevel = ignoreMinLevel;
    NeonAudio.playLevelUp();
  }
  
  currentState = STATE.LEVEL_UP;
  if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.pause === 'function') {
    NeonMusic.pause();
  }
  if (pauseOverlayBar && pauseOverlayBar.classList) pauseOverlayBar.classList.add('hidden');
  if (typeof Input !== 'undefined' && Input.reset) Input.reset();
  if (typeof game !== 'undefined' && game && typeof game.resetLoiterState === 'function') {
    game.resetLoiterState(14.0);
  }
  if (uiGameOver && uiGameOver.classList) uiGameOver.classList.add('hidden');
  uiInGameHud.classList.add('hidden');
  uiLevelUp.classList.remove('hidden');

  const pLvl = (game && game.player) ? (game.player.level || 1) : 1;
  const isMilestoneLvl = (typeof isSpecialMilestoneLevel === 'function')
    ? isSpecialMilestoneLevel(pLvl)
    : (pLvl >= 5 && pLvl % 5 === 0);
  const isSpecialChoiceLevel = Boolean(ignoreMinLevel || (game && game.lastLevelWasBonusPerk) || isMilestoneLvl);
  const nextMs = (typeof getNextSpecialMilestoneLevel === 'function')
    ? getNextSpecialMilestoneLevel(pLvl)
    : (Math.ceil(Math.max(1, pLvl) / 5) * 5);
  const lvlSub = uiLevelUp ? uiLevelUp.querySelector('.subtitle') : null;
  if (lvlSub && game && game.player) {
    if (ignoreMinLevel || game.lastLevelWasBonusPerk) {
      lvlSub.textContent = 'Bonus Synergy Signal — Choose Special Perk';
    } else if (isMilestoneLvl) {
      const tierLabel = pLvl >= 20 ? 'Apex Milestone' : (pLvl >= 10 ? 'Synergy Milestone' : 'Foundation Milestone');
      lvlSub.textContent = `${tierLabel} Level ${pLvl}! Choose Special Perk`;
    } else {
      lvlSub.textContent = `Level ${pLvl} Calibration — Core Attributes (Next Special: Lv ${nextMs})`;
    }
  }
  
  // Pass current perks for RNG weights (Keystone logic)
  currentPerkChoices = getRandomPerks(choices, game.statManager.perks, rerolls, currentLevelUpIgnoreMinLevel);
  perkContainer.innerHTML = '';

  const beforeStats = (game && game.statManager) ? game.statManager.getCurrentStats() : null;
  const beforeMetrics = computeStatsDpsAndEhp(beforeStats);
  
  currentPerkChoices.forEach((perk, i) => {
    const div = document.createElement('div');
    const isKeystone = perk.isKeystone;
    let previewHtml = '';
    if (beforeStats && game && game.statManager) {
      const savedPerks = game.statManager.perks;
      let afterStats = null;
      try {
        game.statManager.perks = [...savedPerks, perk];
        afterStats = game.statManager.getCurrentStats();
      } finally {
        game.statManager.perks = savedPerks;
      }
      if (afterStats) {
        previewHtml = buildPerkPreviewBadges(beforeStats, afterStats, beforeMetrics, computeStatsDpsAndEhp(afterStats));
      }
    }
    div.className = `perk-card ${isKeystone ? 'keystone-card' : ''}`;
    div.id = `perkCard${i}`;
    div.innerHTML = `
      <div class="item-name" style="${isKeystone ? 'color: gold; text-shadow: 0 0 15px gold;' : ''}">${perk.name}</div>
      <div class="item-desc">${perk.description}</div>
      ${previewHtml}
    `;
    div.addEventListener('click', () => {
      NeonAudio.haptic('selection');
      game.statManager.addPerk(perk);
      game.updatePlayerStats();
      resumeGame();
    });
    perkContainer.appendChild(div);
  });

  NeonAds.syncAdButtonsUI();
  if (!isSpecialChoiceLevel) {
    if (btnReroll) btnReroll.style.display = 'none';
    if (btnRerollPremium) btnRerollPremium.style.display = 'none';
  }
}

function resumeGame() {
  currentState = STATE.PLAYING;
  if (typeof Input !== 'undefined') Input.paused = false;
  if (typeof game !== 'undefined' && game && typeof game.resetLoiterState === 'function') {
    game.resetLoiterState(14.0);
  }
  uiLevelUp.classList.add('hidden');
  uiGameOver.classList.add('hidden');
  uiInGameHud.classList.remove('hidden');
  lastTime = performance.now();
  if (!NeonAudio._isMuted() && !NeonAudio.ctx) {
    NeonAudio.unlock();
  }
  if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.syncPlayback === 'function') {
    NeonMusic.syncPlayback();
  }
}

function showGameOver(extracted = false) {
  currentState = STATE.GAME_OVER;
  if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.stop === 'function') {
    NeonMusic.stop();
  }
  sanctumReturnToGame = false;
  arsenalReturnToGame = false;
  resetExtractButton();
  if (pauseOverlayBar && pauseOverlayBar.classList) pauseOverlayBar.classList.add('hidden');
  stopOverclockLoop();
  hideVaultHackWidget();
  if (typeof Input !== 'undefined' && Input.reset) Input.reset();
  uiInGameHud.classList.add('hidden');
  uiGameOver.classList.remove('hidden');

  if (game.isDailyRun && game.runTime >= 60 && Meta.canClaimDailyBonus()) {
    Meta.claimDailyBonus();
    game.currencyCollected *= 2;
  }

  const tx = game ? game.runEndTransition : null;
  let safeExtractBonus = 0;
  if (extracted && game) {
    if (tx && tx.kind === 'extraction') {
      if (!tx.safeExtractApplied) {
        const evalInfo = (typeof game.evaluateSafeExtraction === 'function')
          ? game.evaluateSafeExtraction()
          : { safeExtractBonus: 0 };
        const curMatter = Math.max(0, Math.floor(game.currencyCollected || 0));
        safeExtractBonus = (Number.isFinite(tx.projectedCurrency) && tx.projectedCurrency === curMatter)
          ? Math.max(0, Math.floor(tx.safeExtractBonus || 0))
          : Math.max(0, Math.floor(evalInfo.safeExtractBonus || 0));
        if (safeExtractBonus > 0) {
          game.currencyCollected = (game.currencyCollected || 0) + safeExtractBonus;
        }
        tx.safeExtractApplied = true;
        tx.safeExtractBonus = safeExtractBonus;
      } else {
        safeExtractBonus = Math.max(0, Math.floor(tx.safeExtractBonus || 0));
      }
    } else if (typeof game.evaluateSafeExtraction === 'function') {
      const evalInfo = game.evaluateSafeExtraction();
      safeExtractBonus = Math.max(0, Math.floor(evalInfo.safeExtractBonus || 0));
      if (safeExtractBonus > 0) {
        game.currencyCollected = (game.currencyCollected || 0) + safeExtractBonus;
      }
    }
  }
  if (game) game.safeExtractBonus = safeExtractBonus;
  const cueAlreadyPlayed = Boolean(game && game._runEndCuePlayed);
  if (
    !cueAlreadyPlayed &&
    typeof NeonAudio !== 'undefined' &&
    NeonAudio &&
    typeof NeonAudio.playEventCue === 'function' &&
    !(typeof NeonAudio._isMuted === 'function' && NeonAudio._isMuted())
  ) {
    NeonAudio.playEventCue(extracted ? (safeExtractBonus > 0 ? 'extract_safe' : 'extract_complete') : 'system_failure');
  }
  if (game) {
    game.runEndTransition = null;
    game._runEndCuePlayed = false;
  }

  if (goTitle) {
    if (extracted) {
      goTitle.innerText = safeExtractBonus > 0 ? 'SAFE EXTRACTION (+20%)' : 'EXTRACTION COMPLETE';
    } else {
      goTitle.innerText = 'SYSTEM FAILURE';
    }
    if (goTitle.classList) {
      if (extracted) goTitle.classList.remove('error');
      else goTitle.classList.add('error');
    }
  }

  Meta.recordRunSurvival(Math.floor(game.runTime || 0), Boolean(game.isDailyRun));
  if (game && !game._analyticsEndTracked) {
    game._analyticsEndTracked = true;
    NeonAnalytics.track('neoncore_run_end', {
      outcome: extracted ? 'extracted' : 'died',
      duration_sec: Math.floor(game.runTime || 0),
      level: (game.player && Number.isFinite(game.player.level)) ? game.player.level : 1,
      matter: Math.floor(game.currencyCollected || 0),
      revives_used: revivesUsed || 0
    });
  }
  if (typeof Meta.recordRunOutcome === 'function' && game && !game._runOutcomeRecorded) {
    game._runOutcomeRecorded = true;
    Meta.recordRunOutcome({
      extracted: Boolean(extracted),
      safeExtracted: safeExtractBonus > 0,
      killer: (!extracted && game.lastDamageSource) ? game.lastDamageSource : null
    });
  }

  const m = Math.floor(game.runTime / 60).toString().padStart(2, '0');
  const s = Math.floor(game.runTime % 60).toString().padStart(2, '0');
  goTime.innerText = `${m}:${s}`;
  if (goKills) goKills.innerText = Math.floor(game.enemiesKilled || 0);
  if (goStreak) goStreak.innerText = `${Math.floor(game.bestKillStreak || 0)}x`;
  goCurrency.innerText = Math.floor(game.currencyCollected) + (safeExtractBonus > 0 ? ` (+${safeExtractBonus} Safe)` : '');
  
  const rawRunXp = Math.floor(game.totalXpEarned || 0);
  const masterXp = typeof Meta.computeMasterXpFromRun === 'function' ? Meta.computeMasterXpFromRun(rawRunXp) : rawRunXp;
  const earnedLevelPoints = Meta.previewLevelUpPerkPoints(masterXp);
  goPerkPoints.innerText = earnedLevelPoints + (game.perkPointsCollected || 0);

  if (goProgressHint && typeof Meta !== 'undefined' && Meta.data) {
    const curLv = Meta.getGlobalLevel();
    const curXp = Math.floor((Meta.data.currentLevelXp || 0) + masterXp);
    const reqXp = Math.max(1, Meta.data.xpForNextLevel || Meta.getXpRequirementForLevel(curLv));
    const remXp = Math.max(0, reqXp - curXp);
    if (safeExtractBonus > 0) {
      goProgressHint.innerText = `Safe Citadel Extraction Bonus: +${safeExtractBonus} Matter | Master Lv ${curLv} (${remXp} XP to next)`;
    } else if (remXp > 0) {
      goProgressHint.innerText = `Master Lv ${curLv}: ${remXp} XP left to Level ${curLv + 1}. Return via a Rim Portal for +20% Safe Extraction!`;
    } else {
      goProgressHint.innerText = `Master Level-Up ready! Visit the Arsenal & Tree before your next deployment.`;
    }
  }

  if (goBuildRecap && game && game.statManager) {
    const runStats = game.statManager.getCurrentStats();
    const metrics = computeStatsDpsAndEhp(runStats);
    const gearPower = (typeof NeonSystems !== 'undefined' && NeonSystems.getEquippedGearPower)
      ? Math.round(NeonSystems.getEquippedGearPower(Meta))
      : 0;
    const extStreak = (Meta.data && Meta.data.extractionStreak) || 0;
    const extMult = (typeof Meta.getExtractionStreakMult === 'function') ? Meta.getExtractionStreakMult() : 1.0;
    const nemInfo = (Meta.data && Meta.data.nemesis)
      ? `<div class="nc-recap-nemesis">NEMESIS BOUNTY: ${Meta.data.nemesis.callsign} (+2 Crystals next run)</div>`
      : '';
    goBuildRecap.innerHTML = `
      <div class="nc-recap-row"><span>Build: <strong>${Math.round(metrics.dps)} DPS</strong> / <strong>${Math.round(metrics.ehp)} EHP</strong></span><span>Lv ${game.player ? game.player.level : 1}</span></div>
      <div class="nc-recap-row"><span>Gear: <strong>${gearPower}</strong></span><span>Streak: <strong>${extStreak}</strong> (x${extMult.toFixed(2)} M)</span></div>
      ${nemInfo}
    `;
  }

  NeonAds.syncAdButtonsUI();
  if (btnRevive) {
    btnRevive.style.display = extracted ? 'none' : '';
  }
  renderGameOverQuickBar();
  updateHubBadges();
}

function getUpgradeNotifications() {
  const counts = { core: 0, perks: 0, gear: 0, sanctum: 0, total: 0 };
  if (typeof Meta === 'undefined' || !Meta.data) return counts;

  const matter = Meta.getCurrency ? Meta.getCurrency() : (Meta.data.currency || 0);
  const gLvl = Meta.getGlobalLevel ? Meta.getGlobalLevel() : (Meta.data.globalLevel || 1);
  if (Meta.getAvailableAttributePoints && Meta.getAvailableAttributePoints() > 0) {
    counts.core += 1;
  }
  for (const upg of shopUpgrades) {
    const lv = Meta.getUpgradeLevel(upg.id);
    if (upg.maxLevel && lv >= upg.maxLevel) continue;
    if (gLvl < (upg.reqGlobalLevel || 1)) continue;
    const cost = (typeof Meta.getShopUpgradeCost === 'function')
      ? Meta.getShopUpgradeCost(upg, lv)
      : Math.floor(upg.costBase * Math.pow(upg.costMult, lv));
    if (matter >= cost) counts.core += 1;
  }

  const perkPts = Meta.getPerkPoints ? Meta.getPerkPoints() : 0;
  if (perkPts > 0) {
    if (!constellationGenerated) {
      buildConstellationLayout();
      constellationGenerated = true;
    }
    if (constellationNodesById && typeof Meta.evaluateTreeNode === 'function') {
      for (const n of Object.values(constellationNodesById)) {
        const ev = Meta.evaluateTreeNode(n, constellationNodesById);
        if (ev && ev.canBuy) counts.perks += 1;
      }
    } else {
      counts.perks = perkPts;
    }
  }

  if (typeof NeonSystems !== 'undefined' && NeonSystems.getModulePowerScore) {
    const eq = Meta.data.equippedModules || {};
    const inv = Meta.data.moduleInventory || [];
    for (const mod of inv) {
      if (!mod || !mod.slot) continue;
      if (mod.slot === 'relic' && !(Meta.isSlotUnlocked && Meta.isSlotUnlocked('relic'))) continue;
      if (Math.max(1, Number(mod.reqLevel) || 1) > gLvl) continue;
      const candScore = NeonSystems.getModulePowerScore(mod);
      const curSlotScore = eq[mod.slot] ? NeonSystems.getModulePowerScore(eq[mod.slot]) : 0;
      const auxOpen = mod.slot !== 'relic' && Meta.isSlotUnlocked && Meta.isSlotUnlocked('auxiliary');
      const auxScore = auxOpen && eq.auxiliary ? NeonSystems.getModulePowerScore(eq.auxiliary) : Infinity;
      if (!eq[mod.slot] || candScore > curSlotScore || (auxOpen && (!eq.auxiliary || candScore > auxScore))) {
        counts.gear += 1;
      }
    }
  }

  if (typeof NeonSystems !== 'undefined' && NeonSystems.ensureContracts) {
    const contracts = NeonSystems.ensureContracts(Meta);
    for (const c of contracts) {
      if (c && c.completed) counts.sanctum += 1;
    }
  }

  counts.total = counts.core + counts.perks + counts.gear + counts.sanctum;
  return counts;
}

function updateHubBadges() {
  const c = getUpgradeNotifications();
  const applyDot = (el, val) => {
    if (!el) return;
    el.textContent = val > 9 ? '9+' : String(val);
    if (el.classList) {
      if (val > 0) el.classList.remove('hidden');
      else el.classList.add('hidden');
    }
  };
  applyDot(hubMainBadge, c.total);
  applyDot(goUpgradeBadge, c.total);
  applyDot(hubBadgeCore, c.core);
  applyDot(hubBadgePerks, c.perks);
  applyDot(hubBadgeGear, c.gear);
  applyDot(hubBadgeSanctum, c.sanctum);
}

function renderGameOverQuickBar() {
  if (!goQuickBar || typeof Meta === 'undefined' || !Meta.data) return;
  goQuickBar.innerHTML = '';
  const chips = [];
  const notif = getUpgradeNotifications();

  if (notif.sanctum > 0 && typeof NeonSystems !== 'undefined' && NeonSystems.claimAllCompletedContracts) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nc-quick-chip nc-quick-gold';
    btn.textContent = `✓ CLAIM ${notif.sanctum} CONTRACT${notif.sanctum > 1 ? 'S' : ''}`;
    btn.addEventListener('click', () => {
      const res = NeonSystems.claimAllCompletedContracts(Meta);
      _onContractClaimedFeedback(res, res && res.totalMatter, res && res.totalAttrPoints, res && res.claimedCount);
      renderGameOverQuickBar();
      updateHubBadges();
    });
    chips.push(btn);
  }

  if (notif.gear > 0 && typeof NeonSystems !== 'undefined' && NeonSystems.autoEquipBestModules) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nc-quick-chip nc-quick-cyan';
    btn.textContent = `▲ AUTO-EQUIP BEST (${notif.gear})`;
    btn.addEventListener('click', () => {
      NeonSystems.autoEquipBestModules(Meta);
      renderGameOverQuickBar();
      updateHubBadges();
    });
    chips.push(btn);
  }

  if (notif.perks > 0) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nc-quick-chip nc-quick-magenta';
    btn.textContent = `★ ${Meta.getPerkPoints()} PERK PT → TREE`;
    btn.addEventListener('click', () => openCommandHub('perks', 'gameover'));
    chips.push(btn);
  } else if (notif.core > 0) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nc-quick-chip nc-quick-cyan';
    btn.textContent = `⚡ ${notif.core} CORE UPGRADE${notif.core > 1 ? 'S' : ''}`;
    btn.addEventListener('click', () => openCommandHub('core', 'gameover'));
    chips.push(btn);
  }

  if (chips.length > 0) {
    for (const ch of chips.slice(0, 3)) goQuickBar.appendChild(ch);
    if (goQuickBar.classList) goQuickBar.classList.remove('hidden');
  } else if (goQuickBar.classList) {
    goQuickBar.classList.add('hidden');
  }
}

function openCommandHub(tab = 'core', returnTarget = null) {
  if (game && game.runEndTransition) return;
  const fromGame = (currentState === STATE.PLAYING || currentState === STATE.PAUSED);
  if (typeof NeonMusic !== 'undefined' && NeonMusic) {
    if (fromGame && typeof NeonMusic.pause === 'function') NeonMusic.pause();
    else if (!fromGame && typeof NeonMusic.stop === 'function') NeonMusic.stop();
  }
  if (returnTarget) hubReturnTarget = returnTarget;
  else if (fromGame) hubReturnTarget = 'game';
  else if (currentState === STATE.GAME_OVER) hubReturnTarget = 'gameover';
  else hubReturnTarget = 'menu';

  arsenalReturnToGame = (hubReturnTarget === 'game');
  sanctumReturnToGame = (hubReturnTarget === 'game');
  unifiedHubActive = true;

  resetExtractButton();
  if (pauseOverlayBar && pauseOverlayBar.classList) pauseOverlayBar.classList.add('hidden');
  if (typeof Input !== 'undefined' && Input.reset) Input.reset();
  if (uiMainMenu && uiMainMenu.classList) uiMainMenu.classList.add('hidden');
  if (uiGameOver && uiGameOver.classList) uiGameOver.classList.add('hidden');
  if (uiInGameHud && uiInGameHud.classList) uiInGameHud.classList.add('hidden');
  if (uiShopMenu && uiShopMenu.classList) uiShopMenu.classList.add('hidden');
  if (ncUnifiedHubBar && ncUnifiedHubBar.classList) ncUnifiedHubBar.classList.remove('hidden');

  if (hubNavSanctum) hubNavSanctum.style.display = arsenalReturnToGame ? 'none' : '';
  switchCommandHubTab(tab || 'core');
}

function switchCommandHubTab(tab = 'core') {
  activeUnifiedHubTab = tab;
  unifiedHubActive = true;
  stopOverclockLoop();

  if (uiArsenalMenu && uiArsenalMenu.classList) uiArsenalMenu.classList.add('hidden');
  if (uiCharacterMenu && uiCharacterMenu.classList) uiCharacterMenu.classList.add('hidden');
  if (uiSanctumHubMenu && uiSanctumHubMenu.classList) uiSanctumHubMenu.classList.add('hidden');

  const navMap = [
    [hubNavCore, 'core'],
    [hubNavPerks, 'perks'],
    [hubNavGear, 'gear'],
    [hubNavSanctum, 'sanctum']
  ];
  for (const [btn, id] of navMap) {
    if (btn && btn.classList) {
      if (id === tab) btn.classList.add('active');
      else btn.classList.remove('active');
    }
  }

  if (tab === 'core') {
    currentState = STATE.ARSENAL;
    if (uiArsenalMenu && uiArsenalMenu.classList) uiArsenalMenu.classList.remove('hidden');
    switchArsenalTab('arsTabAttrs');
    renderShop();
  } else if (tab === 'perks') {
    currentState = STATE.CHARACTER;
    if (uiCharacterMenu && uiCharacterMenu.classList) uiCharacterMenu.classList.remove('hidden');
    renderCharacter();
    if (window.centerPerkTree) setTimeout(window.centerPerkTree, 10);
  } else if (tab === 'gear') {
    currentState = STATE.ARSENAL;
    if (uiArsenalMenu && uiArsenalMenu.classList) uiArsenalMenu.classList.remove('hidden');
    switchArsenalTab('arsTabModules');
  } else if (tab === 'sanctum') {
    currentState = STATE.SANCTUM_HUB;
    if (uiSanctumHubMenu && uiSanctumHubMenu.classList) uiSanctumHubMenu.classList.remove('hidden');
    switchSanctumTab('hubTabArchivist');
    renderPhasesTab();
    if (sanctumPhasesMount && arsTabPhases) {
      while (arsTabPhases.firstChild) {
        sanctumPhasesMount.appendChild(arsTabPhases.firstChild);
      }
    }
  }
  updateHubBadges();
}

function closeCommandHub() {
  stopOverclockLoop();
  unifiedHubActive = false;
  if (ncUnifiedHubBar && ncUnifiedHubBar.classList) ncUnifiedHubBar.classList.add('hidden');
  if (uiArsenalMenu && uiArsenalMenu.classList) uiArsenalMenu.classList.add('hidden');
  if (uiCharacterMenu && uiCharacterMenu.classList) uiCharacterMenu.classList.add('hidden');
  if (uiSanctumHubMenu && uiSanctumHubMenu.classList) uiSanctumHubMenu.classList.add('hidden');
  if (uiShopMenu && uiShopMenu.classList) uiShopMenu.classList.add('hidden');
  if (hubNavSanctum) hubNavSanctum.style.display = '';

  if (hubReturnTarget === 'game' || arsenalReturnToGame || sanctumReturnToGame) {
    arsenalReturnToGame = false;
    sanctumReturnToGame = false;
    if (game && typeof game.updatePlayerStats === 'function') game.updatePlayerStats();
    resumeGame();
  } else if (hubReturnTarget === 'gameover' && uiGameOver) {
    currentState = STATE.GAME_OVER;
    if (typeof NeonMusic !== 'undefined' && NeonMusic && typeof NeonMusic.stop === 'function') {
      NeonMusic.stop();
    }
    uiGameOver.classList.remove('hidden');
    renderGameOverQuickBar();
    updateHubBadges();
  } else {
    showMenu();
  }
}

const _hudDomCache = {
  level: '',
  xpWidth: '',
  timeStr: '',
  hpWidth: '',
  shWidth: '',
  hpLow: null,
  hpText: '',
  matterText: ''
};

function _resetHudCache() {
  _hudDomCache.level = '';
  _hudDomCache.xpWidth = '';
  _hudDomCache.timeStr = '';
  _hudDomCache.hpWidth = '';
  _hudDomCache.shWidth = '';
  _hudDomCache.hpLow = null;
  _hudDomCache.hpText = '';
  _hudDomCache.matterText = '';
}

function updateHUD() {
  if (!game || !game.player) return;
  const lvlStr = String(game.player.level);
  if (hudLevel && _hudDomCache.level !== lvlStr) {
    _hudDomCache.level = lvlStr;
    hudLevel.innerText = lvlStr;
  }

  const rawXpPct = Math.min(100, Math.max(0, (game.player.xp / Math.max(1, game.player.xpToNextLevel)) * 100));
  const xpWidth = `${(Math.round(rawXpPct * 2) / 2).toFixed(1)}%`;
  if (xpBar && _hudDomCache.xpWidth !== xpWidth) {
    _hudDomCache.xpWidth = xpWidth;
    xpBar.style.width = xpWidth;
  }

  const m = Math.floor(game.runTime / 60).toString().padStart(2, '0');
  const s = Math.floor(game.runTime % 60).toString().padStart(2, '0');
  const timeStr = `${m}:${s}`;
  if (hudTime && _hudDomCache.timeStr !== timeStr) {
    _hudDomCache.timeStr = timeStr;
    hudTime.innerText = timeStr;
  }

  const hpVal = Math.max(0, Math.ceil(game.player.hp || 0));
  const maxHpVal = Math.max(1, Math.round(game.player.maxHp || 100));
  const shVal = Math.max(0, Math.round(game.player.energyShield || 0));
  const maxShVal = Math.max(1, Math.round(game.player.maxEnergyShield || maxHpVal));
  const hpPct = Math.max(0, Math.min(100, (hpVal / maxHpVal) * 100));
  const shPct = shVal > 0 ? Math.max(0, Math.min(100, (shVal / maxShVal) * 100)) : 0;
  const hpWidth = `${(Math.round(hpPct * 2) / 2).toFixed(1)}%`;
  const shWidth = `${(Math.round(shPct * 2) / 2).toFixed(1)}%`;
  const isLow = hpPct < 30;

  if (hudHpFill) {
    if (_hudDomCache.hpWidth !== hpWidth) {
      _hudDomCache.hpWidth = hpWidth;
      hudHpFill.style.width = hpWidth;
    }
    if (hudHpFill.classList && _hudDomCache.hpLow !== isLow) {
      _hudDomCache.hpLow = isLow;
      if (isLow) hudHpFill.classList.add('low');
      else hudHpFill.classList.remove('low');
    }
  }
  if (hudShieldFill && _hudDomCache.shWidth !== shWidth) {
    _hudDomCache.shWidth = shWidth;
    hudShieldFill.style.width = shWidth;
  }
  const hpText = shVal > 0 ? `HP ${hpVal}/${maxHpVal} +${shVal}S` : `HP ${hpVal}/${maxHpVal}`;
  if (hudHpText && _hudDomCache.hpText !== hpText) {
    _hudDomCache.hpText = hpText;
    hudHpText.innerText = hpText;
  }

  const matterText = `+${Math.floor(game.currencyCollected || 0)}M`;
  if (hudMatter && _hudDomCache.matterText !== matterText) {
    _hudDomCache.matterText = matterText;
    hudMatter.innerText = matterText;
  }
}

function _ensureLoopRunning() {
  if (rafLoopScheduled || appBackgrounded) return;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  if (typeof requestAnimationFrame !== 'function') return;
  rafLoopScheduled = true;
  requestAnimationFrame(loop);
}

function loop(timestamp) {
  rafLoopScheduled = false;
  if (appBackgrounded || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) {
    return;
  }

  if (currentState === STATE.PLAYING) {
    if (lastPlayFrameAt > 0 && (timestamp - lastPlayFrameAt) < MIN_PLAY_FRAME_MS) {
      _ensureLoopRunning();
      return;
    }
    lastPlayFrameAt = timestamp;
    const dt = lastTime > 0 ? (timestamp - lastTime) / 1000 : (1 / 60);
    lastTime = timestamp;

    const stepDt = Math.min(Math.max(0, dt), 0.1);
    if (game && game.runEndTransition) {
      const stepRes = typeof game.stepRunEndTransition === 'function'
        ? game.stepRunEndTransition(stepDt)
        : { done: true };
      if (typeof game.draw === 'function') game.draw();
      if (stepRes && stepRes.done) {
        completeRunEndTransition();
      }
    } else {
      if (typeof Input !== 'undefined' && typeof Input.updateWaypointVector === 'function') {
        Input.updateWaypointVector(game, stepDt);
      }
      const isAlive = game.update(stepDt, Input.moveVector || {x:0, y:0});
      game.draw();
      updateHUD();

      if (!isAlive) {
        beginRunEndTransition('collapse');
      } else if (game.checkLevelUp()) {
        showLevelUp();
      }
    }
  } else if (currentState === STATE.PAUSED) {
    lastTime = timestamp;
    if (game && typeof game.drawPauseWorldMap === 'function') {
      const toastExpired = Boolean(game._cardActionToastUntil && Date.now() >= game._cardActionToastUntil);
      if (game._pauseMapDirty || toastExpired) {
        if (toastExpired) {
          game._cardActionToast = '';
          game._cardActionToastUntil = 0;
        }
        game.drawPauseWorldMap();
      }
    }
  } else if (
    currentState === STATE.MENU ||
    currentState === STATE.SHOP
  ) {
    if (lastMenuFrameAt > 0 && (timestamp - lastMenuFrameAt) < MIN_MENU_FRAME_MS) {
      _ensureLoopRunning();
      return;
    }
    const menuDt = lastMenuFrameAt > 0 ? (timestamp - lastMenuFrameAt) / 1000 : (1 / 30);
    lastMenuFrameAt = timestamp;
    lastTime = timestamp;
    const clampedDt = Math.min(Math.max(0, menuDt), 0.1);

    if (game) {
      if (currentState === STATE.SHOP) {
        game.drawMenuVoid(clampedDt, true);
      } else {
        game.ctx.clearRect(0, 0, game.canvas.width, game.canvas.height);
        game.menuRunTime = (game.menuRunTime || 0) + clampedDt;
      }

      if (currentState === STATE.MENU) {
        for (let i = 1; i <= 3; i++) {
          if (i !== currentCarouselSlot && !menuSideSlotsDirty) continue;
          const c = document.getElementById('carouselCanvas' + i);
          if (c) {
            const ctx = c.getContext('2d');
            ctx.clearRect(0, 0, c.width, c.height);
            const pwr = Meta.getSlotPower(i);
            ctx.save();
            ctx.translate(c.width / 2, c.height / 2);
            ctx.scale(1.5, 1.5);
            ctx.translate(-c.width / 2, -c.height / 2);
            if (game.renderVoidGraphic) {
              game.renderVoidGraphic(ctx, c.width / 2, c.height / 2, pwr, false, false, game.menuRunTime);
            }
            ctx.restore();
          }
        }
        menuSideSlotsDirty = false;
      }
    }
  } else {
    lastTime = timestamp;
  }

  _ensureLoopRunning();
}

// =========================================================
// v2.0 CORE ARSENAL UI
// =========================================================

const SHARD_COLORS = {
  fire: '#ff6b4a',
  frost: '#5cc4ff',
  storm: '#00eeff',
  toxin: '#33ff66',
  blood: '#ff4d88',
  holy: '#ffee88',
  earth: '#e0a462'
};

function openArsenal(tabId = 'arsTabAttrs') {
  const fromGame = (currentState === STATE.PLAYING || currentState === STATE.PAUSED);
  const mappedTab = tabId === 'arsTabModules' ? 'gear' : (tabId === 'arsTabPhases' ? 'sanctum' : 'core');
  openCommandHub(mappedTab, fromGame ? 'game' : null);
}

function closeArsenal() {
  closeCommandHub();
}

function switchArsenalTab(tabId) {
  activeArsenalTab = tabId;
  const pairs = [
    [tabBtnAttrs, arsTabAttrs, 'arsTabAttrs'],
    [tabBtnModules, arsTabModules, 'arsTabModules'],
    [tabBtnPhases, arsTabPhases, 'arsTabPhases']
  ];
  for (const [btn, panel, id] of pairs) {
    const isMatch = id === tabId;
    if (btn && btn.classList) {
      if (isMatch) btn.classList.add('active');
      else btn.classList.remove('active');
    }
    if (panel && panel.classList) {
      if (isMatch) panel.classList.remove('hidden');
      else panel.classList.add('hidden');
    }
  }
  renderArsenal();
}

function renderArsenal() {
  if (typeof NeonSystems === 'undefined' || !NeonSystems || typeof Meta === 'undefined' || !Meta.data) return;
  syncCrystalExchangeUI();
  if (arsUnspentAttr) {
    arsUnspentAttr.textContent = Meta.getAvailableAttributePoints();
  }
  if (activeArsenalTab === 'arsTabAttrs') {
    renderAttributesTab();
    renderShop();
  } else if (activeArsenalTab === 'arsTabModules') {
    renderModulesTab();
  } else if (activeArsenalTab === 'arsTabPhases') {
    renderPhasesTab();
  }
  updateHubBadges();
}

function renderAttributesTab() {
  if (!attrCardsContainer || typeof NeonSystems === 'undefined') return;
  attrCardsContainer.innerHTML = '';

  const liveStats = simulateArsenalStats();
  if (liveStats) {
    const liveM = computeStatsDpsAndEhp(liveStats);
    const bar = document.createElement('div');
    bar.className = 'nc-live-stats-bar';
    const items = [
      `DMG <strong>${Math.round(liveStats.damage)}</strong>`,
      `CADENCE <strong>${liveStats.fireRate.toFixed(2)}/s</strong>`,
      `EST DPS <strong style="color:#00ffaa;">${Math.round(liveM.dps)}</strong>`,
      `HULL <strong style="color:#ff6688;">${Math.round(liveStats.maxHp)}</strong>`,
      `SHIELD <strong style="color:#66ccff;">${Math.round(liveM.shield)}</strong>`,
      `ATTEN <strong>${Math.round(liveStats.rawAttenuation || 0)}</strong>`,
      `CRIT <strong>${Math.round((liveStats.critChance || 0) * 100)}% (x${(liveStats.critMultiplier || 2).toFixed(2)})</strong>`
    ];
    if ((liveStats.splitChance || 0) > 0) items.push(`SPLIT <strong>${Math.round(liveStats.splitChance * 100)}%</strong>`);
    if ((liveStats.forkChance || 0) > 0) items.push(`FORK <strong>${Math.round(liveStats.forkChance * 100)}%</strong>`);
    if ((liveStats.rockShardChance || 0) > 0) items.push(`SHARDS <strong>${Math.round(liveStats.rockShardChance * 100)}%</strong>`);
    if ((liveStats.ricochetChance || 0) > 0) items.push(`RICOCHET <strong>${Math.round(liveStats.ricochetChance * 100)}%</strong>`);
    if ((liveStats.socketedShardCount || 0) > 0) {
      const domEl = liveStats.dominantShardElement || 'void';
      const elemPct = Math.round(((liveStats.elemBonuses && liveStats.elemBonuses[domEl]) || 0) * 100);
      items.push(`SHARD PULSE <strong style="color:${SHARD_COLORS[domEl] || '#ffd700'};">${domEl.toUpperCase()} +${elemPct}% (${liveStats.socketedShardCount}x)</strong>`);
    }
    bar.innerHTML = items.map(it => `<span class="nc-live-stat-item">${it}</span>`).join('');
    attrCardsContainer.appendChild(bar);
  }

  const avail = Meta.getAvailableAttributePoints();
  const baseSpent = Meta.data.spentAttributes || {};
  const effective = NeonSystems.getEffectiveAttributes(Meta);

  for (const key of NeonSystems.ATTRIBUTE_KEYS) {
    const def = NeonSystems.ATTRIBUTE_DEFS[key];
    const pts = baseSpent[key] || 0;
    const effPts = effective[key] || 0;
    const bonusPts = Math.max(0, effPts - pts);
    const barPct = Math.min(100, Math.round((effPts / 60) * 100));
    const milestones = (NeonSystems.ATTRIBUTE_MILESTONES && NeonSystems.ATTRIBUTE_MILESTONES[key]) || [];
    const milestoneHtml = milestones.map(m => {
      const unlocked = effPts >= m.threshold;
      return `<div class="nc-milestone-pill${unlocked ? ' unlocked' : ''}">${unlocked ? '✓' : '○'} [${m.threshold}] ${m.label}</div>`;
    }).join('');

    const card = document.createElement('div');
    card.className = 'nc-attr-card';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <strong style="color:#ffffff;">${def.name}</strong>
        <span class="nc-chip">${pts}${bonusPts > 0 ? ` (+${bonusPts})` : ''} PTS</span>
      </div>
      <div style="font-size:0.95rem;color:#b8d9f0;line-height:1.4;">${def.desc}</div>
      <div class="nc-attr-bar"><div class="nc-attr-bar-fill" style="width:${barPct}%;"></div></div>
      ${milestoneHtml ? `<div class="nc-milestone-list">${milestoneHtml}</div>` : ''}
    `;

    const btnRow = document.createElement('div');
    btnRow.style.display = 'flex';
    btnRow.style.gap = '8px';

    for (const amt of [1, 5]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `+${amt}`;
      btn.disabled = avail < amt;
      btn.addEventListener('click', () => {
        if (Meta.spendAttribute(key, amt)) {
          renderArsenal();
        }
      });
      btnRow.appendChild(btn);
    }
    card.appendChild(btnRow);
    attrCardsContainer.appendChild(card);
  }
}

function buildModuleCardElement(mod, isEquipped, equippedSlotKey = null) {
  const qDef = NeonSystems.MODULE_QUALITIES[mod.quality] || NeonSystems.MODULE_QUALITIES.standard;
  const allSlots = NeonSystems.ALL_EQUIPMENT_SLOTS || NeonSystems.MODULE_SLOTS;
  const slotName = allSlots[mod.slot] || mod.slot;
  const isAuxEquipped = equippedSlotKey === 'auxiliary';
  const seq = NeonSystems.detectHarmonicSequence(mod);
  const sig = (mod.signatureId && NeonSystems.SIGNATURE_CATALOG[mod.signatureId])
    ? NeonSystems.SIGNATURE_CATALOG[mod.signatureId]
    : ((mod.relicId && NeonSystems.APEX_RELIC_CATALOG && NeonSystems.APEX_RELIC_CATALOG[mod.relicId])
      ? NeonSystems.APEX_RELIC_CATALOG[mod.relicId]
      : null);

  const card = document.createElement('div');
  card.className = `nc-mod-card nc-q-${mod.quality}${mod.slot === 'relic' ? ' nc-slot-relic' : ''}`;

  const effLevel = Math.max(
    (typeof Meta !== 'undefined' && Meta.getGlobalLevel) ? Meta.getGlobalLevel() : 1,
    (typeof game !== 'undefined' && game && game.player && typeof currentState !== 'undefined' && currentState !== STATE.MENU) ? (game.player.level || 0) : 0
  );
  const iLvl = Math.max(1, Math.floor(mod.itemLevel || ((mod.itemTier || 1) * 5)));
  const reqLv = Math.max(1, Math.floor(mod.reqLevel || 1));
  const reqLocked = !isEquipped && effLevel < reqLv;

  const header = document.createElement('div');
  header.className = 'nc-mod-header';
  header.innerHTML = `
    <strong class="nc-mod-title" style="color:${qDef.color};">${mod.name}${mod.overdriven ? ' [OD]' : ''}</strong>
    <div class="nc-mod-badges">
      <span class="nc-chip nc-ilvl-chip">iLv ${iLvl}</span>
      ${reqLv > 1 ? `<span class="nc-chip${reqLocked ? ' nc-req-locked' : ''}">REQ ${reqLv}</span>` : ''}
      <span class="nc-chip">${isAuxEquipped ? 'AUX • ' : ''}T${mod.itemTier} ${slotName}</span>
    </div>
  `;
  card.appendChild(header);

  const propsList = document.createElement('div');
  propsList.style.fontSize = '0.95rem';
  propsList.style.lineHeight = '1.45';
  propsList.style.color = '#d8f4ff';
  const lines = (mod.properties || []).map(p => `<div>${NeonSystems.formatModuleProperty(p)}</div>`);
  if (mod.implicit && mod.implicit.label) {
    lines.unshift(`<div class="nc-implicit-line">◆ ${mod.implicit.label}</div>`);
  }
  if (mod.synergyAffix && mod.synergyAffix.label) {
    lines.push(`<div class="nc-synergy-line">✦ ${mod.synergyAffix.label}</div>`);
  }
  if (sig) {
    lines.push(`<div style="color:#ffd700;">★ ${sig.positiveText}</div>`);
    lines.push(`<div style="color:#ff7788;">▼ ${sig.tradeoffText}</div>`);
  }
  if (mod.stabilityPenalty > 0) {
    lines.push(`<div style="color:#ff7788;">▼ -${Math.round(mod.stabilityPenalty * 100)}% Move Speed (Unstable)</div>`);
  }
  if (seq) {
    lines.push(`<div style="color:#00ffaa;">◈ Harmonic: ${seq.name} (${seq.desc})</div>`);
  }
  propsList.innerHTML = lines.join('');
  card.appendChild(propsList);

  if (!isEquipped && mod.slot && typeof Meta !== 'undefined' && Meta.data && Meta.data.equippedModules) {
    const curStats = simulateArsenalStats();
    const nextEq = { ...Meta.data.equippedModules, [mod.slot]: mod };
    const nextStats = simulateArsenalStats(nextEq);
    if (curStats && nextStats) {
      const curM = computeStatsDpsAndEhp(curStats);
      const nextM = computeStatsDpsAndEhp(nextStats);
      const deltas = [];
      if (curM.dps > 0) {
        const dpsPct = Math.round(((nextM.dps - curM.dps) / curM.dps) * 100);
        if (Math.abs(dpsPct) >= 1) {
          deltas.push(`<span class="nc-delta-pill ${dpsPct > 0 ? 'nc-delta-up' : 'nc-delta-down'}">DPS ${dpsPct > 0 ? '+' : ''}${dpsPct}%</span>`);
        }
      }
      if (curM.ehp > 0) {
        const ehpPct = Math.round(((nextM.ehp - curM.ehp) / curM.ehp) * 100);
        if (Math.abs(ehpPct) >= 1) {
          deltas.push(`<span class="nc-delta-pill ${ehpPct > 0 ? 'nc-delta-up' : 'nc-delta-down'}">EHP ${ehpPct > 0 ? '+' : ''}${ehpPct}%</span>`);
        }
      }
      if (deltas.length > 0) {
        const deltaRow = document.createElement('div');
        deltaRow.className = 'nc-delta-row';
        deltaRow.innerHTML = deltas.join('');
        card.appendChild(deltaRow);
      }
    }
  }

  const filledSockets = Array.isArray(mod.sockets) ? mod.sockets.filter(Boolean) : [];
  if (filledSockets.length > 0) {
    const legacyRow = document.createElement('div');
    legacyRow.style.display = 'flex';
    legacyRow.style.flexWrap = 'wrap';
    legacyRow.style.gap = '6px';
    legacyRow.innerHTML = filledSockets.map(sock =>
      `<span class="nc-chip" style="border-color:${SHARD_COLORS[sock.element] || '#00eeff'};color:${SHARD_COLORS[sock.element] || '#ffffff'};">◆ ${sock.element.toUpperCase()} T${sock.tier}</span>`
    ).join('');
    card.appendChild(legacyRow);
  }

  const actions = document.createElement('div');
  actions.className = 'nc-mod-actions';

  if (isEquipped) {
    if (typeof NeonSystems.upgradeModuleLevel === 'function' && typeof NeonSystems.getModuleUpgradeCost === 'function') {
      const upCount = mod.upgradeCount || 0;
      const upCost = NeonSystems.getModuleUpgradeCost(mod);
      const canUp = upCount < 10 && (typeof Meta.getCurrency === 'function' ? Meta.getCurrency() >= upCost : true);
      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = canUp ? 'nc-btn-upgrade-hot' : '';
      upBtn.disabled = !canUp;
      upBtn.textContent = upCount >= 10 ? 'MAX +iLv' : `UPGRADE +2 iLv (${upCost}M)`;
      upBtn.addEventListener('click', () => {
        const res = NeonSystems.upgradeModuleLevel(Meta, mod.uid);
        if (res && res.ok) renderArsenal();
      });
      actions.appendChild(upBtn);
    }

    const unequipBtn = document.createElement('button');
    unequipBtn.type = 'button';
    unequipBtn.textContent = 'UNEQUIP';
    unequipBtn.addEventListener('click', () => {
      const res = NeonSystems.unequipModule(Meta, equippedSlotKey || mod.slot);
      if (!res.ok && res.reason === 'inventory_full') showNeonNotice('Module Archive is full (max 36)! Salvage weaker modules to free space.', { title: 'ARCHIVE FULL', tone: 'warn' });
      renderArsenal();
    });
    actions.appendChild(unequipBtn);
  } else {
    const equipBtn = document.createElement('button');
    equipBtn.type = 'button';
    const isRelicLocked = mod.slot === 'relic' && !(Meta.isSlotUnlocked && Meta.isSlotUnlocked('relic'));
    const eqBlocked = isRelicLocked || reqLocked;
    equipBtn.textContent = isRelicLocked ? 'RELIC LOCKED' : (reqLocked ? `REQ LV ${reqLv}` : 'EQUIP');
    if (eqBlocked) equipBtn.className = 'nc-btn-req-locked';
    equipBtn.disabled = eqBlocked;
    equipBtn.addEventListener('click', () => {
      const inRunLevel = (typeof game !== 'undefined' && game && game.player && typeof currentState !== 'undefined' && currentState !== STATE.MENU) ? (game.player.level || 0) : 0;
      NeonSystems.equipModule(Meta, mod.uid, undefined, { inRunLevel });
      renderArsenal();
    });
    actions.appendChild(equipBtn);

    if (mod.slot !== 'relic' && Meta.isSlotUnlocked && Meta.isSlotUnlocked('auxiliary')) {
      const auxBtn = document.createElement('button');
      auxBtn.type = 'button';
      auxBtn.textContent = reqLocked ? `AUX REQ ${reqLv}` : 'EQUIP AUX';
      if (reqLocked) auxBtn.className = 'nc-btn-req-locked';
      auxBtn.disabled = reqLocked;
      auxBtn.addEventListener('click', () => {
        const inRunLevel = (typeof game !== 'undefined' && game && game.player && typeof currentState !== 'undefined' && currentState !== STATE.MENU) ? (game.player.level || 0) : 0;
        NeonSystems.equipModule(Meta, mod.uid, 'auxiliary', { inRunLevel });
        renderArsenal();
      });
      actions.appendChild(auxBtn);
    }

    const salvBtn = document.createElement('button');
    salvBtn.type = 'button';
    salvBtn.textContent = `SALVAGE (+${qDef.salvageMatter})`;
    salvBtn.addEventListener('click', () => {
      NeonSystems.salvageModule(Meta, mod.uid);
      renderArsenal();
    });
    actions.appendChild(salvBtn);
  }
  card.appendChild(actions);
  return card;
}

function renderModulesTab() {
  if (!equippedSlotsContainer || !shardInventoryBar || !moduleInventoryContainer) return;

  if (gearPresetBar && Meta && Meta.data) {
    gearPresetBar.innerHTML = '';
    const activeIdx = Meta.data.activePresetIndex || 0;
    const presets = Array.isArray(Meta.data.loadoutPresets) ? Meta.data.loadoutPresets : [null, null, null];
    for (let i = 0; i < 3; i++) {
      const p = presets[i];
      const pBtn = document.createElement('button');
      pBtn.type = 'button';
      pBtn.className = `nc-preset-btn${i === activeIdx ? ' active' : ''}`;
      pBtn.textContent = p ? `${p.name}${i === activeIdx ? ' ✓' : ''}` : `SET ${i + 1} (EMPTY)`;
      pBtn.addEventListener('click', () => {
        if (!p) {
          if (NeonSystems.saveLoadoutPreset) NeonSystems.saveLoadoutPreset(Meta, i);
        } else if (NeonSystems.applyLoadoutPreset) {
          const inRunLevel = (arsenalReturnToGame && game && game.player) ? (game.player.level || 0) : 0;
          NeonSystems.applyLoadoutPreset(Meta, i, { inRunLevel });
        }
        renderArsenal();
      });
      gearPresetBar.appendChild(pBtn);
    }
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'nc-preset-btn nc-preset-save';
    saveBtn.textContent = `SAVE → SET ${activeIdx + 1}`;
    saveBtn.addEventListener('click', () => {
      if (NeonSystems.saveLoadoutPreset) NeonSystems.saveLoadoutPreset(Meta, activeIdx);
      renderArsenal();
    });
    gearPresetBar.appendChild(saveBtn);
  }

  // 1. Equipped Slots (4 Core + 2 Unlockable: Auxiliary Core & Apex Relic)
  equippedSlotsContainer.innerHTML = '';
  const eq = Meta.data.equippedModules || {};
  const allSlots = NeonSystems.ALL_EQUIPMENT_SLOTS || NeonSystems.MODULE_SLOTS;
  const unlockHints = {
    auxiliary: 'LOCKED — Capture the Southern Equipment Forge (~22.5k South) to permanently unlock a 5th Core slot.',
    relic: 'LOCKED — Capture the North-East Equipment Forge (~24.2k NE) or Breach a Mythic Vault to unlock Apex Relics.'
  };

  for (const slot of Object.keys(allSlots)) {
    const mod = eq[slot];
    const unlocked = !(Meta.isSlotUnlocked) || Meta.isSlotUnlocked(slot);
    if (mod) {
      equippedSlotsContainer.appendChild(buildModuleCardElement(mod, true, slot));
    } else if (!unlocked) {
      const locked = document.createElement('div');
      locked.className = 'nc-mod-card nc-slot-card nc-slot-locked';
      locked.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="color:#ffc878;">${allSlots[slot]}</strong>
          <span class="nc-chip">LOCKED SLOT</span>
        </div>
        <div class="nc-slot-lock-msg">${unlockHints[slot] || 'Unlock this slot in the world.'}</div>
      `;
      equippedSlotsContainer.appendChild(locked);
    } else {
      const empty = document.createElement('div');
      empty.className = `nc-mod-card nc-slot-card${slot === 'relic' ? ' nc-slot-relic' : ''}`;
      const emptyDesc = slot === 'auxiliary'
        ? 'Empty Auxiliary Core — use "EQUIP AUX" on any Core module in Archive.'
        : (slot === 'relic'
          ? 'Empty Apex Relic Slot — recover Mythic Relics from Outer World Vaults.'
          : `Empty Core Slot — equip a ${slot} module from archive.`);
      empty.innerHTML = `
        <strong style="color:${slot === 'relic' ? '#ffcc33' : '#88b8d8'};">${allSlots[slot]}</strong>
        <div style="font-size:0.95rem;color:#a8c8e4;line-height:1.4;">${emptyDesc}</div>
      `;
      equippedSlotsContainer.appendChild(empty);
    }
  }

  // 2. Auto-Resonance Shards (auto-merged 3xT1 -> T2, passive Element Bonus & Attenuation)
  if (typeof NeonSystems.autoSynthesizeAllShards === 'function') {
    NeonSystems.autoSynthesizeAllShards(Meta);
  }
  shardInventoryBar.innerHTML = '';
  const shards = Meta.data.frequencyShards || {};
  const autoRes = (typeof NeonSystems.getAutoResonanceBonuses === 'function') ? NeonSystems.getAutoResonanceBonuses(Meta) : { elemBonuses: {}, rawAttenuation: 0, totalUnits: 0 };
  for (const el of NeonSystems.SHARD_ELEMENTS) {
    const pair = shards[el] || [0, 0];
    const bonusPct = Math.round(((autoRes.elemBonuses && autoRes.elemBonuses[el]) || 0) * 100);
    const chipWrap = document.createElement('div');
    chipWrap.className = 'nc-shard-chip';
    chipWrap.style.borderColor = SHARD_COLORS[el] || '#00eeff';

    const label = document.createElement('span');
    label.style.color = SHARD_COLORS[el] || '#ffffff';
    label.textContent = `${el.toUpperCase()} T1:${pair[0]} T2:${pair[1]}${bonusPct > 0 ? ` (+${bonusPct}%)` : ''}`;
    chipWrap.appendChild(label);
    shardInventoryBar.appendChild(chipWrap);
  }

  // Active Auto-Resonance + Socketed Shards Readout
  const shardStats = simulateArsenalStats();
  const activeShardSummary = document.createElement('div');
  if (shardStats && ((autoRes.totalUnits || 0) > 0 || (shardStats.socketedShardCount || 0) > 0)) {
    activeShardSummary.className = 'nc-live-stats-bar';
    activeShardSummary.style.width = '100%';
    const activeParts = [];
    for (const el of NeonSystems.SHARD_ELEMENTS) {
      const bonus = (shardStats.elemBonuses && shardStats.elemBonuses[el]) || 0;
      if (bonus > 0) {
        activeParts.push(`<span class="nc-live-stat-item" style="color:${SHARD_COLORS[el] || '#ffffff'};">${el.toUpperCase()} +${Math.round(bonus * 100)}%</span>`);
      }
    }
    const penPct = Math.round((shardStats.elementalPenetration || 0) * 100);
    activeShardSummary.innerHTML = `<span class="nc-live-stat-item">AUTO-RESONANCE ATTEN <strong>+${autoRes.rawAttenuation || 0}</strong>${penPct > 0 ? ` • PEN <strong>${penPct}%</strong>` : ''}</span>${activeParts.join('')}`;
  } else {
    activeShardSummary.className = 'nc-info-note';
    activeShardSummary.innerHTML = 'Collected Shards automatically fuse (3x T1 → T2) and grant passive Elemental DMG + Attenuation. No manual socketing needed!';
  }
  shardInventoryBar.appendChild(activeShardSummary);

  // 3. Module Inventory (sorted by Power Score descending)
  moduleInventoryContainer.innerHTML = '';
  const inv = [...(Meta.data.moduleInventory || [])].sort((a, b) => (NeonSystems.getModulePowerScore ? NeonSystems.getModulePowerScore(b) - NeonSystems.getModulePowerScore(a) : 0));
  if (inv.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'nc-mod-card';
    empty.innerHTML = '<div style="font-size:0.96rem;color:#9ab8d4;line-height:1.4;">No Modules in Archive yet. Defeat Elites, Citadel Bosses, or visit Sanctum!</div>';
    moduleInventoryContainer.appendChild(empty);
  } else {
    for (const mod of inv) {
      moduleInventoryContainer.appendChild(buildModuleCardElement(mod, false));
    }
  }
}

function renderPhasesTab() {
  if (!phaseCardsContainer || !fractureKeyContainer || !descentPanel) return;

  // 1. World Phases I-IV
  phaseCardsContainer.innerHTML = '';
  const maxPhase = Meta.data.maxUnlockedPhase || 1;
  const selPhase = Meta.data.selectedPhase || 1;
  const singLvl = Meta.data.singularityLevel || 1;
  const maxSing = Meta.data.maxSingularityLevel || 1;

  const lockHints = {
    2: 'Unlock: Defeat The Architect in Phase I.',
    3: 'Unlock: Defeat The Architect in Phase II.',
    4: 'Unlock: Defeat The Architect in Phase III.'
  };

  for (let p = 1; p <= 4; p++) {
    const cfg = NeonSystems.getPhaseConfig(p, p === 4 ? singLvl : 1);
    const unlocked = maxPhase >= p;
    const isSelected = selPhase === p;

    const pConq = (typeof Meta.getConqueredSectorsForPhase === 'function')
      ? Meta.getConqueredSectorsForPhase(p, p === 4 ? singLvl : 1).length
      : 0;
    const card = document.createElement('div');
    card.className = `nc-phase-card${unlocked ? '' : ' locked'}${isSelected ? ' selected' : ''}`;
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong style="color:${unlocked ? '#00eeff' : '#8899aa'};">${cfg.name}</strong>
        <span class="nc-chip">${isSelected ? 'ACTIVE' : (unlocked ? 'READY' : 'LOCKED')}</span>
      </div>
      <div style="font-size:0.95rem;color:#cce6ff;line-height:1.45;">
        Enemy HP x${cfg.hpMult.toFixed(2)} | Dmg x${cfg.dmgMult.toFixed(2)}<br/>
        Attenuation -${cfg.attenuationPenalty} | Rewards x${cfg.rewardMult.toFixed(2)} | Elite Mods: ${cfg.eliteMods} | Citadels: ${pConq}/7
      </div>
      ${!unlocked ? `<div style="font-size:0.92rem;color:#ff8899;">${lockHints[p] || ''}</div>` : ''}
    `;

    if (unlocked) {
      card.addEventListener('click', () => {
        Meta.data.selectedPhase = p;
        Meta.save();
        renderPhasesTab();
        updateHubBadges();
      });

      if (p === 4) {
        const stepper = document.createElement('div');
        stepper.style.display = 'flex';
        stepper.style.alignItems = 'center';
        stepper.style.gap = '8px';

        const minus = document.createElement('button');
        minus.type = 'button';
        minus.textContent = 'SING -';
        minus.disabled = singLvl <= 1;
        minus.addEventListener('click', (ev) => {
          ev.stopPropagation();
          Meta.data.singularityLevel = Math.max(1, (Meta.data.singularityLevel || 1) - 1);
          Meta.data.selectedPhase = 4;
          Meta.save();
          renderPhasesTab();
          updateHubBadges();
        });

        const lvlBadge = document.createElement('span');
        lvlBadge.className = 'nc-chip';
        lvlBadge.textContent = `SING +${singLvl} / +${maxSing}`;

        const plus = document.createElement('button');
        plus.type = 'button';
        plus.textContent = 'SING +';
        plus.disabled = singLvl >= maxSing;
        plus.addEventListener('click', (ev) => {
          ev.stopPropagation();
          Meta.data.singularityLevel = Math.min(maxSing, (Meta.data.singularityLevel || 1) + 1);
          Meta.data.selectedPhase = 4;
          Meta.save();
          renderPhasesTab();
          updateHubBadges();
        });

        stepper.appendChild(minus);
        stepper.appendChild(lvlBadge);
        stepper.appendChild(plus);
        card.appendChild(stepper);
      }
    }
    phaseCardsContainer.appendChild(card);
  }

  // 2. Fracture Keys
  fractureKeyContainer.innerHTML = '';
  const activeKey = Meta.data.activeFractureKey || '';
  const keys = Meta.data.fractureKeys || {};

  const noneBtn = document.createElement('button');
  noneBtn.type = 'button';
  noneBtn.className = 'nc-key-card';
  noneBtn.style.borderColor = activeKey === '' ? '#00eeff' : 'rgba(0,238,255,0.35)';
  noneBtn.innerHTML = `
    <span style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
      <strong style="color:${activeKey === '' ? '#00eeff' : '#d8f8ff'};">STANDARD RUN</strong>
      <span class="nc-chip">${activeKey === '' ? 'ACTIVE' : 'DEFAULT'}</span>
    </span>
    <span style="font-size:0.94rem;color:#b8d9f0;line-height:1.4;">Baseline deployment with no Fracture Key modifiers.</span>
  `;
  noneBtn.addEventListener('click', () => {
    Meta.data.activeFractureKey = '';
    Meta.save();
    renderPhasesTab();
    updateHubBadges();
  });
  fractureKeyContainer.appendChild(noneBtn);

  for (const [kId, def] of Object.entries(NeonSystems.FRACTURE_KEY_DEFS)) {
    const owned = keys[kId] || 0;
    const isSel = activeKey === kId;
    const keyBtn = document.createElement('button');
    keyBtn.type = 'button';
    keyBtn.className = 'nc-key-card';
    keyBtn.disabled = owned <= 0 && !isSel;
    keyBtn.style.borderColor = isSel ? '#ffd700' : 'rgba(0,238,255,0.45)';
    keyBtn.style.color = isSel ? '#ffd700' : '#d8f8ff';
    keyBtn.innerHTML = `
      <span style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <strong>${def.name}</strong>
        <span class="nc-chip">x${owned}${isSel ? ' • ACTIVE' : ''}</span>
      </span>
      <span style="font-size:0.94rem;color:#b8d9f0;line-height:1.4;">${def.desc}</span>
    `;
    keyBtn.addEventListener('click', () => {
      if (owned <= 0 && !isSel) return;
      Meta.data.activeFractureKey = isSel ? '' : kId;
      Meta.save();
      renderPhasesTab();
      updateHubBadges();
    });
    fractureKeyContainer.appendChild(keyBtn);
  }

  // 3. Singularity Descent Launcher
  descentPanel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <div>
        <strong style="color:#ff00ff;">ENDLESS CONTAINMENT TOWER</strong>
        <div style="font-size:0.98rem;color:#d6e9ff;line-height:1.45;">Survive escalating waves every 14s inside a 2600px arena. Best Depth: <span style="color:#ffd700;">${Meta.data.bestDescentDepth || 0}</span></div>
      </div>
    </div>
  `;
  const launchBtn = document.createElement('button');
  launchBtn.type = 'button';
  launchBtn.className = 'neon-button small';
  launchBtn.style.marginTop = '10px';
  launchBtn.textContent = 'START SINGULARITY DESCENT';
  launchBtn.addEventListener('click', () => {
    startGame({ mode: 'descent' });
  });
  descentPanel.appendChild(launchBtn);
}

// =========================================================
// v2.0 SANCTUM ECHO ENTITIES HUB (ARCHIVIST / ARTIFICER / BROKER)
// =========================================================

const CODEX_INFO = {
  grunt: { name: 'Vector Drone', role: 'Swarm Striker', drops: 'XP Orbs, Rare Matter' },
  brute: { name: 'Siege Juggernaut', role: 'Heavy Charger', drops: 'XP Orbs, Elite Modules' },
  ranger: { name: 'Arc Marksman', role: 'Ranged Kiter', drops: 'XP Orbs, Shards' },
  rogue: { name: 'Phase Stalker', role: 'Evasive Flanker', drops: 'XP Orbs, Shards' },
  golem: { name: 'Monolith Sentinel', role: 'Armored Colossus', drops: 'High XP, Shards' },
  zergling: { name: 'Swarm Fragment', role: 'Fast Skitterer', drops: 'XP Orbs' },
  shieldbearer: { name: 'Aegis Vanguard', role: 'Directional Shield', drops: 'XP Orbs, Modules' },
  medic: { name: 'Repair Conduit', role: 'Allied Healer', drops: 'XP Orbs, Shards' },
  commander: { name: 'Tactical Overlord', role: 'Aura Buffer', drops: 'High XP, Modules' },
  hive: { name: 'Brood Nexus', role: 'Swarm Spawner', drops: 'High XP, Shards' },
  artillery: { name: 'Lobber Mortar', role: 'Acid Siege', drops: 'XP Orbs, Shards' },
  kamikaze: { name: 'Thermal Detonator', role: 'Volatile Rusher', drops: 'XP Orbs' },
  wraith: { name: 'Abyssal Wraith', role: 'Chasm Teleporter', drops: 'XP Orbs, Shards' },
  sentinel: { name: 'Orbital Warden', role: 'Spinning Satellites', drops: 'XP Orbs, Modules' },
  slime: { name: 'Mitosis Core', role: 'Splitting Gel', drops: 'XP Orbs' },
  minislime: { name: 'Gelatinous Shard', role: 'Split Offspring', drops: 'XP Orbs' },
  architect: { name: 'The Architect', role: 'Multi-Phase World Boss', drops: 'Architect Signatures, T2 Shards, Volatile Keys' }
};

function openSanctumHub(tabId = 'hubTabArchivist') {
  const fromGame = (currentState === STATE.PLAYING || currentState === STATE.PAUSED);
  openCommandHub('sanctum', fromGame ? 'game' : null);
  if (tabId && tabId !== 'hubTabArchivist') {
    switchSanctumTab(tabId);
  }
}

function _onContractClaimedFeedback(res, matterGain, attrGain, count = 1) {
  if (!res || !res.ok) return;
  const availAttrs = typeof Meta !== 'undefined' && typeof Meta.getAvailableAttributePoints === 'function'
    ? Meta.getAvailableAttributePoints()
    : 0;
  if (arsUnspentAttr) arsUnspentAttr.textContent = availAttrs;
  if (unifiedHubActive) renderAttributesTab();
  if (game && typeof game.updatePlayerStats === 'function') game.updatePlayerStats();
  if (typeof NeonAudio !== 'undefined' && NeonAudio && typeof NeonAudio.playRelicOrShrine === 'function') {
    NeonAudio.playRelicOrShrine();
  }
  const mVal = Math.max(0, Math.floor(Number(matterGain) || 0));
  const aVal = Math.max(0, Math.floor(Number(attrGain) || 0));
  const nCnt = Math.max(1, Math.floor(Number(count) || 1));
  showNeonNotice(
    `+${mVal} Void Matter, +${aVal} Attr Pt${aVal === 1 ? '' : 's'} (Unspent Attr Pts: ${availAttrs}). Spend in CORE ARSENAL -> ATTRIBUTES.`,
    { title: nCnt > 1 ? `${nCnt} CONTRACTS CLAIMED` : 'CONTRACT REWARD CLAIMED', tone: 'success' }
  );
}

function closeSanctumHub() {
  closeCommandHub();
}

function switchSanctumTab(tabId) {
  activeHubTab = tabId;
  const pairs = [
    [tabBtnArchivist, hubTabArchivist, 'hubTabArchivist'],
    [tabBtnArtificer, hubTabArtificer, 'hubTabArtificer'],
    [tabBtnBroker, hubTabBroker, 'hubTabBroker']
  ];
  for (const [btn, panel, id] of pairs) {
    const isMatch = id === tabId;
    if (btn && btn.classList) {
      if (isMatch) btn.classList.add('active');
      else btn.classList.remove('active');
    }
    if (panel && panel.classList) {
      if (isMatch) panel.classList.remove('hidden');
      else panel.classList.add('hidden');
    }
  }
  if (tabId === 'hubTabArtificer') startOverclockLoop();
  else stopOverclockLoop();
  renderSanctumHub();
}

function renderBiomeMasterySection() {
  if (!biomeMasteryContainer || typeof Meta === 'undefined' || !Meta.getBiomeMasterySummary) return;
  const summary = Meta.getBiomeMasterySummary();
  if (biomeMasterySummaryBar) {
    biomeMasterySummaryBar.innerHTML = `Milestones: <strong>${summary.totalMilestones}/${summary.maxMilestones}</strong> • Total Elem Penetration: <strong style="color:#00ffaa;">+${Math.round((summary.elementalPenetration || 0) * 100)}%</strong> (Kills & Bosses boost Element DMG; Outposts & Bosses grant Penetration)`;
  }
  const affMap = (typeof BIOME_ELEMENTAL_AFFINITY !== 'undefined') ? BIOME_ELEMENTAL_AFFINITY : {
    fire: { resist: ['fire', 'toxin'], weak: ['frost'] },
    frost: { resist: ['frost', 'fire'], weak: ['storm', 'earth'] },
    storm: { resist: ['storm'], weak: ['earth', 'toxin'] },
    toxin: { resist: ['toxin', 'frost'], weak: ['fire', 'holy'] },
    blood: { resist: ['blood'], weak: ['holy'] },
    holy: { resist: ['holy'], weak: ['blood'] },
    earth: { resist: ['earth', 'storm'], weak: ['toxin', 'frost'] }
  };
  const biomeNames = {
    fire: 'EMBER RIFT',
    frost: 'CRYO SPIRE',
    storm: 'STORM CONDUIT',
    toxin: 'BLIGHT BASIN',
    blood: 'CRIMSON ALTAR',
    holy: 'ASTRAL CHOIR',
    earth: 'TECTONIC VAULT'
  };
  biomeMasteryContainer.innerHTML = '';
  for (const el of NeonSystems.SHARD_ELEMENTS) {
    const m = summary.byElement[el] || { kills: 0, killTarget: 150, m1: false, m2: false, m3: false, completed: 0 };
    const aff = affMap[el] || { weak: [], resist: [] };
    const card = document.createElement('div');
    card.className = 'nc-mastery-card';
    card.style.borderColor = SHARD_COLORS[el] || '#00eeff';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <strong style="color:${SHARD_COLORS[el] || '#ffffff'};">${biomeNames[el] || el.toUpperCase()}</strong>
        <span class="nc-chip">${m.completed}/3</span>
      </div>
      <div class="nc-affinity-line">
        <span class="nc-aff-weak">WEAK: ${aff.weak.map(x => x.toUpperCase()).join('/')}</span>
        <span class="nc-aff-res">RES: ${aff.resist.map(x => x.toUpperCase()).join('/')}</span>
      </div>
      <div class="nc-mastery-pips">
        <span class="nc-pip${m.m1 ? ' done' : ''}">${m.m1 ? '✓' : '○'} ${Math.min(m.kills, m.killTarget)}/${m.killTarget} Kills (+6% DMG)</span>
        <span class="nc-pip${m.m2 ? ' done' : ''}">${m.m2 ? '✓' : '○'} Outpost (+4% Pen)</span>
        <span class="nc-pip${m.m3 ? ' done' : ''}">${m.m3 ? '✓' : '○'} Boss (+10% DMG/+3% Pen)</span>
      </div>
    `;
    biomeMasteryContainer.appendChild(card);
  }
}

function renderSanctumHub() {
  if (typeof NeonSystems === 'undefined' || !NeonSystems || typeof Meta === 'undefined' || !Meta.data) return;
  syncCrystalExchangeUI();
  if (arsUnspentAttr && typeof Meta.getAvailableAttributePoints === 'function') {
    arsUnspentAttr.textContent = Meta.getAvailableAttributePoints();
  }
  renderArchivistTab();
  renderBiomeMasterySection();
  renderPhasesTab();
  renderArtificerTab();
  renderBrokerTab();
  const contracts = NeonSystems.ensureContracts(Meta);
  const readyCount = contracts.filter(c => c && c.completed).length;
  if (btnClaimAllContracts) {
    btnClaimAllContracts.disabled = readyCount === 0;
    btnClaimAllContracts.textContent = readyCount > 0 ? `CLAIM ALL READY (${readyCount})` : 'NONE READY';
  }
  updateHubBadges();
}

function renderArchivistTab() {
  if (!contractsContainer || !codexContainer) return;
  const contracts = NeonSystems.ensureContracts(Meta);
  contractsContainer.innerHTML = '';

  for (const c of contracts) {
    const pct = Math.min(100, Math.round((c.progress / Math.max(1, c.target)) * 100));
    const card = document.createElement('div');
    card.className = 'nc-contract-card';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <strong style="color:#ffd700;">${c.title}</strong>
        <span class="nc-chip">${c.progress}/${c.target}</span>
      </div>
      <div style="font-size:0.96rem;color:#cde8ff;line-height:1.4;">${c.desc}</div>
      <div style="width:100%;height:7px;background:#071022;border-radius:999px;overflow:hidden;border:1px solid rgba(255,215,0,0.4);">
        <div style="width:${pct}%;height:100%;background:#ffd700;"></div>
      </div>
      <div style="font-size:0.92rem;color:#aaddff;line-height:1.4;">
        Reward: +${c.rewardMatter} Matter, +${c.rewardAttrPoints || 1} Attr Pt, 1 ${String(c.rewardShardElement || 'fire').toUpperCase()} Shard, 1 Key
      </div>
    `;
    const claimBtn = document.createElement('button');
    claimBtn.type = 'button';
    claimBtn.className = 'neon-button small';
    claimBtn.disabled = !c.completed;
    claimBtn.textContent = c.completed ? 'CLAIM REWARD' : 'IN PROGRESS';
    claimBtn.addEventListener('click', () => {
      const res = NeonSystems.claimContract(Meta, c.id);
      if (res && res.ok) {
        _onContractClaimedFeedback(res, res.rewards && res.rewards.matter, res.rewards && res.rewards.bonusAttributePoints, 1);
        renderSanctumHub();
      }
    });
    card.appendChild(claimBtn);
    contractsContainer.appendChild(card);
  }

  // Codex
  codexContainer.innerHTML = '';
  const kills = Meta.data.codexKills || {};
  for (const [eType, info] of Object.entries(CODEX_INFO)) {
    const count = kills[eType] || 0;
    const discovered = count > 0;
    const card = document.createElement('div');
    card.className = `nc-codex-card ${discovered ? 'discovered' : 'locked'}`;
    if (discovered) {
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="color:#00eeff;">${info.name}</strong>
          <span class="nc-chip">Kills: ${count}</span>
        </div>
        <div style="font-size:0.94rem;color:#cde8ff;">${info.role}</div>
        <div style="font-size:0.92rem;color:#ffd700;">Drops: ${info.drops}</div>
      `;
    } else {
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="color:#9eb8d2;">???</strong>
          <span class="nc-chip">Kills: 0</span>
        </div>
        <div style="font-size:0.94rem;color:#9db8d4;">Undiscovered Threat. Encounter in the Void Megalattice.</div>
      `;
    }
    codexContainer.appendChild(card);
  }
}

function startOverclockLoop() {
  stopOverclockLoop();
  if (typeof requestAnimationFrame !== 'function') return;
  const tick = (now) => {
    if (currentState !== STATE.SANCTUM_HUB || activeHubTab !== 'hubTabArtificer') {
      overclockRafId = null;
      return;
    }
    if (!overclockLocked) {
      overclockPos = 50 + Math.sin(now * 0.0038) * 46;
      if (overclockCursor) overclockCursor.style.left = `${overclockPos.toFixed(1)}%`;
    }
    overclockRafId = requestAnimationFrame(tick);
  };
  overclockRafId = requestAnimationFrame(tick);
}

function stopOverclockLoop() {
  if (overclockRafId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(overclockRafId);
  }
  overclockRafId = null;
}

function updateOverclockControlUI() {
  if (hubCurrency && typeof Meta !== 'undefined' && Meta.getCurrency) {
    hubCurrency.textContent = Meta.getCurrency();
  }
  if (!btnOverclockStrike || typeof NeonSystems === 'undefined') return;
  const cost = NeonSystems.getOverclockSyncCost(overclockRetries);
  if (overclockBonusQuality && overclockLocked) {
    btnOverclockStrike.textContent = 'OPTIMAL SYNC LOCKED';
    btnOverclockStrike.disabled = true;
  } else if (overclockLocked) {
    btnOverclockStrike.textContent = `RETRY SYNC (Next: ${cost} M)`;
    btnOverclockStrike.disabled = false;
  } else {
    btnOverclockStrike.textContent = `SYNC RESONANCE (${cost} M)`;
    btnOverclockStrike.disabled = false;
  }
}

function handleOverclockStrike() {
  if (!Meta.isEntityRescued('artificer')) return;
  if (overclockLocked) {
    if (overclockBonusQuality) return;
    overclockLocked = false;
    const nextCost = NeonSystems.getOverclockSyncCost(overclockRetries);
    if (overclockStatus) {
      overclockStatus.textContent = `Track re-armed. Locking costs ${nextCost} Void Matter.`;
      overclockStatus.style.color = '#cde8ff';
    }
    updateOverclockControlUI();
    return;
  }

  const cost = NeonSystems.getOverclockSyncCost(overclockRetries);
  if (!Meta.spendCurrency(cost)) {
    if (overclockStatus) {
      overclockStatus.textContent = `Insufficient Void Matter (Need ${cost} M to sync)!`;
      overclockStatus.style.color = '#ff6688';
    }
    updateOverclockControlUI();
    return;
  }

  overclockRetries += 1;
  overclockLocked = true;
  const nextCost = NeonSystems.getOverclockSyncCost(overclockRetries);
  if (Math.abs(overclockPos - 50) <= 13) {
    overclockBonusQuality = true;
    if (overclockStatus) {
      overclockStatus.textContent = `OPTIMAL SYNC! (-${cost} M) Next craft empowered!`;
      overclockStatus.style.color = '#00ffaa';
    }
  } else {
    overclockBonusQuality = false;
    if (overclockStatus) {
      overclockStatus.textContent = `STANDARD SYNC (-${cost} M). Retry lock costs ${nextCost} M.`;
      overclockStatus.style.color = '#ffaa66';
    }
  }
  updateOverclockControlUI();
}

function getAllPlayerModules() {
  const out = [];
  const eq = Meta.data.equippedModules || {};
  const allSlots = (typeof NeonSystems !== 'undefined' && NeonSystems.ALL_EQUIPMENT_SLOTS) || NeonSystems.MODULE_SLOTS;
  for (const s of Object.keys(allSlots)) {
    if (eq[s]) out.push({ mod: eq[s], equipped: true, slotKey: s });
  }
  for (const m of (Meta.data.moduleInventory || [])) {
    if (m) out.push({ mod: m, equipped: false, slotKey: m.slot });
  }
  return out;
}

function renderArtificerTab() {
  if (!artificerModuleSelect || !artificerActions || !artificerStatusBanner) return;
  const unlocked = Meta.isEntityRescued('artificer');
  if (!unlocked) {
    artificerStatusBanner.textContent = 'LOCKED: Rescue The Artificer in Ring 1 NE Prison Chamber to unlock!';
    artificerModuleSelect.innerHTML = '';
    artificerActions.innerHTML = '';
    if (overclockMinigameBox) overclockMinigameBox.style.display = 'none';
    return;
  }

  if (overclockMinigameBox) overclockMinigameBox.style.display = '';
  updateOverclockControlUI();
  if (!artificerStatusBanner.textContent || artificerStatusBanner.textContent.startsWith('LOCKED')) {
    artificerStatusBanner.textContent = 'Select a module to Recalibrate, Amplify, or Overdrive.';
  }
  const allMods = getAllPlayerModules();
  if (!selectedArtificerModUid || !allMods.some(item => item.mod.uid === selectedArtificerModUid)) {
    selectedArtificerModUid = allMods.length > 0 ? allMods[0].mod.uid : null;
  }

  artificerModuleSelect.innerHTML = '';
  if (allMods.length === 0) {
    artificerModuleSelect.innerHTML = '<div class="nc-mod-card"><div style="font-size:0.96rem;color:#9ab8d4;">No Modules owned yet.</div></div>';
    artificerActions.innerHTML = '';
    return;
  }

  for (const { mod, equipped } of allMods) {
    const qDef = NeonSystems.MODULE_QUALITIES[mod.quality] || NeonSystems.MODULE_QUALITIES.standard;
    const isSel = mod.uid === selectedArtificerModUid;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `nc-mod-card nc-q-${mod.quality}${isSel ? ' selected' : ''}`;
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%;">
        <strong style="color:${qDef.color};">${mod.name}${mod.overdriven ? ' [OD]' : ''}</strong>
        <span class="nc-chip">T${mod.itemTier} ${equipped ? 'EQUIPPED' : 'ARCHIVE'}</span>
      </div>
      <div style="font-size:0.94rem;color:#cde8ff;line-height:1.4;">${(mod.properties || []).map(p => NeonSystems.formatModuleProperty(p)).join(' • ')}</div>
    `;
    card.addEventListener('click', () => {
      selectedArtificerModUid = mod.uid;
      renderSanctumHub();
    });
    artificerModuleSelect.appendChild(card);
  }

  const chosen = allMods.find(item => item.mod.uid === selectedArtificerModUid)?.mod;
  artificerActions.innerHTML = '';
  if (!chosen) return;

  const tier = Math.max(1, Math.min(4, chosen.itemTier || 1));
  const recCost = 35 * tier;
  const ampCost = 60 * tier;
  const odCost = 90 * tier;

  const btnRec = document.createElement('button');
  btnRec.type = 'button';
  btnRec.className = 'neon-button small';
  btnRec.textContent = `RECALIBRATE (${recCost} M)`;
  btnRec.addEventListener('click', () => {
    const res = NeonSystems.recalibrateModule(Meta, chosen.uid, overclockBonusQuality);
    if (res.ok) {
      overclockBonusQuality = false;
      overclockLocked = false;
      overclockRetries = 0;
      artificerStatusBanner.textContent = `Recalibrated ${res.module.name}!`;
    } else {
      artificerStatusBanner.textContent = `Recalibrate failed: ${res.reason}`;
    }
    if (overclockStatus) overclockStatus.textContent = 'Await harmonic alignment.';
    renderSanctumHub();
  });

  const btnAmp = document.createElement('button');
  btnAmp.type = 'button';
  btnAmp.className = 'neon-button small';
  btnAmp.disabled = chosen.quality !== 'standard' && chosen.quality !== 'refined';
  btnAmp.textContent = `AMPLIFY (${ampCost} M + 1 Shard)`;
  btnAmp.addEventListener('click', () => {
    const res = NeonSystems.amplifyModule(Meta, chosen.uid);
    if (res.ok) {
      artificerStatusBanner.textContent = `Amplified to ${res.module.quality.toUpperCase()} (${res.shardUsed.element.toUpperCase()} Shard consumed)!`;
    } else {
      artificerStatusBanner.textContent = `Amplify failed: ${res.reason}`;
    }
    renderSanctumHub();
  });

  const btnOd = document.createElement('button');
  btnOd.type = 'button';
  btnOd.className = 'neon-button small';
  btnOd.disabled = Boolean(chosen.overdriven);
  btnOd.textContent = chosen.overdriven ? 'OVERDRIVEN' : `OVERDRIVE (${odCost} M)`;
  btnOd.addEventListener('click', () => {
    const res = NeonSystems.overdriveModule(Meta, chosen.uid, overclockBonusQuality);
    if (res.ok) {
      overclockBonusQuality = false;
      overclockLocked = false;
      overclockRetries = 0;
      artificerStatusBanner.textContent = `Overdrive Outcome: ${String(res.outcome).toUpperCase()} on ${res.module.name}!`;
    } else {
      artificerStatusBanner.textContent = `Overdrive failed: ${res.reason}`;
    }
    if (overclockStatus) overclockStatus.textContent = 'Await harmonic alignment.';
    renderSanctumHub();
  });

  artificerActions.appendChild(btnRec);
  artificerActions.appendChild(btnAmp);
  artificerActions.appendChild(btnOd);
}

function renderBrokerTab() {
  if (!brokerStatusBanner) return;
  syncCrystalExchangeUI();
  const unlocked = Meta.isEntityRescued('broker');
  const stake = (typeof NeonSystems !== 'undefined' && NeonSystems.SIGNAL_MATRIX_STAKE_CRYSTALS)
    ? NeonSystems.SIGNAL_MATRIX_STAKE_CRYSTALS
    : (matrixState.stake || 2);
  matrixState.stake = stake;

  if (!unlocked) {
    brokerStatusBanner.textContent = 'LOCKED: Rescue The Broker in Ring 2 Prison Chamber (or synthesize Crystals in Base Augmentations)!';
    if (btnBrokerCapsule) btnBrokerCapsule.disabled = true;
    if (btnMatrixStart) btnMatrixStart.disabled = true;
    if (btnMatrixCashout) btnMatrixCashout.disabled = true;
    if (btnBrokerCrystal1) btnBrokerCrystal1.disabled = true;
    if (btnBrokerCrystal5) btnBrokerCrystal5.disabled = true;
    return;
  }

  const capCost = (typeof NeonSystems !== 'undefined' && typeof NeonSystems.getBrokerCapsuleCost === 'function')
    ? NeonSystems.getBrokerCapsuleCost(Meta)
    : 55;
  const capCostFmt = _formatCompactMatter(capCost);
  brokerStatusBanner.textContent = `Acquire Mystery Capsules (${capCostFmt} M, escalating cost), Synthesize Crystals (escalating cost), or wager ${stake} ◆ in the 3x3 Signal Matrix.`;
  if (btnBrokerCapsule) {
    btnBrokerCapsule.disabled = Meta.getCurrency() < capCost;
    btnBrokerCapsule.textContent = `OPEN MYSTERY CAPSULE (${capCostFmt} M)`;
  }
  if (btnMatrixStart) {
    btnMatrixStart.disabled = matrixState.active || Meta.getPremium() < stake;
    btnMatrixStart.textContent = `START MATRIX (${stake} ◆)`;
  }
  const hasSafePicks = Boolean(matrixState.active && matrixState.pot && matrixState.pot.safePicks > 0);
  if (btnMatrixCashout) {
    btnMatrixCashout.disabled = !hasSafePicks;
    btnMatrixCashout.textContent = hasSafePicks ? 'EXTRACT POT' : 'EXTRACT PAYOUT';
  }
  if (!matrixState.active && signalMatrixStatus && signalMatrixStatus.textContent && signalMatrixStatus.textContent.includes('Void Matter')) {
    signalMatrixStatus.textContent = `Stake ${stake} Crystals to uncover hidden Crystals, Matter, Shards, Gear — or hit a Dud / Spike Mine.`;
  }
}

function handleBuyBrokerCapsule() {
  if (!Meta.isEntityRescued('broker')) return;
  const res = NeonSystems.buyBrokerCapsule(Meta);
  if (!res.ok) {
    if (brokerResultBox) brokerResultBox.textContent = `Insufficient Matter (Need ${res.cost}).`;
    return;
  }
  if (brokerResultBox) {
    const propsText = (res.mod.properties || []).map(p => NeonSystems.formatModuleProperty(p)).join(', ');
    const nextFmt = _formatCompactMatter(res.nextCost || res.cost);
    brokerResultBox.innerHTML = `
      <strong style="color:${res.jackpot ? '#ff6622' : '#00eeff'};">${res.jackpot ? 'JACKPOT SIGNATURE! ' : ''}${res.mod.name}</strong>
      <div style="font-size:0.96rem;color:#d6efff;line-height:1.4;">T${res.mod.itemTier} ${res.mod.quality.toUpperCase()} — ${propsText} (Next Capsule: ${nextFmt} M)</div>
    `;
  }
  renderSanctumHub();
}

function _getSignalMatrixCells() {
  if (typeof document === 'undefined' || !document.querySelectorAll) return [];
  return Array.from(document.querySelectorAll('#signalMatrixGrid .nc-matrix-cell'));
}

function _revealRemainingMatrixCells(cells) {
  for (const cell of cells) {
    const cIdx = Number(cell.getAttribute ? cell.getAttribute('data-idx') : -1);
    const tile = Number.isInteger(cIdx) && matrixState.board ? matrixState.board[cIdx] : null;
    if (tile && !matrixState.revealed.has(cIdx)) {
      if (tile.isMine) {
        cell.classList.add('hazard');
        cell.textContent = '✕';
      } else {
        cell.classList.add('revealed');
        cell.textContent = tile.shortLabel || '∅';
      }
    }
    cell.disabled = true;
  }
}

function startSignalMatrix() {
  if (!Meta.isEntityRescued('broker') || matrixState.active) return;
  if (typeof NeonSystems === 'undefined' || typeof NeonSystems.createSignalMatrixBoard !== 'function') return;
  const stake = NeonSystems.SIGNAL_MATRIX_STAKE_CRYSTALS || 2;
  matrixState.stake = stake;
  if (!Meta.spendPremium(stake)) {
    const msg = `Need ${stake} Crystals to initialize Signal Matrix.`;
    if (signalMatrixStatus) signalMatrixStatus.textContent = msg;
    showNeonNotice(msg, { title: 'INSUFFICIENT CRYSTALS', tone: 'warn' });
    return;
  }
  const boardRes = NeonSystems.createSignalMatrixBoard(Math.random, {
    phase: (Meta.data && (Meta.data.maxUnlockedPhase || Meta.data.selectedPhase)) || 1,
    globalLevel: typeof Meta.getGlobalLevel === 'function' ? Meta.getGlobalLevel() : 1
  });
  matrixState.active = true;
  matrixState.board = boardRes.tiles || [];
  matrixState.revealed.clear();
  matrixState.pot = NeonSystems.createEmptySignalMatrixPot();

  for (const cell of _getSignalMatrixCells()) {
    cell.classList.remove('safe', 'revealed', 'hazard');
    cell.disabled = false;
    cell.textContent = '?';
  }
  if (signalMatrixStatus) {
    signalMatrixStatus.textContent = `Matrix Active (Stake: ${stake} ◆) — Pick ? tiles, avoid 2 Spike Mines!`;
  }
  syncCrystalExchangeUI();
  renderSanctumHub();
}

function handleSignalMatrixCell(idx) {
  if (!matrixState.active || matrixState.revealed.has(idx) || !matrixState.board || !matrixState.board[idx]) return;
  const cells = _getSignalMatrixCells();
  const targetCell = cells.find(c => Number(c.getAttribute('data-idx')) === idx);
  const tile = matrixState.board[idx];

  if (tile.isMine) {
    matrixState.active = false;
    matrixState.revealed.add(idx);
    if (targetCell) {
      targetCell.classList.add('hazard');
      targetCell.textContent = '✕';
    }
    _revealRemainingMatrixCells(cells);
    if (signalMatrixStatus) {
      signalMatrixStatus.textContent = 'SPIKE MINE DETONATED! Stake & unextracted pot lost.';
    }
    showNeonNotice(`Spike Mine detonated! Your ${matrixState.stake}-Crystal stake and unextracted pot were lost.`, {
      title: 'SIGNAL MATRIX BUST',
      tone: 'danger'
    });
    syncCrystalExchangeUI();
    renderSanctumHub();
    return;
  }

  matrixState.revealed.add(idx);
  NeonSystems.applySignalMatrixTileToPot(matrixState.pot, tile);
  if (targetCell) {
    targetCell.classList.add(tile.isDud ? 'revealed' : 'safe');
    targetCell.textContent = tile.shortLabel || '✦';
    targetCell.disabled = true;
  }

  if (matrixState.pot.safePicks >= 7) {
    matrixState.pot.crystals = (matrixState.pot.crystals || 0) + 1;
    cashoutSignalMatrix(true);
    return;
  }

  const potText = NeonSystems.formatSignalMatrixPot(matrixState.pot);
  if (signalMatrixStatus) {
    const lead = tile.isDud ? 'Signal Dud (Niete)!' : `Found ${tile.label}!`;
    signalMatrixStatus.textContent = `${lead} Pot (${matrixState.pot.safePicks}/7): ${potText}`;
  }
  renderSanctumHub();
}

function cashoutSignalMatrix(fullClear = false) {
  if (!matrixState.active || !matrixState.pot || matrixState.pot.safePicks <= 0) return;
  matrixState.active = false;
  const claim = NeonSystems.claimSignalMatrixPot(Meta, matrixState.pot);
  _revealRemainingMatrixCells(_getSignalMatrixCells());
  if (typeof NeonAudio !== 'undefined' && typeof NeonAudio.playRelicOrShrine === 'function') {
    NeonAudio.playRelicOrShrine();
  }
  const summary = claim && claim.summaryText ? claim.summaryText : NeonSystems.formatSignalMatrixPot(matrixState.pot);
  if (signalMatrixStatus) {
    signalMatrixStatus.textContent = `${fullClear ? 'FULL CLEAR (+1 ◆ BONUS)! ' : ''}EXTRACTED: ${summary}`;
  }
  showNeonNotice(summary, {
    title: fullClear ? 'MATRIX JACKPOT CLEAR' : 'MATRIX PAYOUT EXTRACTED',
    tone: 'success'
  });
  syncCrystalExchangeUI();
  renderSanctumHub();
}

// =========================================================
// v2.0 NEURAL LOCKPICK (#vaultHackWidget)
// =========================================================

function hideVaultHackWidget() {
  if (vaultHackHideTimer) {
    clearTimeout(vaultHackHideTimer);
    vaultHackHideTimer = null;
  }
  activeVaultHack = null;
  if (vaultHackWidget && vaultHackWidget.classList) {
    vaultHackWidget.classList.add('hidden');
  }
}

function startVaultHack(vault) {
  if (!vaultHackWidget || !vault) return;
  if (vaultHackHideTimer) {
    clearTimeout(vaultHackHideTimer);
    vaultHackHideTimer = null;
  }
  const seq = [0, 1, 2];
  for (let i = seq.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = seq[i];
    seq[i] = seq[j];
    seq[j] = tmp;
  }
  activeVaultHack = { vaultId: vault.id, sequence: seq, step: 0, done: false };
  if (vaultHackTitle) vaultHackTitle.textContent = `NEURAL LOCKPICK // ${String(vault.perkName || 'VAULT').toUpperCase()}`;
  vaultHackWidget.classList.remove('hidden');
  updateVaultHackUI();
}

function updateVaultHackUI() {
  if (!activeVaultHack || typeof document === 'undefined' || !document.querySelectorAll) return;
  const targetNodeIdx = activeVaultHack.sequence[activeVaultHack.step];
  const nodes = document.querySelectorAll('#vaultHackNodes .nc-hack-node');
  nodes.forEach((node) => {
    const idx = Number(node.getAttribute ? node.getAttribute('data-idx') : -1);
    node.classList.remove('active', 'target', 'solved', 'error');
    const solvedBefore = activeVaultHack.sequence.slice(0, activeVaultHack.step).includes(idx);
    if (solvedBefore) {
      node.classList.add('solved');
    } else if (!activeVaultHack.done && idx === targetNodeIdx) {
      node.classList.add('active', 'target');
    }
  });
  if (!activeVaultHack.done && vaultHackStatus) {
    vaultHackStatus.textContent = `Tap illuminated node ${targetNodeIdx + 1} (${activeVaultHack.step + 1}/3)`;
  }
}

function handleVaultHackNodeClick(idx) {
  if (!activeVaultHack || activeVaultHack.done) return;
  const expected = activeVaultHack.sequence[activeVaultHack.step];
  if (idx === expected) {
    activeVaultHack.step += 1;
    if (activeVaultHack.step >= activeVaultHack.sequence.length) {
      activeVaultHack.done = true;
      updateVaultHackUI();
      if (vaultHackStatus) vaultHackStatus.textContent = 'BREACH COMPLETE! 2X VAULT + 1 KEY';
      if (game && typeof game.completeVaultHack === 'function') {
        game.completeVaultHack(activeVaultHack.vaultId, true);
      }
      vaultHackHideTimer = setTimeout(() => hideVaultHackWidget(), 1200);
    } else {
      updateVaultHackUI();
    }
  } else {
    activeVaultHack.done = true;
    if (typeof document !== 'undefined' && document.querySelectorAll) {
      document.querySelectorAll('#vaultHackNodes .nc-hack-node').forEach((n) => {
        if (Number(n.getAttribute ? n.getAttribute('data-idx') : -1) === idx) n.classList.add('error');
      });
    }
    if (vaultHackStatus) vaultHackStatus.textContent = 'SIGNAL DESYNC! Breach aborted.';
    if (game && typeof game.completeVaultHack === 'function') {
      game.completeVaultHack(activeVaultHack.vaultId, false);
    }
    vaultHackHideTimer = setTimeout(() => hideVaultHackWidget(), 900);
  }
}

// Start
init();
