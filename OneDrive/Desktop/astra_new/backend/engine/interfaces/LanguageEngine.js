/**
 * Abstract class representing the interface that all language engines must implement.
 */
class LanguageEngine {
  /**
   * Preprocess the source code (e.g., remove comments, normalize whitespace).
   * @param {string} code - The raw source code.
   * @returns {string} The preprocessed code.
   */
  preprocess(code) {
    throw new Error("preprocess() not implemented");
  }

  /**
   * Tokenize the preprocessed code, substituting identifiers with 'ID' and normalising keywords.
   * @param {string} code - The preprocessed code.
   * @returns {string[]} An array of tokens.
   */
  tokenize(code) {
    throw new Error("tokenize() not implemented");
  }

  /**
   * Parse the source code and return its Abstract Syntax Tree (AST).
   * @param {string} code - The raw source code.
   * @returns {Promise<any>} A promise resolving to the root node of the parsed AST.
   */
  async getAST(code) {
    throw new Error("getAST() not implemented");
  }

  /**
   * Compile or interpret check the source code for diagnostic output.
   * @param {string} code - The raw source code.
   * @returns {Promise<{ success: boolean, errors: string }>} Compiler/interpreter check result.
   */
  async checkError(code) {
    throw new Error("checkError() not implemented");
  }
}

module.exports = LanguageEngine;
