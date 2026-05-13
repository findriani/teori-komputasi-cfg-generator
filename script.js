const grammarInput = document.getElementById("grammar-input");
const fileInput = document.getElementById("grammar-file-input");
const presetGrammarSelect = document.getElementById("preset-grammar-select");
const sentenceCountInput = document.getElementById("sentence-count-input");
const generateBtn = document.getElementById("generate-btn");
const clearBtn = document.getElementById("clear-btn");
const saveBtn = document.getElementById("save-btn");
const copyOutputBtn = document.getElementById("copy-output-btn");
const statusBox = document.getElementById("status-box");
const outputBox = document.getElementById("output-box");
const grammarSummary = document.getElementById("grammar-summary");

const START_SYMBOL = "ROOT";
const MAX_EXPANSION_DEPTH = 18;
const MAX_TOTAL_EXPANSIONS = 240;
const DEFAULT_GRAMMAR_TEXT = `# Contoh grammar
1 ROOT S P O .
1 ROOT apakah S P O ?
1 S S dan S
1 S saya
1 S kucing
1 S budi
1 P makan
1 P membawa
1 P mencari
1 P membeli
1 O O dan O
1 O nasi
1 O buku
1 O tas
1 O ikan`;
const PRESET_FILES = {
  "defaultGrammar.txt": "defaultGrammar.txt",
  "makananIndonesia.txt": "makananIndonesia.txt",
  "chatkedosen.txt": "chatkedosen.txt",
  "grextension.txt": "grextension.txt",
  "dongeng.txt": "dongeng.txt"
};

function setStatus(message, tone = "neutral") {
  if (tone !== "error") {
    statusBox.hidden = true;
    statusBox.textContent = "";
    statusBox.className = "status-box";
    return;
  }

  statusBox.hidden = false;
  statusBox.textContent = message;
  statusBox.className = "status-box";
  statusBox.classList.add("error");
}

function setPlaceholder(message) {
  outputBox.value = message;
}

function updateGrammarSummary(grammar) {
  if (!grammar) {
    grammarSummary.textContent = "No grammar loaded yet";
    return;
  }

  grammarSummary.textContent =
    `${grammar.symbols.length} nonterminals | ${grammar.ruleCount} productions`;
}

function parseGrammar(rawText) {
  const lines = rawText.split(/\r?\n/);
  const productions = [];

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      return;
    }

    const tokens = trimmed.split(/\s+/);
    if (tokens.length < 2) {
      throw new Error(`Line ${index + 1}: each rule must contain at least a weight and a nonterminal.`);
    }

    const weight = Number(tokens[0]);
    if (!Number.isFinite(weight) || weight <= 0) {
      throw new Error(`Line ${index + 1}: invalid weight "${tokens[0]}". Use a positive number.`);
    }

    const lhs = tokens[1];
    const rhs = tokens.length > 2 ? tokens.slice(2) : [];
    productions.push({
      lineNumber: index + 1,
      weight,
      lhs,
      rhs
    });
  });

  if (productions.length === 0) {
    throw new Error("No grammar rules found. Add at least one production.");
  }

  const symbols = [...new Set(productions.map((production) => production.lhs))];
  const symbolSet = new Set(symbols);
  const rules = new Map();

  for (const production of productions) {
    const enriched = {
      ...production,
      nonterminalCount: production.rhs.filter((token) => symbolSet.has(token)).length,
      selfRecursive: production.rhs.includes(production.lhs)
    };

    if (!rules.has(production.lhs)) {
      rules.set(production.lhs, []);
    }

    rules.get(production.lhs).push(enriched);
  }

  const startSymbol = rules.has(START_SYMBOL) ? START_SYMBOL : productions[0].lhs;

  return {
    ruleCount: productions.length,
    productions,
    rules,
    startSymbol,
    symbols,
    symbolSet
  };
}

function weightedChoice(items, getWeight) {
  const totalWeight = items.reduce((sum, item) => sum + getWeight(item), 0);
  let threshold = Math.random() * totalWeight;

  for (const item of items) {
    threshold -= getWeight(item);
    if (threshold <= 0) {
      return item;
    }
  }

  return items[items.length - 1];
}

function chooseProduction(productions, depth) {
  if (depth >= MAX_EXPANSION_DEPTH) {
    const minimumNonterminals = Math.min(...productions.map((production) => production.nonterminalCount));
    const terminalLeanProductions = productions.filter(
      (production) => production.nonterminalCount === minimumNonterminals
    );
    return weightedChoice(terminalLeanProductions, (production) => production.weight);
  }

  if (depth >= Math.floor(MAX_EXPANSION_DEPTH * 0.65)) {
    return weightedChoice(productions, (production) => {
      const penalty = 1 + production.nonterminalCount * 2 + (production.selfRecursive ? 3 : 0);
      return production.weight / penalty;
    });
  }

  return weightedChoice(productions, (production) => production.weight);
}

