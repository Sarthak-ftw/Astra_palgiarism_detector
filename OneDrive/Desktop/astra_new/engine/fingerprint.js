const hashString = require("./hash")

function generateHashes(kgrams){

    const hashes = []

    for(let gram of kgrams){

        hashes.push(hashString(gram))

    }

    return hashes
}

module.exports = generateHashes