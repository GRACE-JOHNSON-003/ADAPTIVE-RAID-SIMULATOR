const API_BASE = "http://localhost:5000";

const raidLevelSelect = document.getElementById("raidLevel");
const numDisksInput = document.getElementById("numDisks");
const diskIdInput = document.getElementById("diskId");

const statusMessage = document.getElementById("statusMessage");
const diskContainer = document.getElementById("diskContainer");
const eventLogEl = document.getElementById("eventLog");

const btnCreateRaid = document.getElementById("btnCreateRaid");
const btnSimFail = document.getElementById("btnSimFail");
const btnPredict = document.getElementById("btnPredict");
const btnAutoRecover = document.getElementById("btnAutoRecover");

btnCreateRaid.addEventListener("click", initRaid);
btnSimFail.addEventListener("click", simulateFailure);
btnPredict.addEventListener("click", predictFailures);
btnAutoRecover.addEventListener("click", autoRecover);

async function initRaid() {
  const level = raidLevelSelect.value;
  const numDisks = numDisksInput.value;

  try {
    const res = await fetch(`${API_BASE}/api/init-raid`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ level, numDisks })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to init RAID");

    statusMessage.textContent = data.message;
    renderDisks(data.raidConfig.disks);
    renderEventLog(data.eventLog);
  } catch (err) {
    statusMessage.textContent = err.message;
  }
}

async function simulateFailure() {
  const diskId = diskIdInput.value;

  try {
    const res = await fetch(`${API_BASE}/api/simulate-failure`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ diskId })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to simulate failure");

    statusMessage.textContent = data.message;
    renderDisks(data.raidConfig.disks);
    renderEventLog(data.eventLog);
  } catch (err) {
    statusMessage.textContent = err.message;
  }
}

async function predictFailures() {
  try {
    const res = await fetch(`${API_BASE}/api/predict-failures`, {
      method: "POST"
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Prediction failed");

    if (data.nextToFail) {
      statusMessage.textContent = `AI prediction: Disk ${data.nextToFail} has the highest failure risk.`;
    } else {
      statusMessage.textContent = data.message;
    }

    renderDisks(data.raidConfig.disks);
    renderEventLog(data.eventLog);
  } catch (err) {
    statusMessage.textContent = err.message;
  }
}

async function autoRecover() {
  try {
    const res = await fetch(`${API_BASE}/api/auto-recover`, {
      method: "POST"
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Auto-recovery failed");

    statusMessage.textContent = data.message;
    renderDisks(data.raidConfig.disks);
    renderEventLog(data.eventLog);
  } catch (err) {
    statusMessage.textContent = err.message;
  }
}

// Render disks
function renderDisks(disks = []) {
  diskContainer.innerHTML = "";

  if (!disks.length) {
    diskContainer.innerHTML =
      "<p style='font-size:0.9rem;color:#9ca9d9;'>No disks initialized.</p>";
    return;
  }

  disks.forEach(disk => {
    const card = document.createElement("div");
    card.className = "disk-card";

    const badgeClass =
      disk.status === "failed"
        ? "failed"
        : disk.status === "predicted-fail"
        ? "predicted"
        : disk.status === "rebuilding"
        ? "rebuilding"
        : "healthy";

    card.innerHTML = `
      <div class="disk-header">
        <h3>Disk ${disk.id}</h3>
        <span class="badge ${badgeClass}">${disk.status}</span>
      </div>
      <div class="disk-body">
        <span>Usage: ${disk.usage}%</span>
        <span>Temperature: ${disk.temperature}°C</span>
        <span>Read Errors: ${disk.readErrors}</span>
        <span>Write Errors: ${disk.writeErrors}</span>
        <span>Health Score: ${
          disk.healthScore !== undefined ? disk.healthScore : "N/A"
        }%</span>
        <span>Risk Score: ${
          disk.riskScore !== undefined ? disk.riskScore : "N/A"
        }</span>
      </div>
    `;

    diskContainer.appendChild(card);
  });
}

// Render event log
function renderEventLog(log = []) {
  eventLogEl.innerHTML = "";

  if (!log.length) {
    eventLogEl.innerHTML =
      "<p style='font-size:0.85rem;color:#9ca9d9;'>No events yet.</p>";
    return;
  }

  log.forEach(entry => {
    const div = document.createElement("div");
    div.className = `log-entry ${entry.type}`;

    const time = new Date(entry.timestamp).toLocaleTimeString();

    div.innerHTML = `
      <div class="meta">${time} · ${entry.type.toUpperCase()}</div>
      <div>${entry.message}</div>
    `;

    eventLogEl.appendChild(div);
  });
}

// Try to load state on refresh
async function loadInitialState() {
  try {
    const res = await fetch(`${API_BASE}/api/state`);
    const data = await res.json();

    if (data.raidConfig && data.raidConfig.disks) {
      renderDisks(data.raidConfig.disks);
    }
    if (data.eventLog) {
      renderEventLog(data.eventLog);
    }
  } catch (_) {
    // ignore if server not running yet
  }
}

loadInitialState();
