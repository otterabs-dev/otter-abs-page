// src/input.js
// Handles Mobile Touch Drag-to-move, ARPG Click-to-Waypoint Mouse navigation, and Desktop Keyboard (WASD/Arrows)

const Input = {
  moveVector: { x: 0, y: 0 },
  keys: {},
  paused: false,
  isDragging: false,
  activeTouchId: null,
  startPos: { x: 0, y: 0 },
  maxDragRadius: 46, // Fixed touchdown anchor radius
  deadzone: 4,
  joystickBase: null,
  joystickStick: null,
  waypoint: null,
  waypointArrivalRadius: 10,
  _canvas: null,
  _lastTouchTime: 0,

  init(canvas) {
    this._canvas = canvas;
    this.joystickBase = document.getElementById('joystickBase');
    this.joystickStick = document.getElementById('joystickStick');
    
    // Touch Events (single-finger tracked, fixed touchdown anchor)
    canvas.addEventListener('touchstart', (e) => {
      if (this.paused) return;
      e.preventDefault();
      this._lastTouchTime = Date.now();
      this.waypoint = null;
      if (this.isDragging && this.activeTouchId !== null) return;
      const touch = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
      if (!touch) return;
      this.isDragging = true;
      this.activeTouchId = touch.identifier;
      this.startPos = { x: touch.clientX, y: touch.clientY };
      if (this.joystickBase && this.joystickBase.classList) {
          this.joystickBase.classList.remove('hidden');
          this.joystickBase.style.left = touch.clientX + 'px';
          this.joystickBase.style.top = touch.clientY + 'px';
          if (this.joystickStick) {
            this.joystickStick.style.transform = `translate(-50%, -50%) translate(0px, 0px)`;
          }
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      if (this.paused) return;
      e.preventDefault();
      this._lastTouchTime = Date.now();
      if (!this.isDragging) return;
      let touch = null;
      if (e.touches) {
        for (let i = 0; i < e.touches.length; i++) {
          if (e.touches[i].identifier === this.activeTouchId) {
            touch = e.touches[i];
            break;
          }
        }
        if (!touch && e.touches.length > 0) touch = e.touches[0];
      }
      if (!touch) return;
      this.calculateVector(touch.clientX, touch.clientY);
    }, { passive: false });

    const endDrag = () => {
      this.isDragging = false;
      this.activeTouchId = null;
      if (this.joystickBase && this.joystickBase.classList) {
          this.joystickBase.classList.add('hidden');
      }
      this.updateKeyboardVector();
    };

    canvas.addEventListener('touchend', (e) => {
      if (this.paused) return;
      e.preventDefault();
      this._lastTouchTime = Date.now();
      if (this.activeTouchId !== null && e.changedTouches) {
        let endedActive = false;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === this.activeTouchId) {
            endedActive = true;
            break;
          }
        }
        if (!endedActive && e.touches && e.touches.length > 0) return;
      }
      endDrag();
    }, { passive: false });

    canvas.addEventListener('touchcancel', () => {
      this._lastTouchTime = Date.now();
      this.reset();
    });

    // Mouse Events (ARPG click-to-waypoint navigation)
    canvas.addEventListener('mousedown', (e) => {
      if (this.paused) return;
      if (Date.now() - (this._lastTouchTime || 0) < 650) return;
      if (e && typeof e.button === 'number' && e.button !== 0) return;

      const rect = typeof canvas.getBoundingClientRect === 'function'
        ? canvas.getBoundingClientRect()
        : { left: 0, top: 0, width: canvas.width || 1, height: canvas.height || 1 };
      const cx = ((e.clientX - rect.left) / (rect.width || 1)) * (canvas.width || 1);
      const cy = ((e.clientY - rect.top) / (rect.height || 1)) * (canvas.height || 1);

      const g = (typeof game !== 'undefined' && game) ? game : (typeof globalThis !== 'undefined' ? globalThis.game : null);
      if (g && g._radarRect) {
        const rr = g._radarRect;
        if (cx >= rr.x - 8 && cx <= rr.x + rr.size + 8 && cy >= rr.y - 8 && cy <= rr.y + rr.size + 20) {
          return;
        }
      }

      const worldPt = (g && typeof g.screenToWorld === 'function')
        ? g.screenToWorld(cx, cy)
        : { x: cx, y: cy };
      let wx = worldPt.x;
      let wy = worldPt.y;
      if (g && typeof g.getActiveArenaBounds === 'function') {
        const ab = g.getActiveArenaBounds();
        const pad = ((g.player && g.player.radius) ? g.player.radius : 15) + 10;
        wx = Math.max(ab.minX + pad, Math.min(ab.maxX - pad, wx));
        wy = Math.max(ab.minY + pad, Math.min(ab.maxY - pad, wy));
      }

      this.setWaypoint(wx, wy, g && g.player ? g.player : null);
      this.updateWaypointVector(g, 1 / 60);
    });

    // Desktop Keyboard (WASD + Arrow Keys)
    const movementCodes = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    window.addEventListener('keydown', (e) => {
      if (movementCodes.has(e.code)) {
        if (this.paused) return;
        if (e.code.startsWith('Arrow') && typeof currentState !== 'undefined' && typeof STATE !== 'undefined' && currentState === STATE.PLAYING) {
          e.preventDefault();
        }
        this.waypoint = null;
        this.keys[e.code] = true;
        this.updateKeyboardVector();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (movementCodes.has(e.code)) {
        this.keys[e.code] = false;
        this.updateKeyboardVector();
      }
    });

    window.addEventListener('blur', () => {
      this.reset();
    });
  },

  reset() {
    this.isDragging = false;
    this.activeTouchId = null;
    this.waypoint = null;
    this.keys = {};
    this.moveVector = { x: 0, y: 0 };
    if (this.joystickBase && this.joystickBase.classList) {
      this.joystickBase.classList.add('hidden');
    }
  },

  hasKeyboardInput() {
    return Boolean(
      this.keys['KeyW'] || this.keys['ArrowUp'] ||
      this.keys['KeyS'] || this.keys['ArrowDown'] ||
      this.keys['KeyA'] || this.keys['ArrowLeft'] ||
      this.keys['KeyD'] || this.keys['ArrowRight']
    );
  },

  setWaypoint(wx, wy, player = null) {
    if (!Number.isFinite(wx) || !Number.isFinite(wy)) return;
    this.waypoint = {
      x: wx,
      y: wy,
      setAt: Date.now() * 0.001,
      lastPlayerX: player && Number.isFinite(player.x) ? player.x : null,
      lastPlayerY: player && Number.isFinite(player.y) ? player.y : null,
      stuckTime: 0
    };
  },

  clearWaypoint() {
    this.waypoint = null;
    if (!this.isDragging) {
      this.updateKeyboardVector();
    }
  },

  updateWaypointVector(activeGame, dt = 1 / 60) {
    if (this.paused || this.isDragging || this.hasKeyboardInput()) {
      if (this.isDragging || this.hasKeyboardInput()) {
        this.waypoint = null;
      }
      return;
    }
    if (!this.waypoint) return;
    const player = activeGame && activeGame.player;
    if (!player || !Number.isFinite(player.x) || !Number.isFinite(player.y)) return;

    const dx = this.waypoint.x - player.x;
    const dy = this.waypoint.y - player.y;
    const dist = Math.hypot(dx, dy);
    const estSpeed = Math.max(120, (activeGame && activeGame._lastMoveSpeed) || 165);
    const stepDt = Math.max(0.008, Number.isFinite(dt) ? dt : (1 / 60));
    const arriveR = Math.max(this.waypointArrivalRadius || 10, Math.min(24, estSpeed * stepDt * 1.15));

    if (dist <= arriveR) {
      this.waypoint = null;
      this.moveVector = { x: 0, y: 0 };
      return;
    }

    if (this.waypoint.lastPlayerX !== null && this.waypoint.lastPlayerY !== null) {
      const moved = Math.hypot(player.x - this.waypoint.lastPlayerX, player.y - this.waypoint.lastPlayerY);
      if (moved < Math.max(0.6, estSpeed * stepDt * 0.12)) {
        this.waypoint.stuckTime += stepDt;
      } else {
        this.waypoint.stuckTime = 0;
      }
    }
    this.waypoint.lastPlayerX = player.x;
    this.waypoint.lastPlayerY = player.y;

    if (this.waypoint.stuckTime >= 0.28) {
      this.waypoint = null;
      this.moveVector = { x: 0, y: 0 };
      return;
    }

    this.moveVector = { x: dx / dist, y: dy / dist };
  },

  updateKeyboardVector() {
    if (this.isDragging) return;
    let dx = 0;
    let dy = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) dy -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) dy += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;

    if (dx !== 0 || dy !== 0) {
      this.waypoint = null;
    } else if (this.waypoint) {
      return;
    }

    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
      dx /= dist;
      dy /= dist;
    }
    this.moveVector = { x: dx, y: dy };
  },

  calculateVector(currentX, currentY) {
    let dx = currentX - this.startPos.x;
    let dy = currentY - this.startPos.y;
    const dist = Math.hypot(dx, dy);

    if (dist <= this.deadzone) {
      this.moveVector = { x: 0, y: 0 };
      if (this.joystickStick) {
        this.joystickStick.style.transform = `translate(-50%, -50%) translate(0px, 0px)`;
      }
      return;
    }

    // Fixed Touchdown Anchor: ring stays locked where the finger initially touched down
    if (dist > this.maxDragRadius) {
      const ux = dx / dist;
      const uy = dy / dist;
      dx = ux * this.maxDragRadius;
      dy = uy * this.maxDragRadius;
    }

    const clampedDist = Math.min(dist, this.maxDragRadius);
    const norm = Math.max(0, Math.min(1, (clampedDist - this.deadzone) / Math.max(1, this.maxDragRadius - this.deadzone)));
    const shaped = Math.pow(norm, 0.72);
    const inv = clampedDist > 0 ? 1 / clampedDist : 0;
    this.moveVector.x = (dx * inv) * shaped;
    this.moveVector.y = (dy * inv) * shaped;

    if (this.joystickStick) {
      this.joystickStick.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px)`;
    }
  }
};
