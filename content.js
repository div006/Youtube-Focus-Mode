function applyFocusMode(state) {
    document.documentElement.classList.toggle(
        "focus-enabled", !!state.enabled
    );

    document.documentElement.classList.toggle(
        "hide-shorts", !!state.enabled && !!state.hideShorts
    );

    document.documentElement.classList.toggle(
        "hide-home", !!state.enabled && !!state.hideHome
    );

    document.documentElement.classList.toggle(
        "hide-related", !!state.enabled && !!state.hideRelated
    );
}

// Read settings when YouTube opens
chrome.storage.local.get("focusState", function (data) {
    applyFocusMode(data.focusState || {});
});

// Update when the popup changes settings
chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === "local" && changes.focusState) {
        applyFocusMode(changes.focusState.newValue || {});
    }
});