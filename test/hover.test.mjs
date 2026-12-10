// Copyright 2026 Jonas Oelschner (TimeofJustice). Part of Steam Unslop, https://github.com/TimeofJustice/Steam-Unslop
// SPDX-License-Identifier: Apache-2.0

import { test } from "node:test";
import assert from "node:assert/strict";
import { page, start, entry, noAiEntry, hover, sleep } from "./helpers.mjs";

test("classic and generic hover popovers get the info and blurred images", async () => {
  const w = page({
    html: `
    <a id="cap" href="https://store.steampowered.com/app/111/"><img src="cap.jpg"></a>
    <div id="global_hover" style="position:absolute"><div id="global_hover_content">
      <div id="hover_app_111"><h4 class="hover_title">Cheap Car Repair</h4><div class="hover_release">28 May</div></div>
    </div></div>
    <div class="HomePopover_abc" id="pop" style="position:fixed"><div>Cheap Car Repair, a game about repairing cars <img src="s.jpg"></div></div>`,
  });
  await start(w, { 111: entry(["voice", "music"], { name: "Cheap Car Repair" }) });
  hover(w, "#cap img");
  await sleep(400);
  const d = w.document;
  assert.ok(d.querySelector("#hover_app_111 .unslop-hoverinfo"));
  assert.ok(d.querySelector("#hover_app_111").classList.contains("unslop-hoverblur"));
  assert.equal(d.querySelectorAll("#pop .unslop-hoverinfo").length, 1);
  assert.ok(d.querySelector("#pop").classList.contains("unslop-hoverblur"));
});

for (const withId of [true, false]) {
  test(`tab list preview pane is decorated (${withId ? "with" : "without"} app id)`, async () => {
    const w = page({
      url: "https://store.steampowered.com/explore/new/",
      html: `
      <div>
        <a class="tab_item" id="r1" href="https://store.steampowered.com/app/111/"><img src="a.jpg"><div class="tab_item_name">Wing Commander</div></a>
        <a class="tab_item" id="r2" href="https://store.steampowered.com/app/222/"><img src="b.jpg"><div class="tab_item_name">Zed Zone</div></a>
      </div>
      <div class="tab_preview_container">
        <div class="tab_preview" ${withId ? 'id="tab_preview_111"' : ""} style="display:none"><h2>Wing Commander</h2><img src="s1.jpg"></div>
        <div class="tab_preview" ${withId ? 'id="tab_preview_222"' : ""} style="display:none"><h2>Zed Zone</h2><img src="z.jpg"></div>
      </div>`,
    });
    await start(w, {
      111: entry(["art"], { name: "Wing Commander" }),
      222: noAiEntry(),
    });
    const [p1, p2] = w.document.querySelectorAll(".tab_preview");
    p1.style.display = "block";
    hover(w, "#r1 .tab_item_name");
    await sleep(400);
    assert.ok(p1.querySelector(".unslop-hoverinfo"));
    assert.ok(p1.closest(".unslop-hoverblur"));
    assert.equal(w.document.querySelectorAll("#r1 .unslop-hoverinfo").length, 0);

    p1.style.display = "none";
    p2.style.display = "block";
    hover(w, "#r2 .tab_item_name");
    await sleep(400);
    assert.ok(!p2.querySelector(".unslop-hoverinfo"));
    assert.ok(!p2.closest(".unslop-hoverblur"));
    if (!withId) {
      // Without an id the info sits on the shared container, which now shows another game.
      assert.ok(!p1.closest(".unslop-hoverblur"), "previous preview is cleaned up");
      return;
    }
    assert.equal(
      p1.querySelectorAll(".unslop-hoverinfo").length,
      1,
      "the hidden pane keeps its info",
    );

    p2.style.display = "none";
    p1.style.display = "block";
    assert.equal(
      p1.querySelectorAll(".unslop-hoverinfo").length,
      1,
      "there at once when shown again",
    );
    assert.ok(p1.closest(".unslop-hoverblur"));
  });
}

test("a classic hover keeps its info while hidden, and holds its place while the rating loads", async () => {
  const w = page({
    html: `
    <a id="a" href="https://store.steampowered.com/app/111/"><img src="a.jpg"></a>
    <a id="b" href="https://store.steampowered.com/app/222/"><img src="b.jpg"></a>
    <div id="global_hover" style="position:absolute"><div id="global_hover_content">
      <div id="hover_app_111" style="display:none"><h4 class="hover_title">Cheap Car Repair</h4><div class="hover_release">28 May</div></div>
      <div id="hover_app_222" style="display:none"><h4 class="hover_title">Zed Zone</h4><div class="hover_release">1 June</div></div>
    </div></div>`,
  });
  await start(w, { 111: entry(["voice"], { name: "Cheap Car Repair" }) });
  const d = w.document;
  hover(w, "#a img");
  await sleep(200);
  const info = d.querySelector("#hover_app_111 .unslop-hoverinfo");
  assert.ok(info, "decorated before Steam shows it");
  assert.ok(!info.querySelector(".unslop-hoverinfo-title"), "no extra heading");
  assert.equal(info.previousElementSibling.className, "hover_release");

  d.querySelector("#hover_app_222").style.display = "block";
  hover(w, "#b img");
  await sleep(150);
  const placeholder = d.querySelector("#hover_app_222 .unslop-hoverinfo");
  assert.ok(
    placeholder?.classList.contains("unslop-hoverinfo-loading"),
    "a placeholder while loading",
  );
  assert.equal(placeholder.previousElementSibling.className, "hover_release");
  assert.equal(d.querySelector("#hover_app_111 .unslop-hoverinfo"), info, "the hidden one stays");
});

test("Show on a tab list row also unblurs its preview pane right away, its info stays", async () => {
  const w = page({
    url: "https://store.steampowered.com/",
    html: `
    <div>
      <a class="tab_row_item" id="r1" href="https://store.steampowered.com/app/111/"><img src="a.jpg"><div class="tab_item_name">Wing Commander</div></a>
    </div>
    <div id="tab_preview_container">
      <div class="tab_preview focus"><h2>Wing Commander</h2><img src="s1.jpg"><video></video></div>
    </div>`,
  });
  await start(w, { 111: entry(["art"], { name: "Wing Commander" }) });
  const d = w.document;

  hover(w, "#r1 .tab_item_name");
  await sleep(400);
  assert.ok(d.querySelector(".unslop-hoverblur"), "preview is blurred first");

  d.querySelector('#r1 [data-tile-action="show"]').click();
  await sleep(50);
  assert.equal(d.querySelectorAll(".unslop-hoverblur").length, 0, "the preview is sharp");
  assert.ok(d.querySelector(".unslop-hoverinfo"), "its AI info stays");

  // Later checks while the row is still hovered keep it revealed.
  await sleep(1300);
  assert.equal(d.querySelectorAll(".unslop-hoverblur").length, 0);
});
