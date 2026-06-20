const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

const jollyGroups = [
  { id: "1", name: "Group 1", sounds: ["s", "a", "t", "i", "p", "n"] },
  { id: "2", name: "Group 2", sounds: ["c", "k", "e", "h", "r", "m", "d"] },
  { id: "3", name: "Group 3", sounds: ["g", "o", "u", "l", "f", "b"] },
  { id: "4", name: "Group 4", sounds: ["ai", "j", "oa", "ie", "ee", "or"] },
  { id: "5", name: "Group 5", sounds: ["z", "w", "ng", "v", "oo"] },
  { id: "6", name: "Group 6", sounds: ["y", "x", "ch", "sh", "th"] },
  { id: "7", name: "Group 7", sounds: ["qu", "ou", "oi", "ue", "er", "ar"] }
];

const selectableDigraphs = ["sh", "ch", "th", "ng", "ai", "ee", "oa", "oi"];
const knownDigraphs = [
  ...new Set([...selectableDigraphs, "ie", "or", "oo", "qu", "ou", "ue", "er", "ar"])
].sort((a, b) => b.length - a.length);
const wordPatterns = ["CVC", "CVCC", "CCVC"];
const vowelSounds = new Set([
  "a",
  "e",
  "i",
  "o",
  "u",
  "ai",
  "ee",
  "oa",
  "oi",
  "ie",
  "or",
  "oo",
  "ou",
  "ue",
  "er",
  "ar"
]);

const state = {
  words: [],
  selectedLetters: new Set(),
  selectedGroups: new Set(),
  selectedDigraphs: new Set(),
  selectedPatterns: new Set(),
  generatedWords: [],
  availableWords: [],
  mode: "list",
  cardIndex: 0,
  cardFlipped: false
};

const elements = {
  letterGrid: document.getElementById("letterGrid"),
  groupGrid: document.getElementById("groupGrid"),
  digraphGrid: document.getElementById("digraphGrid"),
  patternGrid: document.getElementById("patternGrid"),
  generateBtn: document.getElementById("generateBtn"),
  clearBtn: document.getElementById("clearBtn"),
  strictMode: document.getElementById("strictMode"),
  availableCount: document.getElementById("availableCount"),
  currentGroup: document.getElementById("currentGroup"),
  letterTotal: document.getElementById("letterTotal"),
  validTotal: document.getElementById("validTotal"),
  taughtSounds: document.getElementById("taughtSounds"),
  wordCount: document.getElementById("wordCount"),
  message: document.getElementById("message"),
  tabs: document.querySelectorAll(".tab"),
  views: {
    list: document.getElementById("listView"),
    worksheet: document.getElementById("worksheetView"),
    flashcard: document.getElementById("flashcardView")
  },
  wordList: document.getElementById("wordList"),
  worksheetBody: document.getElementById("worksheetBody"),
  printBtn: document.getElementById("printBtn"),
  flashcard: document.getElementById("flashcard"),
  cardLabel: document.getElementById("cardLabel"),
  cardWord: document.getElementById("cardWord"),
  cardPronunciation: document.getElementById("cardPronunciation"),
  cardMeaning: document.getElementById("cardMeaning"),
  cardProgress: document.getElementById("cardProgress"),
  prevCard: document.getElementById("prevCard"),
  flipCard: document.getElementById("flipCard"),
  nextCard: document.getElementById("nextCard")
};

async function loadWords() {
  try {
    const response = await fetch("words.json");
    if (!response.ok) {
      throw new Error("Could not load words.json");
    }

    state.words = await response.json();
    updateAvailableWords();
    updateStatus(`${state.words.length} sample words loaded. Choose groups, digraphs, or letters.`);
  } catch (error) {
    updateStatus("Unable to load words.json. Open this folder through a local web server.");
    console.error(error);
  }
}

function buildSelectors() {
  buildGroupSelector();
  buildDigraphSelector();
  buildPatternSelector();
  buildLetterSelector();
}

