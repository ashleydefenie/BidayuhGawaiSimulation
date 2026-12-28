import test from "node:test";
import assert from "node:assert/strict";
import {
  SIMULATION_IDS,
  formatSimulationStatSummary,
  getAllSimulationStats,
  getCurrentUsername,
  getSimulationStats,
  loginUsername,
  logoutUsername,
  recordSimulationPlay
} from "./user-session.js";

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, String(value)); },
    removeItem: (key) => { store.delete(key); }
  };
}

test("username login accepts any non-empty username without restrictions and rejects blank input", () => {
  const storage = createMemoryStorage();
  assert.equal(getCurrentUsername(storage), "");
  assert.equal(loginUsername("   ", storage).ok, false);
  assert.equal(getCurrentUsername(storage), "");

  for (const candidate of ["a", "User 123!", "dayung_borih@2026", "阿明"]) {
    const result = loginUsername(`  ${candidate}  `, storage);
    assert.equal(result.ok, true);
    assert.equal(result.username, candidate);
    assert.equal(getCurrentUsername(storage), candidate);
  }

  logoutUsername(storage);
  assert.equal(getCurrentUsername(storage), "");
});

test("read-only browser storage keeps the current login and logout local to that tab", () => {
  const storage = createMemoryStorage();
  loginUsername("Previous", storage);
  storage.setItem = storage.removeItem = () => { throw new Error("read only"); };
  loginUsername("Current", storage);
  assert.equal(getCurrentUsername(storage), "Current");
  assert.equal(getCurrentUsername(createMemoryStorage()), "");
  assert.equal(recordSimulationPlay("padawan", undefined, storage).stats.totalPlays, 1);
  logoutUsername(storage);
  assert.equal(getCurrentUsername(storage), "");
});

test("simulation play recording tracks distinct users and total plays independently per simulation", () => {
  const storage = createMemoryStorage();
  assert.deepEqual(SIMULATION_IDS, ["oran", "papau", "padawan", "serian"]);

  assert.equal(recordSimulationPlay("padawan", "", storage).recorded, false);

  loginUsername("Alice", storage);
  const firstPadawan = recordSimulationPlay("padawan", undefined, storage);
  assert.equal(firstPadawan.recorded, true);
  assert.equal(firstPadawan.stats.userCount, 1);
  assert.equal(firstPadawan.stats.totalPlays, 1);

  const secondPadawanSameUser = recordSimulationPlay("padawan", undefined, storage);
  assert.equal(secondPadawanSameUser.stats.userCount, 1);
  assert.equal(secondPadawanSameUser.stats.totalPlays, 2);

  loginUsername("Bob_99", storage);
  const thirdPadawanNewUser = recordSimulationPlay("padawan", undefined, storage);
  assert.equal(thirdPadawanNewUser.stats.userCount, 2);
  assert.equal(thirdPadawanNewUser.stats.totalPlays, 3);
  assert.deepEqual(thirdPadawanNewUser.stats.users, ["Alice", "Bob_99"]);

  recordSimulationPlay("serian", undefined, storage);

  const allStats = getAllSimulationStats(storage);
  assert.equal(allStats.padawan.userCount, 2);
  assert.equal(allStats.padawan.totalPlays, 3);
  assert.equal(allStats.serian.userCount, 1);
  assert.equal(allStats.serian.totalPlays, 1);
  assert.equal(allStats.oran.userCount, 0);
  assert.equal(allStats.papau.userCount, 0);
  assert.equal(formatSimulationStatSummary(getSimulationStats("padawan", storage)), "2 users · 3 plays");
  assert.equal(formatSimulationStatSummary(getSimulationStats("oran", storage)), "0 users played");
});
