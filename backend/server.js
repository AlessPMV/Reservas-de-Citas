require("dotenv").config();
const app = require("./src/app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 5000;

const start = async () => {
  try {
    await connectDB();
    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

    const shutdown = (err) => {
      if (err) console.error(err);
      server.close(() => process.exit(err ? 1 : 0));
    };

    process.on("unhandledRejection", shutdown);
    process.on("uncaughtException", shutdown);
  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }
};

start();
