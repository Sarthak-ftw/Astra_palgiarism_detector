function preprocess(code){

    // remove single line comments
    code = code.replace(/\/\/.*$/gm, "")

    // remove multiline comments
    code = code.replace(/\/\*[\s\S]*?\*\//g, "")

    // remove extra whitespace
    code = code.replace(/\s+/g," ")

    return code.trim()
}

module.exports = preprocess