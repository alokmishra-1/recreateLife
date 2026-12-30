import "dotenv/config"
import app from "./src/app.js"


const PORT = process.env.port || 5001

app.listen(PORT,()=>{
    console.log("Server is now running")
})