const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "inquiries.json");
const DIST_DIR = path.join(__dirname, "dist");

app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(DIST_DIR));

app.post("/api/enquiries", (req, res) => {
  const { name, contact, message } = req.body || {};
  if (!name || !contact || !message) {
    return res.status(400).json({ ok: false, message: "Please complete all fields." });
  }
  if ([name, contact, message].some(v => typeof v !== "string" || v.trim().length > 2000)) {
    return res.status(400).json({ ok: false, message: "Please check your details and try again." });
  }

  const enquiry = {
    name: name.trim().slice(0, 100),
    contact: contact.trim().slice(0, 100),
    message: message.trim().slice(0, 2000),
    receivedAt: new Date().toISOString()
  };

  let inquiries = [];
  try {
    if (fs.existsSync(DATA_FILE)) inquiries = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch (err) {
    return res.status(500).json({ ok: false, message: "Could not save your enquiry. Please contact us directly." });
  }

  inquiries.push(enquiry);
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(inquiries, null, 2));
    return res.json({ ok: true, message: "Your enquiry has been saved. Please call or text us if your matter is urgent." });
  } catch (err) {
    return res.status(500).json({ ok: false, message: "Could not save your enquiry. Please contact us directly." });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(DIST_DIR, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Mavula Kuvalive catalogue running at http://localhost:${PORT}`);
});