require('dotenv').config()
const express = require('express')
const app = express()
require('./database/database')
const cors = require('cors')
const morgan = require('morgan')

const userRouter = require('./routes/userRouter')


app.use(cors({
    origin: '*'
}))

app.use(morgan('dev'))

app.use(express.json())
app.use(userRouter)
const port = 5800





app.listen(port, ()=>{
    console.log(`Server is running on ${port}`)
})