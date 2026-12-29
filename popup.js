const toggle = document.getElementById("toggle");
const goal = document.getElementById("goal");
const timer = document.getElementById("timer");
const pause = document.getElementById("pause");
const reset = document.getElementById("reset");
const resetAll = document.getElementById("resetAll");
const target = document.getElementById("target");

const historyList = document.getElementById("history");

const settings = ["hideShorts", "hideHome", "hideRelated"];

// Default settings
const defaults = {
    enabled: false,
    paused: false,
    goal: "",
    elapsed: 0,
    startedAt: null,
    target: 120,
    hideShorts: true,
    hideHome: true,
    hideRelated: true,
    history: [],
    sessionDays: {}
};

let state = {
    ...defaults,
    ...JSON.parse(localStorage.getItem("focusState") || "{}")
};

// Get a local calendar date
function dayKey(timestamp) {
    const d = new Date(timestamp);

    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0")
    ].join("-");
}

// Preserve elapsed time from the older version
if (!state.sessionDays) {
    state.sessionDays = {};
}

if (Object.keys(state.sessionDays).length === 0 && state.elapsed > 0) {
    state.sessionDays[dayKey(Date.now())] = state.elapsed;
}

// Save locally and share settings with YouTube
function save() {
    localStorage.setItem("focusState", JSON.stringify(state));

    if (typeof chrome !== "undefined" && chrome.storage) {
        chrome.storage.local.set({ focusState: state });
    }
}

// Format milliseconds as HH:MM:SS
function formatTime(ms) {
    const total = Math.floor(Math.max(0, ms) / 1000);

    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total / 60) % 60;
    const seconds = total % 60;

    return [hours, minutes, seconds]
        .map(n => String(n).padStart(2, "0"))
        .join(":");
}

// Is the timer running?
function isRunning() {
    return state.enabled &&
        !state.paused &&
        state.startedAt !== null;
}

// Current session time
function getElapsed() {
    const runningTime = isRunning()
        ? Math.max(0, Date.now() - state.startedAt)
        : 0;

    return state.elapsed + runningTime;
}

// Divide a running interval across calendar days
function addDays(days, start, end) {
    let current = start;

    while (current < end) {
        const date = new Date(current);
        date.setHours(24, 0, 0, 0);

        const next = Math.min(end, date.getTime());
        const key = dayKey(current);

        days[key] = (days[key] || 0) + (next - current);
        current = next;
    }
}

// Store time before pausing or stopping
function settleTimer() {
    if (isRunning()) {
        const now = Date.now();

        state.elapsed += Math.max(0, now - state.startedAt);

        addDays(state.sessionDays, state.startedAt, now);
    }

    state.startedAt = null;
}

// Calculate today's total
function getTodayTime() {
    const today = dayKey(Date.now());
    const days = { ...state.sessionDays };

    if (isRunning()) {
        addDays(days, state.startedAt, Date.now());
    }

    let total = days[today] || 0;

    state.history.forEach(session => {
        if (session.days) {
            total += session.days[today] || 0;
        } else {
            // Support history saved by the old version
            const date = new Date(session.date).getTime();

            if (Number.isFinite(date) && dayKey(date) === today) {
                total += session.time || 0;
            }
        }
    });

    return total;
}

// Update timer and dashboard
function updateTimer() {
    timer.textContent = formatTime(getElapsed());

    const today = getTodayTime();
    const targetMs = state.target * 60 * 1000;
    const percent = Math.floor((today / targetMs) * 100);

    document.getElementById("todayTime").textContent =
        formatTime(today);

    document.getElementById("progressBar").style.width =
        Math.min(percent, 100) + "%";

    document.getElementById("progressText").textContent =
        percent + "% completed";
}

// Show saved sessions
function showHistory() {
    historyList.replaceChildren();

    if (state.history.length === 0) {
        const item = document.createElement("li");
        item.textContent = "No study sessions yet.";
        historyList.appendChild(item);
        return;
    }

    state.history.forEach(session => {
        const item = document.createElement("li");

        item.textContent =
            session.goal + " — " +
            formatTime(session.time) + " — " +
            session.date;

        historyList.appendChild(item);
    });
}

// Refresh the interface
function render() {
    toggle.textContent = state.enabled
        ? "Disable Focus Mode"
        : "Enable Focus Mode";

    pause.textContent = state.paused
        ? "Resume Timer"
        : "Pause Timer";

    pause.disabled = !state.enabled;

    goal.value = state.goal;
    target.value = state.target;

    settings.forEach(key => {
        document.getElementById(key).checked = state[key];
    });

    updateTimer();
    showHistory();
}

// Enable or disable Focus Mode
toggle.addEventListener("click", () => {
    if (state.enabled) {
        settleTimer();
        state.enabled = false;
    } else {
        state.enabled = true;

        if (!state.paused) {
            state.startedAt = Date.now();
        }
    }

    save();
    render();
});

// Pause or resume the timer
pause.addEventListener("click", () => {
    if (!state.enabled) return;

    if (state.paused) {
        state.paused = false;
        state.startedAt = Date.now();
    } else {
        settleTimer();
        state.paused = true;
    }

    save();
    render();
});

// Save study goal
goal.addEventListener("change", () => {
    state.goal = goal.value.trim();
    save();
});

goal.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        event.preventDefault();
        state.goal = goal.value.trim();
        save();
        goal.blur();
    }
});

// Save daily target
target.addEventListener("change", () => {
    state.target = Math.max(
        1,
        Math.min(1440, Math.round(Number(target.value) || 120))
    );

    target.value = state.target;
    save();
    updateTimer();
});

// Save distraction settings
settings.forEach(key => {
    const input = document.getElementById(key);

    input.addEventListener("change", () => {
        state[key] = input.checked;
        save();
    });
});

// Save session and reset
reset.addEventListener("click", () => {
    settleTimer();

    if (state.elapsed >= 1000) {
        state.history.unshift({
            goal: goal.value.trim() || "Untitled session",
            time: state.elapsed,
            date: new Date().toLocaleString(),
            days: { ...state.sessionDays }
        });
    }

    state.enabled = false;
    state.paused = false;
    state.elapsed = 0;
    state.startedAt = null;
    state.goal = "";
    state.sessionDays = {};

    save();
    render();
});

// Reset everything
resetAll.addEventListener("click", () => {
    if (!confirm("Delete all study history and reset everything?")) {
        return;
    }

    state = {
        ...defaults,
        history: [],
        sessionDays: {}
    };

    save();
    render();
});

render();
setInterval(updateTimer, 1000);
