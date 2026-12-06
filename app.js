"use strict";

const REQUIRED_HEADERS = [
  "id", "subject", "topic", "type", "question",
  "option_a", "option_b", "option_c", "option_d",
  "answer", "explanation", "video_url"
];
const EXAM_SIZE = 60;
const DURATION_SECONDS = 40 * 60;
const QUESTION_MIX = { objective: 40, theory: 20 };
const SUBJECT = "Physics";

const state = {
  bank: [],
  exam: [],
  answers: [],
  current: 0,
  secondsLeft: DURATION_SECONDS,
  timerId: null
};

const setupScreen = document.getElementById("setup-screen");
const examScreen = document.getElementById("exam-screen");
const resultsScreen = document.getElementById("results-screen");
const csvInput = document.getElementById("csv-input");
const bankStatus = document.getElementById("bank-status");
const startButton = document.getElementById("start-button");
const setupError = document.getElementById("setup-error");
const questionCard = document.getElementById("question-card");

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[i + 1] === "\n") i += 1;
      row.push(field);
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error("The CSV has an unclosed quoted field.");
  row.push(field);
  if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  if (rows.length < 2) throw new Error("The CSV must include a header and at least one question.");

  const headers = rows[0].map((header) => header.trim().toLowerCase());
  const missing = REQUIRED_HEADERS.filter((header) => header !== "video_url" && !headers.includes(header));
  if (missing.length) throw new Error(`Missing CSV column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`);
  const indexes = Object.fromEntries(headers.map((header, index) => [header, index]));

  return rows.slice(1).map((cells, rowIndex) => {
    const record = {};
    for (const header of REQUIRED_HEADERS) record[header] = (cells[indexes[header]] || "").trim();
    const line = rowIndex + 2;
    if (!record.id || !record.subject || !record.topic || !record.question || !record.answer) {
      throw new Error(`Row ${line} is missing an id, subject, topic, question, or answer.`);
    }
    if (record.subject !== SUBJECT) {
      throw new Error(`Row ${line} has an unsupported subject: ${record.subject}.`);
    }
    record.type = record.type.toLowerCase();
    if (!["objective", "theory"].includes(record.type)) {
      throw new Error(`Row ${line} type must be objective or theory.`);
    }
    if (record.type === "objective" && (!["A", "B", "C", "D"].includes(record.answer.toUpperCase()) ||
        ["option_a", "option_b", "option_c", "option_d"].some((key) => !record[key]))) {
      throw new Error(`Row ${line} needs four options and an answer of A, B, C, or D.`);
    }
    record.answer = record.type === "objective" ? record.answer.toUpperCase() : record.answer;
    return record;
  });
}

