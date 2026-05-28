const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");
const LanguageEngine = require("../interfaces/LanguageEngine");
const { loadLanguage } = require("../wasmLoader");

const CPP_KEYWORDS = new Set([
  "int", "float", "double", "char", "bool", "void", "if", "else", "for", "while",
  "do", "switch", "case", "break", "continue", "return", "class", "struct",
  "public", "private", "protected", "static", "const", "new", "delete", "try",
  "catch", "throw", "namespace", "using", "include", "cout", "cin"
]);

class CppEngine extends LanguageEngine {
  constructor() {
    super();
    this.wasmLoaded = false;
    this.parserInstance = null;
    this.languageInstance = null;
  }

  async _ensureWasmLoaded() {
    if (this.wasmLoaded) return;
    const { parser, language } = await loadLanguage("tree-sitter-cpp.wasm");
    this.parserInstance = parser;
    this.languageInstance = language;
    this.parserInstance.setLanguage(this.languageInstance);
    this.wasmLoaded = true;
  }

  preprocess(code) {
    // remove single line comments
    let clean = code.replace(/\/\/.*$/gm, "");
    // remove multiline comments
    clean = clean.replace(/\/\*[\s\S]*?\*\//g, "");
    // remove extra whitespace
    clean = clean.replace(/\s+/g, " ");
    return clean.trim();
  }

  tokenize(code) {
    const tokens = [];
    const parts = code.split(/(\W)/);

    for (let part of parts) {
      if (!part || part.trim() === "") continue;

      if (CPP_KEYWORDS.has(part)) {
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

      const filePath = path.join(tempDir, `temp_${Date.now()}.cpp`);
      fs.writeFileSync(filePath, code);

      // Run g++ compiler check with syntax check option
      exec(`g++ -fsyntax-only "${filePath}"`, { timeout: 4000 }, (error, stdout, stderr) => {
        // Clean up temp file
        try {
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        } catch (cleanupErr) {
          // Ignore cleanup errors
        }

        if (stderr) {
          let cleanError = stderr.replace(new RegExp(filePath.replace(/\\/g, "\\\\"), "g"), "solution.cpp");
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

module.exports = CppEngine;
