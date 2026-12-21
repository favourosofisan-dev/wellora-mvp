(function () {
  function isTypingTarget(target) {
    if (!target || !target.tagName) return false;
    const tag = target.tagName.toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(target.isContentEditable);
  }

  function makeArrowSvg(dir) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.6");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", dir === "prev" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6");
    svg.appendChild(path);
    return svg;
  }

  function create(options) {
    const cfg = options || {};
    let steps = Array.isArray(cfg.steps) ? cfg.steps.slice() : [];
    let currentIndex = Math.max(0, Number(cfg.initialStep) || 0);
    const scrollEl = cfg.scrollEl || null;
    const onChange = typeof cfg.onChange === "function" ? cfg.onChange : null;
    const onFinish = typeof cfg.onFinish === "function" ? cfg.onFinish : null;
    const enableKeyboard = cfg.enableKeyboard !== false;
    const hideWhenSingle = Boolean(cfg.hideWhenSingle);

    let barEl = cfg.barEl || null;
    if (!barEl) {
      barEl = document.createElement("div");
      barEl.className = "wellora-step-bar";
      barEl.setAttribute("role", "navigation");
      barEl.setAttribute("aria-label", cfg.ariaLabel || "Step navigation");

      if (cfg.insertBefore && cfg.insertBefore.parentNode) {
        cfg.insertBefore.parentNode.insertBefore(barEl, cfg.insertBefore);
      } else if (cfg.mountInto) {
        cfg.mountInto.appendChild(barEl);
      }
    }

    barEl.innerHTML = "";

    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "wellora-step-btn wellora-step-btn--prev";
    prevBtn.appendChild(makeArrowSvg("prev"));
    const prevText = document.createElement("span");
    prevText.textContent = "Back";
    prevBtn.appendChild(prevText);

    const center = document.createElement("div");
    center.className = "wellora-step-center";
    center.setAttribute("aria-live", "polite");

    const titleEl = document.createElement("strong");
    titleEl.className = "wellora-step-title";
    const countEl = document.createElement("span");
    countEl.className = "wellora-step-count";

    center.appendChild(titleEl);
    center.appendChild(countEl);

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "wellora-step-btn wellora-step-btn--next";
    const nextText = document.createElement("span");
    nextText.textContent = "Next";
    nextBtn.appendChild(nextText);
    nextBtn.appendChild(makeArrowSvg("next"));

    barEl.appendChild(prevBtn);
    barEl.appendChild(center);
    barEl.appendChild(nextBtn);

    if (scrollEl && scrollEl.classList) {
      scrollEl.classList.add("has-wellora-stepper");
    }

    function applyState(silent) {
      const total = steps.length;
      if (!total) {
        barEl.hidden = true;
        return;
      }
      if (currentIndex >= total) currentIndex = total - 1;
      if (currentIndex < 0) currentIndex = 0;

      barEl.hidden = hideWhenSingle && total <= 1;

      steps.forEach(function (step, idx) {
        if (!step || !step.el) return;
        const active = idx === currentIndex;
        step.el.hidden = !active;
        step.el.classList.toggle("is-wellora-step-active", active);
      });

      const activeStep = steps[currentIndex] || {};
      titleEl.textContent = String(activeStep.title || "");
      countEl.textContent = total > 1 ? ((currentIndex + 1) + " of " + total) : "1 of 1";

      prevText.textContent = activeStep.prevLabel || "Back";
      const isLast = currentIndex === total - 1;
      nextText.textContent = activeStep.nextLabel || (isLast && onFinish ? "Done" : "Next");

      prevBtn.disabled = currentIndex === 0 && !activeStep.allowPrevOnFirst;
      nextBtn.disabled = isLast && !onFinish && !activeStep.allowNextOnLast;
      prevBtn.setAttribute("aria-label", (prevText.textContent || "Back") + (currentIndex > 0 ? (", go to " + (steps[currentIndex - 1].title || "previous step")) : ""));
      nextBtn.setAttribute("aria-label", (nextText.textContent || "Next") + (!isLast ? (", go to " + (steps[currentIndex + 1].title || "next step")) : ""));

      if (scrollEl) {
        scrollEl.scrollTop = 0;
      }

      if (!silent) {
        if (typeof activeStep.onEnter === "function") {
          activeStep.onEnter(currentIndex, activeStep);
        }
        if (onChange) {
          onChange(currentIndex, activeStep, total);
        }
      }
    }

    function goTo(index, silent) {
      const nextIdx = Math.max(0, Math.min(steps.length - 1, Number(index) || 0));
      currentIndex = nextIdx;
      applyState(Boolean(silent));
    }

    function prev() {
      const activeStep = steps[currentIndex];
      if (activeStep && typeof activeStep.onPrev === "function") {
        const handled = activeStep.onPrev();
        if (handled === false) return;
      }
      if (currentIndex > 0) {
        goTo(currentIndex - 1);
      }
    }

    function next() {
      const activeStep = steps[currentIndex];
      if (activeStep && typeof activeStep.onNext === "function") {
        const ok = activeStep.onNext();
        if (ok === false) return;
      }
      if (currentIndex < steps.length - 1) {
        goTo(currentIndex + 1);
      } else if (onFinish) {
        onFinish(currentIndex, activeStep);
      }
    }

    function handleKeydown(e) {
      if (!enableKeyboard || barEl.hidden) return;
      if (document.body.classList.contains("care-modal-open")) return;
      if (isTypingTarget(e.target)) return;
      if (e.key === "ArrowLeft" && !prevBtn.disabled) {
        e.preventDefault();
        prev();
      } else if (e.key === "ArrowRight" && !nextBtn.disabled) {
        e.preventDefault();
        next();
      }
    }

    prevBtn.addEventListener("click", prev);
    nextBtn.addEventListener("click", next);
    document.addEventListener("keydown", handleKeydown);

    applyState(false);

    return {
      barEl: barEl,
      prevBtn: prevBtn,
      nextBtn: nextBtn,
      goTo: goTo,
      next: next,
      prev: prev,
      getIndex: function () { return currentIndex; },
      getCount: function () { return steps.length; },
      setSteps: function (newSteps, keepIndex) {
        steps = Array.isArray(newSteps) ? newSteps.slice() : [];
        if (!keepIndex) currentIndex = 0;
        applyState(false);
      },
      refresh: function () {
        applyState(true);
      },
      destroy: function () {
        document.removeEventListener("keydown", handleKeydown);
      }
    };
  }

  window.WelloraStepper = {
    create: create
  };
})();
