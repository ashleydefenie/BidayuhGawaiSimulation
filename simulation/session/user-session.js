export const USER_STORAGE_KEY = "adat-gawai-current-user-v1";
export const STATS_STORAGE_KEY = "adat-gawai-simulation-stats-v1";

export const SIMULATION_IDS = Object.freeze(["oran", "papau", "padawan", "serian"]);

export const SIMULATION_LABELS = Object.freeze({
  oran: "Gawia Poris Oran",
  papau: "Gawia Papau",
  padawan: "Gawai Panggah",
  serian: "Gawai Mparing Sawa"
});

// Keep login and play counts usable in this tab if the browser blocks storage
// or allows reads but rejects writes. Isolate independent storage instances.
const fallbackByStorage = new WeakMap();
const unavailableStorage = {};

function resolveStorage(storage) {
  if (storage) return storage;
  try { return globalThis.localStorage ?? unavailableStorage; }
  catch { return unavailableStorage; }
}

function safeRead(storage, key) {
  const target = resolveStorage(storage);
  const fallback = fallbackByStorage.get(target);
  if (fallback?.has(key)) return fallback.get(key);
  try { return target.getItem(key); }
  catch { return null; }
}

function safeWrite(storage, key, value) {
  const target = resolveStorage(storage);
  try {
    if (value === null) target.removeItem(key);
    else target.setItem(key, value);
    fallbackByStorage.get(target)?.delete(key);
  } catch {
    if (!fallbackByStorage.has(target)) fallbackByStorage.set(target, new Map());
    fallbackByStorage.get(target).set(key, value);
  }
}

function emptyEntry() {
  return { users: [], totalPlays: 0, records: [] };
}

function normalizeEntry(entry) {
  if (!entry || typeof entry !== "object") return emptyEntry();
  const users = Array.isArray(entry.users)
    ? [...new Set(entry.users.map((name) => String(name ?? "").trim()).filter(Boolean))]
    : [];
  const records = Array.isArray(entry.records)
    ? entry.records
      .filter((record) => record && typeof record.username === "string" && record.username.trim())
      .map((record) => ({
        username: record.username.trim(),
        firstPlayedAt: typeof record.firstPlayedAt === "string" ? record.firstPlayedAt : "",
        lastPlayedAt: typeof record.lastPlayedAt === "string" ? record.lastPlayedAt : "",
        plays: Number.isFinite(record.plays) && record.plays > 0 ? Math.floor(record.plays) : 1
      }))
    : [];
  for (const record of records) {
    if (!users.includes(record.username)) users.push(record.username);
  }
  const totalFromRecords = records.reduce((sum, record) => sum + record.plays, 0);
  const totalPlays = Number.isFinite(entry.totalPlays) && entry.totalPlays >= totalFromRecords
    ? Math.floor(entry.totalPlays)
    : Math.max(totalFromRecords, users.length);
  return { users, totalPlays, records };
}

function readStatsMap(storage) {
  const raw = safeRead(storage, STATS_STORAGE_KEY);
  let parsed = {};
  if (raw) {
    try {
      const value = JSON.parse(raw);
      if (value && typeof value === "object" && !Array.isArray(value)) parsed = value;
    } catch {
      parsed = {};
    }
  }
  return Object.fromEntries(SIMULATION_IDS.map((id) => [id, normalizeEntry(parsed[id])]));
}

function writeStatsMap(storage, statsMap) {
  safeWrite(storage, STATS_STORAGE_KEY, JSON.stringify(statsMap));
}

export function getCurrentUsername(storage) {
  const value = safeRead(storage, USER_STORAGE_KEY);
  return typeof value === "string" ? value.trim() : "";
}

export function loginUsername(username, storage) {
  const trimmed = String(username ?? "").trim();
  if (!trimmed) {
    return { ok: false, username: "", message: "Please enter a username before continuing." };
  }
  safeWrite(storage, USER_STORAGE_KEY, trimmed);
  return { ok: true, username: trimmed, message: `Logged in as ${trimmed}.` };
}

export function logoutUsername(storage) {
  safeWrite(storage, USER_STORAGE_KEY, null);
}

export function getSimulationStats(simulationId, storage) {
  const map = readStatsMap(storage);
  const entry = map[simulationId] ?? emptyEntry();
  return {
    simulationId,
    userCount: entry.users.length,
    totalPlays: entry.totalPlays,
    users: [...entry.users],
    records: entry.records.map((record) => ({ ...record }))
  };
}

export function getAllSimulationStats(storage) {
  const map = readStatsMap(storage);
  return Object.fromEntries(SIMULATION_IDS.map((id) => {
    const entry = map[id];
    return [id, {
      simulationId: id,
      userCount: entry.users.length,
      totalPlays: entry.totalPlays,
      users: [...entry.users],
      records: entry.records.map((record) => ({ ...record }))
    }];
  }));
}