function expandSymbol(symbol, grammar, state, depth = 0) {
  if (state.expansions > MAX_TOTAL_EXPANSIONS) {
    throw new Error("Generation stopped because the grammar expands too deeply. Try reducing recursion in the grammar.");
  }

  if (!grammar.symbolSet.has(symbol)) {
    return [symbol];
  }

  const productions = grammar.rules.get(symbol);
  if (!productions || productions.length === 0) {
    throw new Error(`Missing production for nonterminal "${symbol}".`);
  }

  const chosen = chooseProduction(productions, depth);
  state.expansions += 1;

  let result = [];
  for (const token of chosen.rhs) {
    result = result.concat(expandSymbol(token, grammar, state, depth + 1));
  }

  return result;
}

function formatSentence(tokens) {
  const compact = tokens.join(" ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (!compact) {
    return "";
  }

  const sentence = compact.charAt(0).toUpperCase() + compact.slice(1);
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
}

function generateSentence(grammar) {
  const tokens = expandSymbol(grammar.startSymbol, grammar, { expansions: 0 });
  return formatSentence(tokens);
}

function renderSentences(sentences) {
  outputBox.value = sentences
    .map((sentence, index) => `${index + 1}. ${sentence}`)
    .join("\n\n");
}

function applyLoadedGrammar(rawText, sourceLabel) {
  grammarInput.value = rawText;

  try {
    const grammar = parseGrammar(rawText);
    updateGrammarSummary(grammar);
    setStatus(`${sourceLabel} loaded. Ready to generate sentences.`, "success");
  } catch (error) {
    updateGrammarSummary(null);
    setStatus(`${sourceLabel} loaded, but the grammar has an issue: ${error.message}`, "error");
  }
}

function runGeneration() {
  try {
    const rawGrammar = grammarInput.value.trim();
    if (!rawGrammar) {
      throw new Error("Please paste a grammar or load a grammar file first.");
    }

    const sentenceCount = Number(sentenceCountInput.value);
    if (!Number.isInteger(sentenceCount) || sentenceCount < 1 || sentenceCount > 50) {
      throw new Error("Jumlah kalimat must be an integer between 1 and 50.");
    }

    const grammar = parseGrammar(rawGrammar);
    const sentences = [];

    for (let index = 0; index < sentenceCount; index += 1) {
      sentences.push(generateSentence(grammar));
    }

    updateGrammarSummary(grammar);
    renderSentences(sentences);
    setStatus(
      `Generated ${sentences.length} sentence${sentences.length === 1 ? "" : "s"} from start symbol "${grammar.startSymbol}".`,
      "success"
    );
  } catch (error) {
    setPlaceholder("Generated sentences will appear here after the grammar is parsed successfully.");
    setStatus(error.message, "error");
  }
}

async function loadPresetGrammar() {
  const selectedPreset = presetGrammarSelect.value;
  const presetFile = PRESET_FILES[selectedPreset];

  if (!presetFile) {
    setStatus("Please choose a valid preset grammar.", "error");
    return;
  }

  if (presetFile === "defaultGrammar.txt") {
    applyLoadedGrammar(DEFAULT_GRAMMAR_TEXT, "Preset grammar \"Default\"");
    return;
  }

  try {
    const response = await fetch(presetFile, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Failed to load preset grammar: ${response.status} ${response.statusText}`);
    }

    applyLoadedGrammar(await response.text(), `Preset grammar "${selectedPreset}"`);
  } catch (error) {
    setStatus(
      `Preset file could not be auto-loaded here. Use the file picker or paste the grammar manually. ${error.message}`,
      "error"
    );
  }
}

function handleFileSelection(event) {
  const [file] = event.target.files || [];
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    applyLoadedGrammar(String(reader.result || ""), `Grammar file "${file.name}"`);
  };
  reader.onerror = () => {
    setStatus(`Failed to read file: ${file.name}`, "error");
  };
  reader.readAsText(file);
}

function clearWorkspace() {
  grammarInput.value = "";
  fileInput.value = "";
  sentenceCountInput.value = "5";
  updateGrammarSummary(null);
  setPlaceholder("");
  setStatus("", "neutral");
}

function saveGrammar() {
  const text = grammarInput.value;
  if (!text.trim()) {
    return;
  }

  const presetName = presetGrammarSelect.value === "defaultGrammar.txt"
    ? "grammar"
    : presetGrammarSelect.value.replace(/\.[^.]+$/, "");
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${presetName || "grammar"}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function copyOutput() {
  const text = outputBox.value.trim();
  if (!text) {
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    copyOutputBtn.classList.add("copied");
    copyOutputBtn.title = "Copied";
    setTimeout(() => {
      copyOutputBtn.classList.remove("copied");
      copyOutputBtn.title = "Copy output";
    }, 1200);
  } catch (error) {
    outputBox.select();
    document.execCommand("copy");
  }
}

generateBtn.addEventListener("click", runGeneration);
clearBtn.addEventListener("click", clearWorkspace);
saveBtn.addEventListener("click", saveGrammar);
presetGrammarSelect.addEventListener("change", loadPresetGrammar);
fileInput.addEventListener("change", handleFileSelection);
copyOutputBtn.addEventListener("click", copyOutput);

window.addEventListener("DOMContentLoaded", loadPresetGrammar);