function updateBank(bank, source) {
  const ids = new Set();
  for (const question of bank) {
    if (ids.has(question.id)) throw new Error(`Duplicate question id: ${question.id}.`);
    ids.add(question.id);
  }
  state.bank = bank;
  try { localStorage.setItem("physics-exam-question-bank-v2", JSON.stringify(bank)); } catch (error) {
    console.warn("The question bank could not be saved in this browser.", error);
  }
  const counts = Object.fromEntries(Object.keys(QUESTION_MIX).map((type) => [
    type, bank.filter((question) => question.type === type).length
  ]));
  bankStatus.textContent = `${bank.length} Physics questions loaded from ${source} · ${counts.objective} objective · ${counts.theory} theory`;
  startButton.disabled = Object.entries(QUESTION_MIX).some(([type, count]) => counts[type] < count);
  setupError.hidden = true;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function shuffle(items) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function drawExam() {
  const selected = Object.entries(QUESTION_MIX).flatMap(([type, count]) => {
    const pool = state.bank.filter((question) => question.type === type);
    if (pool.length < count) throw new Error(`Physics needs at least ${count} ${type} questions.`);
    return shuffle(pool).slice(0, count);
  });
  return shuffle(selected);
}

function startExam() {
  try {
    state.exam = drawExam();
  } catch (error) {
    setupError.textContent = error.message;
    setupError.hidden = false;
    return;
  }
  state.answers = Array(state.exam.length).fill("");
  state.current = 0;
  state.secondsLeft = DURATION_SECONDS;
  setupScreen.hidden = true;
  resultsScreen.hidden = true;
  examScreen.hidden = false;
  renderQuestion();
  updateTimer();
  clearInterval(state.timerId);
  state.timerId = setInterval(() => {
    state.secondsLeft -= 1;
    updateTimer();
    if (state.secondsLeft <= 0) submitExam(true);
  }, 1000);
}

function updateTimer() {
  const minutes = Math.floor(state.secondsLeft / 60);
  const seconds = state.secondsLeft % 60;
  const timer = document.getElementById("timer");
  timer.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  timer.classList.toggle("is-low", state.secondsLeft <= 5 * 60);
}

function saveCurrentAnswer() {
  const question = state.exam[state.current];
  if (!question) return;
  if (question.type === "objective") {
    const selected = questionCard.querySelector('input[name="answer"]:checked');
    state.answers[state.current] = selected ? selected.value : "";
  } else {
    const field = questionCard.querySelector("textarea");
    state.answers[state.current] = field ? field.value.trim() : "";
  }
}

function renderQuestion() {
  const question = state.exam[state.current];
  document.getElementById("exam-subject").textContent = question.subject;
  document.getElementById("question-count").textContent = `Question ${state.current + 1} of ${state.exam.length}`;
  const answered = state.answers.filter((answer) => answer !== "").length;
  document.getElementById("answered-count").textContent = `${answered} answered`;
  document.getElementById("progress-bar").style.width = `${((state.current + 1) / state.exam.length) * 100}%`;
  document.getElementById("previous-button").disabled = state.current === 0;
  document.getElementById("next-button").disabled = state.current === state.exam.length - 1;

  const meta = `<div class="question-meta"><span class="tag">${escapeHtml(question.subject)}</span><span class="tag ${question.type === "theory" ? "theory" : ""}">${escapeHtml(question.type)}</span><span>${escapeHtml(question.topic)}</span></div>`;
  let answerMarkup;
  if (question.type === "objective") {
    const options = ["A", "B", "C", "D"].map((letter) => {
      const option = question[`option_${letter.toLowerCase()}`];
      const checked = state.answers[state.current] === letter ? "checked" : "";
      return `<label class="option"><input type="radio" name="answer" value="${letter}" ${checked}><span><strong>${letter}.</strong> ${escapeHtml(option)}</span></label>`;
    }).join("");
    answerMarkup = `<div class="option-list">${options}</div>`;
  } else {
    answerMarkup = `<label class="small-note" for="theory-answer">Write a concise answer. Accepted alternatives are included in the mark scheme.</label><textarea id="theory-answer" class="theory-answer" placeholder="Type your answer here…">${escapeHtml(state.answers[state.current])}</textarea>`;
  }
  questionCard.innerHTML = `${meta}<p class="question-prompt">${escapeHtml(question.question)}</p>${answerMarkup}`;
  questionCard.querySelectorAll('input[name="answer"]').forEach((input) => input.addEventListener("change", () => {
    saveCurrentAnswer();
    updateAnsweredCount();
  }));
  const theoryField = questionCard.querySelector("textarea");
  if (theoryField) theoryField.addEventListener("input", () => {
    saveCurrentAnswer();
    updateAnsweredCount();
  });
}

function updateAnsweredCount() {
  document.getElementById("answered-count").textContent =
    `${state.answers.filter((answer) => answer !== "").length} answered`;
}

function normalizeAnswer(value) {
  return value.toLowerCase().replace(/=/g, " equals ").replace(/\s+/g, " ").trim().replace(/[.,;]+$/, "");
}

function isCorrect(question, answer) {
  if (!answer) return false;
  if (question.type === "objective") return answer.toUpperCase() === question.answer;
  const response = normalizeAnswer(answer);
  return question.answer.split("|").some((alternative) =>
    alternative.split(";").every((keyword) => response.includes(normalizeAnswer(keyword)))
  );
}

function youtubeEmbedUrl(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(parsed.pathname.slice(1))}`;
    if (host === "youtube.com" || host.endsWith(".youtube.com")) {
      const videoId = parsed.searchParams.get("v");
      if (videoId) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`;
      const match = parsed.pathname.match(/^\/embed\/([A-Za-z0-9_-]+)$/);
      if (match) return `https://www.youtube-nocookie.com/embed/${match[1]}`;
    }
  } catch (error) {
    return "";
  }
  return "";
}

function safeVideoUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.href : "";
  } catch (error) {
    return "";
  }
}

function videoMarkup(question) {
  const directUrl = safeVideoUrl(question.video_url);
  const embedUrl = directUrl ? youtubeEmbedUrl(directUrl) : "";
  if (embedUrl) {
    return `<div class="video-area"><strong>Video explanation</strong><iframe src="${escapeHtml(embedUrl)}" title="Video explanation" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe><p><a href="${escapeHtml(directUrl)}" target="_blank" rel="noopener noreferrer">Open video in a new tab</a></p></div>`;
  }
  const query = encodeURIComponent(`${question.subject} ${question.topic} ${question.question} explanation`);
  const href = directUrl || `https://www.youtube.com/results?search_query=${query}`;
  const label = directUrl ? "Open video explanation" : "Find a video explanation on YouTube";
  return `<div class="video-area"><a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${label} ↗</a></div>`;
}

