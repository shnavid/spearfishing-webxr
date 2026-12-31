// Test-only IWER injector. Bundled by run.mjs and installed via
// Playwright addInitScript BEFORE any game code runs, so the game
// sees a Meta Quest 3 (metaQuest3 profile) as its WebXR device.
// This file must never be referenced by index.html or shipped to a
// real headset — production uses the native Quest runtime.
import { XRDevice, metaQuest3 } from 'iwer';

const device = new XRDevice(metaQuest3, { stereoEnabled: true });
// Chromium already defines navigator.xr (with no device behind it);
// forceInstall replaces it with the emulated Quest 3.
device.installRuntime({ forceInstall: true });
device.stereoEnabled = true; // both eyes render (default is one view)

// Seated play (owner spec): eye height ~1.15 m in local-floor space,
// controllers resting below eye level, in front of the body.
device.position.set(0, 1.15, 0);
device.controllers.left.position.set(-0.28, 0.88, -0.42);
device.controllers.right.position.set(0.28, 0.88, -0.42);

// Test driver handle (addInitScript scope only).
window.__iwer = device;
