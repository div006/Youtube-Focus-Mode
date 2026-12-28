const toggle = document.getElementById("toggle");
const goal = document.getElementById("goal");
const timer = document.getElementById("timer");
const reset = document.getElementById("reset");
const historyList = document.getElementById("history");

const hideShorts = document.getElementById("hideShorts");
const hideHome = document.getElementById("hideHome");
const hideRelated = document.getElementById("hideRelated");

// Load saved data
let state = {
    enabled: false,
    goal: "",
    elapsed: 0,
    startedAt: null,
    hideShorts: true,
    hideHome: true,
    hideRelated: true,
    history: [],
    ...JSON.parse(localStorage.getItem("focusState") || "{}")
};

// Save data
function save() {
    localStorage.setItem("focusState", JSON.stringify(state));

    if (typeof chrome !== "undefined" && chrome.storage) {
        chrome.storage.local.set({ focusState: state });
    }
}

// Calculate elapsed time
function getElapsed() {
    if (state.enabled && state.startedAt !== null) {
        return state.elapsed + Math.max(0, Date.now() - state.startedAt);
    }

    return state.elapsed;
}

// Convert milliseconds into HH:MM:SS
function formatTime(ms) {
    const total = Math.floor(ms / 1000);

    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total / 60) % 60;
    const seconds = total % 60;

    return [hours, minutes, seconds]
        .map(n => String(n).padStart(2, "0"))
        .join(":");
}

// Update timer
function updateTimer() {
    timer.textContent = formatTime(getElapsed());
}

// Display previous sessions
function showHistory() {
    historyList.replaceChildren();

    if (state.history.length === 0) {
        const item = document.createElement("li");
        item.textContent = "No study sessions yet.";
        historyList.appendChild(item);
        return;
    }

    state.history.forEach(function (session) {
        const item = document.createElement("li");

        item.textContent =
            session.goal + " — " +
            formatTime(session.time) + " — " +
            session.date;

        historyList.appendChild(item);
    });
}

// Update popup
function render() {
    toggle.textContent = state.enabled
        ? "Disable Focus Mode"
        : "Enable Focus Mode";

    goal.value = state.goal;
    hideShorts.checked = state.hideShorts;
    hideHome.checked = state.hideHome;
    hideRelated.checked = state.hideRelated;

    updateTimer();
    showHistory();
}

// Press Enter to save the goal
goal.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        event.preventDefault();

        state.goal = goal.value.trim();
        save();
        goal.blur();
    }
});

// Save goal when leaving the input
goal.addEventListener("change", function () {
    state.goal = goal.value.trim();
    save();
});

// Enable or disable focus mode
toggle.addEventListener("click", function () {
    if (state.enabled) {
        state.elapsed = getElapsed();
        state.startedAt = null;
        state.enabled = false;
    } else {
        state.startedAt = Date.now();
        state.enabled = true;
    }

    save();
    render();
});

// Save distraction settings
[hideShorts, hideHome, hideRelated].forEach(function (input) {
    input.addEventListener("change", function () {
        state[input.id] = input.checked;
        save();
    });
});

// Save session and reset timer
reset.addEventListener("click", function () {
    const time = getElapsed();

    if (time >= 1000) {
        state.history.unshift({
            goal: goal.value.trim() || "Untitled study session",
            time: time,
            date: new Date().toLocaleString()
        });
    }

    state.elapsed = 0;
    state.startedAt = null;
    state.enabled = false;
    state.goal = "";

    save();
    render();
});

render();

setInterval(updateTimer, 1000);
document.getElementById("resetAll").addEventListener("click", function () {
    const confirmed = confirm("Delete all study history and reset everything?");

    if (!confirmed) return;

    state = {
        enabled: false,
        goal: "",
        elapsed: 0,
        startedAt: null,
        hideShorts: true,
        hideHome: true,
        hideRelated: true,
        history: []
    };

    save();
    render();
});