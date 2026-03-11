const QUIZ_MINUTES = 15;

const state = {
  username: "",
  questions: [],
  currentIndex: 0,
  selectedOrder: [],
  answers: [],
  correctCount: 0,
  timerSec: QUIZ_MINUTES * 60,
  timerId: null,
  submitted: false,
};

const startScreen = document.getElementById("start-screen");
const quizScreen = document.getElementById("quiz-screen");
const resultScreen = document.getElementById("result-screen");

const usernameInput = document.getElementById("username");
const fileInput = document.getElementById("question-file");
const startBtn = document.getElementById("start-btn");
const parseStatus = document.getElementById("parse-status");

const progressText = document.getElementById("progress-text");
const progressFill = document.getElementById("progress-fill");
const timerEl = document.getElementById("timer");
const questionText = document.getElementById("question-text");
const optionsForm = document.getElementById("options-form");
const questionContainer = document.getElementById("question-container");

const resultTitle = document.getElementById("result-title");
const resultMessage = document.getElementById("result-message");
const resUsername = document.getElementById("res-username");
const resTotal = document.getElementById("res-total");
const resCorrect = document.getElementById("res-correct");
const resIncorrect = document.getElementById("res-incorrect");
const resPercent = document.getElementById("res-percent");
const resStatus = document.getElementById("res-status");
const ringFill = document.getElementById("ring-fill");
const circlePercent = document.getElementById("circle-percent");

const viewReportBtn = document.getElementById("view-report-btn");
const downloadPdfBtn = document.getElementById("download-pdf-btn");
const restartBtn = document.getElementById("restart-btn");
const reportSection = document.getElementById("report-section");
const celebrationLayer = document.getElementById("celebration-layer");

fileInput.addEventListener("change", handleFileUpload);
startBtn.addEventListener("click", startQuiz);
viewReportBtn.addEventListener("click", toggleDetailedReport);
downloadPdfBtn.addEventListener("click", downloadPDF);
restartBtn.addEventListener("click", restartQuiz);

function setStatus(message, tone = "neutral") {
  parseStatus.textContent = message;
  parseStatus.style.color = tone === "error" ? "#dc2626" : tone === "success" ? "#16a34a" : "#64748b";
}

function handleFileUpload(event) {
  const [file] = event.target.files;
  if (!file) {
    state.questions = [];
    setStatus("No file selected.");
    return;
  }

  setStatus("Parsing question bank...", "neutral");
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const text = String(reader.result || "");
      const parsed = parseQuestionBank(text);
      state.questions = parsed;
      setStatus(`Loaded ${parsed.length} questions successfully.`, "success");
    } catch (error) {
      state.questions = [];
      setStatus(error.message, "error");
    }
  };
  reader.onerror = () => {
    setStatus("Unable to read the file.", "error");
  };
  reader.readAsText(file);
}

function parseQuestionBank(rawText) {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 5 || lines.length % 5 !== 0) {
    throw new Error("Invalid format: each question must contain 1 question line and 4 option lines.");
  }

  const questions = [];
  for (let i = 0; i < lines.length; i += 5) {
    const questionTextValue = lines[i];
    const optionLines = lines.slice(i + 1, i + 5);

    let correctIndex = -1;
    const options = optionLines.map((opt, idx) => {
      const isCorrect = opt.includes("*");
      if (isCorrect) {
        if (correctIndex !== -1) {
          throw new Error(`Multiple correct answers found near question ${(i / 5) + 1}.`);
        }
        correctIndex = idx;
      }
      return opt.replace(/\*/g, "").trim();
    });

    if (correctIndex === -1) {
      throw new Error(`No correct answer marked with * near question ${(i / 5) + 1}.`);
    }

    questions.push({ question: questionTextValue, options, correctIndex });
  }

  return questions;
}

