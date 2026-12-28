import { loginUsername } from "../../simulation/session/user-session.js";

const form = document.querySelector("#player-name-form");
const nameInput = document.querySelector("#player-name");
const status = document.querySelector("#player-name-status");

nameInput.addEventListener("input", () => {
  status.textContent = "";
  status.classList.remove("is-error");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const result = loginUsername(nameInput.value);

  if (!result.ok) {
    status.textContent = result.message;
    status.classList.add("is-error");
    nameInput.focus();
    return;
  }

  window.location.assign("/pages/home/index.html");
});
