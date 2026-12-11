// Set up accessible tab groups and keep their panels inside the same page.
function setupTabs(tabSelector, onChange) {
  const tabs = Array.from(document.querySelectorAll(tabSelector));

  function activateTab(activeIndex, moveFocus = false) {
    tabs.forEach((tab, index) => {
      const isActive = index === activeIndex;
      const panel = document.getElementById(tab.getAttribute("aria-controls"));

      tab.setAttribute("aria-selected", String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
      panel.hidden = !isActive;

      if (isActive && moveFocus) {
        tab.focus();
      }
    });

    if (onChange) {
      onChange(tabs[activeIndex]);
    }
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateTab(index));
    tab.addEventListener("keydown", (event) => {
      let nextIndex = index;

      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        nextIndex = (index + 1) % tabs.length;
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        nextIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = tabs.length - 1;
      } else {
        return;
      }

      event.preventDefault();
      activateTab(nextIndex, true);
    });
  });
}

setupTabs(".section-tab");
