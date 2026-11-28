/* Preserve Captivate's resume choice and bookmarks, including positions between TOC headings. */
(() => {
  "use strict";
  const key = "photoshop-workspace." + cp.D.tocProperties.htmlFileId + ".position";
  const slides = cp.D.project_main.slides.split(",");
  const quizIntro = slides[cp.D.quizzingData.firstSlideInQuiz - 1];
  const persistence = cp.toc.PersistanceManager.prototype;
  const hasData = persistence.hasData;
  const readData = persistence.readData;
  const setMode = persistence.setDontWrite;
  const startFrame = cp.getStartFrameOfMovie;
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* Storage can be disabled. */ }
  const valid = saved && [0, 1, 2].includes(saved.mode) && slides.includes(saved.slide);
  let mode = valid ? saved.mode : 1;
  let awaitingChoice = false;
  let current;
  let resume;
  let scheduled = false;

  function save() {
    if (awaitingChoice || !current) return;
    const slide = slides.indexOf(current) >= cp.D.quizzingData.firstSlideInQuiz ? quizIntro : current;
    try { localStorage.setItem(key, JSON.stringify({ mode, slide })); } catch { /* Keep the native bookmark. */ }
  }
  function resumeIfRunning() {
    if (!resume || scheduled || !cp.movie?.stage?.currentSlide || cp.movie.virgin) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      if (resume && current !== resume) cp.jumpToSlide(cp.D[resume].id);
    }, 0);
  }
  persistence.hasData = function () {
    const choice = valid ? (saved.slide === slides[0] ? 0 : saved.mode) : hasData.call(this);
    awaitingChoice = choice === 1;
    return choice;
  };
  persistence.readData = function () {
    readData.call(this);
    mode = valid ? saved.mode : this.dontWrite;
    awaitingChoice = false;
    const entry = cp.D.tocProperties.entries[this.lastVisitedEntry];
    const fallback = entry ? "Slide" + entry.link : (this.lastVisitedEntry >= 0 ? quizIntro : slides[0]);
    resume = valid ? saved.slide : fallback;
    if (!entry) this.lastVisitedEntry = -1;
    resumeIfRunning();
  };
  persistence.setDontWrite = function (choice) {
    setMode.call(this, choice);
    mode = choice;
    awaitingChoice = false;
    if (!resume) save();
  };
  cp.getStartFrameOfMovie = function () {
    return resume && cp.D[resume] ? cp.D[resume].from : startFrame.call(cp);
  };
  document.addEventListener("propertyChange", event => {
    if (event.cpName !== "CPSlideEnter") return;
    current = "Slide" + event.cpData.id;
    if (resume === current) resume = null;
    if (resume) resumeIfRunning();
    else save();
  });
})();
