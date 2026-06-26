const SAMPLE_QUESTIONS = [
  {
    id: "sample-001",
    tag: "公共基础",
    question: "国有企业在经营活动中坚持党的领导，主要体现为把方向、管大局、保落实。下列哪项最能体现“把方向”？",
    options: [
      "制定符合国家战略和企业定位的发展规划",
      "临时调整一线员工的排班表",
      "只关注短期利润指标",
      "把所有审批都集中到同一个部门"
    ],
    answer: 0,
    explanation: "“把方向”强调战略方向、政治方向和发展方向，与国家战略和企业定位保持一致。"
  },
  {
    id: "sample-002",
    tag: "行测-言语",
    question: "把下面词语填入句子最恰当的一项是：面对复杂任务，团队需要先明确目标，再逐步推进，避免因信息不足而____。",
    options: ["按部就班", "草率决策", "循序渐进", "精益求精"],
    answer: 1,
    explanation: "句中强调信息不足带来的负面结果，“草率决策”最符合语境。"
  },
  {
    id: "sample-003",
    tag: "行测-数量",
    question: "某项目原计划 10 人 12 天完成。若工作效率不变，增加到 15 人后，完成同样工作需要多少天？",
    options: ["6 天", "8 天", "10 天", "18 天"],
    answer: 1,
    explanation: "总工作量为 10 × 12 = 120 人天，15 人完成需要 120 ÷ 15 = 8 天。"
  },
  {
    id: "sample-004",
    tag: "企业管理",
    question: "下列属于企业内部控制目标的有哪几项？",
    options: ["保证经营合法合规", "保护资产安全", "提高经营效率", "确保永远没有经营风险"],
    answer: [0, 1, 2],
    explanation: "内部控制可以降低风险，但不能保证风险永远不存在。"
  },
  {
    id: "sample-005",
    tag: "判断",
    question: "依法合规是国企经营管理的重要底线，业务效率不能成为突破合规要求的理由。",
    options: ["正确", "错误"],
    answer: 0,
    explanation: "合规要求是经营管理底线，效率提升应建立在合法合规基础上。"
  },
  {
    id: "sample-006",
    tag: "行测-资料",
    question: "某公司今年营收 120 亿元，同比增长 20%。则去年营收约为多少亿元？",
    options: ["96", "100", "108", "144"],
    answer: 1,
    explanation: "去年营收 = 120 ÷ 1.2 = 100 亿元。"
  }
];

const STORAGE_KEY = "gq-exam-miniapp-v12-20260625-rebuild";
const IMPORT_SAVE_LIMIT = 1200;
let bundledQuestions = [];
let essayTopics = [];
const state = {
  questions: [],
  isImported: false,
  isLoading: true,
  loadError: "",
  currentMode: "all",
  currentIndex: 0,
  selected: [],
  answered: false,
  stats: {},
  wrongIds: [],
  favoriteIds: [],
  modePositions: {},
  selectedPaper: ""
};

const $ = (selector) => document.querySelector(selector);
const els = {
  totalCount: $("#totalCount"),
  rightRate: $("#rightRate"),
  wrongCount: $("#wrongCount"),
  questionIndex: $("#questionIndex"),
  questionTag: $("#questionTag"),
  questionMaterial: $("#questionMaterial"),
  practiceTitle: $("#practiceTitle"),
  optionsList: $("#optionsList"),
  answerResult: $("#answerResult"),
  prevBtn: $("#prevBtn"),
  nextBtn: $("#nextBtn"),
  favoriteBtn: $("#favoriteBtn"),
  resetBtn: $("#resetBtn"),
  bankSummary: $("#bankSummary"),
  searchInput: $("#searchInput"),
  questionList: $("#questionList"),
  importText: $("#importText"),
  saveImportBtn: $("#saveImportBtn"),
  copyTemplateBtn: $("#copyTemplateBtn"),
  loadSampleBtn: $("#loadSampleBtn"),
  paperSelect: $("#paperSelect"),
  essaySummary: $("#essaySummary"),
  essaySearchInput: $("#essaySearchInput"),
  essaySelect: $("#essaySelect"),
  essayList: $("#essayList")
};

