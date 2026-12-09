// Copyright 2026 Jonas Oelschner (TimeofJustice). Part of Steam Unslop, https://github.com/TimeofJustice/Steam-Unslop
// SPDX-License-Identifier: Apache-2.0

/* Holds the trailers of AI games before they start. It runs in the page's own JavaScript world,
   where it can answer the store player's play() like a browser that blocks autoplay: the player
   then shows its Play button and knows the video is stopped, so one click starts it. Pausing a
   video from outside instead leaves the player believing it plays.
   The core decides through <html data-unslop-trailers>: "pending" until it has rated the game,
   then "hold" or "allow". Starts the user asks for (a click or key on the player) always play.
   Preview videos elsewhere are held while they are blurred, see HELD_VIDEO_SELECTOR. */
import { HELD_VIDEO_SELECTOR, WAITING_VIDEO_SELECTOR } from "../core/trailers.js";

(() => {
  if (globalThis.__unslopTrailerGuard) return;
  globalThis.__unslopTrailerGuard = true;

  const DECISION_WAIT = 8000;
  const PREVIEW_WAIT = 4000;
  const PREVIEW_CHECK = 100;
  const INTENT_LIFETIME = 1500;

  const originalPlay = HTMLMediaElement.prototype.play;
  const stateOf = () => document.documentElement?.dataset.unslopTrailers;

  let lastIntent = { target: null, time: 0 };
  for (const type of ["pointerdown", "keydown"]) {
    addEventListener(
      type,
      event => (lastIntent = { target: event.target, time: Date.now() }),
      true,
    );
  }

  // The player around a video holds its Play button and controls.
  function startedByUser(video) {
    const { target, time } = lastIntent;
    if (!(target instanceof Node) || Date.now() - time > INTENT_LIFETIME) return false;

    const player =
      video.closest(".highlight_ctn, .highlight_player_area") || video.parentElement?.parentElement;
    return video.contains(target) || !!player?.contains(target);
  }

  function waitForDecision() {
    return new Promise(resolve => {
      if (stateOf() !== "pending") return resolve();

      const observer = new MutationObserver(() => {
        if (stateOf() === "pending") return;
        observer.disconnect();
        resolve();
      });
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-unslop-trailers"],
      });

      // Never hold a video for good if the core does not decide.
      setTimeout(() => {
        observer.disconnect();
        resolve();
      }, DECISION_WAIT);
    });
  }

  const refuse = () =>
    Promise.reject(new DOMException("Steam Unslop holds trailers of AI games", "NotAllowedError"));

  // "hold", "wait" (rating loading) or "allow".
  function previewStateOf(video) {
    if (!document.documentElement?.hasAttribute("data-unslop-hold-previews")) return "allow";
    if (video.closest(HELD_VIDEO_SELECTOR)) return "hold";
    return video.closest(WAITING_VIDEO_SELECTOR) ? "wait" : "allow";
  }

  // The blur classes change without an attribute to observe on the video, so this polls.
  function waitForPreview(video) {
    return new Promise(resolve => {
      const startTime = Date.now();
      const check = () => {
        const state = previewStateOf(video);
        if (state !== "wait" || Date.now() - startTime > PREVIEW_WAIT) return resolve(state);
        setTimeout(check, PREVIEW_CHECK);
      };
      check();
    });
  }

  function playOnPage(video) {
    const state = stateOf();
    if (state === "hold") return refuse();
    if (state !== "pending") return originalPlay.call(video);

    return waitForDecision().then(() =>
      stateOf() === "hold" ? refuse() : originalPlay.call(video),
    );
  }

  HTMLMediaElement.prototype.play = function play() {
    if (!(this instanceof HTMLVideoElement) || startedByUser(this)) {
      return originalPlay.call(this);
    }

    const previewState = previewStateOf(this);
    if (previewState === "hold") return refuse();
    if (previewState === "allow") return playOnPage(this);

    return waitForPreview(this).then(state => (state === "hold" ? refuse() : playOnPage(this)));
  };
})();
