// 飛行學院：照家長提供的 V0.3 原型原樣搬入（2026-12-05，來源 labs/flight-v03/record.js，內容未改）。
// A run keeps transition times and two input accumulators. No frame or pointer
// samples are retained. All public timestamps are UTC ISO strings, durations ms.
const MAX_FULLSCREEN_EVENTS = 32;
const stamp = () => new Date().toISOString();
const elapsed = () => performance.now();

function newSessionId() {
  const api = globalThis.crypto;
  if (api.randomUUID) return api.randomUUID();
  // getRandomValues also works in browsers serving the game over local HTTP.
  const bytes = api.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const digits = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  return [digits.slice(0, 8), digits.slice(8, 12), digits.slice(12, 16), digits.slice(16, 20), digits.slice(20)].join('-');
}

function appendRecent(list, event) {
  if (list.length === MAX_FULLSCREEN_EVENTS) list.shift();
  list.push(event);
}

function summarizeCheckpoints(flight, started, terminal) {
  const rows = [1, 2, 3].map(checkpoint => ({
    checkpoint, attempts: 0, failures: 0, passed: false, inProgress: false
  }));
  let failures = 0;
  for (const result of flight.checkpointResults || flight.attempts || []) {
    const row = rows[result.checkpoint - 1];
    row.attempts++;
    if (result.passed) row.passed = true;
    else {
      row.failures++;
      failures++;
    }
  }
  // Every failure ends an attempt. Only pressing retry opens its successor.
  // A started challenge still counts when the player exits part-way through it.
  const active = rows[flight.passed || 0];
  if (started && active && !flight.won && failures === (flight.retries || 0)) {
    active.attempts++;
    active.inProgress = !terminal;
  }
  return rows;
}

export function createRunRecord() {
  const sessionId = newSessionId();
  const createdAt = stamp();
  const requests = [], changes = [];
  let requestCount = 0, changeCount = 0;
  let preparationStartedAt = null, preparationCompletedAt = null, flightStartedAt = null;
  let outcome = 'incomplete', endedAt = null;
  const activeMs = { practice: 0, flight: 0 };
  const first = { practice: null, flight: null };
  let activePhase = null, activeSince = 0;

  function stopJoystick(now = elapsed()) {
    if (!activePhase) return;
    activeMs[activePhase] += now - activeSince;
    activePhase = null;
  }
  function duration(phase, now) {
    return Math.round(activeMs[phase] + (phase === activePhase ? now - activeSince : 0));
  }
  return {
    sessionId,
    fullscreenRequest(source, apiCalled=true) {
      const event = { id: ++requestCount, source, apiCalled, requestedAt: stamp(), result: 'pending', resultAt: null };
      appendRecent(requests, event);
      return event.id;
    },
    fullscreenResult(id, status, detail) {
      const event = requests.find(entry => entry.id === id);
      if (!event || event.result !== 'pending') return;
      event.resultAt = stamp();
      event.result = status;
      if (detail) event.detail = String(detail).slice(0, 160);
    },
    fullscreenChange(active) {
      appendRecent(changes, { active, at: stamp() });
      changeCount++;
    },
    preparationStarted() {
      if (endedAt || flightStartedAt) return;
      preparationStartedAt ??= stamp();
      preparationCompletedAt = null;
    },
    preparationCompleted() {
      if (!preparationStartedAt || endedAt || flightStartedAt) return;
      preparationCompletedAt ??= stamp();
      stopJoystick();
    },
    flightStarted() {
      if (!preparationCompletedAt || endedAt) return;
      flightStartedAt ??= stamp();
      stopJoystick();
    },
    joystick(phase, x, y) {
      // A 5% threshold excludes neutral touches and centre jitter on both axes.
      const eligible = !endedAt && ((phase === 'practice' && preparationStartedAt && !preparationCompletedAt) ||
        (phase === 'flight' && flightStartedAt));
      const next = eligible && (Math.abs(x) > .05 || Math.abs(y) > .05) ? phase : null;
      if (next === activePhase) return;
      const now = elapsed();
      stopJoystick(now);
      if (!next) return;
      first[next] ??= stamp();
      activeSince = now;
      activePhase = next;
    },
    stopJoystick,
    end(result) {
      if (endedAt) return;
      stopJoystick();
      endedAt = stamp();
      outcome = result;
    },
    fields(gameState, flight = {}) {
      const now = elapsed();
      return {
        sessionId, gameVersion: 'V0.3', handlingRevision: 'gentle-turn-1', tunnelRule: 'whole-aircraft-plus-margin',
        createdAt, preparationStartedAt, preparationCompletedAt, flightStartedAt, endedAt,
        exportState: gameState, outcome,
        fullscreen: {
          requestCount, requests: requests.map(item => ({ ...item })),
          changeCount, changes: changes.map(item => ({ ...item })),
          maxRetainedPerList: MAX_FULLSCREEN_EVENTS
        },
        firstEffectiveJoystickAt: first.flight,
        joystickActiveMs: duration('flight', now),
        practiceFirstEffectiveJoystickAt: first.practice,
        practiceJoystickActiveMs: duration('practice', now),
        checkpointSummary: summarizeCheckpoints(flight, !!flightStartedAt, !!endedAt)
      };
    }
  };
}
