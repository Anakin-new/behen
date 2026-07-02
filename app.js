// ===========================================================
// Aru's Study Companion — app.js
// Router, rendering, quiz logic, localStorage persistence.
// ===========================================================

/* -----------------------------------------------------------
   Small DOM helpers
   ----------------------------------------------------------- */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/* -----------------------------------------------------------
   localStorage helpers
   ----------------------------------------------------------- */
const LS_KEYS = {
  userName: "userName",
  progress: "progress",
  encouragementIndex: "encouragementIndex",
};

function getUserName() {
  return localStorage.getItem(LS_KEYS.userName) || "";
}
function setUserName(name) {
  localStorage.setItem(LS_KEYS.userName, name);
}

function getProgress() {
  try {
    return JSON.parse(localStorage.getItem(LS_KEYS.progress)) || {};
  } catch (e) {
    return {};
  }
}
function saveProgress(progress) {
  localStorage.setItem(LS_KEYS.progress, JSON.stringify(progress));
}

function progressKey(subjectId, topicId) {
  return `${subjectId}.${topicId}`;
}

/* -----------------------------------------------------------
   Data helpers (reads from SUBJECTS, defined in data.js)
   ----------------------------------------------------------- */
function getSubject(subjectId) {
  return SUBJECTS.find((s) => s.id === subjectId);
}
function getTopic(subjectId, topicId) {
  const subject = getSubject(subjectId);
  if (!subject) return null;
  return subject.topics.find((t) => t.id === topicId);
}
function getCompletedCount(subjectId) {
  const subject = getSubject(subjectId);
  if (!subject) return 0;
  const progress = getProgress();
  return subject.topics.filter(
    (t) => progress[progressKey(subjectId, t.id)]?.completed,
  ).length;
}
function isTopicUnlocked(subjectId, topicIndex) {
  if (topicIndex === 0) return true;
  const subject = getSubject(subjectId);
  const prevTopic = subject.topics[topicIndex - 1];
  const progress = getProgress();
  return !!progress[progressKey(subjectId, prevTopic.id)]?.completed;
}

/* -----------------------------------------------------------
   Encouragement messages (rotate between variants)
   ----------------------------------------------------------- */
const ENCOURAGEMENTS = [
  "One topic at a time — that's all today needs to be. 🌿",
  "Small steady steps still get you all the way there. ✨",
  "However much you do today is enough. Pick a subject and go gently.",
  "You've already started — that's the hardest part, done. 🤍",
];
function getRotatingEncouragement() {
  let idx = parseInt(
    localStorage.getItem(LS_KEYS.encouragementIndex) || "0",
    10,
  );
  const message = ENCOURAGEMENTS[idx % ENCOURAGEMENTS.length];
  localStorage.setItem(
    LS_KEYS.encouragementIndex,
    String((idx + 1) % ENCOURAGEMENTS.length),
  );
  return message;
}

/* -----------------------------------------------------------
   Router
   ----------------------------------------------------------- */
function navigate(hash) {
  if (location.hash === hash) {
    render(); // force re-render even if hash unchanged
  } else {
    location.hash = hash;
  }
}

