function calculateSimilarity(fpA, fpB){

    const setA = new Set(fpA)
    const setB = new Set(fpB)

    let common = 0

    for(let val of setA){
        if(setB.has(val)){
            common++
        }
    }

    const similarity = (common / setA.size) * 100

    return similarity.toFixed(2)
}

module.exports = calculateSimilarity