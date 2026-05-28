function winnow(hashes, windowSize = 4){

    const fingerprints = new Set()

    for(let i = 0; i <= hashes.length - windowSize; i++){

        const window = hashes.slice(i, i + windowSize)

        const minHash = Math.min(...window)

        fingerprints.add(minHash)
    }

    return Array.from(fingerprints)
}

module.exports = winnow