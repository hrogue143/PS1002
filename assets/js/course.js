(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const player = byId("player");
  const controls = byId("course-controls");
  const stage = byId("stage-size");
  const scroll = byId("stage-scroll");
  const matching = byId("matching");
  let enlarged = false;
  let started = false;
  let award = null;
  let gradeDate = null;

  function sizePlayer() {
    const width = scroll.clientWidth;
    if (!width || byId("lesson").hidden) return;
    const height = document.documentElement.clientHeight;
    const small = width < 1024 || height < 672;
    controls.classList.toggle("small", small);
    if (!small) enlarged = false;
    const availableHeight = Math.max(120, height - controls.offsetHeight);
    const fit = Math.min(1, width / 1024, availableHeight / 672);
    const scale = enlarged ? 1 : fit;
    stage.style.width = (1024 * scale) + "px";
    stage.style.height = (672 * scale) + "px";
    scroll.style.maxHeight = enlarged ? availableHeight + "px" : "";
    player.style.transform = "scale(" + scale + ")";
    byId("size-toggle").textContent = enlarged ? "Fit slide" : "Enlarge slide";
    byId("size-toggle").setAttribute("aria-pressed", String(enlarged));
  }

  function navigate(forward) {
    const runtime = player.contentWindow.cp;
    if (!started || !runtime || !runtime.movie) return;
    if (forward) runtime.jumpToNextSlide();
    else runtime.jumpToPreviousSlide();
  }

  byId("previous").addEventListener("click", () => navigate(false));
  byId("next").addEventListener("click", () => navigate(true));
  byId("size-toggle").addEventListener("click", () => { enlarged = !enlarged; sizePlayer(); });
  window.addEventListener("resize", sizePlayer);
  new ResizeObserver(sizePlayer).observe(controls);
  sizePlayer();

  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.source !== player.contentWindow || !event.data) return;
    const message = event.data;
    if (message.type === "photoshop-exit") {
      location.assign("goodbye.html");
    } else if (message.type === "photoshop-notice" || message.type === "photoshop-load-error") {
      byId("notice").textContent = message.type === "photoshop-load-error"
        ? "A course file could not load. Check your connection and reload this page."
        : message.text;
      byId("notice").hidden = false;
    } else if (message.type === "photoshop-slide") {
      started = true;
      controls.hidden = false;
      byId("previous").disabled = message.number === 1;
      byId("next").disabled = message.number >= message.total;
      byId("slide-count").textContent = "Slide " + message.number + " of " + message.total;
      byId("matching-open").hidden = message.id !== 489472;
      if (message.id !== 489472 && matching.open) matching.close();
      if (message.id !== 280259) byId("notice").hidden = true;
      if (message.id !== 203685) {
        byId("completion").hidden = true;
        byId("lesson").hidden = false;
      }
      sizePlayer();
    } else if (message.type === "photoshop-earned") {
      award = { score: message.score, total: message.total };
      gradeDate = gradeDate || new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
      byId("lesson").hidden = true;
      byId("completion").hidden = false;
      byId("earned-score").textContent = "You answered " + award.score + " of " + award.total + " questions correctly (" + percent() + "%).";
      byId("learner-name").focus();
    }
  });

  function percent() { return Math.round(100 * award.score / award.total); }

  byId("name-form").addEventListener("submit", event => {
    event.preventDefault();
    const input = byId("learner-name");
    const name = input.value.trim();
    if (!award) return;
    if (!name) {
      input.setCustomValidity("Enter the name you want on your certificate.");
      input.reportValidity();
      return;
    }
    byId("certificate-name").textContent = name;
    byId("certificate-name").classList.toggle("long", name.length > 34);
    byId("certificate-details").textContent = gradeDate + "  ·  Quiz score " + percent() + "%  ·  45 minutes";
    byId("name-card").hidden = true;
    byId("certificate").hidden = false;
    byId("certificate-actions").hidden = false;
    byId("print-certificate").focus();
  });
  byId("learner-name").addEventListener("input", event => event.target.setCustomValidity(""));
  byId("edit-name").addEventListener("click", () => {
    byId("name-card").hidden = false;
    byId("certificate").hidden = true;
    byId("certificate-actions").hidden = true;
    byId("learner-name").focus();
  });
  byId("print-certificate").addEventListener("click", () => window.print());

  // This practice mirrors the eleven labels in the ungraded drag-and-drop diagram.
  const components = [
    ["Menu Bar", "The row across the top containing File, Edit, and Window."],
    ["Canvas", "The area containing the image pixels where you paint and edit."],
    ["Expanded Panels", "Docked panels showing their settings and controls."],
    ["Home Button", "The house icon that opens the Home screen."],
    ["Document Tab", "The tab showing the filename of an open image."],
    ["Options Bar", "The row below the menus with settings for the active tool."],
    ["Status Bar", "The strip below the document showing zoom or file information."],
    ["Toolbar", "The vertical strip of selection, drawing, and editing tools."],
    ["Contextual Task Bar", "The floating bar with actions for the current selection or task."],
    ["Collapsed Panels", "The docked panel icons you select to reveal their contents."],
    ["Document Window", "The frame around the canvas that contains the tab, rulers, and scroll bars."]
  ];
  const options = components.map(([name]) => name).sort();
  const selects = [];
  const form = byId("matching-form");
  byId("matching-open").addEventListener("click", () => {
    if (!selects.length) {
      for (const [, definition] of components) {
        const label = document.createElement("label");
        label.textContent = definition;
        const select = document.createElement("select");
        select.add(new Option("Choose a component", ""));
        for (const name of options) select.add(new Option(name, name));
        label.append(select);
        byId("matching-rows").append(label);
        selects.push(select);
      }
    }
    player.contentWindow.cpCmndPause = 1;
    matching.showModal();
  });
  function clearFeedback() {
    byId("matching-feedback").textContent = "";
    byId("matching-next").hidden = true;
    for (const select of selects) select.removeAttribute("aria-invalid");
  }
  form.addEventListener("change", clearFeedback);
  form.addEventListener("reset", clearFeedback);
  form.addEventListener("submit", event => {
    event.preventDefault();
    let correct = 0;
    selects.forEach((select, index) => {
      const matches = select.value === components[index][0];
      select.setAttribute("aria-invalid", String(!matches));
      if (matches) correct++;
    });
    const complete = correct === components.length;
    byId("matching-feedback").textContent = correct + " of 11 correct. " +
      (complete ? "You can continue the lesson." : "Revisit the highlighted choices and check again.");
    byId("matching-next").hidden = !complete;
    (complete ? byId("matching-next") : selects.find(select => select.getAttribute("aria-invalid") === "true"))?.focus();
  });
  byId("matching-close").addEventListener("click", () => matching.close());
  byId("matching-next").addEventListener("click", () => { matching.close(); navigate(true); });
})();