function startQuiz() {
  const username = usernameInput.value.trim();
  if (!username) {
    setStatus("Please enter your username to start.", "error");
    return;
  }

  if (!state.questions.length) {
    setStatus("Please upload a valid question bank first.", "error");
    return;
  }

  state.username = username;
  state.currentIndex = 0;
  state.correctCount = 0;
  state.answers = [];
  state.submitted = false;
  state.timerSec = QUIZ_MINUTES * 60;
  state.selectedOrder = shuffleIndices(state.questions.length);

  startScreen.classList.add("hidden");
  clearCelebration();
  resultScreen.classList.add("hidden");
  quizScreen.classList.remove("hidden");

  renderQuestion();
  startTimer();
}

function shuffleIndices(length) {
  const arr = [...Array(length).keys()];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function renderQuestion() {
  const total = state.selectedOrder.length;
  const questionNo = state.currentIndex + 1;
  const qIndex = state.selectedOrder[state.currentIndex];
  const current = state.questions[qIndex];

  progressText.textContent = `Question ${questionNo} of ${total}`;
  progressFill.style.width = `${(questionNo / total) * 100}%`;

  questionContainer.classList.remove("fade-enter");
  void questionContainer.offsetWidth;
  questionContainer.classList.add("fade-enter");

  questionText.textContent = current.question;
  optionsForm.innerHTML = "";

  current.options.forEach((option, idx) => {
    const id = `opt-${idx}`;
    const label = document.createElement("label");
    label.className = "option";
    label.setAttribute("for", id);

    const input = document.createElement("input");
    input.type = "radio";
    input.name = "answer";
    input.id = id;
    input.value = String(idx);

    const span = document.createElement("span");
    span.textContent = option;

    input.addEventListener("change", () => {
      selectAnswer(idx);
      [...optionsForm.querySelectorAll("input")].forEach((el) => {
        el.disabled = true;
      });
    }, { once: true });

    label.append(input, span);
    optionsForm.append(label);
  });
}

function selectAnswer(selectedIndex) {
  const qIndex = state.selectedOrder[state.currentIndex];
  const q = state.questions[qIndex];
  const isCorrect = selectedIndex === q.correctIndex;

  if (isCorrect) {
    state.correctCount += 1;
  }

  state.answers.push({
    question: q.question,
    options: q.options,
    userAnswerIndex: selectedIndex,
    correctAnswerIndex: q.correctIndex,
    isCorrect,
  });

  state.currentIndex += 1;

  setTimeout(() => {
    if (state.currentIndex >= state.selectedOrder.length) {
      submitQuiz("completed");
    } else {
      renderQuestion();
    }
  }, 220);
}

function startTimer() {
  clearInterval(state.timerId);
  updateTimerUI();

  state.timerId = setInterval(() => {
    state.timerSec -= 1;
    updateTimerUI();

    if (state.timerSec <= 0) {
      submitQuiz("timeout");
    }
  }, 1000);
}

function updateTimerUI() {
  const min = String(Math.floor(state.timerSec / 60)).padStart(2, "0");
  const sec = String(state.timerSec % 60).padStart(2, "0");
  timerEl.textContent = `${min}:${sec}`;
}

function submitQuiz(reason) {
  if (state.submitted) return;
  state.submitted = true;

  clearInterval(state.timerId);
  quizScreen.classList.add("hidden");
  resultScreen.classList.remove("hidden");

  const total = state.selectedOrder.length;
  const correct = state.correctCount;
  const incorrect = total - correct;
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const passed = percent >= 60;

  resUsername.textContent = state.username;
  resTotal.textContent = String(total);
  resCorrect.textContent = String(correct);
  resIncorrect.textContent = String(incorrect);
  resPercent.textContent = `${percent}%`;
  resStatus.textContent = passed ? "PASS" : "FAIL";
  resStatus.className = passed ? "correct" : "wrong";

  resultTitle.textContent = passed ? "Congratulations!!" : "Quiz Completed";
  clearCelebration();
  if (passed) launchCelebration();
  resultMessage.textContent = passed
    ? "Congratulations!! You passed the quiz 😊"
    : "Better luck next time 😬";

  if (reason === "timeout") {
    resultMessage.textContent += " (Time is up.)";
  }

  const circumference = 2 * Math.PI * 45;
  const offset = circumference - (percent / 100) * circumference;
  ringFill.style.strokeDashoffset = String(offset);
  ringFill.style.stroke = passed ? "#16a34a" : "#dc2626";
  circlePercent.textContent = `${percent}%`;

  reportSection.classList.add("hidden");
  reportSection.innerHTML = "";
}

function toggleDetailedReport() {
  if (!reportSection.classList.contains("hidden")) {
    reportSection.classList.add("hidden");
    return;
  }

  reportSection.classList.remove("hidden");
  if (reportSection.innerHTML) return;

  const rows = state.answers
    .map((a, idx) => {
      const userAns = a.options[a.userAnswerIndex] || "Not Answered";
      const correctAns = a.options[a.correctAnswerIndex];
      const resultClass = a.isCorrect ? "correct" : "wrong";
      const resultText = a.isCorrect ? "Correct" : "Wrong";

      return `
        <article class="report-item">
          <div><strong>Q${idx + 1}:</strong> ${a.question}</div>
          <div><strong>User Answer:</strong> ${userAns}</div>
          <div><strong>Correct Answer:</strong> ${correctAns}</div>
          <div class="${resultClass}"><strong>Result:</strong> ${resultText}</div>
        </article>
      `;
    })
    .join("");

  reportSection.innerHTML = rows || "<p>No answers recorded.</p>";
}

function downloadPDF() {
  if (!window.jspdf || !state.answers.length) return;

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  const total = state.selectedOrder.length;
  const correct = state.correctCount;
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const status = percent >= 60 ? "PASS" : "FAIL";

  let y = 14;
  doc.setFontSize(16);
  doc.text("Quiz Report", 14, y);

  y += 10;
  doc.setFontSize(11);
  doc.text(`Username: ${state.username}`, 14, y);
  y += 7;
  doc.text(`Date: ${new Date().toLocaleString()}`, 14, y);
  y += 7;
  doc.text(`Score: ${correct}/${total} (${percent}%)`, 14, y);
  y += 7;
  doc.text(`Result: ${status}`, 14, y);

  y += 10;
  state.answers.forEach((a, idx) => {
    const userAns = a.options[a.userAnswerIndex] || "Not Answered";
    const correctAns = a.options[a.correctAnswerIndex];

    if (y > 260) {
      doc.addPage();
      y = 14;
    }

    doc.setFont(undefined, "bold");
    doc.text(`Q${idx + 1}: ${a.question}`, 14, y);
    y += 6;

    doc.setFont(undefined, "normal");
    doc.text(`User Answer: ${userAns}`, 18, y);
    y += 6;
    doc.text(`Correct Answer: ${correctAns}`, 18, y);
    y += 6;
    doc.text(`Result: ${a.isCorrect ? "Correct" : "Wrong"}`, 18, y);
    y += 8;
  });

  doc.save(`quiz-report-${state.username || "user"}.pdf`);
}

function restartQuiz() {
  clearInterval(state.timerId);

  state.username = "";
  state.questions = [];
  state.currentIndex = 0;
  state.selectedOrder = [];
  state.answers = [];
  state.correctCount = 0;
  state.timerSec = QUIZ_MINUTES * 60;
  state.submitted = false;

  usernameInput.value = "";
  fileInput.value = "";
  setStatus("Upload a question bank to begin.");

  clearCelebration();
  resultScreen.classList.add("hidden");
  quizScreen.classList.add("hidden");
  startScreen.classList.remove("hidden");
}


function launchCelebration() {
  if (!celebrationLayer) return;

  const colors = ["#22c55e", "#eab308", "#3b82f6", "#ec4899", "#f97316", "#14b8a6"];
  for (let i = 0; i < 45; i += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDelay = `${Math.random() * 450}ms`;
    piece.style.transform = `translateY(-16px) rotate(${Math.random() * 360}deg)`;
    celebrationLayer.append(piece);
  }

  setTimeout(clearCelebration, 2400);
}

function clearCelebration() {
  if (!celebrationLayer) return;
  celebrationLayer.replaceChildren();
}

setStatus("Upload a question bank to begin.");
