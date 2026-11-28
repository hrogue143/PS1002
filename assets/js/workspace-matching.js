/* Use the authored diagram, callout positions, labels, and review destination. */
(() => {
  "use strict";
  const slideId = 489472;
  const pairs = [
    [393, 114, "Left callout pointing to the house icon"],
    [394, 117, "Top-right callout pointing to the horizontal menu strip"],
    [395, 116, "Top-middle callout pointing to the tool settings"],
    [396, 115, "Top-left callout pointing to the strip with the filename"],
    [397, 120, "Right callout pointing to the dark frame around the artwork"],
    [398, 118, "Left callout pointing to the vertical strip of tools"],
    [399, 123, "Bottom-left callout pointing to the zoom readout"],
    [400, 124, "Bottom-right callout pointing to the floating strip"],
    [401, 119, "Right callout pointing inside the artwork"],
    [402, 121, "Right callout pointing to the narrow column of panel icons"],
    [403, 122, "Right callout pointing to the open panel controls"]
  ];
  let layer;
  let selected = null;
  const placements = new Map();
  let completed = false;

  function build() {
    layer = document.createElement("div");
    layer.id = "workspace-diagram-activity";
    layer.setAttribute("role", "group");
    layer.setAttribute("aria-label", "Match workspace labels to the diagram");
    const labels = [];
    const slots = [];
    const status = document.createElement("p");
    status.className = "diagram-feedback";
    status.setAttribute("role", "status");

    function position(element, bounds) {
      const [left, top, right, bottom] = bounds;
      Object.assign(element.style, {
        left: left + "px", top: top + "px",
        width: right - left + "px", height: bottom - top + "px"
      });
    }
    function labelName(i) { return cp.D["Text_Caption_" + pairs[i][0]].rpvt[1024].text; }
    function targetBox(i) { return cp.D["Home_Button_" + pairs[i][1] + "c"].b; }
    function render() {
      for (const [i, button] of labels.entries()) {
        const home = cp.D["Text_Caption_" + pairs[i][0] + "c"].b;
        const slot = placements.get(i);
        if (slot === undefined) position(button, home);
        else {
          const [x1, y1, x2, y2] = targetBox(slot);
          const w = home[2] - home[0], h = home[3] - home[1];
          const x = (x1 + x2 - w) / 2, y = (y1 + y2 - h) / 2;
          position(button, [x, y, x + w, y + h]);
        }
        button.setAttribute("aria-pressed", String(selected === i));
        const occupant = [...placements.keys()].find(key => placements.get(key) === i);
        slots[i].setAttribute("aria-label", pairs[i][2] + (occupant === undefined ? ", empty" : ", " + labelName(occupant)));
      }
      check.textContent = completed ? "Continue" : "Submit";
    }
    function place(label, slot) {
      if (completed || label === null || !labels[label]) return;
      for (const [key, value] of placements) if (value === slot) placements.delete(key);
      placements.set(label, slot);
      selected = null;
      status.textContent = labelName(label) + " placed. " + placements.size + " of 11 boxes filled.";
      render();
    }
    function makeButton(text, className, onClick) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = className;
      button.textContent = text;
      button.addEventListener("click", onClick);
      layer.append(button);
      return button;
    }
    function enableDrag(label, index) {
      let start;
      let dragging = false;
      let ignoreClick = false;
      label.addEventListener("pointerdown", event => {
        if (completed || !event.isPrimary || event.button !== 0) return;
        start = { x: event.clientX, y: event.clientY };
        label.setPointerCapture(event.pointerId);
      });
      label.addEventListener("pointermove", event => {
        if (!start || !event.isPrimary) return;
        const dx = event.clientX - start.x, dy = event.clientY - start.y;
        if (!dragging && Math.hypot(dx, dy) < 5) return;
        dragging = true;
        const bounds = layer.getBoundingClientRect();
        label.classList.add("dragging");
        label.style.transform = "translate(" + (dx * layer.offsetWidth / bounds.width) + "px, " +
          (dy * layer.offsetHeight / bounds.height) + "px)";
      });
      function release(event) {
        if (!start || !event.isPrimary) return;
        start = null;
        if (!dragging) return;
        dragging = false;
        label.classList.remove("dragging");
        label.style.removeProperty("transform");
        ignoreClick = true;
        setTimeout(() => { ignoreClick = false; }, 0);
        if (event.type === "pointercancel") return;
        const target = slots.findIndex(slot => {
          const r = slot.getBoundingClientRect();
          return event.clientX >= r.left && event.clientX <= r.right &&
            event.clientY >= r.top && event.clientY <= r.bottom;
        });
        if (target >= 0) place(index, target);
      }
      label.addEventListener("pointerup", release);
      label.addEventListener("pointercancel", release);
      label.addEventListener("click", event => {
        if (ignoreClick) event.stopImmediatePropagation();
      }, true);
    }
    pairs.forEach((pair, i) => {
      const slot = makeButton("", "diagram-slot", () => place(selected, i));
      position(slot, targetBox(i));
      slots.push(slot);
    });
    pairs.forEach((pair, i) => {
      const label = makeButton(labelName(i), "diagram-label", () => {
        if (completed) return;
        if (selected !== null && selected !== i && placements.has(i)) return place(selected, placements.get(i));
        selected = selected === i ? null : i;
        status.textContent = selected === null ? "" : labelName(i) + " selected. Choose a box.";
        render();
      });
      enableDrag(label, i);
      labels.push(label);
    });
    const review = makeButton("Review", "diagram-action review", () => cp.jumpToSlide(486421));
    review.setAttribute("aria-label", "Review the Essentials workspace");
    makeButton("Reset", "diagram-action reset", () => {
      placements.clear(); selected = null; completed = false;
      status.textContent = "All labels returned to the bank."; render();
    });
    const check = makeButton("Submit", "diagram-action submit", () => {
      if (completed) { cp.jumpToNextSlide(); return; }
      const correct = [...placements].filter(([label, slot]) => label === slot).length;
      completed = correct === pairs.length;
      status.textContent = completed ? "All 11 labels are correct. Select Continue." :
        correct + " of 11 correct. Move a label or select Review.";
      selected = null;
      render();
    });
    if (completed) status.textContent = "All 11 labels are correct. Select Continue.";
    layer.append(status);
    document.getElementById("project").append(layer);
    render();
  }

  document.addEventListener("propertyChange", event => {
    if (event.cpName !== "CPSlideEnter") return;
    if (layer) { layer.remove(); layer = null; }
    selected = null;
    if (event.cpData.id === slideId) build();
  });
})();
