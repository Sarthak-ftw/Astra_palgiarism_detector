const express = require("express")
const cors = require("cors")

const compareRoute = require("./routes/compare")
const errorRoute = require("./routes/checkError")  

const app = express()

app.use(cors())
app.use(express.json())

app.use("/compare", compareRoute)
app.use("/check-error", errorRoute)   

app.listen(5000, ()=>{
    console.log("Server running on port 5000")
})