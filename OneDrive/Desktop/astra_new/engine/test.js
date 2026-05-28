const preprocess = require("./preprocess")
const tokenize = require("./tokenizer")
const generateKgrams = require("./kgram")
const generateHashes = require("./fingerprint")
const winnow = require("./winnowing")
const similarity = require("./similarity")

const codeA = `
int sum(int a, int b){
   return a + b;
}
`

const codeB = `
int add(int x, int y){
   return x + y;
}
`

function process(code){

    const clean = preprocess(code)

    const tokens = tokenize(clean)

    const kgrams = generateKgrams(tokens)

    const hashes = generateHashes(kgrams)

    const fingerprints = winnow(hashes)

    return fingerprints
}

const fpA = process(codeA)
const fpB = process(codeB)

const result = similarity(fpA, fpB)

console.log("Program A Fingerprints:", fpA)
console.log("Program B Fingerprints:", fpB)

console.log("\nSimilarity:", result + "%")