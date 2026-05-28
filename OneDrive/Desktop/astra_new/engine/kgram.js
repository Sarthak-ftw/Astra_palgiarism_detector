function generateKgrams(tokens, k = 5){

    const kgrams = []

    for(let i = 0; i <= tokens.length - k; i++){

        const gram = tokens.slice(i, i + k).join(" ")

        kgrams.push(gram)

    }

    return kgrams
}

module.exports = generateKgrams