
require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const BUCKET = "customer-photos";

// Configure Render's trusted proxy.
app.set("trust proxy", 1);

app.use(helmet({ crossOriginEmbedderPolicy: false }));

// Log homepage visits only.
// Disclose IP and browser logging in your privacy notice.
app.use((req, res, next) => {
  if (req.path === "/") {
    console.log("CLIENT WEBSITE VISIT:", {
      ip: req.ip,
      time: new Date().toISOString(),
      browser: req.get("user-agent")
    });
  }
  next();
});

app.use(express.static("public"));

app.use("/api/", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15
}));

const supabase =
  process.env.SUPABASE_URL &&
  process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY
      )
    : null;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 3,
    fileSize: 3 * 1024 * 1024
  },
  fileFilter: (_req, file, cb) => {
    cb(
      null,
      ["image/jpeg", "image/png"].includes(file.mimetype)
    );
  }
});

app.post(
  "/api/verification",
  upload.array("photos", 3),
  async (req, res) => {
    const files = req.files || [];

    if (req.body.consent !== "true") {
      return res.status(400).json({
        error: "Explicit consent is required."
      });
    }

    if (files.length !== 3) {
      return res.status(400).json({
        error: "Three images are required."
      });
    }

    if (!supabase) {
      return res.status(503).json({
        error: "Storage is not configured."
      });
    }

    const reference = crypto.randomBytes(6)
      .toString("hex")
      .toUpperCase();

    const uploadedPaths = [];

    try {
      for (const file of files) {
        const extension =
          file.mimetype === "image/jpeg" ? "jpg" : "png";

        const storagePath =
          `${reference}/${crypto.randomUUID()}.${extension}`;

        const { error } = await supabase.storage
          .from(BUCKET)
          .upload(storagePath, file.buffer, {
            contentType: file.mimetype,
            upsert: false
          });

        if (error) throw error;

        uploadedPaths.push(storagePath);
      }

      // Send Telegram notification without photos or IP addresses.
      const token = process.env.TELEGRAM_BOT_TOKEN;
      const chatId = process.env.TELEGRAM_CHAT_ID;

      if (token && chatId) {
        try {
          const response = await fetch(
            `https://api.telegram.org/bot${token}/sendMessage`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                chat_id: chatId,
                text: `VAULTLINK submission received. Reference: ${reference}`
              })
            }
          );

          if (!response.ok) {
            console.error("Telegram notification failed.");
          }
        } catch (err) {
          console.error("Telegram error:", err.message);
        }
      }

      return res.json({
        ok: true,
        reference,
        message: "Submission received."
      });

    } catch (err) {
      console.error("Supabase upload failed:", err.message);

      if (uploadedPaths.length) {
        await supabase.storage
          .from(BUCKET)
          .remove(uploadedPaths);
      }

      return res.status(500).json({
        error: "Photo upload failed. Please try again."
      });
    }
  }
);

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`VAULTLINK running on port ${PORT}`);
});
