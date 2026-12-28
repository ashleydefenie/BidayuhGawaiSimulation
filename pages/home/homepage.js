import { getCurrentUsername, loginUsername } from "../../simulation/session/user-session.js";

const shell = document.querySelector("#home-shell");
const loginSplash = document.querySelector("#login-splash");
const loginForm = document.querySelector("#user-login-form");
const usernameInput = document.querySelector("#username-input");
const loginStatus = document.querySelector("#user-login-status");
const openLoginButton = document.querySelector("#open-login-splash");
const closeLoginButton = document.querySelector("#close-login-splash");
const userLoginActive = document.querySelector("#user-login-active");
const loggedInName = document.querySelector("#logged-in-username");
const switchUserButton = document.querySelector("#switch-user-button");
const playerStatus = document.querySelector("#player-status");
const filterStatus = document.querySelector("#filter-status");

let editingUser = false;
let pendingSimulation = "";
let returnFocusTarget = null;

function renderPlayer(feedback = "") {
  const current = getCurrentUsername();
  const hasActivePlayer = Boolean(current) && !editingUser;
  loginForm.hidden = hasActivePlayer;
  userLoginActive.hidden = !hasActivePlayer;
  if (current) loggedInName.textContent = current;
  openLoginButton.textContent = current && !editingUser ? `Player: ${current} · Switch player` : "Player login";
  loginStatus.textContent = feedback || (
    current && !editingUser
      ? "Your player name saves progress across the simulations in this browser."
      : "A player name is needed to start a simulation. Reading guides are available without login."
  );
  loginStatus.classList.toggle("is-error", false);
  playerStatus.textContent = current && !editingUser
    ? `Signed in as ${current}. Your player progress is saved in this browser.`
    : "Choose a guide to begin reading, or start a simulation when you are ready.";
}

function openLogin() {
  returnFocusTarget = document.activeElement;
  loginSplash.hidden = false;
  shell.inert = true;
  const current = getCurrentUsername();
  editingUser = !current;
  usernameInput.value = current ?? "";
  renderPlayer(current ? "Switch player name, or close this panel to keep your current player." : "");
  (editingUser ? usernameInput : switchUserButton).focus();
}

function closeLogin() {
  loginSplash.hidden = true;
  shell.inert = false;
  if (pendingSimulation && !getCurrentUsername()) {
    pendingSimulation = "";
    playerStatus.textContent = "Sign in before starting a simulation. You can still open any reading guide.";
  }
  if (returnFocusTarget instanceof HTMLElement) returnFocusTarget.focus();
  returnFocusTarget = null;
}

openLoginButton.addEventListener("click", openLogin);
closeLoginButton.addEventListener("click", closeLogin);
loginSplash.addEventListener("click", (event) => {
  if (event.target === loginSplash) closeLogin();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !loginSplash.hidden) closeLogin();
  if (event.key !== "Tab" || loginSplash.hidden) return;
  const focusable = [...loginSplash.querySelectorAll("button:not([hidden]), input:not([hidden]):not([disabled])")]
    .filter((element) => element.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const result = loginUsername(usernameInput.value);
  if (!result.ok) {
    loginStatus.textContent = result.message;
    loginStatus.classList.add("is-error");
    usernameInput.focus();
    return;
  }
  editingUser = false;
  renderPlayer(`Signed in as ${result.username}.`);
  loginSplash.hidden = true;
  shell.inert = false;
  if (pendingSimulation) {
    const destination = pendingSimulation;
    pendingSimulation = "";
    window.location.href = destination;
    return;
  }
  openLoginButton.focus();
});

switchUserButton.addEventListener("click", () => {
  editingUser = true;
  usernameInput.value = getCurrentUsername() ?? "";
  renderPlayer("Enter a new player name to switch the saved profile.");
  usernameInput.focus();
  usernameInput.select();
});

document.querySelectorAll(".start-simulation").forEach((button) => {
  button.addEventListener("click", () => {
    const destination = button.dataset.simulation;
    if (!destination) return;
    if (getCurrentUsername() && !editingUser) {
      window.location.href = destination;
      return;
    }
    pendingSimulation = destination;
    openLogin();
  });
});

const filters = [...document.querySelectorAll("[data-filter]")];
const ritualCards = [...document.querySelectorAll(".ritual-card[data-place]")];
const searchInput = document.querySelector("#ritual-search");
let selectedPlace = "all";

function updateRitualList() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  let visible = 0;

  ritualCards.forEach((card) => {
    const matchesPlace = selectedPlace === "all" || card.dataset.place === selectedPlace;
    const matchesSearch = !query || card.textContent.toLocaleLowerCase().includes(query);
    card.hidden = !(matchesPlace && matchesSearch);
    if (!card.hidden) visible += 1;
  });

  const placeName = selectedPlace === "all"
    ? ""
    : ` in ${selectedPlace[0].toUpperCase()}${selectedPlace.slice(1)}`;
  filterStatus.textContent = query
    ? `${visible} matching ${visible === 1 ? "ritual" : "rituals"}${placeName}.`
    : selectedPlace === "all"
      ? `Showing all ${visible} celebrations.`
      : `Showing ${visible} ${visible === 1 ? "celebration" : "celebrations"}${placeName}.`;
}

filters.forEach((filter) => {
  filter.addEventListener("click", () => {
    selectedPlace = filter.dataset.filter;
    filters.forEach((button) => {
      const active = button === filter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    updateRitualList();
  });
});

searchInput.addEventListener("input", updateRitualList);

renderPlayer();
