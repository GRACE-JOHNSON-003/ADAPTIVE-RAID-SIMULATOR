const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = 5000;

// In-memory RAID state
let raidConfig = {
  level: null,
  numDisks: 0,
  disks: []
};

let eventLog = [];
let nextEventId = 1;

app.use(cors());
app.use(express.json());

// Serve static files from /public
app.use(express.static(path.join(__dirname, "public")));

// Helper to add events to the log
function addEvent(message, type = "info") {
  eventLog.unshift({
    id: nextEventId++,
    timestamp: new Date().toISOString(),
    message,
    type // "info" | "warning" | "error"
  });

  // keep only latest 100 entries
  if (eventLog.length > 100) {
    eventLog = eventLog.slice(0, 100);
  }
}

// ---------------------------
//        API ROUTES
// ---------------------------

// Create / re-init RAID array
app.post("/api/init-raid", (req, res) => {
  const { level, numDisks } = req.body;
  const n = parseInt(numDisks, 10);

  if (!level || isNaN(n) || n <= 0) {
    return res.status(400).json({ error: "Invalid RAID configuration" });
  }

  raidConfig.level = level;
  raidConfig.numDisks = n;
  raidConfig.disks = [];

  for (let i = 1; i <= n; i++) {
    raidConfig.disks.push({
      id: i,
      status: "healthy", // healthy | predicted-fail | failed | rebuilding
      usage: Math.floor(Math.random() * 70) + 10, // 10–80%
      temperature: Math.floor(Math.random() * 20) + 30, // 30–50°C
      readErrors: Math.floor(Math.random() * 3),
      writeErrors: Math.floor(Math.random() * 3),
      riskScore: 0,
      healthScore: 100
    });
  }

  eventLog = [];
  addEvent(`Initialized ${level} array with ${n} disks.`);

  res.json({
    message: "RAID array created.",
    raidConfig,
    eventLog
  });
});

// Simulate a disk failure
app.post("/api/simulate-failure", (req, res) => {
  const { diskId } = req.body;
  const id = parseInt(diskId, 10);

  const disk = raidConfig.disks.find(d => d.id === id);
  if (!disk) {
    return res.status(404).json({ error: "Disk not found" });
  }

  disk.status = "failed";
  disk.readErrors += Math.floor(Math.random() * 3);
  disk.writeErrors += Math.floor(Math.random() * 3);
  disk.temperature += Math.floor(Math.random() * 4) + 1;

  addEvent(`Simulated failure on Disk ${disk.id}.`, "warning");

  res.json({
    message: `Disk ${disk.id} marked as failed.`,
    raidConfig,
    eventLog
  });
});

// AI-style prediction: risk + health scoring
app.post("/api/predict-failures", (req, res) => {
  if (!raidConfig.disks.length) {
    return res.status(400).json({ error: "RAID not initialized" });
  }

  let mostAtRiskDisk = null;

  raidConfig.disks.forEach(disk => {
    const riskScoreRaw =
      disk.temperature * 1.2 + // hotter = riskier
      (disk.readErrors + disk.writeErrors) * 15 +
      disk.usage * 0.3;

    const riskScore = Math.min(100, Math.round(riskScoreRaw));
    const healthScore = Math.max(0, 100 - riskScore);

    disk.riskScore = riskScore;
    disk.healthScore = healthScore;

    // mark predicted failure if risk is high
    if (riskScore > 70 && disk.status === "healthy") {
      disk.status = "predicted-fail";
    }

    if (!mostAtRiskDisk || disk.riskScore > mostAtRiskDisk.riskScore) {
      mostAtRiskDisk = disk;
    }
  });

  if (mostAtRiskDisk) {
    addEvent(
      `AI prediction: Disk ${mostAtRiskDisk.id} has the highest failure risk (${mostAtRiskDisk.riskScore}%).`,
      "warning"
    );
  } else {
    addEvent("AI prediction completed.");
  }

  res.json({
    message: "Prediction completed.",
    raidConfig,
    eventLog,
    nextToFail: mostAtRiskDisk ? mostAtRiskDisk.id : null
  });
});

// Auto-recover failed / predicted disks
app.post("/api/auto-recover", (req, res) => {
  if (!raidConfig.disks.length) {
    return res.status(400).json({ error: "RAID not initialized" });
  }

  addEvent("Auto-recovery started.");

  // First mark as rebuilding & improve metrics a bit
  raidConfig.disks.forEach(disk => {
    if (disk.status === "failed" || disk.status === "predicted-fail") {
      disk.status = "rebuilding";
      disk.readErrors = 0;
      disk.writeErrors = 0;
      disk.temperature = Math.max(30, disk.temperature - 5);
      disk.usage = Math.max(5, disk.usage - 10);
      disk.riskScore = 20;
      disk.healthScore = 80;
    }
  });

  // Then simulate that rebuild is completed instantly
  raidConfig.disks.forEach(disk => {
    if (disk.status === "rebuilding") {
      disk.status = "healthy";
      disk.riskScore = 10;
      disk.healthScore = 90;
    }
  });

  addEvent("Auto-recovery completed. All affected disks rebuilt.");

  res.json({
    message: "Auto-recovery completed.",
    raidConfig,
    eventLog
  });
});

// Get current state (for page reloads)
app.get("/api/state", (req, res) => {
  res.json({
    raidConfig,
    eventLog
  });
});

// Serve main HTML
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
