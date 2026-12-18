require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const uploadDir = path.join(__dirname, "private_uploads");
fs.mkdirSync(uploadDir, { recursive: true });

app.use(helmet({ crossOriginEmbedderPolicy: false }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/api/", rateLimit({ windowMs: 15 * 60 * 1000, limit: 15 }));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = file.mimetype === "image/jpeg" ? ".jpg" : ".png";
    cb(null, `${crypto.randomUUID()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { files: 3, fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    cb(null, ["image/jpeg", "image/png"].includes(file.mimetype));
  }
});

app.post("/api/verification", upload.array("photos", 3), async (req, res) => {
  const files = req.files || [];
  if (req.body.consent !== "true") {
    files.forEach(f => fs.unlink(f.path, () => {}));
    return res.status(400).json({ error: "Explicit consent is required." });
  }
  if (files.length !== 3) {
    files.forEach(f => fs.unlink(f.path, () => {}));
    return res.status(400).json({ error: "Three captured images are required." });
  }

  const reference = crypto.randomBytes(6).toString("hex").toUpperCase();

  // Telegram receives only a submission reference, never the face images.
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (token && chatId) {
    try {
      const message = `VAULTLINK: A consent-based verification submission was received. Reference: ${reference}`;
      await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: message })
      });
    } catch (err) {
      console.error("Telegram notification failed:", err.message);
    }
  }

  res.json({
    ok: true,
    reference,
    message: "Your images were submitted securely for review."
  });
});

app.get("/health", (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`VAULTLINK running at http://localhost:${PORT}`);
});
