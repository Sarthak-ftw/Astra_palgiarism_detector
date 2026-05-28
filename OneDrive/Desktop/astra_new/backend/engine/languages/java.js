const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");
const LanguageEngine = require("../interfaces/LanguageEngine");
const { loadLanguage } = require("../wasmLoader");

const JAVA_KEYWORDS = new Set([
  "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", 
  "class", "const", "continue", "default", "do", "double", "else", "enum", 
  "extends", "final", "finally", "float", "for", "goto", "if", "implements", 
  "import", "instanceof", "int", "interface", "long", "native", "new", "package", 
  "private", "protected", "public", "return", "short", "static", "strictfp", 
  "super", "switch", "synchronized", "this", "throw", "throws", "transient", 
  "try", "void", "volatile", "while", "true", "false", "null"
]);

class JavaEngine extends LanguageEngine {
  constructor() {
    super();
    this.wasmLoaded = false;
    this.parserInstance = null;
    this.languageInstance = null;
  }

  async _ensureWasmLoaded() {
    if (this.wasmLoaded) return;
    const { parser, language } = await loadLanguage("tree-sitter-java.wasm");
    this.parserInstance = parser;
    this.languageInstance = language;
    this.parserInstance.setLanguage(this.languageInstance);
    this.wasmLoaded = true;
  }

  preprocess(code) {
    // Remove single line comments
    let clean = code.replace(/\/\/.*$/gm, "");
    // Remove multiline comments
    clean = clean.replace(/\/\*[\s\S]*?\*\//g, "");
    // Normalize spacing
    clean = clean.replace(/\s+/g, " ");
    return clean.trim();
  }

  tokenize(code) {
    const tokens = [];
    const parts = code.split(/(\W)/);

    for (let part of parts) {
      if (!part || part.trim() === "") continue;

      if (JAVA_KEYWORDS.has(part)) {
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
      const timestamp = Date.now();
      const tempDir = path.join(__dirname, "..", "..", "temp", `java_${timestamp}`);
      
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }

      // Java requires filename to match public class name, default to Main
      const classMatch = code.match(/public\s+class\s+([A-Za-z0-9_]+)/);
      const className = classMatch ? classMatch[1] : "Main";
      const filePath = path.join(tempDir, `${className}.java`);
      
      let finalCode = code;
      // If we couldn't find a public class but the code lacks any class declaration,
      // wrap it in a dummy class to check helper method compile errors.
      if (!code.includes("class ") && !code.includes("interface ")) {
        finalCode = `public class Main {\n  public static void main(String[] args) {\n    ${code}\n  }\n}`;
      }

      fs.writeFileSync(filePath, finalCode);

      // Compile with output directory set to tempDir
      exec(`javac -d "${tempDir}" "${filePath}"`, { timeout: 4000 }, (error, stdout, stderr) => {
        // Clean up entire subdirectory
        try {
          if (fs.existsSync(tempDir)) {
            fs.rmSync(tempDir, { recursive: true, force: true });
          }
        } catch (cleanupErr) {
          // Ignore cleanup errors
        }

        if (stderr || error) {
          let errorMsg = stderr || error.message;
          // Clean path for cleaner logs
          let cleanError = errorMsg.replace(new RegExp(filePath.replace(/\\/g, "\\\\"), "g"), `${className}.java`);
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

module.exports = JavaEngine;
