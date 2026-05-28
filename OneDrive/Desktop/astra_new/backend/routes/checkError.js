const express = require("express")
const router = express.Router()

const { checkError } = require("../controllers/errorController")

router.post("/", checkError)

module.exports = router