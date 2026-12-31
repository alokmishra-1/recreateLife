
import "dotenv/config";
import app from "./src/app.js";

const PORT = process.env.PORT || 5001;

const server = app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

// Handle server startup errors
server.on("error", (error) => {
  console.error("Server startup error:", error.message);
  process.exit(1);
});