function parseHash() {
  const hash = location.hash.replace(/^#\/?/, ""); // strip leading #/
  const parts = hash.split("/").filter(Boolean);
  return parts; // e.g. ["roadmap", "mca301"] or ["topic", "mca301", "t1"]
}

function showScreen(id) {
  $$(".screen").forEach((s) => s.classList.remove("active"));
  const el = document.getElementById(id);
  if (el) el.classList.add("active");
  window.scrollTo(0, 0);
  const scrollable = el && el.querySelector(".topic-scroll");
  if (scrollable) scrollable.scrollTop = 0;
}

function render() {
  // Welcome gate — first launch only
  if (!getUserName()) {
    showScreen("screen-welcome");
    return;
  }

  const parts = parseHash();
  const route = parts[0] || "home";

  if (route === "roadmap" && parts[1]) {
    renderRoadmap(parts[1]);
  } else if (route === "topic" && parts[1] && parts[2]) {
    renderTopic(parts[1], parts[2]);
  } else if (route === "quiz" && parts[1] && parts[2]) {
    renderQuiz(parts[1], parts[2]);
  } else {
    renderHome();
  }
}

window.addEventListener("hashchange", render);

/* -----------------------------------------------------------
   WELCOME SCREEN
   ----------------------------------------------------------- */
function initWelcomeScreen() {
  const input = $("#name-input");
  const continueBtn = $("#welcome-continue");

  function submit() {
    const name = input.value.trim();
    if (!name) {
      input.focus();
      return;
    }
    setUserName(name);
    location.hash = "#/home";
    render();
  }

  continueBtn.addEventListener("click", submit);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submit();
  });
}

/* -----------------------------------------------------------
   HOME SCREEN
   ----------------------------------------------------------- */
function renderHome() {
  showScreen("screen-home");
  $("#home-greeting").textContent = `Hi, ${escapeHtml(getUserName())} 👋`;
  $("#home-encouragement").textContent = getRotatingEncouragement();

  const list = $("#subject-list");
  list.innerHTML = SUBJECTS.map((subject) => {
    const total = subject.topics.length;
    const done = getCompletedCount(subject.id);
    const pct = total ? Math.round((done / total) * 100) : 0;
    return subjectCardHtml(subject, done, total, pct);
  }).join("");

  $$(".subject-card").forEach((card) => {
    card.addEventListener("click", () => {
      navigate(`#/roadmap/${card.dataset.subjectId}`);
    });
  });
}

function subjectCardHtml(subject, done, total, pct) {
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;
  return `
    <button class="subject-card" data-subject-id="${subject.id}">
      <div class="progress-ring">
        <svg viewBox="0 0 56 56">
          <circle cx="28" cy="28" r="${radius}" fill="none" stroke="var(--peach)" stroke-width="5"></circle>
          <circle cx="28" cy="28" r="${radius}" fill="none" stroke="${pct === 100 ? "var(--success)" : "var(--rose)"}"
            stroke-width="5" stroke-linecap="round"
            stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"></circle>
        </svg>
        <div class="progress-ring-pct">${pct}%</div>
      </div>
      <div class="subject-card-text">
        <div class="subject-card-title">${escapeHtml(subject.title)}</div>
        <div class="subject-card-sub">${done}/${total} topics done</div>
      </div>
      <div class="subject-card-chevron">›</div>
    </button>`;
}

/* -----------------------------------------------------------
   ROADMAP SCREEN
   ----------------------------------------------------------- */
function renderRoadmap(subjectId) {
  const subject = getSubject(subjectId);
  if (!subject) {
    navigate("#/home");
    return;
  }
  showScreen("screen-roadmap");
  $("#roadmap-title").textContent = subject.short || subject.title;

  const total = subject.topics.length;
  const done = getCompletedCount(subjectId);
  const pct = total ? Math.round((done / total) * 100) : 0;
  $("#roadmap-progress-fill").style.width = pct + "%";
  $("#roadmap-progress-label").textContent = `${done}/${total} topics done`;

  const progress = getProgress();
  const trail = $("#roadmap-trail");
  trail.innerHTML = subject.topics
    .map((topic, idx) => {
      const key = progressKey(subjectId, topic.id);
      const completed = !!progress[key]?.completed;
      const unlocked = isTopicUnlocked(subjectId, idx);
      let state = "is-locked";
      let badge = "🔒";
      let eyebrow = "Locked";
      if (completed) {
        state = "is-complete";
        badge = "✓";
        eyebrow = "Completed";
      } else if (unlocked) {
        state = "is-current";
        badge = "▶";
        eyebrow = "Up next";
      }
      const connector =
        idx === 0
          ? ""
          : `<div class="trail-connector ${
              getProgress()[progressKey(subjectId, subject.topics[idx - 1].id)]
                ?.completed
                ? "is-complete"
                : ""
            }"></div>`;
      return `
        <div class="trail-node-wrap">
          ${connector}
          <button class="trail-node ${state}" data-topic-id="${topic.id}" ${
            state === "is-locked" ? "disabled" : ""
          } aria-label="${escapeHtml(topic.title)}">
            <div class="trail-node-badge">${badge}</div>
            <div class="trail-node-text">
              <div class="trail-node-eyebrow">${eyebrow} · Topic ${idx + 1}</div>
              <div class="trail-node-title">${escapeHtml(topic.title)}</div>
            </div>
          </button>
        </div>`;
    })
    .join("");

  $$(".trail-node:not(.is-locked)").forEach((node) => {
    node.addEventListener("click", () => {
      navigate(`#/topic/${subjectId}/${node.dataset.topicId}`);
    });
  });

  $("#roadmap-back").onclick = () => navigate("#/home");
}