function normalizeQuestions(input) {
  if (!Array.isArray(input)) {
    throw new Error("题库必须是数组。");
  }

  return input.map((item, index) => {
    if (!item.question || !Array.isArray(item.options) || item.options.length < 2) {
      throw new Error(`第 ${index + 1} 题缺少 question 或 options。`);
    }
    const answer = Array.isArray(item.answer) ? item.answer.map(Number) : Number(item.answer);
    const normalized = {
      id: String(item.id || `q-${Date.now()}-${index}`),
      tag: String(item.tag || "综合"),
      material: String(item.material || ""),
      question: String(item.question),
      options: item.options.map(String),
      answer,
      explanation: String(item.explanation || "暂无解析")
    };
    if (item.source) normalized.source = String(item.source);
    if (item.paper) normalized.paper = String(item.paper);
    if (Number.isInteger(Number(item.paperOrder))) normalized.paperOrder = Number(item.paperOrder);
    if (Number.isInteger(Number(item.paperTotal))) normalized.paperTotal = Number(item.paperTotal);
    if (item.paperCategory) normalized.paperCategory = String(item.paperCategory);
    const answers = Array.isArray(answer) ? answer : [answer];
    if (answers.some((value) => !Number.isInteger(value) || value < 0 || value >= normalized.options.length)) {
      throw new Error(`第 ${index + 1} 题的 answer 超出选项范围。`);
    }
    return normalized;
  });
}

function isOldGeneratedPaper(question) {
  const id = String(question.id || "");
  return id.startsWith("comprehensive-mock-") || id.startsWith("exam-paper-");
}

function paperList() {
  return [...new Set(state.questions.map((question) => question.paper).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "zh-CN", { numeric: true }));
}

function ensureSelectedPaper() {
  const papers = paperList();
  if (!papers.length) {
    state.selectedPaper = "";
    return;
  }
  if (!papers.includes(state.selectedPaper)) {
    state.selectedPaper = papers[0];
  }
}

function positionKey() {
  return state.currentMode === "paper" ? `paper:${state.selectedPaper}` : state.currentMode;
}

function loadState() {
  let parsed = null;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    parsed = saved ? JSON.parse(saved) : null;
  } catch {
    parsed = null;
  }

  if (!parsed) {
    state.questions = bundledQuestions;
    state.isImported = false;
    ensureSelectedPaper();
    return;
  }

  try {
    const importedQuestions = parsed.importedQuestions?.length ? normalizeQuestions(parsed.importedQuestions) : [];
    state.questions = importedQuestions.length ? importedQuestions : bundledQuestions;
    state.isImported = importedQuestions.length > 0;
    state.stats = parsed.stats || {};
    state.wrongIds = parsed.wrongIds || [];
    state.favoriteIds = parsed.favoriteIds || [];
    state.currentMode = parsed.currentMode === "mock1" ? "paper" : (parsed.currentMode || "all");
    state.selectedPaper = parsed.selectedPaper || "";
    state.modePositions = parsed.modePositions || {};
    ensureSelectedPaper();
    state.currentIndex = Number.isInteger(parsed.currentIndex) ? parsed.currentIndex : (state.modePositions[positionKey()] || 0);
  } catch {
    state.questions = bundledQuestions;
    state.isImported = false;
    ensureSelectedPaper();
  }
}

async function loadBundledQuestions() {
  if (location.protocol === "file:") return;
  state.loadError = "";
  const urls = [`./questions.json?v=${Date.now()}`, "./questions.json"];
  for (const url of urls) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error("Question bank file failed to load");
      const imported = normalizeQuestions(await response.json());
      if (imported.length) {
        bundledQuestions = imported;
        state.loadError = "";
        return;
      }
    } catch {
      // Try the next URL before showing an error.
    }
  }
  bundledQuestions = [];
  state.loadError = "题库加载失败，请刷新页面或重新上传最新压缩包。";
  return;
  try {
    const response = await fetch("./questions.json", { cache: "no-store" });
    if (!response.ok) throw new Error("题库文件加载失败");
    const imported = normalizeQuestions(await response.json());
    if (imported.length) {
      bundledQuestions = imported;
    }
  } catch {
    bundledQuestions = [];
  }
}

async function loadEssayTopics() {
  if (location.protocol === "file:") return;
  try {
    const response = await fetch("./essays.json", { cache: "no-store" });
    if (!response.ok) throw new Error("作文素材加载失败");
    const imported = await response.json();
    if (Array.isArray(imported)) {
      essayTopics = imported;
    }
  } catch {
    essayTopics = [];
  }
}