function renderResults(timedOut) {
  const totalCorrect = state.exam.reduce((count, question, index) =>
    count + (isCorrect(question, state.answers[index]) ? 1 : 0), 0);
  const missed = state.exam.filter((question, index) => !isCorrect(question, state.answers[index]));

  document.getElementById("results-title").textContent = timedOut ? "Time is up" : "Your results";
  document.getElementById("results-summary").textContent =
    `You scored ${totalCorrect} out of ${state.exam.length}. ${missed.length} question${missed.length === 1 ? "" : "s"} to review.`;
  document.getElementById("score-breakdown").innerHTML = Object.entries(QUESTION_MIX).map(([type, count]) => {
    const correct = state.exam.reduce((total, question, index) =>
      total + (question.type === type && isCorrect(question, state.answers[index]) ? 1 : 0), 0);
    return `<div class="score-chip">${type}: ${correct} / ${count}</div>`;
  }).join("");
  const review = state.exam.map((question, index) => {
    const correct = isCorrect(question, state.answers[index]);
    const userAnswer = state.answers[index]
      ? question.type === "objective"
        ? `${state.answers[index]}. ${question[`option_${state.answers[index].toLowerCase()}`]}`
        : state.answers[index]
      : "Not answered";
    const correctAnswer = question.type === "objective"
      ? `${question.answer}. ${question[`option_${question.answer.toLowerCase()}`]}`
      : question.answer.split("|").map((alternative) => alternative.split(";").join(", ")).join(" / ");
    const feedback = correct ? "" : `<div class="explanation"><strong>Explanation:</strong> ${escapeHtml(question.explanation || "Review the correct answer and the relevant topic.")}</div>${videoMarkup(question)}`;
    return `<article class="review-card ${correct ? "is-correct" : ""}"><div class="question-meta"><span class="tag">${escapeHtml(question.subject)}</span><span class="tag ${question.type === "theory" ? "theory" : ""}">${escapeHtml(question.type)}</span><span>${escapeHtml(question.topic)}</span><strong>${correct ? "Correct" : "Review"}</strong></div><h3>${index + 1}. ${escapeHtml(question.question)}</h3><div class="review-answer"><span><strong>Your answer:</strong> ${escapeHtml(userAnswer)}</span><span><strong>Answer:</strong> ${escapeHtml(correctAnswer)}</span></div>${feedback}</article>`;
  }).join("");
  document.getElementById("review-list").innerHTML = missed.length ? review : '<div class="no-misses">Excellent work — you answered all 60 questions correctly.</div>';
  examScreen.hidden = true;
  resultsScreen.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function submitExam(timedOut) {
  if (examScreen.hidden) return;
  saveCurrentAnswer();
  clearInterval(state.timerId);
  state.timerId = null;
  renderResults(timedOut);
}

csvInput.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const bank = parseCsv(await file.text());
    updateBank(bank, file.name);
  } catch (error) {
    setupError.textContent = error.message;
    setupError.hidden = false;
  }
  csvInput.value = "";
});

startButton.addEventListener("click", startExam);
document.getElementById("previous-button").addEventListener("click", () => {
  saveCurrentAnswer();
  if (state.current > 0) state.current -= 1;
  renderQuestion();
});
document.getElementById("next-button").addEventListener("click", () => {
  saveCurrentAnswer();
  if (state.current < state.exam.length - 1) state.current += 1;
  renderQuestion();
});
document.getElementById("submit-button").addEventListener("click", () => {
  const unanswered = state.answers.filter((answer) => answer === "").length;
  const message = unanswered > 0
    ? `You have ${unanswered} unanswered question${unanswered === 1 ? "" : "s"}. Submit anyway?`
    : "Submit your exam and see your results?";
  if (window.confirm(message)) submitExam(false);
});
document.getElementById("new-exam-button").addEventListener("click", () => {
  resultsScreen.hidden = true;
  setupScreen.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
});

async function loadDefaultBank() {
  try {
    const response = await fetch("question.csv");
    if (!response.ok) throw new Error("question.csv could not be fetched.");
    updateBank(parseCsv(await response.text()), "question.csv");
  } catch (error) {
    try {
      const saved = localStorage.getItem("physics-exam-question-bank-v2");
      if (saved) {
        updateBank(JSON.parse(saved), "saved browser bank");
        return;
      }
    } catch (storageError) {
      console.warn("The saved question bank could not be loaded.", storageError);
    }
    bankStatus.textContent = "Choose question.csv to load your question bank.";
  }
}

loadDefaultBank();
