import { getCurrentUsername, loginUsername } from "../../simulation/session/user-session.js";

const placeRadios = document.querySelectorAll('input[name="place"]');
const continueButton = document.querySelector("#continue-button");
const selectionMessage = document.querySelector("#selection-message");
const loginForm = document.querySelector("#user-login-form");
const usernameInput = document.querySelector("#username-input");
const activeUserBox = document.querySelector("#user-login-active");
const loggedInName = document.querySelector("#logged-in-username");
const switchUserButton = document.querySelector("#switch-user-button");
const loginStatus = document.querySelector("#user-login-status");
const loginSplash = document.querySelector("#login-splash");
const openLoginButton = document.querySelector("#open-login-splash");
const closeLoginButton = document.querySelector("#close-login-splash");
const homeContent = document.querySelector("#home-content");

const destinations = {
  bau: { url: "/pages/bau/index.html", label: "Explore Bau", message: "Bau's information and ritual experiences are ready." },
  padawan: { url: "/simulation/ui/padawan/index.html", label: "Explore Padawan", message: "Gawai Panggah in Kampung Annah Rais is ready to explore." },
  serian: { url: "/simulation/ui/serian/index.html", label: "Explore Serian", message: "Gawia Mparing Sawa in Kampung Pichin is ready." }
};

let editingUser = !getCurrentUsername();

function renderUserState(feedback = "") {
  const current = getCurrentUsername();
  const showForm = editingUser || !current;
  loginForm.hidden = !showForm;
  activeUserBox.hidden = showForm;
  if (current) loggedInName.textContent = current;
  openLoginButton.textContent = current ? `Player: ${current} · Switch player` : "Player login";
  loginStatus.textContent = feedback || (
    current
      ? "Username saved for all simulations."
      : "Log in with your username before playing any simulation."
  );
  loginStatus.classList.toggle("is-error", false);
}

function openLoginSplash() {
  loginSplash.hidden = false;
  homeContent.inert = true;
  if (editingUser || !getCurrentUsername()) usernameInput.focus();
  else switchUserButton.focus();
}

function closeLoginSplash() {
  loginSplash.hidden = true;
  homeContent.inert = false;
  openLoginButton.focus();
}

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
  renderUserState(`Logged in as ${result.username}.`);
  closeLoginSplash();
});

switchUserButton.addEventListener("click", () => {
  editingUser = true;
  usernameInput.value = getCurrentUsername();
  renderUserState("Enter any username to switch player.");
  usernameInput.focus();
  usernameInput.select();
});

openLoginButton.addEventListener("click", () => {
  editingUser = true;
  usernameInput.value = getCurrentUsername();
  renderUserState(getCurrentUsername() ? "Enter any username to switch player." : "");
  openLoginSplash();
});

closeLoginButton.addEventListener("click", closeLoginSplash);
loginSplash.addEventListener("click", (event) => {
  if (event.target === loginSplash) closeLoginSplash();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !loginSplash.hidden) closeLoginSplash();
});

for (const radio of placeRadios) {
  radio.addEventListener("change", () => {
    const destination = destinations[radio.value];
    continueButton.disabled = !destination;
    continueButton.textContent = destination?.label ?? "Coming soon";
    selectionMessage.textContent = destination?.message ?? `The ${radio.value} story is coming soon. Choose another place to explore.`;
  });
}

continueButton.addEventListener("click", () => {
  const selectedPlace = document.querySelector('input[name="place"]:checked');
  const destination = destinations[selectedPlace?.value];
  if (!destination) return;
  let current = getCurrentUsername();
  if ((!current || editingUser) && usernameInput.value.trim()) {
    const result = loginUsername(usernameInput.value);
    if (result.ok) {
      current = result.username;
      editingUser = false;
    }
  }
  if (!current || editingUser) {
    editingUser = true;
    renderUserState("Please enter your username before continuing.");
    loginStatus.classList.add("is-error");
    selectionMessage.textContent = "Log in with your username before continuing.";
    openLoginSplash();
    return;
  }
  window.location.href = destination.url;
});

window.addEventListener("storage", () => {
  editingUser = !getCurrentUsername();
  renderUserState();
  if (editingUser) openLoginSplash();
});

renderUserState();
if (editingUser) openLoginSplash();