function buildGroupSelector() {
  elements.groupGrid.innerHTML = "";

  jollyGroups.forEach((group) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "group-button";
    button.dataset.groupId = group.id;
    button.innerHTML = `<strong>${group.name}</strong><span>${group.sounds.join(" ")}</span>`;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => toggleSelection(state.selectedGroups, group.id, button));
    elements.groupGrid.appendChild(button);
  });
}

function buildDigraphSelector() {
  elements.digraphGrid.innerHTML = "";

  selectableDigraphs.forEach((digraph) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sound-button";
    button.textContent = digraph;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => toggleSelection(state.selectedDigraphs, digraph, button));
    elements.digraphGrid.appendChild(button);
  });
}

function buildPatternSelector() {
  elements.patternGrid.innerHTML = "";

  wordPatterns.forEach((pattern) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sound-button";
    button.textContent = pattern;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => toggleSelection(state.selectedPatterns, pattern, button));
    elements.patternGrid.appendChild(button);
  });
}

function buildLetterSelector() {
  elements.letterGrid.innerHTML = "";

  alphabet.forEach((letter) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "letter-button";
    button.textContent = letter;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => toggleSelection(state.selectedLetters, letter, button));
    elements.letterGrid.appendChild(button);
  });
}

function toggleSelection(collection, value, button) {
  if (collection.has(value)) {
    collection.delete(value);
    button.classList.remove("is-selected");
    button.setAttribute("aria-pressed", "false");
  } else {
    collection.add(value);
    button.classList.add("is-selected");
    button.setAttribute("aria-pressed", "true");
  }

  state.generatedWords = [];
  state.cardIndex = 0;
  state.cardFlipped = false;
  updateAvailableWords();
  syncGroupButtonStates();
  renderAll();
}

function generateWords() {
  if (!hasTaughtSounds()) {
    updateStatus("Please choose at least one group, digraph, or custom letter.");
    return;
  }

  const matches = getValidWords();
  state.availableWords = matches;
  state.generatedWords = chooseGenerationWords(matches);
  state.cardIndex = 0;
  state.cardFlipped = false;

  renderAll();

  const countText =
    matches.length < 20
      ? `${matches.length} valid words are available, so all are shown.`
      : `Showing 20 of ${matches.length} valid words.`;
  const patternText =
    state.selectedPatterns.size > 0
      ? ` Patterns: ${Array.from(state.selectedPatterns).join(", ")}.`
      : "";
  const groupText = getCurrentGroup()
    ? ` Current group: ${getCurrentGroup().name}.`
    : " Custom selection.";
  updateStatus(`${countText}${groupText}${patternText} Taught sounds: ${getTaughtSoundLabels().join(" ")}`);
}

function renderAll() {
  renderList();
  renderWorksheet();
  renderFlashcard();
  renderCounts();
}

function renderCounts() {
  elements.wordCount.textContent = `${state.generatedWords.length} words ready`;
  elements.availableCount.textContent = `${state.availableWords.length} valid words available`;
  elements.currentGroup.textContent = getCurrentGroupLabel();
  elements.letterTotal.textContent = getAvailableLetterCount();
  elements.validTotal.textContent = state.availableWords.length;
  elements.taughtSounds.textContent = hasTaughtSounds()
    ? getTaughtSoundLabels().join(" ")
    : "None selected";
}

function renderList() {
  elements.wordList.innerHTML = "";

  if (state.generatedWords.length === 0) {
    elements.wordList.innerHTML = '<p class="empty-state">No words generated yet.</p>';
    return;
  }

  state.generatedWords.forEach((item) => {
    const card = document.createElement("article");
    card.className = "word-card";
    card.innerHTML = `
      <strong>${item.word}</strong>
      <span>/${item.pronunciation}/</span>
      <span class="meaning">${item.meaning}</span>
    `;
    elements.wordList.appendChild(card);
  });
}

