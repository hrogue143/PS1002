/* Connect the Captivate export to the responsive course page. */
(() => {
  "use strict";
  if (window.parent === window) {
    location.replace(new URL("./", location.href));
    return;
  }

  const notify = (type, fields = {}) => parent.postMessage({ type, ...fields }, location.origin);
  const quizIntro = 280259;
  const results = 22929;
  const certificate = 203685;
  let startedQuizHere = false;

  let pendingControls;
  let updateHotspots;
  const regionNames = {
    menu: "Top horizontal strip with application menus",
    tools: "Vertical strip of icons at the left",
    tab: "Narrow strip above the image showing the filename",
    canvas: "Central area containing the artwork",
    task: "Floating strip immediately below the artwork"
  };

  function prepareQuestion(slide) {
    pendingControls?.disconnect();
    updateHotspots = null;
    const model = cp.D[slide.qs];
    if (!model || (model.qtp !== "Sequence" && model.qtp !== "Hotspot")) return;
    const stage = document.getElementById("div_Slide");

    function attach() {
      if (model.qtp === "Sequence") {
        const selects = stage.querySelectorAll("select[id$='_sequenceInput']");
        if (selects.length !== model.ao.length) return false;
        selects.forEach((select, i) => select.setAttribute("aria-label", "Step " + (i + 1)));
        return true;
      }

      // The toolbar diagram lists its five rectangles in a different order.
      const diagram = document.getElementById("Slide" + slide.id);
      if (diagram) {
        diagram.setAttribute("role", "group");
        diagram.setAttribute("aria-label", "Highlighted areas in the Photoshop workspace");
      }
      const regions = slide.id === 267549 ? ["menu", "tools", "canvas", "task", "tab"] :
        ["menu", "tab", "canvas", "task", "tools"];
      const ids = model.ao.map(option => option.split(":")[0]);
      const buttons = ids.map(id => document.getElementById("re-" + id));
      if (buttons.some(button => !button)) return false;
      const question = cp.getQuestionObject(slide.qs);
      if (!question) return false;
      updateHotspots = () => buttons.forEach((button, i) => {
        button.setAttribute("aria-pressed", String(Boolean(cp.D[ids[i]].mr)));
        button.setAttribute("aria-disabled", String(question.getWasJudged()));
      });
      buttons.forEach((button, i) => {
        button.tabIndex = 0;
        button.removeAttribute("aria-hidden");
        button.classList.add("workspace-hotspot");
        button.setAttribute("role", "button");
        button.setAttribute("aria-label", regionNames[regions[i]]);
        button.onkeydown = event => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          event.stopPropagation();
          if (question.getWasJudged()) return;
          const box = button.getBoundingClientRect();
          question.clearAnswers();
          question.hotspotQuestionHandler(button, box.left + box.width / 2 + window.scrollX,
            box.top + box.height / 2 + window.scrollY);
          updateHotspots();
        };
      });
      updateHotspots();
      return true;
    }

    if (attach()) return;
    pendingControls = new MutationObserver(() => { if (attach()) pendingControls.disconnect(); });
    pendingControls.observe(stage, { childList: true, subtree: true });
  }

  document.addEventListener("click", () => {
    if (updateHotspots) requestAnimationFrame(() => updateHotspots?.());
  }, true);

  function earned(quiz) {
    return quiz && quiz.GetIsPassed() && quiz.GetIsQuizCompleted() &&
      quiz.GetTotalUnansweredQuestions() === 0;
  }

  document.addEventListener("propertyChange", event => {
    if (event.cpName !== "CPSlideEnter") return;
    const slide = event.cpData;
    const progress = document.getElementById("playbarSliderThumb");
    if (progress) {
      const position = "Slide " + slide.slideNumber + " of " + window.cpInfoSlideCount;
      progress.setAttribute("aria-label", "Course progress");
      progress.setAttribute("aria-valuetext", position);
      progress.setAttribute("aria-valuemin", "1");
      progress.setAttribute("aria-valuemax", window.cpInfoSlideCount);
      progress.setAttribute("aria-valuenow", slide.slideNumber);
    }
    prepareQuestion(slide);
    const quiz = cp.movie.playbackController.GetQuizController();
    const passed = (slide.id === results || slide.id === certificate) && earned(quiz);
    const firstQuestion = cp.D.quizzingData.firstSlideInQuiz + 1;
    if (slide.slideNumber === firstQuestion) startedQuizHere = true;
    const restoredQuiz = !startedQuizHere && slide.slideNumber > firstQuestion && !passed;
    document.body.classList.toggle("quiz-retry", slide.id === results && !passed);
    document.body.classList.toggle("certificate-slide", slide.id === certificate);

    if (restoredQuiz || (slide.id === certificate && !passed)) {
      notify("photoshop-notice", { text: "Complete the 15-question quiz in this tab to earn your certificate. A passing score is 12 out of 15." });
      // The self-paced bookmark restores the slide position but does not restore quiz answers.
      setTimeout(() => cp.jumpToSlide(quizIntro), 0);
      return;
    }

    notify("photoshop-slide", { number: slide.slideNumber, total: window.cpInfoSlideCount, id: slide.id });
    if (slide.id === certificate && passed) {
      notify("photoshop-earned", { score: quiz.GetScore(), total: quiz.GetMaxScore() });
      setTimeout(() => { window.cpCmndPause = 1; }, 0);
    }
  });

  // Captivate's script loader otherwise leaves a permanent spinner after a failed request.
  window.addEventListener("error", event => {
    if (event.target instanceof HTMLScriptElement)
      notify("photoshop-load-error");
  }, true);
})();