function saveState() {
  if (state.isLoading) return;
  rememberCurrentPosition();
  try {
    const payload = {
      stats: state.stats,
      wrongIds: state.wrongIds,
      favoriteIds: state.favoriteIds,
      currentMode: state.currentMode,
      currentIndex: state.currentIndex,
      modePositions: state.modePositions,
      selectedPaper: state.selectedPaper
    };
    if (state.isImported && state.questions.length <= IMPORT_SAVE_LIMIT) {
      payload.importedQuestions = state.questions;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Some mobile browsers can temporarily reject storage writes. Keep the app usable.
  }
}

function activeQuestions() {
  if (state.currentMode === "wrong") {
    return state.questions.filter((q) => state.wrongIds.includes(q.id));
  }
  if (state.currentMode === "favorite") {
    return state.questions.filter((q) => state.favoriteIds.includes(q.id));
  }
  if (state.currentMode === "random") {
    return [...state.questions].sort((a, b) => seededSort(a.id) - seededSort(b.id));
  }
  if (state.currentMode === "paper") {
    ensureSelectedPaper();
    return state.questions
      .filter((q) => q.paper === state.selectedPaper)
      .sort((a, b) => (a.paperOrder || 0) - (b.paperOrder || 0));
  }
  return state.questions;
}

function seededSort(value) {
  const day = new Date().toISOString().slice(0, 10);
  return [...`${day}-${value}`].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 97;
}

function currentQuestion() {
  const list = activeQuestions();
  if (!list.length) return null;
  state.currentIndex = Math.max(0, Math.min(state.currentIndex, list.length - 1));
  rememberCurrentPosition();
  return list[state.currentIndex];
}

function isMulti(question) {
  return Array.isArray(question.answer);
}

function normalizeAnswer(answer) {
  return Array.isArray(answer) ? [...answer].sort((a, b) => a - b) : [answer];
}

function isCorrect(question, selected) {
  const right = normalizeAnswer(question.answer);
  const picked = [...selected].sort((a, b) => a - b);
  return right.length === picked.length && right.every((value, index) => value === picked[index]);
}

function answerLabel(question) {
  return normalizeAnswer(question.answer)
    .map((index) => `${String.fromCharCode(65 + index)}. ${question.options[index]}`)
    .join("；");
}

function rememberCurrentPosition() {
  state.modePositions[positionKey()] = state.currentIndex;
}

function setMode(mode) {
  if (mode === state.currentMode) {
    render();
    return;
  }
  rememberCurrentPosition();
  state.currentMode = mode;
  if (mode === "paper") ensureSelectedPaper();
  state.currentIndex = state.modePositions[positionKey()] || 0;
  state.selected = [];
  state.answered = false;
  updateModeButtons();
  saveState();
  render();
}

function updateModeButtons() {
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.mode === state.currentMode);
  });
}

function chooseOption(index) {
  const question = currentQuestion();
  if (!question || state.answered) return;

  if (isMulti(question)) {
    state.selected = state.selected.includes(index)
      ? state.selected.filter((value) => value !== index)
      : [...state.selected, index];
    renderOptions(question);
    if (state.selected.length === normalizeAnswer(question.answer).length) {
      finishAnswer(question);
    }
    return;
  }

  state.selected = [index];
  finishAnswer(question);
}

function finishAnswer(question) {
  state.answered = true;
  const correct = isCorrect(question, state.selected);
  const stat = state.stats[question.id] || { attempts: 0, correct: 0 };
  stat.attempts += 1;
  stat.correct += correct ? 1 : 0;
  state.stats[question.id] = stat;

  if (correct) {
    state.wrongIds = state.wrongIds.filter((id) => id !== question.id);
  } else if (!state.wrongIds.includes(question.id)) {
    state.wrongIds.push(question.id);
  }

  saveState();
  render();
}

function toggleFavorite() {
  const question = currentQuestion();
  if (!question) return;
  state.favoriteIds = state.favoriteIds.includes(question.id)
    ? state.favoriteIds.filter((id) => id !== question.id)
    : [...state.favoriteIds, question.id];
  saveState();
  render();
}

function moveQuestion(step) {
  const list = activeQuestions();
  if (!list.length) return;
  state.currentIndex = (state.currentIndex + step + list.length) % list.length;
  state.selected = [];
  state.answered = false;
  saveState();
  render();
}

function resetCurrentPractice() {
  state.currentIndex = 0;
  rememberCurrentPosition();
  state.selected = [];
  state.answered = false;
  saveState();
  render();
}

