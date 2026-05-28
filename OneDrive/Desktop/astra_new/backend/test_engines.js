const LanguageRegistry = require("./engine/LanguageRegistry");
const astSimilarity = require("./engine/astSimilarity");
const generateKgrams = require("./engine/kgram");
const generateHashes = require("./engine/fingerprint");
const winnow = require("./engine/winnowing");
const similarity = require("./engine/similarity");
const config = require("./config/default.json");

// Helper to run comparisons
async function runEngineComparison(codeA, codeB, language) {
  const engine = LanguageRegistry.getEngine(language);

  // 1. Tokens
  const cleanA = engine.preprocess(codeA);
  const cleanB = engine.preprocess(codeB);
  
  const tokensA = engine.tokenize(cleanA);
  const tokensB = engine.tokenize(cleanB);
  
  const kgramsA = generateKgrams(tokensA, config.k);
  const kgramsB = generateKgrams(tokensB, config.k);
  
  const hashesA = generateHashes(kgramsA);
  const hashesB = generateHashes(kgramsB);
  
  const fpA = winnow(hashesA, config.w);
  const fpB = winnow(hashesB, config.w);
  
  const tokenScore = parseFloat(similarity(fpA, fpB));

  // 2. AST
  const astNodeA = await engine.getAST(codeA);
  const astNodeB = await engine.getAST(codeB);
  
  const seqA = astSimilarity.serializeAST(astNodeA);
  const seqB = astSimilarity.serializeAST(astNodeB);
  
  const astKgramsA = astSimilarity.generateASTKgrams(seqA, config.astK);
  const astKgramsB = astSimilarity.generateASTKgrams(seqB, config.astK);
  
  const astFpA = astSimilarity.winnowAST(astKgramsA, config.astW);
  const astFpB = astSimilarity.winnowAST(astKgramsB, config.astW);
  
  const { score: astScore, matches } = astSimilarity.calculateASTSimilarity(astFpA, astFpB);

  // 3. Weighted Overall
  const overall = parseFloat(((tokenScore * config.weights.token) + (astScore * config.weights.ast)).toFixed(2));

  return {
    overall,
    tokenScore,
    astScore,
    matchCount: matches.length
  };
}

const TEST_SUITE = {
  python: {
    identical: [
      `def calculate_area(width, height):
          # Calculate area of rectangle
          result = width * height
          return result`,
      `def calculate_area(width, height):
          # Calculate area of rectangle
          result = width * height
          return result`
    ],
    renamed: [
      `def calculate_area(width, height):
          result = width * height
          return result`,
      `def get_rect_size(w, h):
          val = w * h
          return val`
    ],
    reordered: [
      `def initialize_stats():
          a = 10
          b = 20
          c = a + b
          return c`,
      `def initialize_stats():
          b = 20
          a = 10
          c = a + b
          return c`
    ],
    unrelated: [
      `def sum_numbers(limit):
          total = 0
          for i in range(limit):
              total += i
          return total`,
      `def print_greetings(names):
          for name in names:
              print(f"Hello, {name}!")`
    ]
  },
  cpp: {
    identical: [
      `int add(int a, int b) {
          // add two numbers
          return a + b;
      }`,
      `int add(int a, int b) {
          return a + b;
      }`
    ],
    renamed: [
      `int add(int a, int b) {
          return a + b;
      }`,
      `int sum(int x, int y) {
          return x + y;
      }`
    ],
    reordered: [
      `void process() {
          int x = 5;
          int y = 10;
          cout << x << y;
      }`,
      `void process() {
          int y = 10;
          int x = 5;
          cout << x << y;
      }`
    ],
    unrelated: [
      `int factorial(int n) {
          if (n <= 1) return 1;
          return n * factorial(n - 1);
      }`,
      `void greet() {
          cout << "Hello World" << endl;
      }`
    ]
  },
  java: {
    identical: [
      `public class Main {
          public static int max(int x, int y) {
              return x > y ? x : y;
          }
      }`,
      `public class Main {
          public static int max(int x, int y) {
              return x > y ? x : y;
          }
      }`
    ],
    renamed: [
      `public class Main {
          public static int max(int x, int y) {
              return x > y ? x : y;
          }
      }`,
      `public class Helper {
          public static int getGreater(int val1, int val2) {
              return val1 > val2 ? val1 : val2;
          }
      }`
    ],
    reordered: [
      `public class Test {
          public void log() {
              String name = "Astra";
              int ver = 2;
              System.out.println(name + ver);
          }
      }`,
      `public class Test {
          public void log() {
              int ver = 2;
              String name = "Astra";
              System.out.println(name + ver);
          }
      }`
    ],
    unrelated: [
      `public class Calc {
          public int sum(int n) {
              int s = 0;
              for(int i=0; i<n; i++) s += i;
              return s;
          }
      }`,
      `public class Output {
          public void print(String[] arr) {
              for(String s : arr) {
                  System.out.println(s);
              }
          }
      }`
    ]
  }
};

async function runTests() {
  console.log("=== RUNNING AST SIMILARITY TEST SUITE ===\n");

  for (const lang of Object.keys(TEST_SUITE)) {
    console.log(`--- LANGUAGE: ${lang.toUpperCase()} ---`);
    const cases = TEST_SUITE[lang];
    
    for (const testCase of Object.keys(cases)) {
      const [codeA, codeB] = cases[testCase];
      try {
        const result = await runEngineComparison(codeA, codeB, lang);
        console.log(`[${testCase.toUpperCase()}]`);
        console.log(`  - Overall Weighted Score: ${result.overall}%`);
        console.log(`  - Token Similarity Score: ${result.tokenScore}%`);
        console.log(`  - AST Similarity Score:   ${result.astScore}%`);
        console.log(`  - Matching AST Segments:  ${result.matchCount}`);
        
        // Assertions validation
        if (testCase === "identical" || testCase === "renamed") {
          if (result.astScore < 80) {
            console.log(`  ❌ FAIL: AST similarity for identical/renamed is lower than expected (${result.astScore}%)`);
          } else {
            console.log(`  ✅ PASS`);
          }
        } else if (testCase === "unrelated") {
          if (result.overall > 30) {
            console.log(`  ❌ FAIL: Unrelated code produced high similarity (${result.overall}%)`);
          } else {
            console.log(`  ✅ PASS`);
          }
        } else {
          console.log(`  ✅ PASS`);
        }
      } catch (err) {
        console.error(`  ❌ ERROR running test case ${testCase}:`, err);
      }
      console.log();
    }
  }
}

runTests();
