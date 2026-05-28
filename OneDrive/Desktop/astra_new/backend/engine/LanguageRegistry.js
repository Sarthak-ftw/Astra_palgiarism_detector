const path = require("path");

class LanguageRegistry {
  constructor() {
    this.engines = new Map();
  }

  register(languageId, engineInstance) {
    this.engines.set(languageId.toLowerCase(), engineInstance);
  }

  getEngine(languageId) {
    const lang = languageId.toLowerCase();
    if (!this.engines.has(lang)) {
      throw new Error(`Unsupported language: ${languageId}`);
    }
    return this.engines.get(lang);
  }

  getSupportedLanguages() {
    return Array.from(this.engines.keys());
  }
}

// Singleton registry instance
const registry = new LanguageRegistry();

// Lazy registration to avoid circular dependencies or loading overhead
const CppEngine = require("./languages/cpp");
const PythonEngine = require("./languages/python");
const JavaEngine = require("./languages/java");

registry.register("cpp", new CppEngine());
registry.register("python", new PythonEngine());
registry.register("java", new JavaEngine());

module.exports = registry;
