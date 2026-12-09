// Copyright 2026 Jonas Oelschner (TimeofJustice). Part of Steam Unslop, https://github.com/TimeofJustice/Steam-Unslop
// SPDX-License-Identifier: Apache-2.0

/* Trailers on the page of an AI game do not start on their own. The holding itself is done by
   the trailer guard (src/guard/trailers.js) in the page's own JavaScript world; the core tells it
   through <html data-unslop-trailers> what to do: "pending" until the game is rated, then
   "hold" or "allow". */
const TRAILER_STATE = "unslopTrailers";

// At document_start on a game page: the store player may try to start before the rating.
export function holdTrailersUntilRated() {
  document.documentElement.dataset[TRAILER_STATE] = "pending";
}

export function decideTrailers(hold) {
  document.documentElement.dataset[TRAILER_STATE] = hold ? "hold" : "allow";
}

/* Preview videos elsewhere (store carousels, the preview pane of tab lists) are held while they
   are blurred as media of an AI game, and wait while the rating is still loading. The guard reads
   these selectors; <html data-unslop-hold-previews> follows the "stop trailers" setting. */
export const HELD_VIDEO_SELECTOR =
  ".unslop-gmedia, .unslop-hoverblur:not([data-unslop-wait]), .unslop-blur:not([data-unslop-shown])";
export const WAITING_VIDEO_SELECTOR =
  ".unslop-gwait, .unslop-wait, .unslop-hoverblur[data-unslop-wait]";

export function holdPreviews(hold) {
  document.documentElement?.toggleAttribute("data-unslop-hold-previews", hold);
}

// Steam may have started a preview before it was blurred.
export function pauseHeldPreviews() {
  if (!document.documentElement.hasAttribute("data-unslop-hold-previews")) return;

  for (const video of document.querySelectorAll("video")) {
    if (video.paused || !video.closest(HELD_VIDEO_SELECTOR)) continue;
    try {
      video.pause();
    } catch {
      // No media support.
    }
  }
}

// Videos that start by their autoplay attribute call no play(); they are stopped here.
export function stopAutoplayingVideos() {
  for (const video of document.querySelectorAll("video[autoplay]")) {
    video.autoplay = false;
    try {
      video.pause();
    } catch {
      // No media support.
    }
  }
}
