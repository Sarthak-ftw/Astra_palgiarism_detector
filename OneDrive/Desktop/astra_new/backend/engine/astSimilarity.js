const hashString = require("./hash");

/**
 * Traverses a Tree-sitter AST and serializes it into a sequence of node metadata.
 * Strips identifiers/literals, keeps node types and structural parentheses.
 */
function serializeAST(node) {
  const sequence = [];

  function traverse(currentNode) {
    if (!currentNode) return;

    // Filter out punctuation, operator tokens, and comments to focus on structure
    const isPunctuation = /^\W+$/.test(currentNode.type);
    const isComment = /comment/i.test(currentNode.type);
    
    if (!isPunctuation && !isComment) {
      sequence.push({
        type: currentNode.type,
        startLine: currentNode.startPosition.row + 1, // 1-indexed for Monaco
        endLine: currentNode.endPosition.row + 1,
      });
    }

    // Process children
    for (let i = 0; i < currentNode.childCount; i++) {
      traverse(currentNode.child(i));
    }

    if (!isPunctuation && !isComment) {
      sequence.push({
        type: currentNode.type + "_END",
        startLine: currentNode.startPosition.row + 1,
        endLine: currentNode.endPosition.row + 1,
      });
    }
  }

  traverse(node);
  return sequence;
}

/**
 * Generates k-grams from the serialized AST sequence and hashes them.
 */
function generateASTKgrams(sequence, k = 8) {
  const kgrams = [];
  if (sequence.length < k) return kgrams;

  for (let i = 0; i <= sequence.length - k; i++) {
    const window = sequence.slice(i, i + k);
    const gramString = window.map(item => item.type).join(" ");
    const hashVal = hashString(gramString);
    
    // Find min startLine and max endLine in this k-gram window
    const startLine = Math.min(...window.map(item => item.startLine));
    const endLine = Math.max(...window.map(item => item.endLine));

    kgrams.push({
      hash: hashVal,
      startLine,
      endLine,
      index: i,
    });
  }

  return kgrams;
}

/**
 * Applies the winnowing algorithm to AST k-gram hashes.
 */
function winnowAST(kgrams, w = 6) {
  if (kgrams.length === 0) return [];
  
  const fingerprints = new Map(); // Use Map to key by hash and keep unique selections

  for (let i = 0; i <= kgrams.length - w; i++) {
    const window = kgrams.slice(i, i + w);
    
    // Select the minimum hash in the window. 
    // In case of ties, select the rightmost minimum hash (standard winnowing)
    let minGram = window[0];
    for (let j = 1; j < window.length; j++) {
      if (window[j].hash <= minGram.hash) {
        minGram = window[j];
      }
    }

    fingerprints.set(minGram.hash, {
      hash: minGram.hash,
      startLine: minGram.startLine,
      endLine: minGram.endLine,
    });
  }

  return Array.from(fingerprints.values());
}

/**
 * Calculates similarity between two AST fingerprint sets and finds matching line ranges.
 */
function calculateASTSimilarity(fpA, fpB) {
  if (fpA.length === 0 || fpB.length === 0) {
    return { score: 0.00, matches: [] };
  }

  const mapB = new Map();
  fpB.forEach(f => {
    if (!mapB.has(f.hash)) mapB.set(f.hash, []);
    mapB.get(f.hash).push(f);
  });

  let commonCount = 0;
  const matches = [];

  fpA.forEach(fA => {
    if (mapB.has(fA.hash)) {
      commonCount++;
      const matchingNodesB = mapB.get(fA.hash);
      
      // Match with the first available occurrence in B, or map all to establish side-by-side links
      matchingNodesB.forEach(fB => {
        matches.push({
          lineStartA: fA.startLine,
          lineEndA: fA.endLine,
          lineStartB: fB.startLine,
          lineEndB: fB.endLine,
        });
      });
    }
  });

  // Compute symmetric Dice's Coefficient: (2 * |A ∩ B|) / (|A| + |B|)
  const score = ((2 * commonCount) / (fpA.length + fpB.length)) * 100;

  return {
    score: parseFloat(score.toFixed(2)),
    matches
  };
}

module.exports = {
  serializeAST,
  generateASTKgrams,
  winnowAST,
  calculateASTSimilarity,
};