function renderStats() {
  if (state.isLoading) {
    els.totalCount.textContent = "加载中";
    els.rightRate.textContent = "--";
    els.wrongCount.textContent = String(state.wrongIds.length);
    els.bankSummary.textContent = "正在加载题库";
    if (els.essaySummary) els.essaySummary.textContent = "加载中";
    return;
  }
  const attempts = Object.values(state.stats).reduce((sum, item) => sum + item.attempts, 0);
  const correct = Object.values(state.stats).reduce((sum, item) => sum + item.correct, 0);
  els.totalCount.textContent = String(state.questions.length);
  els.rightRate.textContent = attempts ? `${Math.round((correct / attempts) * 100)}%` : "0%";
  els.wrongCount.textContent = String(state.wrongIds.length);
  els.bankSummary.textContent = `${state.questions.length} 道题`;
  if (els.essaySummary) els.essaySummary.textContent = `${essayTopics.length} 篇`;
}

function renderPaperSelect() {
  if (!els.paperSelect) return;
  if (state.isLoading) {
    els.paperSelect.innerHTML = `<option value="">题库加载中</option>`;
    els.paperSelect.disabled = true;
    return;
  }
  const papers = paperList();
  ensureSelectedPaper();
  els.paperSelect.innerHTML = papers
    .map((paper) => `<option value="${escapeHtml(paper)}">${escapeHtml(paper)}</option>`)
    .join("");
  els.paperSelect.disabled = !papers.length;
  els.paperSelect.value = state.selectedPaper;
}

function renderQuestion() {
  if (state.isLoading) {
    els.questionIndex.textContent = "加载中";
    els.questionTag.textContent = "题库加载中";
    els.practiceTitle.textContent = "正在加载题库，请稍候";
    renderMaterial(null);
    els.optionsList.innerHTML = "";
    els.answerResult.textContent = "手机端首次打开 5000 题题库可能需要几秒钟。";
    els.favoriteBtn.textContent = "收藏";
    return;
  }

  if (state.loadError && !state.questions.length) {
    els.questionIndex.textContent = "加载失败";
    els.questionTag.textContent = "题库未加载";
    els.practiceTitle.textContent = state.loadError;
    renderMaterial(null);
    els.optionsList.innerHTML = "";
    els.answerResult.textContent = "请刷新页面；如果仍然失败，请重新上传最新的 quiz-miniapp.zip。";
    els.favoriteBtn.textContent = "收藏";
    return;
  }

  const list = activeQuestions();
  const question = currentQuestion();

  if (!question) {
    els.questionIndex.textContent = "暂无题目";
    els.questionTag.textContent = state.currentMode === "wrong" ? "错题为空" : (state.currentMode === "favorite" ? "收藏为空" : "题库为空");
    els.practiceTitle.textContent = state.currentMode === "wrong" ? "当前没有错题" : (state.currentMode === "favorite" ? "当前没有收藏题" : "当前没有题目");
    renderMaterial(null);
    els.optionsList.innerHTML = "";
    els.answerResult.textContent = "切换到全部题目，或在题库中导入新题。";
    els.favoriteBtn.textContent = "☆ 收藏";
    return;
  }

  els.questionIndex.textContent = `第 ${state.currentIndex + 1} / ${list.length} 题`;
  els.questionTag.textContent = question.tag;
  renderMaterial(question);
  els.practiceTitle.textContent = question.question;
  els.favoriteBtn.textContent = state.favoriteIds.includes(question.id) ? "★ 已收藏" : "☆ 收藏";
  renderOptions(question);
  renderAnswer(question);
}

function renderMaterial(question) {
  const material = String(question?.material || "").trim();
  els.questionMaterial.hidden = !material;
  els.questionMaterial.textContent = material;
}

function renderOptions(question) {
  els.optionsList.innerHTML = "";
  question.options.forEach((option, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option-btn";
    button.textContent = `${String.fromCharCode(65 + index)}. ${option}`;
    button.addEventListener("click", () => chooseOption(index));

    if (state.selected.includes(index)) {
      button.classList.add("is-selected");
    }
    if (state.answered) {
      const rightAnswers = normalizeAnswer(question.answer);
      if (rightAnswers.includes(index)) button.classList.add("is-correct");
      if (state.selected.includes(index) && !rightAnswers.includes(index)) button.classList.add("is-wrong");
    }
    els.optionsList.appendChild(button);
  });
}

function renderAnswer(question) {
  if (!state.answered) {
    els.answerResult.className = "answer-result";
    els.answerResult.textContent = isMulti(question) ? "多选题会在选择足够选项后自动判定。" : "选择一个选项后自动判定。";
    return;
  }

  const correct = isCorrect(question, state.selected);
  els.answerResult.className = `answer-result ${correct ? "ok" : "bad"}`;
  els.answerResult.innerHTML = `<strong>${correct ? "回答正确" : "回答错误"}</strong><br>正确答案：${escapeHtml(answerLabel(question))}<br>${escapeHtml(question.explanation)}`;
}

