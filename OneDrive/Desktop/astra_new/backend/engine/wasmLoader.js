const path = require("path");
const Parser = require("web-tree-sitter");

let initPromise = null;
async function initParser() {
  if (!initPromise) {
    initPromise = Parser.init();
  }
  await initPromise;
}

async function loadLanguage(wasmName) {
  await initParser();
  
  // Resolve path relative to __dirname inside backend/engine
  const pathsToTry = [
    path.join(__dirname, "..", "node_modules", "tree-sitter-wasms", "out", wasmName),
    path.join(__dirname, "..", "..", "node_modules", "tree-sitter-wasms", "out", wasmName),
    path.join(process.cwd(), "node_modules", "tree-sitter-wasms", "out", wasmName),
    path.join(process.cwd(), "backend", "node_modules", "tree-sitter-wasms", "out", wasmName),
  ];

  for (const wasmPath of pathsToTry) {
    try {
      const language = await Parser.Language.load(wasmPath);
      return { parser: new Parser(), language };
    } catch (err) {
      // Continue to next path
    }
  }

  // Final fallback using relative load (might work depending on current working directory)
  try {
    const language = await Parser.Language.load(`node_modules/tree-sitter-wasms/out/${wasmName}`);
    return { parser: new Parser(), language };
  } catch (err) {
    throw new Error(`Failed to load Tree-sitter WASM file: ${wasmName}. Checked paths:\n${pathsToTry.join("\n")}`);
  }
}

module.exports = { Parser, loadLanguage };
