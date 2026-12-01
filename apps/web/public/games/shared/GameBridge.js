/**
 * GameBridge.js — Universal Bidirectional Communication Bridge & Replay Controller
 * Facilitates flawless host-iframe synchronization, iOS toast overlays,
 * and the 4-step GamePigeon asynchronous turn replay sequence.
 */

import SoundFX from './SoundFX.js?v=10';

let toastTimeout = null;

function ensureToastContainer() {
  if (typeof document === 'undefined') return null;

  if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
    document.documentElement.classList.add('is-embedded');
  }

  let container = document.getElementById('gp-bridge-toast-container');
  if (!container) {
    const style = document.createElement('style');
    style.id = 'gp-bridge-toast-styles';
    style.textContent = `
      #gp-bridge-toast-container {
        position: fixed;
        top: 14px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 999999;
        pointer-events: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        width: max-content;
        max-width: 90vw;
      }
      .gp-toast-pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background: #141417;
        -webkit-backdrop-filter: blur(12px);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: #f4f4f5;
        padding: 6px 14px;
        border-radius: 8px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif;
        font-size: 12px;
        font-weight: 500;
        letter-spacing: -0.01em;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
        opacity: 0;
        transform: translateY(-4px);
        transition: opacity 0.15s ease-out, transform 0.15s ease-out;
      }
      .gp-toast-pill.gp-toast-visible {
        opacity: 1;
        transform: translateY(0);
      }
      .gp-toast-icon {
        font-size: 13px;
        display: inline-flex;
        align-items: center;
      }
    `;
    document.head.appendChild(style);

    container = document.createElement('div');
    container.id = 'gp-bridge-toast-container';
    document.body.appendChild(container);
  }
  return container;
}