function renderBank() {
  if (state.isLoading) {
    els.questionList.innerHTML = `<div class="empty">题库加载中，请稍候</div>`;
    return;
  }
  const keyword = els.searchInput.value.trim().toLowerCase();
  const items = state.questions.filter((question) => {
    const text = [question.tag, question.question, ...question.options].join(" ").toLowerCase();
    return !keyword || text.includes(keyword);
  });

  els.questionList.innerHTML = "";
  if (!items.length) {
    els.questionList.innerHTML = `<div class="empty">没有匹配的题目</div>`;
    return;
  }

  items.forEach((question) => {
    const item = document.createElement("article");
    item.className = "question-item";
    item.innerHTML = `
      <h3>${escapeHtml(question.question)}</h3>
      <p>${escapeHtml(question.tag)} · 答案：${escapeHtml(answerLabel(question))}</p>
    `;
    item.addEventListener("click", () => {
      state.currentMode = "all";
      state.currentIndex = state.questions.findIndex((q) => q.id === question.id);
      rememberCurrentPosition();
      state.selected = [];
      state.answered = false;
      updateModeButtons();
      saveState();
      document.querySelector('[data-view="practiceView"]').click();
      render();
    });
    els.questionList.appendChild(item);
  });
}

function renderEssays() {
  if (!els.essayList) return;
  if (state.isLoading) {
    els.essayList.innerHTML = `<div class="empty">作文素材加载中，请稍候</div>`;
    return;
  }
  renderEssaySelect();
  const keyword = (els.essaySearchInput?.value || "").trim().toLowerCase();
  const items = essayTopics.filter((item) => {
    const text = [
      item.title,
      item.prompt,
      ...(item.focus || []),
      ...(item.outline || []),
      ...(item.materials || []),
      item.fullText,
      item.opening,
      item.ending
    ].join(" ").toLowerCase();
    return !keyword || text.includes(keyword);
  });

  els.essayList.innerHTML = "";
  if (!items.length) {
    els.essayList.innerHTML = `<div class="empty">没有匹配的作文素材</div>`;
    return;
  }

  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = "essay-card";
    card.id = `essay-${item.id}`;
    card.innerHTML = `
      <div class="essay-card-head">
        <span>${escapeHtml(item.tag || "大作文")}</span>
        <small>${escapeHtml(item.scene || "综合类")}</small>
      </div>
      <h3>${escapeHtml(item.title)}</h3>
      <p class="essay-prompt">${escapeHtml(item.prompt)}</p>
      ${renderEssayBlock("审题方向", item.focus)}
      ${renderEssayBlock("提纲", item.outline)}
      ${renderEssayBlock("可用素材", item.materials)}
      <div class="essay-full">
        <strong>完整范文</strong>
        ${renderEssayParagraphs(item.fullText)}
      </div>
    `;
    els.essayList.appendChild(card);
  });
}

function renderEssaySelect() {
  if (!els.essaySelect) return;
  const currentValue = els.essaySelect.value;
  els.essaySelect.innerHTML = [
    `<option value="">快速选择作文主题</option>`,
    ...essayTopics.map((item, index) => (
      `<option value="${escapeHtml(item.id)}">${index + 1}. ${escapeHtml(item.title)}</option>`
    ))
  ].join("");
  els.essaySelect.disabled = !essayTopics.length;
  if (essayTopics.some((item) => item.id === currentValue)) {
    els.essaySelect.value = currentValue;
  }
}

function jumpToEssay(essayId) {
  if (!essayId) return;
  const card = document.getElementById(`essay-${essayId}`);
  if (!card) {
    if (els.essaySearchInput) {
      els.essaySearchInput.value = "";
      renderEssays();
    }
    requestAnimationFrame(() => jumpToEssay(essayId));
    return;
  }
  document.querySelectorAll(".essay-card.is-focused").forEach((item) => {
    item.classList.remove("is-focused");
  });
  card.classList.add("is-focused");
  card.scrollIntoView({ behavior: "smooth", block: "start" });
}

