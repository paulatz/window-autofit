// Window Autofit: keeps windows from being larger than the screen they are on.
// A window that filled a larger screen is maximized on the smaller one; any
// other oversized window is shrunk, only in the directions where it is too
// large, to the screen size minus a margin.

const DEFAULT_MARGIN = 24; // logical pixels, on each side
const SETTLE_MS = 250;     // wait until a window has stopped changing
const FULL = 3;            // maximizeMode: 1 vertical, 2 horizontal, 3 both

const trackers = [];

function margin() {
    const value = Number(readConfig("Margin", DEFAULT_MARGIN));
    return isFinite(value) && value >= 0 ? Math.round(value) : DEFAULT_MARGIN;
}

// frameGeometry is a live reference to the window's property, so copy the
// numbers out. Never write to its x/y/width/height: each write is applied
// immediately, and x/y move a single edge instead of the whole window.
function copyRect(r) {
    return { x: r.x, y: r.y, width: r.width, height: r.height };
}

function isLarger(size, area) {
    // 1px tolerance for rounding with fractional scaling
    return size.width > area.width + 1 || size.height > area.height + 1;
}

function sameSize(a, b) {
    return Math.abs(a.width - b.width) <= 2 && Math.abs(a.height - b.height) <= 2;
}

function areaOf(option, window) {
    return copyRect(workspace.clientArea(option, window.output, workspace.currentDesktop));
}

// Resizes only the directions in which the window is too large. The other
// direction keeps its size and position.
function fittedRect(current, area) {
    const rect = copyRect(current);
    const m = margin();
    if (current.width > area.width + 1) {
        const mx = Math.min(m, Math.floor((area.width - 1) / 2));
        rect.x = Math.round(area.x) + mx;
        rect.width = Math.round(area.width) - 2 * mx;
    }
    if (current.height > area.height + 1) {
        const my = Math.min(m, Math.floor((area.height - 1) / 2));
        rect.y = Math.round(area.y) + my;
        rect.height = Math.round(area.height) - 2 * my;
    }
    return rect;
}

function watch(window) {
    if (!window || !(window.normalWindow || window.dialog)) {
        return;
    }
    // Size and maximize state the last time the window was settled and fitted.
    let last = null;
    let lastAttempt = "";
    const timer = new QTimer();
    timer.singleShot = true;

    function schedule() {
        timer.stop();
        if (!window.deleted && !window.move && !window.resize) {
            timer.start(SETTLE_MS);
        }
    }

    function check() {
        if (window.deleted || window.move || window.resize || window.fullScreen || !window.output) {
            return;
        }
        const area = areaOf(KWin.MaximizeArea, window);
        if (area.width <= 0 || area.height <= 0) {
            return;
        }
        const current = copyRect(window.frameGeometry);
        const tooLarge = isLarger(current, area);
        const mode = window.maximizeMode;
        // It filled a screen bigger than this one, and is not maximized
        // (or is maximized but kept its old size).
        const shrunkMaximized = last !== null && last.mode !== 0
            && isLarger(last, area) && !window.tile
            && (mode === 0 || tooLarge);

        if (window.resizeable && (shrunkMaximized || (tooLarge && !window.tile))) {
            // Never repeat an identical attempt: some applications refuse to
            // go below their minimum size.
            const attempt = [area.width, area.height, current.width, current.height, mode].join();
            if (attempt === lastAttempt) {
                return;
            }
            lastAttempt = attempt;
            const wanted = shrunkMaximized ? last.mode : mode;
            if (mode !== 0) {
                window.setMaximize(false, false);
            }
            // Also gives maximized windows a restore size that fits.
            if (tooLarge || mode !== 0) {
                window.frameGeometry = fittedRect(current, area);
            }
            if (wanted !== 0) {
                window.setMaximize((wanted & 1) !== 0, (wanted & 2) !== 0);
            }
            schedule();
            return;
        }

        if (!tooLarge) {
            lastAttempt = "";
            const fills = sameSize(current, area)
                || sameSize(current, areaOf(KWin.ScreenArea, window));
            last = {
                width: current.width,
                height: current.height,
                mode: fills ? FULL : mode
            };
        }
    }

    timer.timeout.connect(check);
    window.frameGeometryChanged.connect(schedule);
    window.outputChanged.connect(schedule);
    window.maximizedChanged.connect(schedule);
    window.fullScreenChanged.connect(schedule);
    // Cancels a pending check, so the state from before the drag is kept even
    // if KWin has already started to un-maximize the window.
    window.interactiveMoveResizeStarted.connect(function () { timer.stop(); });
    window.interactiveMoveResizeFinished.connect(schedule);

    const tracker = { window: window, schedule: schedule, timer: timer };
    trackers.push(tracker);
    window.closed.connect(function () {
        timer.stop();
        const i = trackers.indexOf(tracker);
        if (i >= 0) {
            trackers.splice(i, 1);
        }
    });

    check(); // record the starting state, or fix an already oversized window
}

function checkAll() {
    trackers.forEach(function (t) { t.schedule(); });
}

workspace.windowList().forEach(watch);
workspace.windowAdded.connect(watch);
workspace.screensChanged.connect(checkAll);
workspace.virtualScreenGeometryChanged.connect(checkAll);
