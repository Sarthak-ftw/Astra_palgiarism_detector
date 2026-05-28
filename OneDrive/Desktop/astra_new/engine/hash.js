function hashString(str){

    let hash = 0
    const prime = 31

    for(let i = 0; i < str.length; i++){

        hash = (hash * prime + str.charCodeAt(i)) % 1000000007

    }

    return hash
}

module.exports = hashString