/* -----------------------------------------------------------
   TOPIC DETAIL SCREEN
   ----------------------------------------------------------- */
function renderTopic(subjectId, topicId) {
  const subject = getSubject(subjectId);
  const topic = getTopic(subjectId, topicId);
  if (!subject || !topic) {
    navigate("#/home");
    return;
  }
  showScreen("screen-topic");

  const idx = subject.topics.findIndex((t) => t.id === topicId);
  $("#topic-subject-title").textContent = subject.short || subject.title;
  $("#topic-eyebrow").textContent =
    `Topic ${idx + 1} of ${subject.topics.length}`;
  $("#topic-title").textContent = topic.title;
  $("#topic-content").innerHTML = topic.content;

  const tipWrap = $("#practice-tip-wrap");
  if (topic.practice) {
    tipWrap.hidden = false;
    $("#practice-tip-text").textContent = topic.practice;
  } else {
    tipWrap.hidden = true;
  }

  $("#topic-back").onclick = () => navigate(`#/roadmap/${subjectId}`);
  $("#topic-done-btn").onclick = () =>
    navigate(`#/quiz/${subjectId}/${topicId}`);
}

/* -----------------------------------------------------------
   QUIZ SCREEN
   ----------------------------------------------------------- */
let quizState = null; // { subjectId, topicId, questions, index, score, locked }

function renderQuiz(subjectId, topicId) {
  const topic = getTopic(subjectId, topicId);
  if (!topic || !topic.quiz || !topic.quiz.length) {
    navigate(`#/roadmap/${subjectId}`);
    return;
  }
  showScreen("screen-quiz");

  quizState = {
    subjectId,
    topicId,
    questions: topic.quiz,
    index: 0,
    score: 0,
    locked: false,
  };

  $("#quiz-question-view").hidden = false;
  $("#quiz-results-view").hidden = true;
  $("#results-actions").hidden = true;
  $("#quiz-question-view").parentElement.querySelector(
    ".sticky-bottom",
  ).hidden = false;

  $("#quiz-exit").onclick = () => navigate(`#/topic/${subjectId}/${topicId}`);
  $("#quiz-next-btn").onclick = onQuizNext;

  renderQuizQuestion();
}

function renderQuizQuestion() {
  const { questions, index } = quizState;
  const q = questions[index];

  $("#quiz-q-counter").textContent =
    `Question ${index + 1} of ${questions.length}`;
  $("#quiz-question-text").textContent = q.question;
  $("#quiz-progress-fill").style.width = `${(index / questions.length) * 100}%`;

  const optionsWrap = $("#quiz-options");
  optionsWrap.innerHTML = q.options
    .map(
      (opt, i) =>
        `<button class="quiz-option" data-idx="${i}">${escapeHtml(opt)}</button>`,
    )
    .join("");

  $("#quiz-feedback").hidden = true;
  $("#quiz-feedback").className = "quiz-feedback";
  quizState.locked = false;
  $("#quiz-next-btn").disabled = true;
  $("#quiz-next-btn").textContent =
    index === questions.length - 1 ? "See results" : "Next";

  $$(".quiz-option").forEach((btn) => {
    btn.addEventListener("click", () =>
      selectQuizOption(parseInt(btn.dataset.idx, 10)),
    );
  });
}

