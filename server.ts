import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const db = new Database("database.db");
const JWT_SECRET = process.env.JWT_SECRET || "ai-esg-secret-key-123";

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    password TEXT,
    name TEXT
  );

  CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    symbol TEXT,
    prediction_data TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

async function startServer() {
  const app = express();
  app.use(express.json());

  // --- Auth Routes ---
  app.post("/api/auth/register", (req, res) => {
    const { email, password, name } = req.body;
    try {
      const hashedPassword = bcrypt.hashSync(password, 10);
      const stmt = db.prepare("INSERT INTO users (email, password, name) VALUES (?, ?, ?)");
      stmt.run(email, hashedPassword, name);
      res.json({ success: true, message: "User registered successfully" });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message.includes("UNIQUE") ? "Email already exists" : error.message });
    }
  });

  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    const user: any = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    
    if (user && bcrypt.compareSync(password, user.password)) {
      const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: "24h" });
      res.json({ success: true, token, user: { id: user.id, email: user.email, name: user.name } });
    } else {
      res.status(401).json({ success: false, message: "Invalid credentials" });
    }
  });

  app.post("/api/auth/forgot-password", (req, res) => {
    const { email } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    if (user) {
      // In a real app, send email. Here we just simulate.
      res.json({ success: true, message: "Password reset instructions sent to your email." });
    } else {
      res.status(404).json({ success: false, message: "User not found" });
    }
  });

  // --- Prediction Routes ---
  app.post("/api/predictions", (req, res) => {
    const { userId, symbol, data } = req.body;
    const stmt = db.prepare("INSERT INTO predictions (user_id, symbol, prediction_data) VALUES (?, ?, ?)");
    stmt.run(userId, symbol, JSON.stringify(data));
    res.json({ success: true });
  });

  app.get("/api/predictions/:userId", (req, res) => {
    const predictions = db.prepare("SELECT * FROM predictions WHERE user_id = ? ORDER BY created_at DESC").all(req.params.userId);
    res.json(predictions.map((p: any) => ({ ...p, prediction_data: JSON.parse(p.prediction_data) })));
  });

  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve("dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.resolve("dist/index.html"));
    });
  }

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
