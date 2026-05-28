const keywords = require("./cpp_keywords")

function tokenize(code){

    const tokens = []

    const parts = code.split(/(\W)/)

    for(let part of parts){

        if(part.trim()==="") continue

        if(keywords.has(part)){
            tokens.push(part.toUpperCase())
        }
        else if(/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(part)){
            tokens.push("ID")
        }
        else{
            tokens.push(part)
        }
    }

    return tokens
}

module.exports = tokenize