export function recordSimulationPlay(simulationId, username, storage) {
  if (!SIMULATION_IDS.includes(simulationId)) {
    throw new Error(`Unknown simulation id: ${simulationId}`);
  }
  const activeUsername = String(username ?? getCurrentUsername(storage)).trim();
  if (!activeUsername) {
    return { recorded: false, username: "", stats: getSimulationStats(simulationId, storage) };
  }
  const map = readStatsMap(storage);
  const entry = map[simulationId] ?? emptyEntry();
  const now = new Date().toISOString();
  if (!entry.users.includes(activeUsername)) entry.users.push(activeUsername);
  entry.totalPlays += 1;
  const existing = entry.records.find((record) => record.username === activeUsername);
  if (existing) {
    existing.plays += 1;
    existing.lastPlayedAt = now;
  } else {
    entry.records.push({
      username: activeUsername,
      firstPlayedAt: now,
      lastPlayedAt: now,
      plays: 1
    });
  }
  map[simulationId] = entry;
  writeStatsMap(storage, map);
  return {
    recorded: true,
    username: activeUsername,
    stats: getSimulationStats(simulationId, storage)
  };
}

export function formatSimulationStatSummary(stats) {
  const userWord = stats.userCount === 1 ? "user" : "users";
  const playWord = stats.totalPlays === 1 ? "play" : "plays";
  return stats.totalPlays > 0
    ? `${stats.userCount} ${userWord} · ${stats.totalPlays} ${playWord}`
    : "0 users played";
}

function createEl(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

export function mountSimulationFrontPage({
  simulationId,
  menuRoot = document.querySelector("#main-menu"),
  onPlayerChange,
  showFeedback
} = {}) {
  const titleBlock = menuRoot?.querySelector(".menu-title-block");
  const menuActions = titleBlock?.querySelector(".menu-actions");
  if (!titleBlock || !menuActions) {
    return {
      ensureLoggedIn: () => Boolean(getCurrentUsername()),
      recordPlay: () => recordSimulationPlay(simulationId),
      refresh: () => {}
    };
  }

  const panel = createEl("section", "sim-user-panel");
  panel.setAttribute("aria-label", "Player login and simulation play record");

  const activeRow = createEl("div", "sim-user-active");
  const activeLabel = createEl("span", "sim-user-label");
  const switchButton = createEl("button", "sim-user-switch", "Switch user");
  switchButton.type = "button";
  activeRow.append(activeLabel, switchButton);

  const form = createEl("form", "sim-user-form");
  const inputLabel = createEl("label", "sim-sr-only", "Username");
  const inputId = `sim-username-${simulationId}`;
  inputLabel.htmlFor = inputId;
  const input = createEl("input", "sim-user-input");
  input.id = inputId;
  input.type = "text";
  input.placeholder = "Enter username (no restrictions)";
  input.autocomplete = "username";
  const submitButton = createEl("button", "sim-user-submit", "Log in");
  submitButton.type = "submit";
  form.append(inputLabel, input, submitButton);

  const hint = createEl("p", "sim-user-hint");
  hint.hidden = true;

  const statsRow = createEl("div", "sim-user-stats");
  const statsHeading = createEl("span", "sim-stats-label", `${SIMULATION_LABELS[simulationId] ?? "Simulation"} plays:`);
  const statsValue = createEl("strong", "sim-stats-value");
  statsRow.append(statsHeading, statsValue);

  panel.append(activeRow, form, hint, statsRow);
  titleBlock.insertBefore(panel, menuActions);

  let editingUser = !getCurrentUsername();

  function refresh() {
    const username = getCurrentUsername();
    const stats = getSimulationStats(simulationId);
    const showForm = editingUser || !username;
    if (!menuRoot.hidden) onPlayerChange?.(showForm ? "" : username);
    activeRow.hidden = showForm;
    form.hidden = !showForm;
    if (username) {
      activeLabel.replaceChildren(
        document.createTextNode("Player: "),
        createEl("strong", "", username)
      );
    }
    const playCount = String(stats.totalPlays);
    statsValue.textContent = playCount;
  }

  function showHint(message) {
    hint.textContent = message;
    hint.hidden = !message;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = loginUsername(input.value);
    if (!result.ok) {
      showHint(result.message);
      input.focus();
      showFeedback?.(result.message);
      return;
    }
    editingUser = false;
    showHint("");
    refresh();
    showFeedback?.(result.message);
  });

  switchButton.addEventListener("click", () => {
    editingUser = true;
    input.value = getCurrentUsername();
    showHint("Enter any username to switch player.");
    refresh();
    input.focus();
    input.select();
  });

  window.addEventListener("storage", (event) => {
    if (event.key === USER_STORAGE_KEY || event.key === STATS_STORAGE_KEY) {
      editingUser = !getCurrentUsername();
      refresh();
    }
  });
  window.addEventListener("focus", refresh);

  refresh();

  return {
    ensureLoggedIn() {
      const current = getCurrentUsername();
      if (current && !editingUser) {
        showHint("");
        return true;
      }
      if (input.value.trim()) {
        const result = loginUsername(input.value);
        if (result.ok) {
          editingUser = false;
          showHint("");
          refresh();
          return true;
        }
      }
      editingUser = true;
      refresh();
      const message = "Please enter your username before playing this simulation.";
      showHint(message);
      showFeedback?.(message);
      input.focus();
      return false;
    },
    recordPlay() {
      const result = recordSimulationPlay(simulationId);
      refresh();
      return result;
    },
    refresh
  };
}