export const GameBridge = {
  isLocked: true,
  passAndPlay: false,
  lastReplayedTurn: -1,
  _isCommitting: false,
  _isManualReplaying: false,
  _readyRetryInterval: null,
  _lastMatchId: null,
  _initDone: false,
  state: {
    matchId: '',
    myUserId: '',
    realUserId: '',
    players: [],
    playerProfiles: [],
    turnUserId: '',
    turnNumber: 0,
    status: 'active',
    winnerId: null,
    previousState: null,
    lastMove: null,
    currentState: null,
    isSolo: false,
    isBotMatch: false,
    botDifficulty: 'rookie',
  },
  get currentState() { return this.state.currentState; },
  set currentState(val) { this.state.currentState = val; },
  get previousState() { return this.state.previousState; },
  set previousState(val) { this.state.previousState = val; },
  get lastMove() { return this.state.lastMove; },
  set lastMove(val) { this.state.lastMove = val; },
  get turnNumber() { return this.state.turnNumber; },
  set turnNumber(val) { this.state.turnNumber = val; },
  get turnUserId() { return this.state.turnUserId; },
  set turnUserId(val) { this.state.turnUserId = val; },
  get status() { return this.state.status; },
  set status(val) { this.state.status = val; },
  get winnerId() { return this.state.winnerId; },
  set winnerId(val) { this.state.winnerId = val; },
  get myUserId() { return this.state.myUserId; },
  set myUserId(val) { this.state.myUserId = val; },

  _isBotMatch() {
    return Boolean(
      this.state.isBotMatch ||
        this.state.currentState?.vsBot ||
        this.state.currentState?.matchMode === 'bot'
    );
  },

  _isSoloMatch() {
    if (this._isBotMatch()) return false;
    return Boolean(
      this.state.isSolo ||
        (Array.isArray(this.state.players) &&
          (this.state.players[0] === this.state.players[1] ||
            this.state.players[1] === 'solo_player_2'))
    );
  },
  callbacks: {
    onInit: null,
    onRenderState: null,
    onAnimateMove: null,
    onUnlockControls: null,
    onSpectateMode: null,
    onBotTurn: null,
  },

  /**
   * Initializes the GameBridge with game-specific callbacks.
   */
  init(callbacks = {}) {
    this.callbacks = { ...this.callbacks, ...callbacks };
    ensureToastContainer();

    // Listen for host postMessage events
    window.addEventListener('message', this._handleParentMessage.bind(this));

    // Standalone fallback vs iframe host communication
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'GAME_READY' }, '*');
      if (this._readyRetryInterval) {
        clearInterval(this._readyRetryInterval);
      }
      const startTime = Date.now();
      this._readyRetryInterval = setInterval(() => {
        if (this.state.matchId || Date.now() - startTime > 15000) {
          clearInterval(this._readyRetryInterval);
          this._readyRetryInterval = null;
        } else {
          window.parent.postMessage({ type: 'GAME_READY' }, '*');
        }
      }, 250);
    } else {
      // Standalone fallback: only if running directly in a browser tab without iframe host
      setTimeout(() => {
        if (!this.state.matchId) {
          const urlParams = new URLSearchParams(window.location.search);
          const demoUserId = urlParams.get('userId') || 'local_player_1';
          const demoOpponentId = urlParams.get('opponentId') || 'solo_player_2';
          const isSolo =
            urlParams.get('solo') === 'true' ||
            demoUserId === demoOpponentId ||
            demoOpponentId === 'solo_player_2';

          this._applyMatchPayload({
            matchId: 'local_demo_match',
            myUserId: demoUserId,
            players: [demoUserId, demoOpponentId],
            playerProfiles: [
              { id: demoUserId, displayName: 'Player 1', username: 'player1' },
              { id: demoOpponentId, displayName: 'Player 2', username: 'player2' },
            ],
            turnUserId: demoUserId,
            turnNumber: 0,
            status: 'active',
            winnerId: null,
            previousState: null,
            lastMove: null,
            currentState: null,
            isSolo,
            muted: SoundFX.muted,
          });
        }
      }, 450);
    }

    return this;
  },

  _ensureOverlayElements() {
    return ensureToastContainer();
  },

  /**
   * Displays an iOS GamePigeon-style floating pill toast.
   */
  showToast(text, icon = '', duration = 2400) {
    const container = ensureToastContainer();
    if (!container) return;

    if (toastTimeout) {
      clearTimeout(toastTimeout);
      toastTimeout = null;
    }

    container.innerHTML = `
      <div class="gp-toast-pill" id="gp-current-toast">
        ${icon ? `<span class="gp-toast-icon">${icon}</span>` : ''}
        <span class="gp-toast-text">${text}</span>
      </div>
    `;

    const pill = document.getElementById('gp-current-toast');
    if (!pill) return;

    // Trigger reflow to animate in smoothly
    void pill.offsetWidth;
    pill.classList.add('gp-toast-visible');

    toastTimeout = setTimeout(() => {
      pill.classList.remove('gp-toast-visible');
      setTimeout(() => {
        container.innerHTML = '';
      }, 250);
    }, duration);
  },

  /**
   * Commits the completed turn back to the host React application.
   */
  commitTurn(payload = {}) {
    const {
      lastMove,
      currentState,
      nextTurnUserId,
      status = 'active',
      winnerId = null,
      canvas = null,
    } = payload;

    if (this._isCommitting) return;
    this._isCommitting = true;
    setTimeout(() => {
      this._isCommitting = false;
    }, 400);

    // Capture crisp aspect-preserved snapshot preview thumbnail (320x180, 16:9)
    let previewImage = null;
    if (canvas && typeof canvas.toDataURL === 'function') {
      try {
        const targetW = 320;
        const targetH = 180;
        const offscreen = document.createElement('canvas');
        offscreen.width = targetW;
        offscreen.height = targetH;
        const offCtx = offscreen.getContext('2d');
        if (offCtx) {
          const srcW = canvas.width || targetW;
          const srcH = canvas.height || targetH;
          const srcAspect = srcW / Math.max(1, srcH);
          const targetAspect = targetW / targetH;

          if (Math.abs(srcAspect - targetAspect) <= 0.14) {
            offCtx.drawImage(canvas, 0, 0, targetW, targetH);
          } else {
            // Studio dark obsidian backdrop so 1:1 / vertical boards never stretch
            const bgGrad = offCtx.createRadialGradient(
              targetW * 0.5,
              targetH * 0.45,
              10,
              targetW * 0.5,
              targetH * 0.5,
              targetW * 0.7
            );
            bgGrad.addColorStop(0, '#161b26');
            bgGrad.addColorStop(1, '#080a0f');
            offCtx.fillStyle = bgGrad;
            offCtx.fillRect(0, 0, targetW, targetH);

            const padX = 12;
            const padY = 8;
            const scale = Math.min((targetW - padX * 2) / srcW, (targetH - padY * 2) / srcH);
            const drawW = Math.round(srcW * scale);
            const drawH = Math.round(srcH * scale);
            const drawX = Math.round((targetW - drawW) / 2);
            const drawY = Math.round((targetH - drawH) / 2);

            offCtx.save();
            offCtx.shadowColor = 'rgba(0, 0, 0, 0.72)';
            offCtx.shadowBlur = 14;
            offCtx.shadowOffsetY = 5;
            offCtx.drawImage(canvas, drawX, drawY, drawW, drawH);
            offCtx.restore();

            // Subtle 1px inner glass rim around framed board
            offCtx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            offCtx.lineWidth = 1;
            offCtx.strokeRect(drawX + 0.5, drawY + 0.5, drawW - 1, drawH - 1);
          }

          try {
            previewImage = offscreen.toDataURL('image/webp', 0.58);
          } catch {}
          if (!previewImage || !previewImage.startsWith('data:image/webp')) {
            previewImage = offscreen.toDataURL('image/jpeg', 0.58);
          }
        }
      } catch (e) {
        console.warn('[GameBridge] Snapshot generation error:', e);
      }
    }

    const currentTurnOwner = this.state.turnUserId || this.state.myUserId;
    const resolvedNextTurnUserId =
      nextTurnUserId ||
      (this.state.players.find((p) => p !== currentTurnOwner) || currentTurnOwner);

    if (lastMove && typeof lastMove === 'object') {
      lastMove.moverUserId = currentTurnOwner;
    }

    const prevCs = this.state.currentState || {};
    const finalCurrentState =
      currentState && typeof currentState === 'object' && !Array.isArray(currentState)
        ? {
            ...(prevCs.matchMode !== undefined ? { matchMode: prevCs.matchMode } : {}),
            ...(prevCs.vsBot !== undefined ? { vsBot: prevCs.vsBot } : {}),
            ...(prevCs.botDifficulty !== undefined ? { botDifficulty: prevCs.botDifficulty } : {}),
            ...currentState,
          }
        : currentState;

    const nextTurnNumber = (this.state.turnNumber || 0) + 1;
    const previousState = this.state.currentState;

    // Optimistic State Update
    this.currentState = finalCurrentState;
    this.previousState = previousState;
    this.lastMove = lastMove;
    this.turnNumber = nextTurnNumber;
    this.turnUserId = resolvedNextTurnUserId;
    this.status = status;
    this.winnerId = winnerId || undefined;

    this.state.previousState = previousState;
    this.state.currentState = finalCurrentState;
    this.state.lastMove = lastMove;
    this.state.turnNumber = nextTurnNumber;
    this.state.turnUserId = resolvedNextTurnUserId;
    this.state.status = status;
    this.state.winnerId = winnerId || undefined;

    this.lastReplayedTurn = nextTurnNumber;
    try {
      if (this.state.matchId) {
        localStorage.setItem(
          'gp_replayed_' + this.state.matchId,
          String(nextTurnNumber)
        );
      }
    } catch {}

    const outgoingPayload = {
      matchId: this.state.matchId,
      userId: currentTurnOwner,
      lastMove,
      currentState: finalCurrentState,
      nextTurnUserId: resolvedNextTurnUserId,
      status,
      winnerId: winnerId || undefined,
      previewImage,
    };

    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'COMMIT_TURN',
          payload: outgoingPayload,
        },
        '*'
      );
    } else {
      console.log('[GameBridge Standalone Commit]', outgoingPayload);
    }

    const isBotMatch = this._isBotMatch();
    const isSolo = !isBotMatch && this._isSoloMatch();
    const humanId = this.state.realUserId || this.state.players[0] || this.state.myUserId;

    // Immediately update controls & HUD for the post-turn state
    if (status === 'completed') {
      this.isLocked = true;
      if (winnerId === 'draw') {
        SoundFX.playChime();
        this.showToast('Match Drawn! 🤝', '', 3000);
      } else if (
        winnerId === humanId ||
        (!isBotMatch && (winnerId === currentTurnOwner || (isSolo && winnerId)))
      ) {
        SoundFX.playVictoryFanfare();
        const winProfile = (this.state.playerProfiles || []).find(
          (p) => p.id === winnerId
        );
        const winName =
          winProfile?.displayName ||
          (winnerId === this.state.players[0] ? 'Player 1' : 'Player 2');
        this.showToast(
          isSolo ? `${winName} Wins! 🏆` : 'Victory! 🏆',
          '',
          3000
        );
      } else {
        SoundFX.playDefeat();
        this.showToast(isBotMatch ? 'Bot Won 🏁' : 'Game Completed 🏁', '', 3000);
      }
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: 'REPLAY_STATUS', status: 'completed' },
          '*'
        );
      }
      if (this.callbacks.onRenderState) {
        this.callbacks.onRenderState(this.state.currentState, this.state);
      }
    } else if (isBotMatch && resolvedNextTurnUserId === 'solo_player_2') {
      // Bot's turn: keep human controls locked & trigger Bot AI
      this.myUserId = humanId;
      this.state.myUserId = humanId;
      this.isLocked = true;
      this.showToast('Bot is thinking...', '🤖', 1600);
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: 'REPLAY_STATUS', status: 'waiting' },
          '*'
        );
      }
      if (this.callbacks.onRenderState) {
        this.callbacks.onRenderState(this.state.currentState, this.state);
      }
      if (this.callbacks.onSpectateMode) {
        this.callbacks.onSpectateMode(this.state.currentState, this.state);
      }
      if (typeof this.callbacks.onBotTurn === 'function') {
        this.callbacks.onBotTurn(this.state.currentState, this.state);
      }
    } else if (resolvedNextTurnUserId === currentTurnOwner) {
      // Same player continues turn (e.g., potted ball in pool)
      if (isBotMatch && currentTurnOwner === 'solo_player_2') {
        // Bot potted a ball and shoots again!
        this.isLocked = true;
        if (this.callbacks.onRenderState) {
          this.callbacks.onRenderState(this.state.currentState, this.state);
        }
        if (typeof this.callbacks.onBotTurn === 'function') {
          this.callbacks.onBotTurn(this.state.currentState, this.state);
        }
      } else {
        this.isLocked = false;
        this.showToast('Nice shot! Shoot again', '', 2000);
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(
            { type: 'REPLAY_STATUS', status: 'your_turn' },
            '*'
          );
        }
        if (this.callbacks.onUnlockControls) {
          this.callbacks.onUnlockControls(this.state.currentState, this.state);
        }
      }
    } else if (isSolo) {
      // Local PvP (private chat): pass to next player on same device
      this.myUserId = resolvedNextTurnUserId;
      this.state.myUserId = resolvedNextTurnUserId;
      this.isLocked = false;
      const nextProfile = (this.state.playerProfiles || []).find(
        (p) => p.id === resolvedNextTurnUserId
      );
      const nextName =
        nextProfile?.displayName ||
        (resolvedNextTurnUserId === this.state.players[0]
          ? 'Player 1'
          : 'Player 2');
      this.showToast(nextName + "'s Turn! 🎮", '', 2000);
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: 'REPLAY_STATUS', status: 'your_turn' },
          '*'
        );
      }
      if (this.callbacks.onRenderState) {
        this.callbacks.onRenderState(this.state.currentState, this.state);
      }
      if (this.callbacks.onUnlockControls) {
        this.callbacks.onUnlockControls(this.state.currentState, this.state);
      }
    } else if (isBotMatch && resolvedNextTurnUserId === humanId) {
      // Bot finished turn -> return control to human
      this.myUserId = humanId;
      this.state.myUserId = humanId;
      this.isLocked = false;
      this.showToast('Your Turn!', '', 1800);
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: 'REPLAY_STATUS', status: 'your_turn' },
          '*'
        );
      }
      if (this.callbacks.onRenderState) {
        this.callbacks.onRenderState(this.state.currentState, this.state);
      }
      if (this.callbacks.onUnlockControls) {
        this.callbacks.onUnlockControls(this.state.currentState, this.state);
      }
    } else {
      // 2-player match: turn passes to remote opponent
      this.isLocked = true;
      this.showToast('Turn complete! Waiting for opponent', '', 2800);
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: 'REPLAY_STATUS', status: 'waiting' },
          '*'
        );
      }
      if (this.callbacks.onRenderState) {
        this.callbacks.onRenderState(this.state.currentState, this.state);
      }
      if (this.callbacks.onSpectateMode) {
        this.callbacks.onSpectateMode(this.state.currentState, this.state);
      }
    }
  },

  _handleMessage(event) {
    return this._handleParentMessage(event);
  },

  /**
   * Internal message receiver from host React app
   */
  _handleParentMessage(event) {
    const data = event.data;
    if (!data || typeof data !== 'object') return;

    switch (data.type) {
      case 'INIT_MATCH':
        if (data.payload?.muted !== undefined) {
          SoundFX.setMuted(data.payload.muted);
          if (typeof window !== 'undefined' && window.SoundFX && window.SoundFX !== SoundFX) {
            window.SoundFX.setMuted(data.payload.muted);
          }
        }
        if (data.payload?.passAndPlay !== undefined) {
          this.passAndPlay = Boolean(data.payload.passAndPlay);
        }
        this._applyMatchPayload(data.payload);
        break;

      case 'OPPONENT_MOVED':
        if (data.payload?.passAndPlay !== undefined) {
          this.passAndPlay = Boolean(data.payload.passAndPlay);
        }
        this._applyMatchPayload(data.payload);
        break;

      case 'SET_PASS_AND_PLAY': {
        this.passAndPlay = Boolean(data.payload?.enabled);
        if (this.passAndPlay && (this.status === 'active' || this.state.status === 'active')) {
          this.myUserId = this.turnUserId || this.state.turnUserId;
          this.state.myUserId = this.myUserId;
          this.isLocked = false;
          this.showToast("Pass & Play Active — Take Turn!", '👥', 2400);
          if (this.callbacks.onRenderState) {
            this.callbacks.onRenderState(this.state.currentState, this.state);
          }
          if (this.callbacks.onUnlockControls) {
            this.callbacks.onUnlockControls(this.state.currentState, this.state);
          }
        }
        break;
      }

      case 'SET_MUTED':
        SoundFX.setMuted(data.payload?.muted);
        if (typeof window !== 'undefined' && window.SoundFX && window.SoundFX !== SoundFX) {
          window.SoundFX.setMuted(data.payload?.muted);
        }
        break;

      case 'REPLAY_LAST_TURN':
        void this.replayLastTurn();
        break;

      default:
        break;
    }
  },

  /**
   * Replays the most recent committed turn on demand.
   */
  async replayLastTurn() {
    const {
      lastMove,
      previousState,
      currentState,
      turnNumber,
      status,
      myUserId,
      turnUserId,
    } = this.state;

    if (
      this._isManualReplaying ||
      !lastMove ||
      (turnNumber || 0) <= 0 ||
      typeof this.callbacks.onAnimateMove !== 'function'
    ) {
      return false;
    }

    this._isManualReplaying = true;
    this.isLocked = true;

    try {
      if (this.callbacks.onRenderState) {
        this.callbacks.onRenderState(previousState || currentState, this.state);
      }
      await new Promise((r) => setTimeout(r, 220));
      this.showToast('Replaying last turn', '🎬', 2000);
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'REPLAY_STATUS', status: 'replaying' }, '*');
      }

      await this.callbacks.onAnimateMove(lastMove, previousState, currentState, this.state);
    } catch (err) {
      console.warn('[GameBridge] Error in replayLastTurn:', err);
    } finally {
      if (this.callbacks.onRenderState) {
        this.callbacks.onRenderState(currentState, this.state);
      }

      const isBotMatch = this._isBotMatch();
      const isSolo = !isBotMatch && this._isSoloMatch();
      const isMyTurn =
        status === 'active' &&
        (isSolo || myUserId === turnUserId);

      if (status === 'completed') {
        this.isLocked = true;
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'REPLAY_STATUS', status: 'completed' }, '*');
        }
      } else if (isMyTurn) {
        this.isLocked = false;
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'REPLAY_STATUS', status: 'your_turn' }, '*');
        }
        if (this.callbacks.onUnlockControls) {
          this.callbacks.onUnlockControls(currentState, this.state);
        }
      } else {
        this.isLocked = true;
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'REPLAY_STATUS', status: 'waiting' }, '*');
        }
        if (this.callbacks.onSpectateMode) {
          this.callbacks.onSpectateMode(currentState, this.state);
        }
      }

      this._isManualReplaying = false;
    }
    return true;
  },

  /**
   * Executes the 4-step GamePigeon replay loop and manages control locks.
   */
  async _applyMatchPayload(payload) {
    if (!payload) return;

    if (this._readyRetryInterval) {
      clearInterval(this._readyRetryInterval);
      this._readyRetryInterval = null;
    }

    if (
      Array.isArray(payload.players) &&
      payload.players.length >= 2 &&
      payload.players[0] === payload.players[1]
    ) {
      payload.players = [payload.players[0], 'solo_player_2'];
    }

    const isBotMatch = Boolean(
      payload.isBotMatch ||
        payload.currentState?.vsBot ||
        payload.currentState?.matchMode === 'bot'
    );
    const isSolo =
      !isBotMatch &&
      Boolean(
        payload.isSolo ||
          (Array.isArray(payload.players) &&
            (payload.players[0] === payload.players[1] ||
              payload.players[1] === 'solo_player_2'))
      );

    if (isSolo) {
      payload.myUserId = payload.turnUserId || payload.players[0];
    } else if (isBotMatch) {
      payload.myUserId = payload.realUserId || payload.players[0];
    }

    if (this._lastMatchId !== payload.matchId) {
      this._lastMatchId = payload.matchId;
      this._initDone = false;
      const storedTurn = parseInt(
        localStorage.getItem('gp_replayed_' + payload.matchId) || '-1',
        10
      );
      this.lastReplayedTurn = isNaN(storedTurn) ? -1 : storedTurn;
    }

    this.state = {
      ...this.state,
      ...payload,
      isSolo,
      isBotMatch,
      botDifficulty: payload.botDifficulty || payload.currentState?.botDifficulty || 'rookie',
    };

    if (this.callbacks.onInit && !this._initDone) {
      this._initDone = true;
      this.callbacks.onInit(this.state);
    }

    const {
      turnNumber,
      lastMove,
      previousState,
      currentState,
      status,
      winnerId,
      myUserId,
      turnUserId,
    } = this.state;

    // STEP 1: Lock controls and render prior state before opponent's move
    this.isLocked = true;

    const needsReplay =
      !!lastMove &&
      turnNumber > 0 &&
      this.lastReplayedTurn < turnNumber &&
      typeof this.callbacks.onAnimateMove === 'function' &&
      (!lastMove.moverUserId || lastMove.moverUserId !== (payload.realUserId || payload.players[0]));

    if (needsReplay) {
      // Render state before move
      if (this.callbacks.onRenderState) {
        this.callbacks.onRenderState(previousState || currentState, this.state);
      }

      // STEP 2: Animate opponent's move
      await new Promise((r) => setTimeout(r, 400));
      this.showToast(isBotMatch ? "Replaying Bot's turn..." : "Replaying opponent's turn...", '🎬', 2200);
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: 'REPLAY_STATUS', status: 'replaying' },
          '*'
        );
      }

      try {
        await this.callbacks.onAnimateMove(
          lastMove,
          previousState,
          currentState,
          this.state
        );
      } catch (err) {
        console.warn('[GameBridge] Error in onAnimateMove:', err);
      }

      this.lastReplayedTurn = turnNumber;
      try {
        if (this.state.matchId) {
          localStorage.setItem(
            'gp_replayed_' + this.state.matchId,
            String(turnNumber)
          );
        }
      } catch {}
    } else {
      this.lastReplayedTurn = Math.max(this.lastReplayedTurn, turnNumber || 0);
      try {
        if (this.state.matchId) {
          localStorage.setItem(
            'gp_replayed_' + this.state.matchId,
            String(this.lastReplayedTurn)
          );
        }
      } catch {}
    }

    // STEP 3: Snap cleanly to current state
    if (this.callbacks.onRenderState) {
      this.callbacks.onRenderState(currentState, this.state);
    }

    // STEP 4: Inspect status and turn ownership
    const isMyTurn = isSolo || myUserId === turnUserId;

    if (status === 'completed') {
      this.isLocked = true;
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: 'REPLAY_STATUS', status: 'completed' },
          '*'
        );
      }

      if (winnerId === 'draw') {
        SoundFX.playChime();
        this.showToast('Match Drawn! 🤝', '', 3200);
      } else if (winnerId === myUserId || (isSolo && winnerId)) {
        SoundFX.playVictoryFanfare();
        const winProfile = (this.state.playerProfiles || []).find(
          (p) => p.id === winnerId
        );
        const winName =
          winProfile?.displayName ||
          (winnerId === this.state.players[0] ? 'Player 1' : 'Player 2');
        this.showToast(isSolo ? `${winName} Wins! 🏆` : 'Victory! 🏆', '', 3500);
      } else {
        SoundFX.playDefeat();
        this.showToast(isBotMatch ? 'Bot Won 🏁' : 'Defeat 🏁', '', 3500);
      }
    } else if (isBotMatch && turnUserId === 'solo_player_2') {
      this.isLocked = true;
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: 'REPLAY_STATUS', status: 'waiting' },
          '*'
        );
      }
      if (this.callbacks.onSpectateMode) {
        this.callbacks.onSpectateMode(currentState, this.state);
      }
      if (typeof this.callbacks.onBotTurn === 'function') {
        this.callbacks.onBotTurn(currentState, this.state);
      }
    } else if (isMyTurn) {
      SoundFX.playChime();
      if (isSolo) {
        const turnProfile = (this.state.playerProfiles || []).find(
          (p) => p.id === turnUserId
        );
        const turnName =
          turnProfile?.displayName ||
          (turnUserId === this.state.players[0] ? 'Player 1' : 'Player 2');
        this.showToast(`${turnName}'s Turn (PvP) 🎮`, '', 2000);
      } else {
        this.showToast('Your Turn!', '', 2000);
      }
      this.isLocked = false;
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: 'REPLAY_STATUS', status: 'your_turn' },
          '*'
        );
      }
      if (this.callbacks.onUnlockControls) {
        this.callbacks.onUnlockControls(currentState, this.state);
      }
    } else {
      this.isLocked = true;
      this.showToast('Waiting for opponent... 👀', '', 2200);
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: 'REPLAY_STATUS', status: 'waiting' },
          '*'
        );
      }
      if (this.callbacks.onSpectateMode) {
        this.callbacks.onSpectateMode(currentState, this.state);
      }
    }
  },
};

// Global attachment for both ES module & vanilla script tag support
if (typeof window !== 'undefined') {
  window.GameBridge = GameBridge;
}

export default GameBridge;
