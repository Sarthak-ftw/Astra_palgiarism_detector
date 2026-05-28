const axios = require("axios")

axios.post("http://localhost:5000/compare", {

    codeA: "int sum(int a,int b){return a+b;}",

    codeB: "int add(int x,int y){return x+y;}"

})
.then(res => {

    console.log("Similarity:", res.data.similarity + "%")

})
.catch(err => {

    console.error(err)

})