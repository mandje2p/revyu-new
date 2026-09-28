import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import gamesRoutes from "./routes/games.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());
app.use(cors({
  origin: ["http://localhost:3000", "http://localhost:5173", "https://app.revyu.co"],
  credentials: true,
}));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/games", gamesRoutes);

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
