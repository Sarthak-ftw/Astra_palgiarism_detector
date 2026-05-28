const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");
const LanguageEngine = require("../interfaces/LanguageEngine");
const { loadLanguage } = require("../wasmLoader");

const PYTHON_KEYWORDS = new Set([
  "False", "None", "True", "and", "as", "assert", "async", "await", "break", 
  "class", "continue", "def", "del", "elif", "else", "except", "finally", "for", 
  "from", "global", "if", "import", "in", "is", "lambda", "nonlocal", "not", 
  "or", "pass", "raise", "return", "try", "while", "with", "yield"
]);

class PythonEngine extends LanguageEngine {
  constructor() {
    super();
    this.wasmLoaded = false;
    this.parserInstance = null;
    this.languageInstance = null;
  }

  async _ensureWasmLoaded() {
    if (this.wasmLoaded) return;
    const { parser, language } = await loadLanguage("tree-sitter-python.wasm");
    this.parserInstance = parser;
    this.languageInstance = language;
    this.parserInstance.setLanguage(this.languageInstance);
    this.wasmLoaded = true;
  }

  preprocess(code) {
    // Remove single line comments starting with '#'
    let clean = code.replace(/#.*$/gm, "");
    
    // Remove triple-quoted multiline string comments ('''...''' or """...""")
    clean = clean.replace(/'''[\s\S]*?'''/g, "");
    clean = clean.replace(/"""[\s\S]*?"""/g, "");

    // Normalize spacing
    clean = clean.replace(/\s+/g, " ");
    return clean.trim();
  }

  tokenize(code) {
    const tokens = [];
    const parts = code.split(/(\W)/);

    for (let part of parts) {
      if (!part || part.trim() === "") continue;

      if (PYTHON_KEYWORDS.has(part)) {
        tokens.push(part.toUpperCase());
      } else if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(part)) {
        tokens.push("ID");
      } else {
        tokens.push(part);
      }
    }
    return tokens;
  }

  async getAST(code) {
    await this._ensureWasmLoaded();
    const tree = this.parserInstance.parse(code);
    return tree.rootNode;
  }

  async checkError(code) {
    return new Promise((resolve) => {
      const tempDir = path.join(__dirname, "..", "..", "temp");
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }

      const filePath = path.join(tempDir, `temp_${Date.now()}.py`);
      fs.writeFileSync(filePath, code);

      // Run python syntax check: python -m py_compile <file>
      exec(`python -m py_compile "${filePath}"`, { timeout: 4000 }, (error, stdout, stderr) => {
        // Clean up temp file
        try {
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          // Remove compiled pyc file/cache folder if generated
          const cacheDir = path.join(tempDir, "__pycache__");
          if (fs.existsSync(cacheDir)) fs.rmSync(cacheDir, { recursive: true, force: true });
        } catch (cleanupErr) {
          // Ignore cleanup errors
        }

        if (error || stderr) {
          // Strip out the local directory path for privacy/security
          let cleanError = (stderr || error.message).replace(new RegExp(filePath.replace(/\\/g, "\\\\"), "g"), "solution.py");
          return resolve({
            success: false,
            errors: cleanError.trim()
          });
        }

        resolve({
          success: true,
          errors: "No syntax errors detected ✅"
        });
      });
    });
  }
}

module.exports = PythonEngine;