function syncImportText() {
  if (!els.importText) return;
  if (state.isLoading) {
    els.importText.value = "";
    els.importText.placeholder = "题库加载中，请稍候";
    return;
  }
  if (state.isImported && state.questions.length <= IMPORT_SAVE_LIMIT) {
    els.importText.value = JSON.stringify(state.questions, null, 2);
    els.importText.placeholder = "";
    return;
  }
  els.importText.value = "";
  els.importText.placeholder = "内置题库较大，不在这里直接展开。要导入新题，请粘贴 JSON 后点击保存。";
}

function renderEssayBlock(title, items = []) {
  if (!items.length) return "";
  return `
    <div class="essay-block">
      <strong>${escapeHtml(title)}</strong>
      <ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
    </div>
  `;
}

function renderEssayParagraphs(text = "") {
  const paragraphs = String(text)
    .split(/\n+/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (!paragraphs.length) return "<p>暂无完整范文</p>";
  return paragraphs.map((item) => `<p>${escapeHtml(item)}</p>`).join("");
}

function renderImportTemplate() {
  els.importText.value = JSON.stringify([
    {
      tag: "公共基础",
      question: "这里写题干",
      options: ["选项 A", "选项 B", "选项 C", "选项 D"],
      answer: 0,
      explanation: "这里写解析"
    },
    {
      tag: "多选",
      question: "这里写多选题题干",
      options: ["选项 A", "选项 B", "选项 C", "选项 D"],
      answer: [0, 2],
      explanation: "这里写解析"
    }
  ], null, 2);
}

function saveImportedQuestions() {
  try {
    const imported = normalizeQuestions(JSON.parse(els.importText.value));
    state.questions = imported;
    state.isImported = true;
    state.currentIndex = 0;
    state.currentMode = "all";
    state.selected = [];
    state.answered = false;
    state.stats = {};
    state.wrongIds = [];
    state.favoriteIds = [];
    state.modePositions = {};
    state.selectedPaper = "";
    ensureSelectedPaper();
    saveState();
    syncImportText();
    setMode("all");
    alert(`已保存 ${imported.length} 道题。`);
  } catch (error) {
    alert(error.message || "题库格式不正确。");
  }
}

function loadSampleQuestions() {
  state.questions = bundledQuestions;
  state.isImported = false;
  state.currentIndex = 0;
  state.currentMode = "all";
  state.selected = [];
  state.answered = false;
  state.stats = {};
  state.wrongIds = [];
  state.favoriteIds = [];
  state.modePositions = {};
  state.selectedPaper = "";
  ensureSelectedPaper();
  syncImportText();
  saveState();
  setMode("all");
}

function switchView(viewId) {
  document.querySelectorAll(".view").forEach((view) => {
    view.classList.toggle("is-active", view.id === viewId);
  });
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.view === viewId);
  });
  if (viewId === "bankView") renderBank();
  if (viewId === "essayView") renderEssays();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function render() {
  renderStats();
  renderPaperSelect();
  renderQuestion();
  renderBank();
  renderEssays();
}

document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => setMode(btn.dataset.mode));
});

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

els.prevBtn.addEventListener("click", () => moveQuestion(-1));
els.nextBtn.addEventListener("click", () => moveQuestion(1));
els.favoriteBtn.addEventListener("click", toggleFavorite);
els.resetBtn.addEventListener("click", resetCurrentPractice);
els.searchInput.addEventListener("input", renderBank);
if (els.essaySearchInput) {
  els.essaySearchInput.addEventListener("input", () => {
    if (els.essaySelect) els.essaySelect.value = "";
    renderEssays();
  });
}
if (els.essaySelect) {
  els.essaySelect.addEventListener("change", () => jumpToEssay(els.essaySelect.value));
}
els.copyTemplateBtn.addEventListener("click", renderImportTemplate);
els.saveImportBtn.addEventListener("click", saveImportedQuestions);
els.loadSampleBtn.addEventListener("click", loadSampleQuestions);
if (els.paperSelect) {
  els.paperSelect.addEventListener("change", () => {
    rememberCurrentPosition();
    state.selectedPaper = els.paperSelect.value;
    state.currentMode = "paper";
    state.currentIndex = state.modePositions[positionKey()] || 0;
    state.selected = [];
    state.answered = false;
    updateModeButtons();
    saveState();
    render();
  });
}

window.addEventListener("load", () => {
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
});

window.addEventListener("pagehide", saveState);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    saveState();
  }
});

async function init() {
  render();
  await Promise.all([loadBundledQuestions(), loadEssayTopics()]);
  state.isLoading = false;
  loadState();
  syncImportText();
  updateModeButtons();
  render();
}

init();
