/**
 * ATC Radar Math — Kampanye 6 Sektor (ATP 1 - 6 Kelas 8 SMP)
 * Engine utama: Peta Misi, localStorage, Canvas Renderer, Input Gradien & Persamaan,
 * Animasi Pesawat, Lock-On Radar, Sudut Siku-Siku 90°, serta Hint Rumus & Simulasi Visual.
 */

(() => {
  'use strict';

  const {
    ATC_RANKS,
    SECTORS,
    generateSector1RushMissions,
    generateSector6BossMissions,
  } = window.ATC_DATA;

  // =========================================================================
  // 1. CONSTANTS & PERSISTENT PROGRESS (localStorage)
  // =========================================================================
  const STORAGE_KEY = 'atc_radar_campaign_v1';
  const GRID_MIN = -10;
  const GRID_MAX = 10;
  const GRID_SPAN = GRID_MAX - GRID_MIN; // 20
  const STORM_RADIUS = 0.85;
  const MAX_LIVES = 3;

  const progress = {
    completedSectors: new Set(),
    bestScores: {},
    teacherMode: false,
  };

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.completedSectors)) {
        progress.completedSectors = new Set(parsed.completedSectors.map(Number));
      }
      if (parsed.bestScores && typeof parsed.bestScores === 'object') {
        progress.bestScores = parsed.bestScores;
      }
      progress.teacherMode = Boolean(parsed.teacherMode);
    } catch {
      // Ignore corrupted localStorage
    }
  }

  function saveProgress() {
    try {
      const payload = {
        completedSectors: Array.from(progress.completedSectors),
        bestScores: progress.bestScores,
        teacherMode: progress.teacherMode,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }

  function isSectorUnlocked(sectorId) {
    if (progress.teacherMode || sectorId === 1) return true;
    return progress.completedSectors.has(sectorId - 1);
  }

  function getCurrentRank() {
    const count = progress.completedSectors.size;
    let rank = ATC_RANKS[0];
    for (const r of ATC_RANKS) {
      if (count >= r.minSectors) rank = r;
    }
    return rank;
  }

  function getTotalBestScore() {
    return Object.values(progress.bestScores).reduce((sum, val) => sum + (Number(val) || 0), 0);
  }

  // =========================================================================
  // 2. ACTIVE GAMEPLAY STATE
  // =========================================================================
  const state = {
    screen: 'map', // 'map' | 'radar'
    sectorId: 1,
    sector1Level: 1,
    sector1CompletedLevels: new Set(),
    missionIndex: 0,
    sectorScore: 0,
    lives: MAX_LIVES,
    m: 1,
    c: 0,
    soundEnabled: true,

    // Radar animation
    sweepAngle: 0,
    lastFrameTime: performance.now(),
    cursorGrid: { x: 0, y: 0, inside: false },

    // Flight & visual effects
    isFlying: false,
    flight: null,
    lockEffect: null,       // Sektor 2 lock-on animation
    sector5Visual: null,    // Sektor 5 dual-line & 90° right-angle display
    sector6RightAngle: null, // Sektor 6 right-angle intersection point

    // Countdown timer (Sektor 1 L4 & Sektor 6 Boss)
    timerRemaining: 0,
    timerInterval: null,

    // Visual Simulator Modal (Sektor 1)
    hintOpen: false,
    hintM: 1,
    hintC: 0,
    hintDemoMode: null,
    hintDemoPhase: 0,
  };

  // =========================================================================
  // 3. DOM REFERENCES
  // =========================================================================
  const dom = {
    // Screens
    missionMapScreen: document.getElementById('mission-map-screen'),
    radarGameScreen: document.getElementById('radar-game-screen'),

    // Mission Map Elements
    toggleTeacherMode: document.getElementById('toggle-teacher-mode'),
    btnResetProgress: document.getElementById('btn-reset-progress'),
    mapRankTitle: document.getElementById('map-rank-title'),
    mapRankBadge: document.getElementById('map-rank-badge'),
    mapCompletedCount: document.getElementById('map-completed-count'),
    mapTotalScore: document.getElementById('map-total-score'),
    mapAccessMode: document.getElementById('map-access-mode'),
    sectorsGrid: document.getElementById('sectors-grid'),

    // Radar Header & HUD
    btnBackMap: document.getElementById('btn-back-map'),
    headerSectorCode: document.getElementById('header-sector-code'),
    headerSectorName: document.getElementById('header-sector-name'),
    sector1LevelNav: document.getElementById('sector1-level-nav'),
    levelTabs: document.querySelectorAll('[data-level-btn]'),
    hudMission: document.getElementById('hud-mission'),
    hudScore: document.getElementById('hud-score'),
    hudLives: document.getElementById('hud-lives'),
    hudTimerBox: document.getElementById('hud-timer-box'),
    hudTimer: document.getElementById('hud-timer'),
    btnOpenFormulaHint: document.getElementById('btn-open-formula-hint'),
    btnOpenHint: document.getElementById('btn-open-hint'),
    btnSound: document.getElementById('btn-sound'),
    iconSoundOn: document.getElementById('icon-sound-on'),
    iconSoundOff: document.getElementById('icon-sound-off'),

    // Radar Canvas & Telemetry
    radarCanvas: document.getElementById('radar-canvas'),
    cursorCoords: document.getElementById('cursor-coords'),
    missionBadge: document.getElementById('mission-badge'),
    canvasStatusPill: document.getElementById('canvas-status-pill'),
    legendItems: document.getElementById('legend-items'),

    // Briefing Card
    briefingTag: document.getElementById('briefing-tag'),
    briefingTitle: document.getElementById('briefing-title'),
    briefingDesc: document.getElementById('briefing-desc'),
    infoBox1Label: document.getElementById('info-box-1-label'),
    infoBox1Val: document.getElementById('info-box-1-val'),
    infoBox2Label: document.getElementById('info-box-2-label'),
    infoBox2Val: document.getElementById('info-box-2-val'),
    briefingEquationCard: document.getElementById('briefing-equation-card'),
    briefingEqLabel: document.getElementById('briefing-eq-label'),
    briefingEqKatex: document.getElementById('briefing-eq-katex'),
    btnResetMission: document.getElementById('btn-reset-mission'),

    // Control Mode A (Equation y = mx + c)
    panelEquationMode: document.getElementById('panel-equation-mode'),
    previewHiddenBanner: document.getElementById('preview-hidden-banner'),
    equationKatex: document.getElementById('equation-katex'),
    equationSubnote: document.getElementById('equation-subnote'),
    groupM: document.getElementById('control-group-m'),
    groupC: document.getElementById('control-group-c'),
    lockBadgeM: document.getElementById('lock-badge-m'),
    lockBadgeC: document.getElementById('lock-badge-c'),
    sliderM: document.getElementById('slider-m'),
    inputM: document.getElementById('input-m'),
    btnMDec: document.getElementById('btn-m-dec'),
    btnMInc: document.getElementById('btn-m-inc'),
    sliderC: document.getElementById('slider-c'),
    inputC: document.getElementById('input-c'),
    btnCDec: document.getElementById('btn-c-dec'),
    btnCInc: document.getElementById('btn-c-inc'),
    btnFly: document.getElementById('btn-fly'),
    btnFlyText: document.getElementById('btn-fly-text'),

    // Control Mode B (Gradient input for Sectors 2 & 5)
    panelGradientMode: document.getElementById('panel-gradient-mode'),
    gradPreviewLabel: document.getElementById('grad-preview-label'),
    gradKatexPreview: document.getElementById('grad-katex-preview'),
    gradSymbolLabel: document.getElementById('grad-symbol-label'),
    inputGradientText: document.getElementById('input-gradient-text'),
    gradQuickChips: document.querySelectorAll('[data-grad-chip]'),
    btnSubmitGradient: document.getElementById('btn-submit-gradient'),
    btnSubmitGradientText: document.getElementById('btn-submit-gradient-text'),

    // Shared Feedback
    feedbackBox: document.getElementById('feedback-box'),

    // Formula Hint Modal (All Sectors)
    formulaHintModal: document.getElementById('formula-hint-modal'),
    formulaHintTitle: document.getElementById('formula-hint-title'),
    formulaHintKatex: document.getElementById('formula-hint-katex'),
    formulaHintPoints: document.getElementById('formula-hint-points'),
    formulaHintExample: document.getElementById('formula-hint-example'),
    formulaHintSimCta: document.getElementById('formula-hint-sim-cta'),
    btnJumpSimulator: document.getElementById('btn-jump-simulator'),
    btnCloseFormulaHint: document.getElementById('btn-close-formula-hint'),

    // Interactive Visual Hint Modal (Sector 1)
    hintModal: document.getElementById('hint-modal'),
    btnCloseHint: document.getElementById('btn-close-hint'),
    hintCanvas: document.getElementById('hint-canvas'),
    hintEquationKatex: document.getElementById('hint-equation-katex'),
    hintSliderM: document.getElementById('hint-slider-m'),
    hintSliderC: document.getElementById('hint-slider-c'),
    hintValM: document.getElementById('hint-val-m'),
    hintValC: document.getElementById('hint-val-c'),
    btnDemoC: document.getElementById('btn-demo-c'),
    btnDemoM: document.getElementById('btn-demo-m'),
    hintCaption: document.getElementById('hint-caption'),

    // Result Modal
    resultModal: document.getElementById('result-modal'),
    resultIcon: document.getElementById('result-icon'),
    resultTitle: document.getElementById('result-title'),
    resultSubtitle: document.getElementById('result-subtitle'),
    resultStats: document.getElementById('result-stats'),
    btnResultPrimary: document.getElementById('btn-result-primary'),
    btnResultSecondary: document.getElementById('btn-result-secondary'),
  };

  // =========================================================================
  // 4. WEB AUDIO SYNTHESIZER
  // =========================================================================
  let audioCtx = null;

  function playSound(type) {
    if (!state.soundEnabled) return;
    try {
      if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        audioCtx = new AudioContext();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === 'launch') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.18);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
      } else if (type === 'lock' || type === 'land') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        osc.frequency.setValueAtTime(783.99, now + 0.16);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.start(now);
        osc.stop(now + 0.38);
      } else if (type === 'crash') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(65, now + 0.35);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.start(now);
        osc.stop(now + 0.36);
      } else if (type === 'win') {
        osc.type = 'triangle';
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          osc.frequency.setValueAtTime(freq, now + idx * 0.09);
        });
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.start(now);
        osc.stop(now + 0.55);
      }
    } catch {
      // Ignore audio errors
    }
  }

  // =========================================================================
  // 5. MATH, FRACTION PARSING & GEOMETRY HELPERS
  // =========================================================================
  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function formatNumber(n) {
    return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
  }

  function buildEquationLatex(m, c) {
    const mStr = formatNumber(m);
    const cAbsStr = formatNumber(Math.abs(c));
    const terms = [];

    if (m !== 0) {
      if (m === 1) terms.push('x');
      else if (m === -1) terms.push('-x');
      else terms.push(`${mStr}x`);
    }

    if (c !== 0) {
      if (terms.length === 0) {
        terms.push(c < 0 ? `-${cAbsStr}` : `${cAbsStr}`);
      } else {
        terms.push(c < 0 ? `- ${cAbsStr}` : `+ ${cAbsStr}`);
      }
    }

    if (terms.length === 0) return 'y = 0';
    return `y = ${terms.join(' ')}`;
  }

  /**
   * Parses integers ("2"), decimals ("-0.5", "1,5"), or fractions ("1/2", "-3/2")
   */
  function parseMathValue(raw) {
    if (typeof raw !== 'string') return NaN;
    const clean = raw.trim().replace(/,/g, '.').replace(/\s+/g, '');
    if (!clean) return NaN;

    if (clean.includes('/')) {
      const parts = clean.split('/');
      if (parts.length !== 2) return NaN;
      const num = Number(parts[0]);
      const den = Number(parts[1]);
      if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return NaN;
      return num / den;
    }

    const parsed = Number(clean);
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  function rawToKatexGradient(raw, symbol = 'm') {
    const clean = (raw || '').trim().replace(/,/g, '.').replace(/\s+/g, '');
    if (!clean) return `${symbol} = \\; ?`;

    if (clean.includes('/')) {
      const parts = clean.split('/');
      if (parts.length === 2 && parts[0] !== '' && parts[1] !== '' && Number(parts[1]) !== 0) {
        const isNeg = (parts[0].startsWith('-') ? 1 : 0) ^ (parts[1].startsWith('-') ? 1 : 0);
        const absA = parts[0].replace(/^[+-]/, '');
        const absB = parts[1].replace(/^[+-]/, '');
        if (/^\d+(\.\d+)?$/.test(absA) && /^\d+(\.\d+)?$/.test(absB)) {
          return `${symbol} = ${isNeg ? '-' : ''}\\frac{${absA}}{${absB}}`;
        }
      }
    }

    const val = parseMathValue(clean);
    if (Number.isNaN(val)) return `${symbol} = \\text{?}`;
    return `${symbol} = ${formatNumber(val)}`;
  }

  function renderMath(el, latex) {
    if (!el) return;
    if (window.katex && typeof window.katex.render === 'function') {
      try {
        window.katex.render(latex, el, { throwOnError: false });
        return;
      } catch {
        // Fallback below
      }
    }
    el.textContent = latex;
  }

  function getVisibleLineSegment(m, c, minB = GRID_MIN, maxB = GRID_MAX) {
    const pts = [];
    const eps = 1e-6;

    const addIfUnique = (x, y) => {
      if (x < minB - eps || x > maxB + eps || y < minB - eps || y > maxB + eps) return;
      const cx = clamp(x, minB, maxB);
      const cy = clamp(y, minB, maxB);
      if (!pts.some((p) => Math.hypot(p.x - cx, p.y - cy) < 1e-4)) {
        pts.push({ x: cx, y: cy });
      }
    };

    addIfUnique(minB, m * minB + c);
    addIfUnique(maxB, m * maxB + c);
    if (Math.abs(m) > eps) {
      addIfUnique((minB - c) / m, minB);
      addIfUnique((maxB - c) / m, maxB);
    }

    pts.sort((a, b) => a.x - b.x || a.y - b.y);
    if (pts.length < 2) {
      return [
        { x: minB, y: clamp(m * minB + c, minB, maxB) },
        { x: maxB, y: clamp(m * maxB + c, minB, maxB) },
      ];
    }
    return [pts[0], pts[pts.length - 1]];
  }

  function findIntersection(m1, c1, m2, c2) {
    if (Math.abs(m1 - m2) < 1e-6) return null;
    const x = (c2 - c1) / (m1 - m2);
    const y = m1 * x + c1;
    return { x, y };
  }

  // Sektor 1 storm & airport collision evaluator
  function evaluateSector1Flight(m, c, mission) {
    const [segStart, segEnd] = getVisibleLineSegment(m, c);
    const { airport, storms } = mission;

    const yAtAirport = m * airport.x + c;
    const hitsAirport =
      Math.abs(yAtAirport - airport.y) < 1e-4 &&
      airport.x >= segStart.x - 1e-4 &&
      airport.x <= segEnd.x + 1e-4;

    const flightTargetEnd = hitsAirport ? { x: airport.x, y: airport.y } : segEnd;
    const dx = flightTargetEnd.x - segStart.x;
    const dy = flightTargetEnd.y - segStart.y;
    const lenSq = dx * dx + dy * dy || 1e-9;

    let earliestCrash = null;
    for (const storm of storms) {
      const tClosest = clamp(((storm.x - segStart.x) * dx + (storm.y - segStart.y) * dy) / lenSq, 0, 1);
      const cx = segStart.x + tClosest * dx;
      const cy = segStart.y + tClosest * dy;
      const dist = Math.hypot(storm.x - cx, storm.y - cy);

      if (dist <= STORM_RADIUS) {
        const chordHalf = Math.sqrt(Math.max(0, STORM_RADIUS * STORM_RADIUS - dist * dist));
        const tEntry = clamp(tClosest - chordHalf / Math.sqrt(lenSq), 0, 1);
        const crashPt = { x: segStart.x + tEntry * dx, y: segStart.y + tEntry * dy };
        if (!earliestCrash || tEntry < earliestCrash.t) {
          earliestCrash = { t: tEntry, point: crashPt, storm };
        }
      }
    }

    if (earliestCrash) {
      return { outcome: 'crash', start: segStart, end: earliestCrash.point, storm: earliestCrash.storm };
    }
    if (hitsAirport) {
      return { outcome: 'land', start: segStart, end: { x: airport.x, y: airport.y } };
    }
    return { outcome: 'miss', start: segStart, end: segEnd, yAtAirport };
  }

  // =========================================================================
  // 6. MISSION MAP SCREEN (6 SECTORS MENU)
  // =========================================================================
  function showMissionMap() {
    stopTimer();
    state.screen = 'map';
    state.isFlying = false;
    state.flight = null;

    dom.radarGameScreen.classList.add('hidden');
    dom.radarGameScreen.classList.remove('flex');
    dom.missionMapScreen.classList.remove('hidden');
    dom.missionMapScreen.classList.add('flex');

    renderMissionMap();
  }

  function renderMissionMap() {
    const rank = getCurrentRank();
    dom.mapRankTitle.textContent = rank.title;
    dom.mapRankTitle.className = rank.color;
    dom.mapRankBadge.textContent = rank.badge;
    dom.mapCompletedCount.textContent = `${progress.completedSectors.size} / 6`;
    dom.mapTotalScore.textContent = getTotalBestScore();
    dom.mapAccessMode.textContent = progress.teacherMode ? 'Semua Terbuka' : 'Berurutan';
    dom.toggleTeacherMode.checked = progress.teacherMode;

    dom.sectorsGrid.innerHTML = '';

    for (let id = 1; id <= 6; id++) {
      const sec = SECTORS[id];
      const unlocked = isSectorUnlocked(id);
      const completed = progress.completedSectors.has(id);
      const best = progress.bestScores[id] || 0;
      const isBoss = id === 6;

      const card = document.createElement('article');
      card.className = `sector-card ${unlocked ? 'unlocked' : 'locked'} ${completed ? 'completed' : ''} ${isBoss ? 'boss-card' : ''}`;

      const statusBadge = completed
        ? '<span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-radar-green/15 text-radar-green border border-radar-green/40">✓ Selesai</span>'
        : unlocked
        ? `<span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded ${isBoss ? 'bg-radar-amber/20 text-radar-amber border border-radar-amber/50' : 'bg-radar-cyan/15 text-radar-cyan border border-radar-cyan/40'}">${isBoss ? '★ BOSS' : 'Tersedia'}</span>`
        : '<span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">🔒 Terkunci</span>';

      card.innerHTML = `
        <div>
          <div class="flex items-center justify-between gap-2 mb-2">
            <span class="text-xs font-mono font-bold tracking-wider ${isBoss ? 'text-radar-amber' : 'text-radar-cyan'}">${sec.code}</span>
            ${statusBadge}
          </div>
          <h4 class="text-base sm:text-lg font-bold text-white leading-snug">${sec.name}</h4>
          <div class="text-[11px] font-mono text-slate-400 mt-1">${sec.atp}</div>
          <p class="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">${sec.description}</p>
        </div>

        <div class="pt-3 border-t border-radar-border/70 flex items-center justify-between gap-3">
          <div class="font-mono text-xs">
            <span class="text-slate-400 block text-[10px]">SKOR TERBAIK</span>
            <span class="text-radar-green font-bold text-sm">${best}</span>
          </div>
          <button
            type="button"
            data-start-sector="${id}"
            ${unlocked ? '' : 'disabled'}
            class="px-4 py-2 rounded-xl font-bold text-xs sm:text-sm transition cursor-pointer ${
              unlocked
                ? isBoss
                  ? 'bg-radar-amber hover:bg-amber-300 text-[#1c1302]'
                  : 'bg-radar-green hover:bg-[#2aff9d] text-[#02120b]'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }"
          >
            ${unlocked ? (completed ? 'Mainkan Ulang' : 'Mulai Sektor →') : 'Terkunci'}
          </button>
        </div>
      `;

      const startBtn = card.querySelector(`[data-start-sector="${id}"]`);
      if (unlocked && startBtn) {
        startBtn.addEventListener('click', () => enterSector(id));
      }

      dom.sectorsGrid.appendChild(card);
    }
  }

  // =========================================================================
  // 7. ENTERING & RUNNING SECTORS 1 - 6
  // =========================================================================
  function enterSector(sectorId) {
    stopTimer();
    state.screen = 'radar';
    state.sectorId = sectorId;
    state.sector1Level = 1;
    state.sector1CompletedLevels.clear();
    state.missionIndex = 0;
    state.sectorScore = 0;
    state.lives = MAX_LIVES;
    state.isFlying = false;
    state.flight = null;
    state.lockEffect = null;
    state.sector5Visual = null;
    state.sector6RightAngle = null;

    if (sectorId === 6) {
      SECTORS[6].missions = generateSector6BossMissions();
      state.timerRemaining = SECTORS[6].timerSeconds;
      startTimer(() => {
        playSound('crash');
        showResultModal({
          type: 'timeout',
          title: 'Waktu Boss Sektor 6 Habis!',
          subtitle: 'Batas waktu 120 detik berakhir sebelum seluruh 3 misi Komandan Ruang Udara selesai.',
        });
      });
    }

    dom.missionMapScreen.classList.add('hidden');
    dom.missionMapScreen.classList.remove('flex');
    dom.radarGameScreen.classList.remove('hidden');
    dom.radarGameScreen.classList.add('flex');

    const sec = SECTORS[sectorId];
    dom.headerSectorCode.textContent = sec.code;
    dom.headerSectorName.textContent = sec.shortTitle;

    // Show Sektor 1 level tabs & Simulasi Visual button only in Sektor 1
    const isSec1 = sectorId === 1;
    dom.sector1LevelNav.classList.toggle('hidden', !isSec1);
    dom.btnOpenHint.classList.toggle('hidden', !isSec1);

    if (isSec1) {
      loadSector1Level(1, false);
    } else {
      loadCurrentMission();
    }
  }

  function loadSector1Level(levelNum, resetLives = true) {
    stopTimer();
    state.sector1Level = levelNum;
    state.missionIndex = 0;
    if (resetLives) state.lives = MAX_LIVES;
    state.isFlying = false;
    state.flight = null;

    const lvl = SECTORS[1].levels[levelNum];
    if (lvl.isRushHour) {
      lvl.missions = generateSector1RushMissions(3);
      state.timerRemaining = lvl.timerSeconds;
      startTimer(() => {
        playSound('crash');
        showResultModal({
          type: 'timeout',
          title: 'Waktu Rush Hour Habis!',
          subtitle: 'Batas waktu 90 detik telah berakhir sebelum 3 pesawat mendarat.',
        });
      });
    }

    loadCurrentMission();
  }

  function getActiveMissionsList() {
    if (state.sectorId === 1) {
      return SECTORS[1].levels[state.sector1Level].missions;
    }
    return SECTORS[state.sectorId].missions;
  }

  function getActiveMission() {
    return getActiveMissionsList()[state.missionIndex];
  }

  function loadCurrentMission() {
    const sec = SECTORS[state.sectorId];
    const missions = getActiveMissionsList();
    const mission = missions[state.missionIndex];

    state.isFlying = false;
    state.flight = null;
    state.lockEffect = null;
    state.sector5Visual = null;
    state.sector6RightAngle = null;

    hideFeedback();
    hideCanvasPill();

    // Configure control panel mode: Equation (1,3,4,6) vs Gradient (2,5)
    const isGradientMode = state.sectorId === 2 || state.sectorId === 5;
    dom.panelEquationMode.classList.toggle('hidden', isGradientMode);
    dom.panelEquationMode.classList.toggle('flex', !isGradientMode);
    dom.panelGradientMode.classList.toggle('hidden', !isGradientMode);
    dom.panelGradientMode.classList.toggle('flex', isGradientMode);

    if (isGradientMode) {
      dom.inputGradientText.value = '';
      dom.inputGradientText.disabled = false;
      dom.btnSubmitGradient.disabled = false;
      const sym = state.sectorId === 5 ? 'm_2' : 'm';
      dom.gradSymbolLabel.textContent = state.sectorId === 5 ? 'm₂' : 'm';
      dom.gradPreviewLabel.textContent =
        state.sectorId === 5 ? 'GRADIEN PESAWAT B (m₂)' : 'IDENTIFIKASI GRADIEN (m)';
      dom.btnSubmitGradientText.textContent =
        state.sectorId === 5 ? 'VERIFIKASI JALUR B' : 'KUNCI SINYAL RADAR';
      renderMath(dom.gradKatexPreview, `${sym} = \\; ?`);
    } else {
      state.m = mission.startM ?? 1;
      state.c = mission.startC ?? 0;
      syncEquationControls();

      const lockM = state.sectorId === 1 ? SECTORS[1].levels[state.sector1Level].lockM : false;
      const lockC = state.sectorId === 1 ? SECTORS[1].levels[state.sector1Level].lockC : false;
      applyControlLocks(lockM, lockC);
      updateEquationDisplay();
      dom.previewHiddenBanner.classList.toggle('hidden', state.sectorId !== 3);
    }

    // Update Briefing Card & Legend per Sector
    dom.briefingTag.textContent = `MISI ${state.missionIndex + 1} DARI ${missions.length}`;
    dom.briefingEquationCard.classList.add('hidden');

    if (state.sectorId === 1) {
      const lvl = SECTORS[1].levels[state.sector1Level];
      dom.briefingTitle.textContent = lvl.title;
      dom.briefingDesc.textContent = lvl.desc;
      dom.infoBox1Label.textContent = 'Bandara Tujuan';
      dom.infoBox1Val.textContent = `(${mission.airport.x}, ${mission.airport.y})`;
      dom.infoBox1Val.className = 'text-radar-cyan font-bold text-sm mt-0.5';
      dom.infoBox2Label.textContent = 'Awan Badai';
      dom.infoBox2Val.textContent = mission.storms.map((s) => `(${s.x},${s.y})`).join(' ');
      dom.infoBox2Val.className = 'text-radar-danger font-bold text-sm mt-0.5';
      dom.missionBadge.textContent = `TARGET: (${mission.airport.x}, ${mission.airport.y})`;
    } else if (state.sectorId === 2) {
      dom.briefingTag.textContent = mission.tag;
      dom.briefingTitle.textContent = mission.title;
      dom.briefingDesc.textContent = mission.desc;
      dom.infoBox1Label.textContent = 'Mode Identifikasi';
      dom.infoBox1Val.textContent =
        mission.variation === 'graph' ? 'Baca Grafik' : mission.variation === 'explicit' ? 'Eksplisit' : 'Implisit';
      dom.infoBox1Val.className = 'text-radar-cyan font-bold text-sm mt-0.5';
      dom.infoBox2Label.textContent = 'Format Jawaban';
      dom.infoBox2Val.textContent = 'Bulat / Pecahan';
      dom.infoBox2Val.className = 'text-radar-green font-bold text-sm mt-0.5';
      dom.missionBadge.textContent = 'MISI: LOCK GRADIEN m';

      dom.briefingEquationCard.classList.remove('hidden');
      dom.briefingEqLabel.textContent = mission.equationLabel;
      renderMath(dom.briefingEqKatex, mission.equationLatex);
    } else if (state.sectorId === 3) {
      dom.briefingTitle.textContent = mission.title;
      dom.briefingDesc.textContent = mission.desc;
      dom.infoBox1Label.textContent = 'Posisi Pesawat (x₁, y₁)';
      dom.infoBox1Val.textContent = `(${mission.point.x}, ${mission.point.y})`;
      dom.infoBox1Val.className = 'text-radar-green font-bold text-sm mt-0.5';
      dom.infoBox2Label.textContent = 'Instruksi Gradien (m)';
      dom.infoBox2Val.textContent = `m = ${formatNumber(mission.targetM)}`;
      dom.infoBox2Val.className = 'text-radar-cyan font-bold text-sm mt-0.5';
      dom.missionBadge.textContent = `POSISI: (${mission.point.x}, ${mission.point.y}) | m = ${mission.targetM}`;
    } else if (state.sectorId === 4) {
      dom.briefingTitle.textContent = mission.title;
      dom.briefingDesc.textContent = mission.desc;
      dom.infoBox1Label.textContent = 'Bandara Asal (x₁, y₁)';
      dom.infoBox1Val.textContent = `(${mission.p1.x}, ${mission.p1.y})`;
      dom.infoBox1Val.className = 'text-radar-amber font-bold text-sm mt-0.5';
      dom.infoBox2Label.textContent = 'Bandara Tujuan (x₂, y₂)';
      dom.infoBox2Val.textContent = `(${mission.p2.x}, ${mission.p2.y})`;
      dom.infoBox2Val.className = 'text-radar-cyan font-bold text-sm mt-0.5';
      dom.missionBadge.textContent = `RUTE: (${mission.p1.x},${mission.p1.y}) → (${mission.p2.x},${mission.p2.y})`;
    } else if (state.sectorId === 5) {
      dom.briefingTag.textContent = `${mission.subLevel} • ${state.missionIndex + 1}/${missions.length}`;
      dom.briefingTitle.textContent = mission.title;
      dom.briefingDesc.textContent = mission.desc;
      dom.infoBox1Label.textContent = 'Gradien Pesawat A (m₁)';
      dom.infoBox1Val.textContent = `m₁ = ${formatNumber(mission.lineA.m)}`;
      dom.infoBox1Val.className = 'text-radar-cyan font-bold text-sm mt-0.5';
      dom.infoBox2Label.textContent = 'Perintah Menara';
      dom.infoBox2Val.textContent = mission.relation === 'parallel' ? 'SEJAJAR (m₁ = m₂)' : 'TEGAK LURUS (90°)';
      dom.infoBox2Val.className =
        mission.relation === 'parallel' ? 'text-radar-green font-bold text-sm mt-0.5' : 'text-radar-amber font-bold text-sm mt-0.5';
      dom.missionBadge.textContent =
        mission.relation === 'parallel' ? 'PROTOKOL: SEJAJAR (∥)' : 'PROTOKOL: TEGAK LURUS (⊥)';

      dom.briefingEquationCard.classList.remove('hidden');
      dom.briefingEqLabel.textContent = 'PERSAMAAN JALUR PESAWAT A';
      renderMath(dom.briefingEqKatex, mission.lineA.latex);
    } else if (state.sectorId === 6) {
      dom.briefingTag.textContent = `MISI BOSS ${state.missionIndex + 1}/3 • ${mission.relationLabel}`;
      dom.briefingTitle.textContent = `Komandan: Rute ${mission.relationLabel} Melalui (${mission.point.x}, ${mission.point.y})`;
      dom.briefingDesc.textContent = `Susun persamaan y = mx + c untuk Pesawat B agar melewati bandara (${mission.point.x}, ${mission.point.y}) dan ${
        mission.relation === 'parallel' ? 'SEJAJAR (∥)' : 'TEGAK LURUS (⊥ 90°)'
      } terhadap jalur Pesawat A!`;
      dom.infoBox1Label.textContent = 'Bandara Tujuan (x₁, y₁)';
      dom.infoBox1Val.textContent = `(${mission.point.x}, ${mission.point.y})`;
      dom.infoBox1Val.className = 'text-radar-green font-bold text-sm mt-0.5';
      dom.infoBox2Label.textContent = 'Relasi Terhadap A';
      dom.infoBox2Val.textContent = mission.relationLabel;
      dom.infoBox2Val.className =
        mission.relation === 'parallel' ? 'text-radar-cyan font-bold text-sm mt-0.5' : 'text-radar-amber font-bold text-sm mt-0.5';
      dom.missionBadge.textContent = `${mission.relationLabel} • (${mission.point.x}, ${mission.point.y})`;

      dom.briefingEquationCard.classList.remove('hidden');
      dom.briefingEqLabel.textContent = 'JALUR PESAWAT A';
      renderMath(dom.briefingEqKatex, mission.lineA.latex);
    }

    renderLegend();
    renderHud();
  }

  function renderLegend() {
    const items = [];
    if (state.sectorId === 1) {
      items.push(
        ['bg-radar-green rounded-full', 'Pesawat'],
        ['bg-radar-cyan rounded-sm rotate-45', 'Bandara Tujuan'],
        ['bg-radar-danger rounded-full', 'Awan Badai'],
        ['border-t-2 border-dashed border-radar-amber w-4 !h-0', 'Jalur Terbang']
      );
    } else if (state.sectorId === 2) {
      items.push(
        ['bg-radar-cyan rounded-full', 'Lintasan Radar'],
        ['bg-radar-green rounded-full', 'Titik Kunci / Pesawat']
      );
    } else if (state.sectorId === 3) {
      items.push(
        ['bg-radar-green rounded-full', 'Posisi Awal Pesawat'],
        ['border-t-2 border-dashed border-radar-amber w-4 !h-0', 'Jalur (Saat Terbang)']
      );
    } else if (state.sectorId === 4) {
      items.push(
        ['bg-radar-amber rounded-sm rotate-45', 'Bandara Asal'],
        ['bg-radar-cyan rounded-sm rotate-45', 'Bandara Tujuan'],
        ['border-t-2 border-dashed border-radar-amber w-4 !h-0', 'Jalur Terbang']
      );
    } else {
      items.push(
        ['bg-radar-cyan rounded-full', 'Jalur Pesawat A'],
        ['bg-radar-green rounded-full', 'Jalur Pesawat B']
      );
      if (state.sectorId === 6) {
        items.push(['bg-radar-amber rounded-sm rotate-45', 'Bandara (x₁, y₁)']);
      }
    }

    dom.legendItems.innerHTML = items
      .map(
        ([cls, label]) => `
        <span class="flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 inline-block ${cls}"></span>
          ${label}
        </span>`
      )
      .join('');
  }

  // =========================================================================
  // 8. HUD, CONTROLS & TIMER
  // =========================================================================
  function applyControlLocks(lockM, lockC) {
    dom.sliderM.disabled = lockM;
    dom.inputM.disabled = lockM;
    dom.btnMDec.disabled = lockM;
    dom.btnMInc.disabled = lockM;
    dom.lockBadgeM.classList.toggle('hidden', !lockM);
    dom.groupM.classList.toggle('control-locked', lockM);

    dom.sliderC.disabled = lockC;
    dom.inputC.disabled = lockC;
    dom.btnCDec.disabled = lockC;
    dom.btnCInc.disabled = lockC;
    dom.lockBadgeC.classList.toggle('hidden', !lockC);
    dom.groupC.classList.toggle('control-locked', lockC);
  }

  function syncEquationControls() {
    dom.sliderM.value = state.m;
    dom.inputM.value = state.m;
    dom.sliderC.value = state.c;
    dom.inputC.value = state.c;
  }

  function updateEquationDisplay() {
    const latex = buildEquationLatex(state.m, state.c);
    renderMath(dom.equationKatex, latex);
    dom.equationSubnote.textContent = `Gradien m = ${formatNumber(state.m)}  |  Konstanta c = ${formatNumber(state.c)}`;
  }

  function renderHud() {
    const missions = getActiveMissionsList();
    dom.hudMission.textContent = `${state.missionIndex + 1}/${missions.length}`;
    dom.hudScore.textContent = state.sectorScore;

    dom.hudLives.innerHTML = '';
    for (let i = 0; i < MAX_LIVES; i++) {
      const active = i < state.lives;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', `w-4 h-4 life-icon ${active ? 'text-radar-danger' : 'text-slate-600 lost'}`);
      svg.setAttribute('fill', 'currentColor');
      svg.innerHTML =
        '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>';
      dom.hudLives.appendChild(svg);
    }

    const isTimed =
      (state.sectorId === 1 && SECTORS[1].levels[state.sector1Level].isRushHour) ||
      state.sectorId === 6;
    dom.hudTimerBox.classList.toggle('hidden', !isTimed);
    dom.hudTimer.textContent = `${Math.max(0, state.timerRemaining)}s`;

    if (state.sectorId === 1) {
      dom.levelTabs.forEach((btn) => {
        const btnLvl = Number(btn.dataset.levelBtn);
        btn.classList.toggle('active', btnLvl === state.sector1Level);
        btn.classList.toggle('completed', state.sector1CompletedLevels.has(btnLvl));
      });
    }

    dom.btnFly.disabled = state.isFlying || state.lives <= 0;
    dom.btnFlyText.textContent = state.isFlying ? 'PESAWAT MENGUDARA...' : 'TERBANGKAN PESAWAT';
  }

  function startTimer(onTimeout) {
    stopTimer();
    dom.hudTimerBox.classList.remove('hidden');
    dom.hudTimer.textContent = `${state.timerRemaining}s`;

    state.timerInterval = setInterval(() => {
      state.timerRemaining--;
      dom.hudTimer.textContent = `${Math.max(0, state.timerRemaining)}s`;

      if (state.timerRemaining <= 15) {
        dom.hudTimerBox.classList.add('animate-pulse');
      }

      if (state.timerRemaining <= 0) {
        stopTimer();
        state.isFlying = false;
        onTimeout();
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
    dom.hudTimerBox.classList.remove('animate-pulse');
  }

  // =========================================================================
  // 9. SUBMISSION & EVALUATION LOGIC (ALL 6 SECTORS)
  // =========================================================================
  function handleGradientSubmit() {
    if (state.isFlying || state.lives <= 0) return;

    const val = parseMathValue(dom.inputGradientText.value);
    if (Number.isNaN(val)) {
      showFeedback('error', 'Masukkan nilai gradien yang valid (contoh: <code>2</code>, <code>-0.5</code>, atau <code>1/2</code>).');
      return;
    }

    const mission = getActiveMission();

    if (state.sectorId === 2) {
      const isCorrect = Math.abs(val - mission.expectedM) < 1e-4;
      if (isCorrect) {
        playSound('lock');
        state.isFlying = true;
        dom.btnSubmitGradient.disabled = true;
        state.lockEffect = { progress: 0 };

        const pts = 120;
        state.sectorScore += pts;
        showCanvasPill('success', `Sinyal Terkunci! m = ${formatNumber(mission.expectedM)} (+${pts} poin)`);
        showFeedback('success', `<strong>Sinyal Radar Terkunci!</strong> Benar, ${mission.explain}`);
        renderHud();

        setTimeout(() => advanceMissionOrCompleteSector(), 1300);
      } else {
        playSound('crash');
        state.lives = Math.max(0, state.lives - 1);
        showCanvasPill('error', `Sinyal meleset! m ≠ ${formatNumber(val)}`);
        showFeedback(
          'error',
          `<strong>Kunci Sinyal Gagal!</strong> Nilai <code>m = ${formatNumber(val)}</code> belum tepat. ${
            mission.variation === 'implicit'
              ? 'Ingat rumus bentuk implisit ax + by + c = 0 memiliki gradien <code>m = -a/b</code>.'
              : 'Periksa kembali perbandingan Δy / Δx atau koefisien x pada y = mx + c.'
          }`
        );
        renderHud();
        checkGameOver();
      }
    } else if (state.sectorId === 5) {
      const isCorrect = Math.abs(val - mission.expectedM2) < 1e-4;
      const lineB = { m: val, c: mission.lineBC };
      const intersection =
        mission.relation === 'perpendicular'
          ? findIntersection(mission.lineA.m, mission.lineA.c, lineB.m, lineB.c)
          : null;

      state.sector5Visual = {
        lineB,
        correct: isCorrect,
        intersection,
        relation: mission.relation,
      };

      const [segStart, segEnd] = getVisibleLineSegment(lineB.m, lineB.c);
      state.isFlying = true;
      dom.btnSubmitGradient.disabled = true;
      state.flight = {
        start: segStart,
        end: segEnd,
        duration: 1100,
        elapsed: 0,
        particles: [],
        resolved: false,
        customOutcome: isCorrect ? 'sector5_ok' : 'sector5_fail',
      };
      playSound('launch');
      renderHud();
    }
  }

  function launchEquationPlane() {
    if (state.isFlying || state.lives <= 0) return;

    // Ensure latest typed numbers are synced
    if (!dom.inputM.disabled) {
      const pm = parseFloat(dom.inputM.value);
      if (!Number.isNaN(pm)) state.m = clamp(Math.round(pm * 2) / 2, -5, 5);
    }
    if (!dom.inputC.disabled) {
      const pc = parseInt(dom.inputC.value, 10);
      if (!Number.isNaN(pc)) state.c = clamp(pc, -10, 10);
    }
    syncEquationControls();
    updateEquationDisplay();

    const mission = getActiveMission();
    hideFeedback();
    hideCanvasPill();

    if (state.sectorId === 1) {
      const evalRes = evaluateSector1Flight(state.m, state.c, mission);
      const dist = Math.hypot(evalRes.end.x - evalRes.start.x, evalRes.end.y - evalRes.start.y);
      state.isFlying = true;
      state.flight = {
        ...evalRes,
        duration: clamp(dist * 95, 700, 1800),
        elapsed: 0,
        particles: [],
        resolved: false,
      };
      playSound('launch');
      renderHud();
      return;
    }

    if (state.sectorId === 3) {
      const passesPoint = Math.abs(state.m * mission.point.x + state.c - mission.point.y) < 1e-4;
      const rightM = Math.abs(state.m - mission.targetM) < 1e-4;
      const [segStart, segEnd] = getVisibleLineSegment(state.m, state.c);

      if (passesPoint && rightM) {
        state.isFlying = true;
        state.flight = {
          start: mission.point,
          end: segEnd,
          duration: 1200,
          elapsed: 0,
          particles: [],
          resolved: false,
          customOutcome: 'sector3_ok',
        };
      } else {
        state.isFlying = true;
        state.flight = {
          start: passesPoint ? mission.point : segStart,
          end: segEnd,
          duration: 1100,
          elapsed: 0,
          particles: [],
          resolved: false,
          customOutcome: passesPoint ? 'sector3_wrong_m' : 'sector3_miss_pt',
        };
      }
      playSound('launch');
      renderHud();
      return;
    }

    if (state.sectorId === 4) {
      const hitsP1 = Math.abs(state.m * mission.p1.x + state.c - mission.p1.y) < 1e-4;
      const hitsP2 = Math.abs(state.m * mission.p2.x + state.c - mission.p2.y) < 1e-4;
      const [segStart, segEnd] = getVisibleLineSegment(state.m, state.c);

      state.isFlying = true;
      state.flight = {
        start: hitsP1 ? mission.p1 : segStart,
        end: hitsP1 && hitsP2 ? mission.p2 : segEnd,
        duration: 1250,
        elapsed: 0,
        particles: [],
        resolved: false,
        customOutcome: hitsP1 && hitsP2 ? 'sector4_ok' : 'sector4_fail',
        hitsP1,
        hitsP2,
      };
      playSound('launch');
      renderHud();
      return;
    }

    if (state.sectorId === 6) {
      const rightM = Math.abs(state.m - mission.expectedM2) < 1e-4;
      const rightC = Math.abs(state.c - mission.expectedC2) < 1e-4;
      const hitsPoint = Math.abs(state.m * mission.point.x + state.c - mission.point.y) < 1e-4;
      const [segStart, segEnd] = getVisibleLineSegment(state.m, state.c);

      if (rightM && rightC && mission.relation === 'perpendicular') {
        state.sector6RightAngle = findIntersection(mission.lineA.m, mission.lineA.c, state.m, state.c);
      } else {
        state.sector6RightAngle = null;
      }

      state.isFlying = true;
      state.flight = {
        start: segStart,
        end: rightM && rightC ? mission.point : segEnd,
        duration: 1200,
        elapsed: 0,
        particles: [],
        resolved: false,
        customOutcome: rightM && rightC ? 'sector6_ok' : 'sector6_fail',
        rightM,
        hitsPoint,
      };
      playSound('launch');
      renderHud();
    }
  }

  function resolveFlight(flight) {
    state.isFlying = false;
    const mission = getActiveMission();

    // Sektor 1 resolution
    if (state.sectorId === 1) {
      if (flight.outcome === 'land') {
        playSound('land');
        const pts = 100 + state.sector1Level * 25;
        state.sectorScore += pts;
        showCanvasPill('success', `Mendarat sempurna di (${mission.airport.x}, ${mission.airport.y})! +${pts} poin`);
        showFeedback(
          'success',
          `<strong>Pendaratan Sukses!</strong> Jalur <code>${buildEquationLatex(state.m, state.c)}</code> tepat melewati bandara <code>(${mission.airport.x}, ${mission.airport.y})</code>.`
        );
        renderHud();
        setTimeout(() => advanceMissionOrCompleteSector(), 1150);
      } else {
        handleFailure(
          flight.outcome === 'crash'
            ? `Mayday! Menabrak awan badai di (${flight.storm.x}, ${flight.storm.y})!`
            : `Meleset! Pada x = ${mission.airport.x}, jalurmu di y = ${formatNumber(flight.yAtAirport)}.`,
          flight.outcome === 'crash'
            ? `<strong>Tabrakan Awan Badai!</strong> Jalurmu mengenai badai di <code>(${flight.storm.x}, ${flight.storm.y})</code>. Ubah m atau c untuk menghindar.`
            : `<strong>Jalur Meleset!</strong> Saat <code>x = ${mission.airport.x}</code>, persamaanmu menghasilkan <code>y = ${formatNumber(flight.yAtAirport)}</code>, sedangkan bandara berada di <code>y = ${mission.airport.y}</code>.`
        );
      }
      return;
    }

    // Sektor 3 resolution
    if (state.sectorId === 3) {
      if (flight.customOutcome === 'sector3_ok') {
        playSound('land');
        const pts = 140;
        state.sectorScore += pts;
        showCanvasPill('success', `Persamaan tepat! ${buildEquationLatex(state.m, state.c)} (+${pts} poin)`);
        showFeedback(
          'success',
          `<strong>Lepas Landas Sempurna!</strong> Dari titik <code>(${mission.point.x}, ${mission.point.y})</code> dengan <code>m = ${mission.targetM}</code>, didapat <code>${buildEquationLatex(state.m, state.c)}</code>.`
        );
        renderHud();
        setTimeout(() => advanceMissionOrCompleteSector(), 1250);
      } else if (flight.customOutcome === 'sector3_miss_pt') {
        handleFailure(
          `Jalur tidak melewati posisi pesawat (${mission.point.x}, ${mission.point.y})!`,
          `<strong>Melenceng dari Posisi Awal!</strong> Persamaanmu <code>${buildEquationLatex(state.m, state.c)}</code> tidak melewati titik <code>(${mission.point.x}, ${mission.point.y})</code>. Gunakan rumus <code>y - y₁ = m(x - x₁)</code>.`
        );
      } else {
        handleFailure(
          `Gradien salah! Harusnya m = ${mission.targetM}.`,
          `<strong>Arah Gradien Salah!</strong> Jalur melewati titik awal, tetapi gradien perintah menara adalah <code>m = ${mission.targetM}</code>, bukan <code>${state.m}</code>.`
        );
      }
      return;
    }

    // Sektor 4 resolution
    if (state.sectorId === 4) {
      if (flight.customOutcome === 'sector4_ok') {
        playSound('land');
        const pts = 150;
        state.sectorScore += pts;
        showCanvasPill('success', `Rute terhubung tepat ke (${mission.p2.x}, ${mission.p2.y})! +${pts} poin`);
        showFeedback(
          'success',
          `<strong>Rute Terhubung!</strong> Persamaan <code>${buildEquationLatex(state.m, state.c)}</code> tepat menghubungkan <code>(${mission.p1.x}, ${mission.p1.y})</code> dan <code>(${mission.p2.x}, ${mission.p2.y})</code>.`
        );
        renderHud();
        setTimeout(() => advanceMissionOrCompleteSector(), 1250);
      } else {
        handleFailure(
          'Rute tidak menghubungkan kedua bandara!',
          `<strong>Rute Meleset!</strong> Hitung ulang gradien <code>m = (${mission.p2.y} - ${mission.p1.y}) / (${mission.p2.x} - ${mission.p1.x})</code> lalu substitusi salah satu titik untuk mendapat <code>c</code>.`
        );
      }
      return;
    }

    // Sektor 5 resolution
    if (state.sectorId === 5) {
      dom.btnSubmitGradient.disabled = false;
      if (flight.customOutcome === 'sector5_ok') {
        playSound('land');
        const pts = 150;
        state.sectorScore += pts;
        showCanvasPill(
          'success',
          mission.relation === 'perpendicular'
            ? `Tegak Lurus 90° terverifikasi! (+${pts} poin)`
            : `Jalur Sejajar aman! (+${pts} poin)`
        );
        showFeedback('success', `<strong>Protokol Berhasil!</strong> ${mission.explain}`);
        renderHud();
        setTimeout(() => advanceMissionOrCompleteSector(), 1450);
      } else {
        handleFailure(
          `Gradien Pesawat B belum tepat!`,
          `<strong>Protokol Gagal!</strong> Untuk gradien Pesawat A <code>m₁ = ${formatNumber(mission.lineA.m)}</code>, syarat ${
            mission.relation === 'parallel' ? 'sejajar adalah <code>m₂ = m₁</code>' : 'tegak lurus adalah <code>m₁ × m₂ = -1</code>'
          }.`
        );
      }
      return;
    }

    // Sektor 6 Boss resolution
    if (state.sectorId === 6) {
      if (flight.customOutcome === 'sector6_ok') {
        playSound('land');
        const pts = 200;
        state.sectorScore += pts;
        showCanvasPill('success', `Misi Boss Tuntas! ${buildEquationLatex(state.m, state.c)} (+${pts} poin)`);
        showFeedback(
          'success',
          `<strong>Brilian, Komandan!</strong> Jalur <code>${buildEquationLatex(state.m, state.c)}</code> ${mission.relationLabel.toLowerCase()} dengan Pesawat A dan mendarat tepat di <code>(${mission.point.x}, ${mission.point.y})</code>.`
        );
        renderHud();
        setTimeout(() => advanceMissionOrCompleteSector(), 1350);
      } else {
        const msg = !flight.rightM
          ? `Gradien harus ${mission.relationLabel.toLowerCase()} dengan Pesawat A (m₁ = ${formatNumber(mission.lineA.m)}), yaitu m₂ = ${formatNumber(mission.expectedM2)}.`
          : `Gradien sudah benar, tetapi jalur belum melewati titik (${mission.point.x}, ${mission.point.y}). Hitung ulang nilai c!`;
        handleFailure('Jalur Boss meleset!', `<strong>Evaluasi Komandan:</strong> ${msg}`);
      }
    }
  }

  function handleFailure(pillText, feedbackHtml) {
    playSound('crash');
    state.lives = Math.max(0, state.lives - 1);
    showCanvasPill('error', pillText);
    showFeedback('error', feedbackHtml);
    renderHud();
    checkGameOver();
  }

  function checkGameOver() {
    if (state.lives <= 0) {
      stopTimer();
      setTimeout(() => {
        showResultModal({
          type: 'gameover',
          title: 'Radar Kehilangan Sinyal (0 Nyawa)',
          subtitle: 'Gunakan tombol Hint Rumus di pojok kanan atas untuk meninjau rumus sektor ini.',
        });
      }, 650);
    } else if (state.sectorId !== 5) {
      setTimeout(() => {
        if (!state.isFlying) state.flight = null;
      }, 900);
    }
  }

  function advanceMissionOrCompleteSector() {
    if ((state.sectorId === 6 || (state.sectorId === 1 && state.sector1Level === 4)) && state.timerRemaining <= 0) {
      return;
    }

    const missions = getActiveMissionsList();
    if (state.missionIndex + 1 < missions.length) {
      state.missionIndex++;
      loadCurrentMission();
      return;
    }

    // Sektor 1 handles sub-levels 1 -> 2 -> 3 -> 4
    if (state.sectorId === 1) {
      state.sector1CompletedLevels.add(state.sector1Level);
      if (state.sector1Level < 4) {
        playSound('win');
        showResultModal({
          type: 'sector1_level_complete',
          title: `Level ${state.sector1Level} Sektor 1 Tuntas!`,
          subtitle: 'Siap melanjutkan ke level pembelajaran berikutnya di Sektor 1?',
        });
        return;
      }
      // Level 4 finished -> Sektor 1 fully completed!
      stopTimer();
      const timeBonus = state.timerRemaining * 10;
      state.sectorScore += timeBonus;
      completeCurrentSector(timeBonus);
      return;
    }

    // Sektor 2 - 6 completion
    stopTimer();
    let timeBonus = 0;
    if (state.sectorId === 6) {
      timeBonus = state.timerRemaining * 10;
      state.sectorScore += timeBonus;
    }
    completeCurrentSector(timeBonus);
  }

  function completeCurrentSector(timeBonus = 0) {
    progress.completedSectors.add(state.sectorId);
    const prevBest = progress.bestScores[state.sectorId] || 0;
    progress.bestScores[state.sectorId] = Math.max(prevBest, state.sectorScore);
    saveProgress();

    renderHud();
    playSound('win');

    const sec = SECTORS[state.sectorId];
    const rank = getCurrentRank();
    const isFinalBoss = state.sectorId === 6;

    showResultModal({
      type: isFinalBoss ? 'campaign_complete' : 'sector_complete',
      title: isFinalBoss ? 'Kampanye 6 Sektor Ditaklukkan!' : `${sec.code} Tuntas!`,
      subtitle: isFinalBoss
        ? `Selamat! Anda meraih pangkat tertinggi: ${rank.title}!`
        : `${sec.name} selesai. Pangkat ATC saat ini: ${rank.title}.`,
      timeBonus,
    });
  }

  // =========================================================================
  // 10. FEEDBACK, PILLS & MODALS
  // =========================================================================
  function showFeedback(kind, htmlMessage) {
    const styles = {
      success: 'bg-emerald-950/70 border-radar-green/60 text-emerald-200',
      error: 'bg-rose-950/70 border-radar-danger/60 text-rose-200',
      info: 'bg-cyan-950/70 border-radar-cyan/50 text-cyan-100',
    };
    dom.feedbackBox.className = `rounded-xl border p-3.5 text-sm leading-relaxed ${styles[kind] || styles.info}`;
    dom.feedbackBox.innerHTML = htmlMessage;
    dom.feedbackBox.classList.remove('hidden');
  }

  function hideFeedback() {
    dom.feedbackBox.classList.add('hidden');
  }

  function showCanvasPill(kind, text) {
    const styles = {
      success: 'bg-emerald-950/90 border-radar-green/70 text-emerald-100',
      error: 'bg-rose-950/90 border-radar-danger/70 text-rose-100',
    };
    dom.canvasStatusPill.className = `absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:max-w-sm px-3.5 py-2.5 rounded-xl border backdrop-blur-md text-xs sm:text-sm font-medium shadow-lg ${styles[kind]}`;
    dom.canvasStatusPill.textContent = text;
    dom.canvasStatusPill.classList.remove('hidden');
  }

  function hideCanvasPill() {
    dom.canvasStatusPill.classList.add('hidden');
  }

  function openFormulaHintModal() {
    const hint = SECTORS[state.sectorId].hintFormula;
    dom.formulaHintTitle.textContent = hint.title;
    renderMath(dom.formulaHintKatex, hint.formulaLatex);
    dom.formulaHintPoints.innerHTML = hint.points.map((p) => `<li>${p}</li>`).join('');
    renderMath(dom.formulaHintExample, hint.exampleLatex);
    dom.formulaHintSimCta.classList.toggle('hidden', !hint.hasSimulator);

    dom.formulaHintModal.classList.remove('hidden');
    dom.formulaHintModal.classList.add('flex');
  }

  function closeFormulaHintModal() {
    dom.formulaHintModal.classList.add('hidden');
    dom.formulaHintModal.classList.remove('flex');
  }

  function showResultModal({ type, title, subtitle, timeBonus = 0 }) {
    const isSuccess =
      type === 'sector1_level_complete' ||
      type === 'sector_complete' ||
      type === 'campaign_complete';

    dom.resultIcon.className = `w-14 h-14 mx-auto rounded-full flex items-center justify-center mb-3 ${
      isSuccess
        ? 'bg-radar-green/20 text-radar-green border border-radar-green/50'
        : 'bg-radar-danger/20 text-radar-danger border border-radar-danger/50'
    }`;

    dom.resultIcon.innerHTML = isSuccess
      ? '<svg class="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>'
      : '<svg class="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';

    dom.resultTitle.textContent = title;
    dom.resultSubtitle.textContent = subtitle;

    const secondStat =
      timeBonus > 0
        ? `<div class="bg-radar-bg border border-radar-border rounded-lg p-2.5"><div class="text-slate-400">BONUS WAKTU</div><div class="text-radar-amber font-bold text-base">+${timeBonus}</div></div>`
        : `<div class="bg-radar-bg border border-radar-border rounded-lg p-2.5"><div class="text-slate-400">NYAWA TERSISA</div><div class="text-radar-cyan font-bold text-base">${state.lives} / ${MAX_LIVES}</div></div>`;

    dom.resultStats.innerHTML = `
      <div class="bg-radar-bg border border-radar-border rounded-lg p-2.5">
        <div class="text-slate-400">SKOR SEKTOR</div>
        <div class="text-radar-green font-bold text-base">${state.sectorScore}</div>
      </div>
      ${secondStat}
    `;

    const closeModal = () => {
      dom.resultModal.classList.add('hidden');
      dom.resultModal.classList.remove('flex');
    };

    if (type === 'sector1_level_complete') {
      dom.btnResultPrimary.textContent = `Lanjut ke Level ${state.sector1Level + 1}`;
      dom.btnResultPrimary.onclick = () => {
        closeModal();
        loadSector1Level(state.sector1Level + 1, true);
      };
      dom.btnResultSecondary.textContent = 'Peta Misi';
      dom.btnResultSecondary.onclick = () => {
        closeModal();
        showMissionMap();
      };
    } else if (type === 'sector_complete') {
      dom.btnResultPrimary.textContent = `Lanjut ke Sektor ${state.sectorId + 1} →`;
      dom.btnResultPrimary.onclick = () => {
        closeModal();
        enterSector(state.sectorId + 1);
      };
      dom.btnResultSecondary.textContent = 'Kembali ke Peta Misi';
      dom.btnResultSecondary.onclick = () => {
        closeModal();
        showMissionMap();
      };
    } else if (type === 'campaign_complete') {
      dom.btnResultPrimary.textContent = 'Kembali ke Peta Misi';
      dom.btnResultPrimary.onclick = () => {
        closeModal();
        showMissionMap();
      };
      dom.btnResultSecondary.textContent = 'Ulangi Sektor 6 (Boss)';
      dom.btnResultSecondary.onclick = () => {
        closeModal();
        enterSector(6);
      };
    } else {
      dom.btnResultPrimary.textContent = 'Coba Ulang Sektor Ini';
      dom.btnResultPrimary.onclick = () => {
        closeModal();
        enterSector(state.sectorId);
      };
      dom.btnResultSecondary.textContent = 'Kembali ke Peta Misi';
      dom.btnResultSecondary.onclick = () => {
        closeModal();
        showMissionMap();
      };
    }

    dom.resultModal.classList.remove('hidden');
    dom.resultModal.classList.add('flex');
  }

  // =========================================================================
  // 11. CANVAS RENDERER (ALL 6 SECTORS + INTERACTIVE HINT LAB)
  // =========================================================================
  function getCanvasMetrics(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(200, Math.round(rect.width * dpr));
    const height = Math.max(200, Math.round(rect.height * dpr));

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const size = Math.min(width, height);
    const pad = Math.round(size * 0.075);
    const plotSize = size - pad * 2;

    const toPxX = (gx) => pad + ((gx - GRID_MIN) / GRID_SPAN) * plotSize;
    const toPxY = (gy) => pad + ((GRID_MAX - gy) / GRID_SPAN) * plotSize;
    const toGridX = (px) => GRID_MIN + ((px - pad) / plotSize) * GRID_SPAN;
    const toGridY = (py) => GRID_MAX - ((py - pad) / plotSize) * GRID_SPAN;

    return { width, height, dpr, size, pad, plotSize, toPxX, toPxY, toGridX, toGridY };
  }

  function drawPlaneIcon(ctx, px, py, angleRad, color = '#00ff88', scale = 1) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angleRad);
    ctx.scale(scale, scale);

    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;

    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(3, -3);
    ctx.lineTo(-4, -12);
    ctx.lineTo(-7, -12);
    ctx.lineTo(-3, -3);
    ctx.lineTo(-10, -2);
    ctx.lineTo(-13, -6);
    ctx.lineTo(-15, -6);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-15, 6);
    ctx.lineTo(-13, 6);
    ctx.lineTo(-10, 2);
    ctx.lineTo(-3, 3);
    ctx.lineTo(-7, 12);
    ctx.lineTo(-4, 12);
    ctx.lineTo(3, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBeaconPoint(ctx, px, py, timeSec, label, color, dpr, shape = 'diamond') {
    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.5);

    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.3 + pulse * 0.45;
    ctx.lineWidth = 1.8 * dpr;
    ctx.beginPath();
    ctx.arc(px, py, (12 + pulse * 4) * dpr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10 * dpr;
    const r = 7 * dpr;

    ctx.beginPath();
    if (shape === 'circle') {
      ctx.arc(px, py, r * 0.85, 0, Math.PI * 2);
    } else {
      ctx.moveTo(px, py - r);
      ctx.lineTo(px + r, py);
      ctx.lineTo(px, py + r);
      ctx.lineTo(px - r, py);
      ctx.closePath();
    }
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 2.2 * dpr, 0, Math.PI * 2);
    ctx.fill();

    if (label) {
      ctx.shadowBlur = 0;
      ctx.font = `700 ${10.5 * dpr}px "JetBrains Mono", monospace`;
      const tw = ctx.measureText(label).width;
      const lx = clamp(px - tw / 2, 8 * dpr, ctx.canvas.width - tw - 8 * dpr);
      const ly = py - 18 * dpr < 18 * dpr ? py + 26 * dpr : py - 16 * dpr;
      ctx.fillStyle = 'rgba(4, 15, 24, 0.88)';
      ctx.fillRect(lx - 4 * dpr, ly - 11 * dpr, tw + 8 * dpr, 15 * dpr);
      ctx.fillStyle = color;
      ctx.fillText(label, lx, ly);
    }
    ctx.restore();
  }

  function drawStormCloud(ctx, px, py, radiusPx, timeSec, coord, dpr) {
    ctx.save();
    const flicker = 0.5 + 0.5 * Math.sin(timeSec * 5 + coord.x);

    ctx.strokeStyle = `rgba(255, 77, 90, ${0.42 + flicker * 0.25})`;
    ctx.fillStyle = 'rgba(255, 77, 90, 0.11)';
    ctx.lineWidth = 1.5 * dpr;
    ctx.setLineDash([4 * dpr, 4 * dpr]);
    ctx.beginPath();
    ctx.arc(px, py, radiusPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(255, 92, 108, 0.45)';
    const s = radiusPx * 0.42;
    ctx.beginPath();
    ctx.arc(px - s * 0.55, py + s * 0.15, s * 0.65, 0, Math.PI * 2);
    ctx.arc(px + s * 0.55, py + s * 0.15, s * 0.62, 0, Math.PI * 2);
    ctx.arc(px, py - s * 0.3, s * 0.78, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(px + 1 * dpr, py - 5 * dpr);
    ctx.lineTo(px - 4 * dpr, py + 1 * dpr);
    ctx.lineTo(px, py + 1 * dpr);
    ctx.lineTo(px - 2 * dpr, py + 7 * dpr);
    ctx.lineTo(px + 4 * dpr, py);
    ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fill();

    ctx.font = `600 ${10 * dpr}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#ff8590';
    ctx.textAlign = 'center';
    ctx.fillText(`(${coord.x},${coord.y})`, px, py + radiusPx + 12 * dpr);
    ctx.restore();
  }

  function drawRightAngleMarker(ctx, metrics, inter, m1, m2) {
    if (!inter) return;
    if (inter.x < GRID_MIN || inter.x > GRID_MAX || inter.y < GRID_MIN || inter.y > GRID_MAX) return;
    const { toPxX, toPxY, dpr } = metrics;
    const ix = toPxX(inter.x);
    const iy = toPxY(inter.y);

    // Unit vectors in canvas space (Y inverted)
    const len1 = Math.hypot(1, -m1);
    const u1x = 1 / len1;
    const u1y = -m1 / len1;
    const len2 = Math.hypot(1, -m2);
    const u2x = 1 / len2;
    const u2y = -m2 / len2;

    const sz = 14 * dpr;
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.fillStyle = 'rgba(251, 191, 36, 0.18)';
    ctx.lineWidth = 2 * dpr;

    ctx.beginPath();
    ctx.moveTo(ix + u1x * sz, iy + u1y * sz);
    ctx.lineTo(ix + (u1x + u2x) * sz, iy + (u1y + u2y) * sz);
    ctx.lineTo(ix + u2x * sz, iy + u2y * sz);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(ix + u1x * sz, iy + u1y * sz);
    ctx.lineTo(ix + (u1x + u2x) * sz, iy + (u1y + u2y) * sz);
    ctx.lineTo(ix + u2x * sz, iy + u2y * sz);
    ctx.closePath();
    ctx.fill();

    ctx.font = `700 ${10.5 * dpr}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('90°', ix + (u1x + u2x) * sz + 4 * dpr, iy + (u1y + u2y) * sz);
    ctx.restore();
  }

  function drawCartesianGrid(ctx, metrics, minCoord, maxCoord) {
    const { pad, plotSize, toPxX, toPxY, dpr } = metrics;
    const span = maxCoord - minCoord;
    const cx = toPxX(0);
    const cy = toPxY(0);

    ctx.save();
    for (let r = 2; r <= maxCoord; r += 2) {
      ctx.strokeStyle = 'rgba(0, 255, 136, 0.06)';
      ctx.lineWidth = 1 * dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, (r / span) * plotSize, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    for (let g = minCoord; g <= maxCoord; g++) {
      const isAxis = g === 0;
      const isMajor = g % 5 === 0;
      const vx = toPxX(g);
      ctx.strokeStyle = isAxis
        ? 'rgba(0, 255, 136, 0.65)'
        : isMajor
        ? 'rgba(0, 255, 136, 0.22)'
        : 'rgba(0, 255, 136, 0.09)';
      ctx.lineWidth = (isAxis ? 1.8 : 1) * dpr;
      ctx.beginPath();
      ctx.moveTo(vx, pad);
      ctx.lineTo(vx, pad + plotSize);
      ctx.stroke();

      const hy = toPxY(g);
      ctx.beginPath();
      ctx.moveTo(pad, hy);
      ctx.lineTo(pad + plotSize, hy);
      ctx.stroke();
    }

    ctx.save();
    ctx.fillStyle = '#00ff88';
    ctx.font = `700 ${11 * dpr}px "JetBrains Mono", monospace`;
    ctx.fillText('x', pad + plotSize + 6 * dpr, cy + 4 * dpr);
    ctx.fillText('y', cx - 4 * dpr, pad - 7 * dpr);

    ctx.font = `500 ${9.5 * dpr}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(148, 195, 185, 0.78)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let g = minCoord; g <= maxCoord; g += 2) {
      if (g === 0) continue;
      ctx.fillText(String(g), toPxX(g), cy + 5 * dpr);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(g), cx - 6 * dpr, toPxY(g));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0, 255, 136, 0.85)';
    ctx.fillText('0', cx - 5 * dpr, cy + 4 * dpr);
    ctx.restore();
  }

  function drawLineSegment(ctx, metrics, m, c, color, lineWidth, dashed = false, label = '') {
    const [s1, s2] = getVisibleLineSegment(m, c);
    const { pad, plotSize, toPxX, toPxY, dpr } = metrics;

    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, pad, plotSize, plotSize);
    ctx.clip();

    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth * dpr;
    if (dashed) ctx.setLineDash([8 * dpr, 6 * dpr]);
    ctx.beginPath();
    ctx.moveTo(toPxX(s1.x), toPxY(s1.y));
    ctx.lineTo(toPxX(s2.x), toPxY(s2.y));
    ctx.stroke();
    ctx.setLineDash([]);

    if (label) {
      const midX = (s1.x + s2.x) / 2;
      const midY = (s1.y + s2.y) / 2;
      ctx.font = `700 ${10 * dpr}px "JetBrains Mono", monospace`;
      ctx.fillStyle = color;
      ctx.fillText(label, toPxX(midX) + 6 * dpr, toPxY(midY) - 6 * dpr);
    }
    ctx.restore();
  }

  function renderFlightAnimation(ctx, metrics, dt, lineM) {
    const f = state.flight;
    const { toPxX, toPxY, dpr } = metrics;
    const slopeAngle = Math.atan2(-lineM, 1);

    if (state.isFlying) {
      f.elapsed += dt * 1000;
      const t = clamp(f.elapsed / f.duration, 0, 1);
      const curX = f.start.x + (f.end.x - f.start.x) * t;
      const curY = f.start.y + (f.end.y - f.start.y) * t;

      if (Math.random() < 0.65) f.particles.push({ x: curX, y: curY, life: 1.0 });

      ctx.save();
      ctx.strokeStyle = '#00ff88';
      ctx.lineWidth = 2.5 * dpr;
      ctx.beginPath();
      ctx.moveTo(toPxX(f.start.x), toPxY(f.start.y));
      ctx.lineTo(toPxX(curX), toPxY(curY));
      ctx.stroke();
      ctx.restore();

      for (let i = f.particles.length - 1; i >= 0; i--) {
        const p = f.particles[i];
        p.life -= dt * 1.8;
        if (p.life <= 0) {
          f.particles.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(0, 255, 136, ${(p.life * 0.5).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(toPxX(p.x), toPxY(p.y), 2.5 * dpr * p.life, 0, Math.PI * 2);
        ctx.fill();
      }

      drawPlaneIcon(ctx, toPxX(curX), toPxY(curY), slopeAngle, '#00ff88', dpr * 0.95);

      if (t >= 1 && !f.resolved) {
        f.resolved = true;
        resolveFlight(f);
      }
    } else {
      const ok = f.outcome === 'land' || (f.customOutcome && f.customOutcome.endsWith('_ok'));
      drawPlaneIcon(ctx, toPxX(f.end.x), toPxY(f.end.y), slopeAngle, ok ? '#00ff88' : '#ff4d5a', dpr * 0.95);
    }
  }

  function renderRadarCanvas(now) {
    const dt = Math.min(0.05, (now - state.lastFrameTime) / 1000);
    state.lastFrameTime = now;
    const timeSec = now / 1000;
    state.sweepAngle = (state.sweepAngle + dt * 0.9) % (Math.PI * 2);

    if (state.screen === 'radar') {
      const canvas = dom.radarCanvas;
      const ctx = canvas.getContext('2d');
      const metrics = getCanvasMetrics(canvas);
      const { width, height, dpr, pad, plotSize, toPxX, toPxY } = metrics;

      ctx.fillStyle = '#02080d';
      ctx.fillRect(0, 0, width, height);

      // Radar Sweep Cone
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad, pad, plotSize, plotSize);
      ctx.clip();

      const originX = toPxX(0);
      const originY = toPxY(0);
      const maxRadius = plotSize * 0.78;
      const sweepWidth = 0.55;
      for (let i = 0; i < 14; i++) {
        const a0 = state.sweepAngle - (i / 14) * sweepWidth;
        const a1 = state.sweepAngle - ((i + 1) / 14) * sweepWidth;
        ctx.fillStyle = `rgba(0, 255, 136, ${((1 - i / 14) * 0.085).toFixed(4)})`;
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.arc(originX, originY, maxRadius, a1, a0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(0, 255, 136, 0.32)';
      ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(originX + Math.cos(state.sweepAngle) * maxRadius, originY + Math.sin(state.sweepAngle) * maxRadius);
      ctx.stroke();
      ctx.restore();

      drawCartesianGrid(ctx, metrics, GRID_MIN, GRID_MAX);

      const mission = getActiveMission();
      const unitPx = plotSize / GRID_SPAN;

      // ---- SECTOR-SPECIFIC RENDERING ----
      if (state.sectorId === 1) {
        if (state.sector1Level === 2) {
          ctx.save();
          ctx.strokeStyle = 'rgba(0, 255, 136, 0.65)';
          ctx.lineWidth = 1.5 * dpr;
          ctx.beginPath();
          ctx.arc(originX, originY, 6 * dpr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        for (const storm of mission.storms) {
          drawStormCloud(ctx, toPxX(storm.x), toPxY(storm.y), STORM_RADIUS * unitPx, timeSec, storm, dpr);
        }
        drawBeaconPoint(ctx, toPxX(mission.airport.x), toPxY(mission.airport.y), timeSec, `Bandara (${mission.airport.x},${mission.airport.y})`, '#00e5ff', dpr);
        drawLineSegment(ctx, metrics, state.m, state.c, state.isFlying ? 'rgba(251,191,36,0.45)' : 'rgba(251,191,36,0.85)', 2.2, true);

        if (state.flight) {
          renderFlightAnimation(ctx, metrics, dt, state.m);
        } else {
          const [s1, s2] = getVisibleLineSegment(state.m, state.c);
          const dx = s2.x - s1.x;
          const dy = s2.y - s1.y;
          const len = Math.hypot(dx, dy) || 1;
          const inset = Math.min(0.65, len * 0.15);
          drawPlaneIcon(ctx, toPxX(s1.x + (dx / len) * inset), toPxY(s1.y + (dy / len) * inset), Math.atan2(-state.m, 1), '#00ff88', dpr * 0.95);
        }
      } else if (state.sectorId === 2) {
        // Draw target line & cruising unknown aircraft
        const { m, c } = mission.line;
        drawLineSegment(ctx, metrics, m, c, 'rgba(0, 229, 255, 0.78)', 2.4, false);

        for (const pt of mission.highlightPoints || []) {
          drawBeaconPoint(ctx, toPxX(pt.x), toPxY(pt.y), timeSec, pt.label, '#00ff88', dpr, 'circle');
        }

        // Cruising aircraft oscillating smoothly along visible segment
        const [s1, s2] = getVisibleLineSegment(m, c);
        const cruiseT = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(timeSec * 0.9));
        const pxGrid = s1.x + (s2.x - s1.x) * cruiseT;
        const pyGrid = s1.y + (s2.y - s1.y) * cruiseT;
        const px = toPxX(pxGrid);
        const py = toPxY(pyGrid);
        drawPlaneIcon(ctx, px, py, Math.atan2(-m, 1), state.lockEffect ? '#00ff88' : '#fbbf24', dpr * 0.95);

        // Lock-on reticle animation when correct!
        if (state.lockEffect) {
          state.lockEffect.progress = Math.min(1, state.lockEffect.progress + dt * 2.2);
          const boxR = (38 - state.lockEffect.progress * 18) * dpr;
          ctx.save();
          ctx.strokeStyle = '#00ff88';
          ctx.lineWidth = 2.2 * dpr;
          ctx.strokeRect(px - boxR, py - boxR, boxR * 2, boxR * 2);
          ctx.font = `700 ${10 * dpr}px "JetBrains Mono", monospace`;
          ctx.fillStyle = '#00ff88';
          ctx.fillText('LOCKED', px + boxR + 5 * dpr, py + 3 * dpr);
          ctx.restore();
        }
      } else if (state.sectorId === 3) {
        // Hide dashed preview BEFORE launch!
        if (state.flight) {
          const lineColor =
            state.flight.customOutcome === 'sector3_ok' ? 'rgba(0, 255, 136, 0.65)' : 'rgba(255, 77, 90, 0.75)';
          drawLineSegment(ctx, metrics, state.m, state.c, lineColor, 2.2, true);
          renderFlightAnimation(ctx, metrics, dt, state.m);
        } else {
          drawPlaneIcon(
            ctx,
            toPxX(mission.point.x),
            toPxY(mission.point.y),
            Math.atan2(-mission.targetM, 1),
            '#00ff88',
            dpr * 0.95
          );
        }
        drawBeaconPoint(
          ctx,
          toPxX(mission.point.x),
          toPxY(mission.point.y),
          timeSec,
          `(${mission.point.x},${mission.point.y})`,
          '#00e5ff',
          dpr,
          'circle'
        );
      } else if (state.sectorId === 4) {
        drawBeaconPoint(ctx, toPxX(mission.p1.x), toPxY(mission.p1.y), timeSec, `Asal (${mission.p1.x},${mission.p1.y})`, '#fbbf24', dpr);
        drawBeaconPoint(ctx, toPxX(mission.p2.x), toPxY(mission.p2.y), timeSec, `Tujuan (${mission.p2.x},${mission.p2.y})`, '#00e5ff', dpr);
        drawLineSegment(ctx, metrics, state.m, state.c, 'rgba(251, 191, 36, 0.85)', 2.2, true);

        if (state.flight) {
          renderFlightAnimation(ctx, metrics, dt, state.m);
        } else {
          drawPlaneIcon(ctx, toPxX(mission.p1.x), toPxY(mission.p1.y), Math.atan2(-state.m, 1), '#00ff88', dpr * 0.95);
        }
      } else if (state.sectorId === 5) {
        // Draw Line A (Cyan)
        drawLineSegment(ctx, metrics, mission.lineA.m, mission.lineA.c, '#00e5ff', 2.6, false, 'Pesawat A');

        // Draw Line B after submit
        if (state.sector5Visual) {
          const { lineB, correct, intersection, relation } = state.sector5Visual;
          drawLineSegment(
            ctx,
            metrics,
            lineB.m,
            lineB.c,
            correct ? '#00ff88' : '#ff4d5a',
            2.6,
            true,
            'Pesawat B'
          );
          if (correct && relation === 'perpendicular' && intersection) {
            drawRightAngleMarker(ctx, metrics, intersection, mission.lineA.m, lineB.m);
          }
          if (state.flight) {
            renderFlightAnimation(ctx, metrics, dt, lineB.m);
          }
        } else {
          drawPlaneIcon(ctx, toPxX(0), toPxY(mission.lineBC), 0, '#fbbf24', dpr * 0.9);
        }
      } else if (state.sectorId === 6) {
        // Boss: Line A + Target Point + Student Line B
        drawLineSegment(ctx, metrics, mission.lineA.m, mission.lineA.c, '#00e5ff', 2.6, false, 'Pesawat A');
        drawBeaconPoint(
          ctx,
          toPxX(mission.point.x),
          toPxY(mission.point.y),
          timeSec,
          `Bandara (${mission.point.x},${mission.point.y})`,
          '#fbbf24',
          dpr
        );
        drawLineSegment(ctx, metrics, state.m, state.c, 'rgba(0, 255, 136, 0.8)', 2.2, true);

        if (state.sector6RightAngle) {
          drawRightAngleMarker(ctx, metrics, state.sector6RightAngle, mission.lineA.m, state.m);
        }

        if (state.flight) {
          renderFlightAnimation(ctx, metrics, dt, state.m);
        } else {
          const [s1, s2] = getVisibleLineSegment(state.m, state.c);
          const dx = s2.x - s1.x;
          const dy = s2.y - s1.y;
          const len = Math.hypot(dx, dy) || 1;
          const inset = Math.min(0.65, len * 0.15);
          drawPlaneIcon(ctx, toPxX(s1.x + (dx / len) * inset), toPxY(s1.y + (dy / len) * inset), Math.atan2(-state.m, 1), '#00ff88', dpr * 0.95);
        }
      }

      // Hover crosshair
      if (state.cursorGrid.inside) {
        const gx = state.cursorGrid.x;
        const gy = state.cursorGrid.y;
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.28)';
        ctx.lineWidth = 1 * dpr;
        ctx.setLineDash([3 * dpr, 3 * dpr]);
        ctx.beginPath();
        ctx.moveTo(toPxX(gx), pad);
        ctx.lineTo(toPxX(gx), pad + plotSize);
        ctx.moveTo(pad, toPxY(gy));
        ctx.lineTo(pad + plotSize, toPxY(gy));
        ctx.stroke();
        ctx.restore();
      }
    }

    if (state.hintOpen) {
      renderHintCanvas(dt);
    }

    requestAnimationFrame(renderRadarCanvas);
  }

  // =========================================================================
  // 12. INTERACTIVE HINT VISUAL LAB (SEKTOR 1)
  // =========================================================================
  function renderHintCanvas(dt) {
    if (state.hintDemoMode === 'c') {
      state.hintDemoPhase += dt * 1.6;
      const valC = Math.round(Math.sin(state.hintDemoPhase) * 5);
      if (valC !== state.hintC) {
        state.hintC = valC;
        dom.hintSliderC.value = valC;
        updateHintReadout();
      }
    } else if (state.hintDemoMode === 'm') {
      state.hintDemoPhase += dt * 1.4;
      const snappedM = Math.round(Math.sin(state.hintDemoPhase) * 2.5 * 2) / 2;
      if (snappedM !== state.hintM) {
        state.hintM = snappedM;
        dom.hintSliderM.value = snappedM;
        updateHintReadout();
      }
    }

    const canvas = dom.hintCanvas;
    const ctx = canvas.getContext('2d');
    const metrics = getCanvasMetrics(canvas);
    const { width, height, dpr, pad, plotSize, toPxX, toPxY } = metrics;

    ctx.fillStyle = '#02080d';
    ctx.fillRect(0, 0, width, height);
    drawCartesianGrid(ctx, metrics, GRID_MIN, GRID_MAX);

    const m = state.hintM;
    const c = state.hintC;
    const [s1, s2] = getVisibleLineSegment(m, c);

    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, pad, plotSize, plotSize);
    ctx.clip();

    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 3 * dpr;
    ctx.beginPath();
    ctx.moveTo(toPxX(s1.x), toPxY(s1.y));
    ctx.lineTo(toPxX(s2.x), toPxY(s2.y));
    ctx.stroke();

    const stepX = 2;
    const targetY = m * stepX + c;
    if (targetY >= -9 && targetY <= 9 && c >= -9 && c <= 9 && m !== 0) {
      const p0x = toPxX(0);
      const p0y = toPxY(c);
      const pMidX = toPxX(stepX);
      const pMidY = toPxY(c);
      const pTopX = toPxX(stepX);
      const pTopY = toPxY(targetY);

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8 * dpr;
      ctx.setLineDash([4 * dpr, 3 * dpr]);
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.lineTo(pMidX, pMidY);
      ctx.lineTo(pTopX, pTopY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = `700 ${10 * dpr}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`Δx=+${stepX}`, (p0x + pMidX) / 2 - 14 * dpr, pMidY + (m > 0 ? 14 * dpr : -6 * dpr));
      ctx.fillText(`Δy=${m * stepX > 0 ? '+' : ''}${formatNumber(m * stepX)}`, pTopX + 5 * dpr, (pMidY + pTopY) / 2);
    }

    const cx = toPxX(0);
    const cy = toPxY(c);
    ctx.fillStyle = '#00ff88';
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5 * dpr, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `700 ${11 * dpr}px "JetBrains Mono", monospace`;
    ctx.fillText(`(0, ${c})`, cx + 8 * dpr, cy - 6 * dpr);
    ctx.restore();
  }

  function updateHintReadout() {
    dom.hintValM.textContent = formatNumber(state.hintM);
    dom.hintValC.textContent = formatNumber(state.hintC);
    renderMath(dom.hintEquationKatex, buildEquationLatex(state.hintM, state.hintC));
  }

  function openVisualSimulator() {
    state.hintOpen = true;
    state.hintM = 1;
    state.hintC = 0;
    state.hintDemoMode = null;
    dom.hintSliderM.value = 1;
    dom.hintSliderC.value = 0;
    updateHintReadout();
    dom.hintModal.classList.remove('hidden');
    dom.hintModal.classList.add('flex');
  }

  function closeVisualSimulator() {
    state.hintOpen = false;
    state.hintDemoMode = null;
    dom.hintModal.classList.add('hidden');
    dom.hintModal.classList.remove('flex');
  }

  // =========================================================================
  // 13. INPUT HELPERS & EVENT BINDING
  // =========================================================================
  function setM(val) {
    if (state.isFlying) return;
    if (state.sectorId === 1 && SECTORS[1].levels[state.sector1Level].lockM) return;
    const parsed = parseFloat(val);
    if (Number.isNaN(parsed)) return;
    state.m = clamp(Math.round(parsed * 2) / 2, -5, 5);
    state.flight = null;
    syncEquationControls();
    updateEquationDisplay();
  }

  function setC(val) {
    if (state.isFlying) return;
    if (state.sectorId === 1 && SECTORS[1].levels[state.sector1Level].lockC) return;
    const parsed = parseFloat(val);
    if (Number.isNaN(parsed)) return;
    state.c = clamp(Math.round(parsed), -10, 10);
    state.flight = null;
    syncEquationControls();
    updateEquationDisplay();
  }

  function bindEvents() {
    // Mission Map Controls
    dom.toggleTeacherMode.addEventListener('change', (e) => {
      progress.teacherMode = e.target.checked;
      saveProgress();
      renderMissionMap();
    });

    dom.btnResetProgress.addEventListener('click', () => {
      if (confirm('Hapus seluruh progres sektor, skor terbaik, dan pangkat ATC?')) {
        progress.completedSectors.clear();
        progress.bestScores = {};
        progress.teacherMode = false;
        saveProgress();
        renderMissionMap();
      }
    });

    dom.btnBackMap.addEventListener('click', showMissionMap);

    // Sektor 1 Level Tabs
    dom.levelTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.sectorId === 1) {
          loadSector1Level(Number(btn.dataset.levelBtn), true);
        }
      });
    });

    // Mode A: Equation Controls
    dom.sliderM.addEventListener('input', (e) => setM(e.target.value));
    dom.inputM.addEventListener('input', (e) => {
      const v = e.target.value.trim();
      if (v === '' || v === '-' || v.endsWith('.')) return;
      const parsed = parseFloat(v);
      if (!Number.isNaN(parsed) && !dom.inputM.disabled && !state.isFlying) {
        state.m = clamp(Math.round(parsed * 2) / 2, -5, 5);
        dom.sliderM.value = state.m;
        state.flight = null;
        updateEquationDisplay();
      }
    });
    dom.inputM.addEventListener('change', (e) => setM(e.target.value));
    dom.btnMDec.addEventListener('click', () => setM(state.m - 0.5));
    dom.btnMInc.addEventListener('click', () => setM(state.m + 0.5));

    dom.sliderC.addEventListener('input', (e) => setC(e.target.value));
    dom.inputC.addEventListener('input', (e) => {
      const v = e.target.value.trim();
      if (v === '' || v === '-') return;
      const parsed = parseInt(v, 10);
      if (!Number.isNaN(parsed) && !dom.inputC.disabled && !state.isFlying) {
        state.c = clamp(parsed, -10, 10);
        dom.sliderC.value = state.c;
        state.flight = null;
        updateEquationDisplay();
      }
    });
    dom.inputC.addEventListener('change', (e) => setC(e.target.value));
    dom.btnCDec.addEventListener('click', () => setC(state.c - 1));
    dom.btnCInc.addEventListener('click', () => setC(state.c + 1));
    dom.btnFly.addEventListener('click', launchEquationPlane);

    // Mode B: Gradient Controls (Sektor 2 & 5)
    dom.inputGradientText.addEventListener('input', (e) => {
      const sym = state.sectorId === 5 ? 'm_2' : 'm';
      renderMath(dom.gradKatexPreview, rawToKatexGradient(e.target.value, sym));
    });
    dom.gradQuickChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        if (state.isFlying) return;
        dom.inputGradientText.value = chip.dataset.gradChip;
        const sym = state.sectorId === 5 ? 'm_2' : 'm';
        renderMath(dom.gradKatexPreview, rawToKatexGradient(dom.inputGradientText.value, sym));
      });
    });
    dom.btnSubmitGradient.addEventListener('click', handleGradientSubmit);

    // Reset current mission
    dom.btnResetMission.addEventListener('click', () => {
      if (!state.isFlying) loadCurrentMission();
    });

    // Sound toggle
    dom.btnSound.addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      dom.iconSoundOn.classList.toggle('hidden', !state.soundEnabled);
      dom.iconSoundOff.classList.toggle('hidden', state.soundEnabled);
    });

    // Cursor tracking on radar canvas
    dom.radarCanvas.addEventListener('mousemove', (e) => {
      const rect = dom.radarCanvas.getBoundingClientRect();
      const metrics = getCanvasMetrics(dom.radarCanvas);
      const px = (e.clientX - rect.left) * metrics.dpr;
      const py = (e.clientY - rect.top) * metrics.dpr;
      const gx = Math.round(metrics.toGridX(px) * 2) / 2;
      const gy = Math.round(metrics.toGridY(py) * 2) / 2;

      if (gx >= GRID_MIN && gx <= GRID_MAX && gy >= GRID_MIN && gy <= GRID_MAX) {
        state.cursorGrid = { x: gx, y: gy, inside: true };
        dom.cursorCoords.textContent = `(${formatNumber(gx)}, ${formatNumber(gy)})`;
      } else {
        state.cursorGrid.inside = false;
      }
    });
    dom.radarCanvas.addEventListener('mouseleave', () => {
      state.cursorGrid.inside = false;
    });

    // Formula Hint Modal (All Sectors)
    dom.btnOpenFormulaHint.addEventListener('click', openFormulaHintModal);
    dom.btnCloseFormulaHint.addEventListener('click', closeFormulaHintModal);
    dom.formulaHintModal.addEventListener('click', (e) => {
      if (e.target === dom.formulaHintModal) closeFormulaHintModal();
    });
    dom.btnJumpSimulator.addEventListener('click', () => {
      closeFormulaHintModal();
      openVisualSimulator();
    });

    // Visual Hint Simulator Modal (Sektor 1)
    dom.btnOpenHint.addEventListener('click', openVisualSimulator);
    dom.btnCloseHint.addEventListener('click', closeVisualSimulator);
    dom.hintModal.addEventListener('click', (e) => {
      if (e.target === dom.hintModal) closeVisualSimulator();
    });
    dom.btnDemoC.addEventListener('click', () => {
      state.hintM = 1;
      dom.hintSliderM.value = 1;
      state.hintDemoMode = 'c';
      state.hintDemoPhase = 0;
      dom.hintCaption.textContent = 'Demo c: Garis bergeser naik-turun sejajar tanpa mengubah kemiringan!';
      updateHintReadout();
    });
    dom.btnDemoM.addEventListener('click', () => {
      state.hintC = 0;
      dom.hintSliderC.value = 0;
      state.hintDemoMode = 'm';
      state.hintDemoPhase = 0;
      dom.hintCaption.textContent = 'Demo m: Garis berputar pada poros (0, c) saat gradien m berubah!';
      updateHintReadout();
    });
    dom.hintSliderM.addEventListener('input', (e) => {
      state.hintDemoMode = null;
      state.hintM = parseFloat(e.target.value);
      dom.hintCaption.textContent = `Menguji gradien m = ${formatNumber(state.hintM)} secara manual.`;
      updateHintReadout();
    });
    dom.hintSliderC.addEventListener('input', (e) => {
      state.hintDemoMode = null;
      state.hintC = parseInt(e.target.value, 10);
      dom.hintCaption.textContent = `Menguji konstanta c = ${state.hintC} (titik potong sumbu-y di (0, ${state.hintC})).`;
      updateHintReadout();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (state.hintOpen) closeVisualSimulator();
        if (!dom.formulaHintModal.classList.contains('hidden')) closeFormulaHintModal();
      } else if (
        e.key === 'Enter' &&
        state.screen === 'radar' &&
        !state.hintOpen &&
        dom.formulaHintModal.classList.contains('hidden') &&
        dom.resultModal.classList.contains('hidden')
      ) {
        if (state.sectorId === 2 || state.sectorId === 5) {
          handleGradientSubmit();
        } else if (document.activeElement?.tagName !== 'BUTTON') {
          launchEquationPlane();
        }
      }
    });
  }

  // =========================================================================
  // 14. BOOTSTRAP
  // =========================================================================
  function init() {
    loadProgress();
    bindEvents();
    showMissionMap();
    requestAnimationFrame(renderRadarCanvas);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
