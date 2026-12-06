# Window Autofit

A KWin 6.8 script that keeps windows from being larger than the screen they are on.

## What it does

When a window is bigger than its screen, in width, height or both, the script fixes it. This happens when you drag a window to a smaller screen, when you unplug a monitor and KWin moves everything to the remaining screen, and when an oversized window opens.

- **The window filled the larger screen** (same size as it, maximized or not): it is maximized on the smaller screen.
- **Any other oversized window**: it is resized to the usable screen area minus a margin on each side.
- **Only one direction is too large**: only that direction is resized. The other keeps its size and position.
- **Not touched**: windows that already fit, fullscreen windows, tiled windows, and windows that cannot be resized.

## Install

```
kpackagetool6 --type=KWin/Script -i window-autofit.kwinscript
```

Enable it in System Settings → Window Management → KWin Scripts. To upgrade, use `-u` instead of `-i`, then turn the script off, apply, and turn it on again.

## Configuration

The margin is set from the configure button next to the script. The default is 24 px on each side, so a resized window is 48 px smaller than the usable area in each affected direction.

## Notes

- The script learns window sizes only while it is running. After enabling or restarting it, keep the external monitor plugged in before unplugging, so it knows which windows were maximized.
- After a window stops changing, the script waits about a quarter of a second before acting.
- If you resize a window by hand to be larger than its screen, it will be shrunk when you let go.
- If an application refuses to go below its minimum size, the script tries once and does not retry.
- Panels are excluded from the screen size.