function selectQuizOption(selectedIdx) {
  if (quizState.locked) return; // already answered this question
  quizState.locked = true;

  const q = quizState.questions[quizState.index];
  const isCorrect = selectedIdx === q.correctIndex;
  if (isCorrect) quizState.score++;

  $$(".quiz-option").forEach((btn) => {
    const idx = parseInt(btn.dataset.idx, 10);
    btn.disabled = true;
    if (idx === selectedIdx) btn.classList.add("is-selected");
    if (idx === q.correctIndex) btn.classList.add("is-correct");
    else if (idx === selectedIdx) btn.classList.add("is-incorrect");
    else btn.classList.add("is-disabled-other");
  });

  const feedback = $("#quiz-feedback");
  feedback.hidden = false;
  feedback.classList.add(isCorrect ? "is-correct" : "is-incorrect");
  feedback.textContent = isCorrect
    ? "Nice — that's right! ✅"
    : `Not quite. The correct answer is: "${q.options[q.correctIndex]}"`;

  $("#quiz-next-btn").disabled = false;
}

function onQuizNext() {
  const { questions, index } = quizState;
  if (index < questions.length - 1) {
    quizState.index++;
    renderQuizQuestion();
  } else {
    finishQuiz();
  }
}

function finishQuiz() {
  const { subjectId, topicId, questions, score } = quizState;
  const total = questions.length;
  const pct = total ? score / total : 0;
  const passed = pct >= 0.6;

  $("#quiz-progress-fill").style.width = "100%";
  $("#quiz-question-view").hidden = true;
  $("#quiz-question-view").parentElement.querySelector(
    ".sticky-bottom",
  ).hidden = true;
  $("#quiz-results-view").hidden = false;
  $("#results-actions").hidden = false;

  $("#results-emoji").textContent = passed ? "🎉" : "💭";
  $("#results-title").textContent = passed
    ? "Topic Complete!"
    : "Let's review this one again";
  $("#results-score").textContent = `${score} / ${total}`;
  $("#results-sub").textContent = passed
    ? "Nice! That topic's locked in — on to the next one whenever you're ready."
    : "No penalty, no rush. A quick re-read and you'll have this one down.";

  const continueBtn = $("#results-continue-btn");
  if (passed) {
    continueBtn.textContent = "Back to roadmap";
    markTopicComplete(subjectId, topicId, score, total);
    continueBtn.onclick = () => navigate(`#/roadmap/${subjectId}`);
  } else {
    continueBtn.textContent = "Re-read topic";
    continueBtn.onclick = () => navigate(`#/topic/${subjectId}/${topicId}`);
  }
}

/* -----------------------------------------------------------
   PROGRESS PERSISTENCE
   ----------------------------------------------------------- */
function markTopicComplete(subjectId, topicId, score, total) {
  // Save progress locally to the device
  const progress = getProgress();
  const key = progressKey(subjectId, topicId);
  progress[key] = {
    completed: true,
    score,
    total,
    timestamp: new Date().toISOString(),
  };
  saveProgress(progress);
}

/* -----------------------------------------------------------
   Service worker registration
   ----------------------------------------------------------- */
function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {
        /* ignore — app still works without offline caching */
      });
    });
  }
}

/* -----------------------------------------------------------
   Init
   ----------------------------------------------------------- */
function init() {
  initWelcomeScreen();
  registerServiceWorker();
  render();
}

document.addEventListener("DOMContentLoaded", init);