function renderWorksheet() {
  elements.worksheetBody.innerHTML = "";

  const rows = state.generatedWords.length > 0 ? state.generatedWords : Array.from({ length: 20 });

  rows.forEach((item, index) => {
    const row = document.createElement("tr");
    row.innerHTML = item
      ? `
        <td>${index + 1}</td>
        <td>${item.word}</td>
        <td>/${item.pronunciation}/</td>
        <td>${item.meaning}</td>
        <td></td>
      `
      : `
        <td>${index + 1}</td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
      `;
    elements.worksheetBody.appendChild(row);
  });
}

function renderFlashcard() {
  const current = state.generatedWords[state.cardIndex];

  if (!current) {
    elements.cardLabel.textContent = "Word";
    elements.cardWord.textContent = "Ready?";
    elements.cardPronunciation.textContent = "Select taught sounds first";
    elements.cardMeaning.textContent = "Thai meaning appears on the back.";
    elements.cardProgress.textContent = "0 / 0";
    return;
  }

  elements.cardProgress.textContent = `${state.cardIndex + 1} / ${state.generatedWords.length}`;

  if (state.cardFlipped) {
    elements.cardLabel.textContent = "Meaning";
    elements.cardWord.textContent = current.meaning;
    elements.cardPronunciation.textContent = current.word;
    elements.cardMeaning.textContent = `/${current.pronunciation}/`;
  } else {
    elements.cardLabel.textContent = `Pattern ${getWordPattern(current.word) || "word"}`;
    elements.cardWord.textContent = current.word;
    elements.cardPronunciation.textContent = `/${current.pronunciation}/`;
    elements.cardMeaning.textContent = "Click Flip to show meaning.";
  }
}

function switchMode(mode) {
  state.mode = mode;

  elements.tabs.forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.mode === mode);
  });

  Object.entries(elements.views).forEach(([viewMode, view]) => {
    view.classList.toggle("is-active", viewMode === mode);
  });
}

function moveCard(direction) {
  if (state.generatedWords.length === 0) {
    return;
  }

  state.cardIndex =
    (state.cardIndex + direction + state.generatedWords.length) % state.generatedWords.length;
  state.cardFlipped = false;
  renderFlashcard();
}

function clearSelection() {
  state.selectedLetters.clear();
  state.selectedGroups.clear();
  state.selectedDigraphs.clear();
  state.selectedPatterns.clear();
  state.generatedWords = [];
  state.availableWords = [];
  state.cardIndex = 0;
  state.cardFlipped = false;

  document.querySelectorAll(".letter-button, .group-button, .sound-button").forEach((button) => {
    button.classList.remove("is-selected");
    button.classList.remove("is-included");
    button.setAttribute("aria-pressed", "false");
  });

  syncGroupButtonStates();
  renderAll();
  updateStatus("Selection cleared. Choose groups, digraphs, or custom letters.");
}

function updateAvailableWords() {
  state.availableWords = getValidWords();
  renderCounts();
}

function getValidWords() {
  const allowed = getAllowedSounds();

  if (!hasTaughtSounds()) {
    return [];
  }

  const matches = state.words.filter((item) => {
    const tokens = tokenizeWord(item.word);

    if (tokens.length === 0) {
      return false;
    }

    if (elements.strictMode.checked && !tokens.every((token) => allowed.has(token))) {
      return false;
    }

    if (!elements.strictMode.checked && !allowed.has(item.letter.toLowerCase())) {
      return false;
    }

    if (state.selectedPatterns.size > 0) {
      const pattern = getPatternFromTokens(tokens);
      return state.selectedPatterns.has(pattern);
    }

    return true;
  });

  return uniqueByWord(matches);
}

function getAllowedSounds() {
  const sounds = new Set();

  getProgressionGroupIds().forEach((groupId) => {
    const group = jollyGroups.find((item) => item.id === groupId);
    if (group) {
      group.sounds.forEach((sound) => sounds.add(sound));
    }
  });

  state.selectedDigraphs.forEach((digraph) => sounds.add(digraph));
  state.selectedLetters.forEach((letter) => sounds.add(letter.toLowerCase()));

  return sounds;
}

function getCurrentGroup() {
  const highestGroupId = Math.max(0, ...Array.from(state.selectedGroups).map(Number));
  return jollyGroups.find((group) => Number(group.id) === highestGroupId) || null;
}

