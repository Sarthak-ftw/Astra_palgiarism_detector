const LanguageRegistry = require("../engine/LanguageRegistry");
const astSimilarity = require("../engine/astSimilarity");
const generateKgrams = require("../engine/kgram");
const generateHashes = require("../engine/fingerprint");
const winnow = require("../engine/winnowing");
const similarity = require("../engine/similarity");
const cache = require("../utils/cache");
const config = require("../config/default.json");

// Helper to generate token fingerprints
function processTokens(code, engine, langId) {
  const clean = engine.preprocess(code);
  
  // Cache lookup for token fingerprints
  const cacheKey = cache.generateKey(clean, langId, { type: "token" });
  const cached = cache.get(cacheKey);
  if (cached) return { fingerprints: cached, clean };

  const tokens = engine.tokenize(clean);
  const kgrams = generateKgrams(tokens, config.k);
  const hashes = generateHashes(kgrams);
  const fingerprints = winnow(hashes, config.w);

  cache.set(cacheKey, fingerprints);
  return { fingerprints, clean };
}

// Helper to generate AST fingerprints
async function processAST(code, engine, langId) {
  const clean = engine.preprocess(code);

  // Cache lookup for AST fingerprints
  const cacheKey = cache.generateKey(clean, langId, { type: "ast" });
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const rootNode = await engine.getAST(code);
  const sequence = astSimilarity.serializeAST(rootNode);
  const kgrams = astSimilarity.generateASTKgrams(sequence, config.astK);
  const fingerprints = astSimilarity.winnowAST(kgrams, config.astW);

  cache.set(cacheKey, fingerprints);
  return fingerprints;
}

exports.compareCode = async (req, res) => {
  const { codeA, codeB, language = "cpp" } = req.body;

  if (!codeA || !codeB) {
    return res.status(400).json({ error: "Both codeA and codeB are required." });
  }

  try {
    const engine = LanguageRegistry.getEngine(language);

    // 1. Process Token similarity (Lexical)
    const { fingerprints: fpA, clean: cleanA } = processTokens(codeA, engine, language);
    const { fingerprints: fpB, clean: cleanB } = processTokens(codeB, engine, language);
    
    // Original similarity metric (asymmetric matching % of A found in B)
    const tokenScore = parseFloat(similarity(fpA, fpB));

    // 2. Process AST similarity (Structural)
    let astScore = 0;
    let matches = [];
    try {
      const astFpA = await processAST(codeA, engine, language);
      const astFpB = await processAST(codeB, engine, language);
      
      const astResult = astSimilarity.calculateASTSimilarity(astFpA, astFpB);
      astScore = astResult.score;
      matches = astResult.matches;
    } catch (astErr) {
      console.error("AST extraction failed:", astErr);
      // Fallback: AST similarity 0, but continue matching
    }

    // 3. Combine scores using configured weights
    const tokenWeight = config.weights.token;
    const astWeight = config.weights.ast;
    const overallScore = parseFloat(((tokenScore * tokenWeight) + (astScore * astWeight)).toFixed(2));

    res.json({
      similarity: overallScore, // For backwards compatibility
      overallSimilarity: overallScore,
      tokenSimilarity: tokenScore,
      astSimilarity: astScore,
      matches,
    });
  } catch (error) {
    console.error("Compare error:", error);
    res.status(500).json({ error: error.message || "Failed to compare code." });
  }
};