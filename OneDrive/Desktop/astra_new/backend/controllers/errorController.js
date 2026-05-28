const LanguageRegistry = require("../engine/LanguageRegistry");

exports.checkError = async (req, res) => {
  const { code, language = "cpp" } = req.body;

  if (!code) {
    return res.status(400).json({ error: "Code content is required to check errors." });
  }

  try {
    const engine = LanguageRegistry.getEngine(language);
    const result = await engine.checkError(code);
    
    res.json({
      success: result.success,
      errors: result.errors,
    });
  } catch (error) {
    console.error("Error check failed:", error);
    res.status(500).json({
      success: false,
      errors: `Check failed: ${error.message || error}`,
    });
  }
};