function getCurrentGroupLabel() {
  const currentGroup = getCurrentGroup();

  if (currentGroup) {
    return currentGroup.name;
  }

  return hasTaughtSounds() ? "Custom" : "None";
}

function getProgressionGroupIds() {
  const currentGroup = getCurrentGroup();

  if (!currentGroup) {
    return [];
  }

  return jollyGroups
    .filter((group) => Number(group.id) <= Number(currentGroup.id))
    .map((group) => group.id);
}

function getCurrentGroupSounds() {
  return new Set(getCurrentGroup()?.sounds || []);
}

function getAvailableLetterCount() {
  return Array.from(getAllowedSounds()).filter((sound) => sound.length === 1).length;
}

function syncGroupButtonStates() {
  const progressionIds = new Set(getProgressionGroupIds());

  document.querySelectorAll(".group-button").forEach((button) => {
    const groupId = button.dataset.groupId;
    button.classList.toggle("is-selected", state.selectedGroups.has(groupId));
    button.classList.toggle("is-included", progressionIds.has(groupId));
    button.setAttribute("aria-pressed", String(state.selectedGroups.has(groupId)));
  });
}

function getTaughtSoundLabels() {
  return Array.from(getAllowedSounds()).sort((a, b) => a.localeCompare(b));
}

function hasTaughtSounds() {
  return getAllowedSounds().size > 0;
}

function chooseGenerationWords(words) {
  const currentSounds = getCurrentGroupSounds();

  if (currentSounds.size === 0) {
    return shuffle(words).slice(0, 20);
  }

  const preferred = [];
  const review = [];

  words.forEach((item) => {
    const hasCurrentGroupSound = tokenizeWord(item.word).some((token) => currentSounds.has(token));

    if (hasCurrentGroupSound) {
      preferred.push(item);
    } else {
      review.push(item);
    }
  });

  const prioritized = [...shuffle(preferred), ...shuffle(review)];
  return prioritized.slice(0, 20);
}

function tokenizeWord(word) {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, "");
  const tokens = [];
  let index = 0;

  while (index < cleaned.length) {
    const digraph = knownDigraphs.find((sound) => cleaned.startsWith(sound, index));

    if (digraph) {
      tokens.push(digraph);
      index += digraph.length;
    } else {
      tokens.push(cleaned[index]);
      index += 1;
    }
  }

  return tokens;
}

function getWordPattern(word) {
  return getPatternFromTokens(tokenizeWord(word));
}

function getPatternFromTokens(tokens) {
  return tokens
    .map((token) => (vowelSounds.has(token) ? "V" : "C"))
    .join("");
}

function uniqueByWord(items) {
  const seen = new Set();

  return items.filter((item) => {
    const key = item.word.toLowerCase();

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function shuffle(items) {
  const copy = [...items];

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }

  return copy;
}

function updateStatus(text) {
  elements.message.textContent = text;
}

function bindEvents() {
  elements.generateBtn.addEventListener("click", generateWords);
  elements.clearBtn.addEventListener("click", clearSelection);
  elements.strictMode.addEventListener("change", () => {
    state.generatedWords = [];
    state.cardIndex = 0;
    state.cardFlipped = false;
    renderAll();
    updateAvailableWords();
    updateStatus("Mode changed. Press Generate 20 Words to create a new set.");
  });
  elements.printBtn.addEventListener("click", () => window.print());
  elements.flashcard.addEventListener("click", () => {
    state.cardFlipped = !state.cardFlipped;
    renderFlashcard();
  });
  elements.flipCard.addEventListener("click", () => {
    state.cardFlipped = !state.cardFlipped;
    renderFlashcard();
  });
  elements.prevCard.addEventListener("click", () => moveCard(-1));
  elements.nextCard.addEventListener("click", () => moveCard(1));

  elements.tabs.forEach((tab) => {
    tab.addEventListener("click", () => switchMode(tab.dataset.mode));
  });
}

buildSelectors();
bindEvents();
renderAll();
loadWords();
