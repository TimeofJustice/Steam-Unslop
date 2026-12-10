// Copyright 2026 Jonas Oelschner (TimeofJustice). Part of Steam Unslop, https://github.com/TimeofJustice/Steam-Unslop
// SPDX-License-Identifier: Apache-2.0

import { test } from "node:test";
import assert from "node:assert/strict";
import { storePage, entry } from "./browser.mjs";

// What an overlay shows at the tile sizes Steam uses; the level must always be fully visible.
const SIZES = [
  [120, 45, { tags: false, btns: false }], // bundle items
  [184, 69, { tags: false, btns: true }], // small capsules
  [231, 87, { tags: false, btns: true }],
  [300, 140, { tags: true, btns: true }],
  [460, 215, { tags: true, btns: true }], // header capsules
  [900, 45, { tags: true, btns: true }], // search result rows
  [350, 60, { tags: true, btns: true }], // search suggestions
];

test("overlays show the level at every tile size and hide the rest step by step", async () => {
  const html = SIZES.map(
    (
      [w, h],
      i,
    ) => `<a href="https://store.steampowered.com/app/${100 + i}/" style="display:block;width:${w}px;height:${h}px;margin-bottom:8px">
    <img style="display:block;width:${w}px;height:${h}px"></a>`,
  ).join("");
  const cache = Object.fromEntries(
    SIZES.map((_, i) => [100 + i, entry(["art", "model", "music"])]),
  );
  const page = await storePage(html, { cache });
  const seen = await page.evaluate(() =>
    [...document.querySelectorAll("a.unslop-blur")].map(a => {
      const o = a.querySelector(".unslop-overlay");
      const box = o.getBoundingClientRect();
      const lvl = o.querySelector(".unslop-level").getBoundingClientRect();
      const shown = sel => {
        const e = o.querySelector(sel);
        return !!e && getComputedStyle(e).display !== "none";
      };
      return {
        level: lvl.top >= box.top - 1 && lvl.bottom <= box.bottom + 1 && lvl.left >= box.left - 1,
        tags: shown(".unslop-tags"),
        btns: shown(".unslop-btns"),
      };
    }),
  );
  SIZES.forEach(([w, h, want], i) =>
    assert.deepEqual(seen[i], { level: true, ...want }, `${w}x${h}`),
  );
});

test("a row without a box of its own gets the overlay inside its row, not across the dropdown", async () => {
  const page = await storePage(
    `<div style="position:relative;width:360px;height:400px">
      <a id="row" href="https://store.steampowered.com/app/111/" style="display:contents">
        <div style="display:flex;height:60px"><img style="width:120px;height:45px"><span>Name</span></div></a></div>`,
    { cache: { 111: entry(["transl"]) } },
  );
  const { overlay, row } = await page.evaluate(() => ({
    overlay: document.querySelector(".unslop-overlay").getBoundingClientRect().height,
    row: document.querySelector("#row > div").getBoundingClientRect().height,
  }));
  assert.equal(overlay, row);
});

test("dialog titles use the full width next to the header buttons", async () => {
  const page = await storePage(
    `<a id="t" href="https://store.steampowered.com/app/111/" style="display:block;width:300px;height:140px">
    <img style="width:300px;height:140px"></a>`,
    { cache: { 111: entry(["art"]) }, viewport: { width: 640, height: 700 } },
  );
  await page.click('#t [data-tile-action="why"]');
  const r = await page.evaluate(() => {
    const title = document.querySelector(".unslop-dialog-title").getBoundingClientRect();
    const tools = document.querySelector(".unslop-dialog-tools").getBoundingClientRect();
    return {
      lines: Math.round(
        title.height /
          parseFloat(getComputedStyle(document.querySelector(".unslop-dialog-title")).lineHeight),
      ),
      overlap: title.right > tools.left,
    };
  });
  assert.equal(r.lines, 1);
  assert.equal(r.overlap, false);
});

test("the tutorial lists keep their buttons evenly spaced when a text wraps", async () => {
  const page = await storePage("", { settings: null, viewport: { width: 560, height: 700 } });
  await page.click(".unslop-tutorial [data-next]");
  const gaps = await page.evaluate(() => {
    const r = [...document.querySelectorAll(".unslop-demo-list dt")].map(d =>
      d.getBoundingClientRect(),
    );
    return r.slice(1).map((x, i) => Math.round(x.top - r[i].bottom));
  });
  assert.equal(new Set(gaps).size, 1, `gaps ${gaps}`);
});

test("the quiz summary lines up levels, texts and states in columns", async () => {
  const page = await storePage(
    `<a id="t" href="https://store.steampowered.com/app/111/" style="display:block;width:300px;height:140px">
    <img style="width:300px;height:140px"></a>`,
    { cache: { 111: entry(["art"]) } },
  );
  await page.click('#t [data-tile-action="why"]');
  await page.click(".unslop-dialog [data-settings]");
  await page.click(".unslop-settings-dialog [data-quiz]");
  for (let i = 0; i < 8; i++) await page.click(`.unslop-quiz [data-answer="${i < 4 ? 0 : 1}"]`);
  const cols = await page.evaluate(() =>
    [".unslop-level", ".unslop-quiz-text", ".unslop-quiz-state"].map(sel =>
      [...document.querySelectorAll(`.unslop-quiz-summary ${sel}`)].map(e =>
        Math.round(e.getBoundingClientRect().left),
      ),
    ),
  );
  for (const col of cols) assert.equal(new Set(col).size, 1, `column starts at ${col}`);
  const states = await page.evaluate(() =>
    [...document.querySelectorAll(".unslop-quiz-state")].map(e => getComputedStyle(e).textAlign),
  );
  assert.ok(states.every(a => a === "center"));
});

test("long German action labels stay inside the dialog padding", async () => {
  const page = await storePage(
    `<a id="t" href="https://store.steampowered.com/app/111/" style="display:block;width:300px;height:140px">
    <img style="width:300px;height:140px"></a>`,
    { cache: { 111: entry(["text", "transl"]) }, language: "de" },
  );
  await page.click('#t [data-tile-action="why"]');

  const overflow = await page.evaluate(() => {
    const body = document.querySelector(".unslop-dialog-body");
    const style = getComputedStyle(body);
    const bounds = body.getBoundingClientRect();
    const contentLeft = bounds.left + parseFloat(style.paddingLeft);
    const contentRight = bounds.right - parseFloat(style.paddingRight);

    return [...body.querySelectorAll(".unslop-actions .unslop-btn")]
      .map(button => button.getBoundingClientRect())
      .filter(button => button.left < contentLeft - 0.5 || button.right > contentRight + 0.5)
      .map(button => `${Math.round(button.left)}-${Math.round(button.right)}`);
  });
  assert.deepEqual(overflow, []);
});

test("tags that do not fit a low tile are summed up as +N, strongest first", async () => {
  const lowTile = (id, appId) =>
    `<a id="${id}" href="https://store.steampowered.com/app/${appId}/" style="display:block;width:200px;height:94px;margin:8px">` +
    `<img style="width:200px;height:94px"></a>`;
  const page = await storePage(lowTile("many", 111) + lowTile("one", 222), {
    cache: { 111: entry(["model", "video", "transl"]), 222: entry(["transl"]) },
    language: "de",
  });
  await page.waitForTimeout(300);

  const tagsOf = id =>
    page.evaluate(tileId => {
      const tagList = document.querySelector(`#${tileId} .unslop-tags`);
      const visible = [...tagList.children].filter(tag => !tag.hidden);
      return {
        texts: visible.map(tag => tag.textContent),
        fits: tagList.scrollWidth <= tagList.clientWidth,
        lines: new Set(visible.map(tag => Math.round(tag.getBoundingClientRect().top))).size,
      };
    }, id);

  const many = await tagsOf("many");
  assert.ok(many.fits, "nothing is cut off");
  assert.equal(many.lines, 1);
  assert.equal(many.texts[0], "3D-Modelle", "the strongest tag stays");
  assert.match(many.texts.at(-1), /^\+\d$/);

  const one = await tagsOf("one");
  assert.deepEqual(one.texts, ["\u00dcbersetzung"], "a single tag that fits gets no +N");
});

test("turning the pages of several games keeps the dialog height", async () => {
  const long = "AI was used for many things. ".repeat(30);
  const page = await storePage(
    `<a id="pack" href="https://store.steampowered.com/bundle/500/Pack/" style="display:block;width:300px;height:140px">
    <img style="width:300px;height:140px"></a>`,
    {
      cache: {
        111: entry(["art"], { name: "Short", text: "AI art." }),
        222: entry(["live", "art", "voice", "music", "sfx", "text", "promo"], {
          name: "A game with a much longer name that needs more room",
          text: long,
        }),
        333: entry(["transl"], { name: "Middle", text: "AI translation for some languages." }),
      },
      language: "de",
      responses: {
        "https://api.steampowered.com/IStoreBrowseService/GetItems/**": {
          response: { store_items: [{ id: 500, name: "Pack", included_appids: [111, 222, 333] }] },
        },
      },
    },
  );
  await page.waitForSelector("#pack .unslop-overlay");
  await page.click('#pack [data-tile-action="why"]');
  await page.waitForTimeout(200);

  const dialogHeight = () =>
    page.evaluate(() =>
      Math.round(document.querySelector(".unslop-dialog").getBoundingClientRect().height),
    );

  const heights = [await dialogHeight()];
  for (let pageNumber = 2; pageNumber <= 3; pageNumber++) {
    await page.click("[data-page-next]");
    heights.push(await dialogHeight());
  }
  await page.click("[data-page-prev]");
  heights.push(await dialogHeight());

  assert.equal(new Set(heights).size, 1, `heights ${heights}`);
});

test("cards keep their price readable: the overlay covers only the art, rows stay covered", async () => {
  const page = await storePage(
    `<a id="card" href="https://store.steampowered.com/app/111/" style="display:block;width:230px;margin-bottom:8px">
        <div class="capsule"><img style="display:block;width:230px;height:130px"><video style="display:block;width:300px;height:150px"></video></div>
        <div class="price" style="height:28px;text-align:right">19,99 EUR</div></a>
      <a id="similar" class="similarapp" href="https://store.steampowered.com/app/222/" style="display:inline-block;width:168px;vertical-align:top">
        <img style="display:block;width:130px;height:49px"><br>
        24 hrs on record</a>
      <a id="row" href="https://store.steampowered.com/app/333/" style="display:flex;width:830px;height:87px">
        <img style="display:block;width:231px;height:87px"><div style="flex:1">Name and tags</div></a>`,
    {
      cache: {
        111: entry(["art", "model"]),
        222: entry(["art", "model"]),
        333: entry(["art", "model"]),
      },
    },
  );
  const seen = await page.evaluate(() =>
    ["card", "similar", "row"].map(id => {
      const link = document.getElementById(id);
      const rect = element => element.getBoundingClientRect().toJSON();
      const price = link.querySelector(".price");
      return {
        overlay: rect(link.querySelector(".unslop-overlay")),
        image: rect(link.querySelector("img")),
        link: rect(link),
        priceFilter: price && getComputedStyle(price).filter,
        imageFilter: getComputedStyle(link.querySelector("img")).filter,
      };
    }),
  );
  const [card, similar, row] = seen;
  const near = (first, second) => Math.abs(first - second) <= 1;

  for (const [name, tile] of [
    ["card", card],
    ["similar", similar],
  ]) {
    assert.ok(tile.link.height > tile.image.height + 10, `${name}: more than the art in the link`);
    assert.ok(near(tile.overlay.top, tile.image.top), `${name}: overlay starts at the art`);
    assert.ok(near(tile.overlay.left, tile.image.left), `${name}: overlay left`);
    assert.ok(near(tile.overlay.width, tile.image.width), `${name}: overlay width`);
    assert.ok(near(tile.overlay.height, tile.image.height), `${name}: overlay height`);
    assert.match(tile.imageFilter, /blur/, `${name}: art blurred`);
  }
  assert.equal(card.priceFilter, "none", "the price is not blurred");
  assert.ok(similar.link.width > similar.image.width + 10, "the link is wider than the art");

  assert.ok(
    near(row.overlay.width, row.link.width),
    "a row with text beside the art stays covered",
  );
  assert.ok(near(row.overlay.height, row.link.height));
});

test("discovery queue: the trailer's play sign hides under the info, a narrow cover keeps its level whole", async () => {
  const page = await storePage(
    `<div id="player" style="position:relative;width:864px;height:486px">
        <img src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/111/capsule_616x353.jpg" style="display:block;width:864px;height:486px">
        <div id="play" tabindex="0" style="position:absolute;left:400px;top:230px;z-index:60"><svg width="50" height="25"><path d="M0 0h50v25H0z"></path></svg></div>
        <div id="label"><span>Trailer preview</span> | Game</div></div>
      <a id="cover" href="https://store.steampowered.com/app/111/" style="display:block;width:86px;height:128px">
        <img style="display:block;width:86px;height:128px"></a>`,
    { cache: { 111: entry([], { hints: ["upscale"] }) } },
  );
  await page.waitForTimeout(300);
  const seen = await page.evaluate(() => {
    const cover = document.querySelector("#cover .unslop-overlay");
    const level = cover.querySelector(".unslop-level");
    return {
      info: !!document.querySelector("#player .unslop-mediainfo"),
      play: getComputedStyle(document.getElementById("play")).visibility,
      label: getComputedStyle(document.getElementById("label")).visibility,
      unsure: getComputedStyle(cover.querySelector(".unslop-unsure")).display,
      levelFits: level.getBoundingClientRect().right <= cover.getBoundingClientRect().right + 1,
    };
  });
  assert.ok(seen.info, "the trailer gets the info");
  assert.equal(seen.play, "hidden");
  assert.equal(seen.label, "visible", "text next to the trailer stays");
  assert.equal(seen.unsure, "none");
  assert.ok(seen.levelFits, "the level is not cut off");
});

test("the sign on a search suggestion's small capsule shows its whole level, nothing cut off", async () => {
  const page = await storePage(
    `<div style="width:380px;background:#3d4450;padding:8px">
      <a href="https://store.steampowered.com/app/111/" style="display:flex;gap:12px;height:57px;align-items:center;color:#fff">
        <div style="position:relative"><img style="display:block;width:148px;height:57px"></div>
        <span>Game</span></a></div>`,
    {
      cache: { 111: entry(["transl"], { hints: ["upscale"] }) },
      settings: { minLevel: 0, ignoreTags: ["transl"] },
      // German, as its "Ausgenommen" is the longest level name.
      language: "de",
    },
  );
  await page.waitForTimeout(500);
  const seen = await page.evaluate(() => {
    const sign = document.querySelector(".unslop-sign");
    if (!sign) return null;
    const edge = sign.getBoundingClientRect().right;
    const name = sign.querySelector(".unslop-level b");
    const shown = [...sign.querySelectorAll(".unslop-level > *, .unslop-tags > em")].filter(
      element => element.getClientRects().length && !element.hidden,
    );
    return {
      text: name.textContent,
      whole: name.scrollWidth <= name.clientWidth,
      cut: shown
        .filter(element => element.getBoundingClientRect().right > edge + 0.5)
        .map(element => element.textContent),
      inside: edge <= document.querySelector("img").getBoundingClientRect().right,
    };
  });
  assert.ok(seen, "the not blurred AI game has a sign");
  assert.ok(seen.whole, `"${seen.text}" is not shortened`);
  assert.deepEqual(seen.cut, [], "nothing runs past the sign");
  assert.ok(seen.inside, "the sign stays on the capsule");
});

test("with blurring off a search suggestion's sign looks the same whether its level is blurred or not", async () => {
  const signAt = async minLevel => {
    const page = await storePage(
      `<div style="width:380px;background:#3d4450;padding:8px">
        <a href="https://store.steampowered.com/app/111/" style="display:flex;gap:12px;height:57px;align-items:center;color:#fff">
          <div><img style="display:block;width:148px;height:57px"></div>
          <span>Game</span></a></div>`,
      { cache: { 111: entry(["transl"]) }, settings: { minLevel, blur: false }, language: "de" },
    );
    await page.waitForTimeout(500);
    return page.evaluate(() => {
      const sign = document.querySelector(".unslop-overlay");
      const image = document.querySelector("img").getBoundingClientRect();
      const box = sign.getBoundingClientRect();
      const shown = [...sign.querySelectorAll(".unslop-level > *, .unslop-tags > *")].filter(
        element => element.getClientRects().length && !element.hidden,
      );
      return {
        text: shown.map(element => element.textContent.trim()).join("|"),
        inside: box.left >= image.left && box.right <= image.right,
      };
    });
  };
  const blurred = await signAt(1);
  const shown = await signAt(2);
  assert.ok(blurred.inside, "the sign stays on the capsule");
  assert.deepEqual(blurred, shown);
});

test("the placeholder in a hover is as high as the AI info that replaces it", async () => {
  const page = await storePage(
    `<a id="a" href="https://store.steampowered.com/app/111/"><img style="width:120px;height:45px"></a>
    <div id="global_hover" style="position:absolute;top:100px;width:310px;background:#c6d4df;padding:8px">
      <div id="hover_app_111"><h4 class="hover_title">Game</h4><div class="hover_release">28 May</div></div>
      <div class="hover_release">1 June</div>
      <div class="unslop-hoverinfo unslop-hoverinfo-loading"><div class="unslop-hoverinfo-row"><i></i></div></div>
    </div>`,
    { cache: { 111: entry(["art", "model"]) } },
  );
  await page.hover("#a img");
  await page.waitForSelector("#hover_app_111 .unslop-hoverinfo");
  const heights = await page.evaluate(() =>
    ["#hover_app_111 .unslop-hoverinfo", "#global_hover > .unslop-hoverinfo-loading"].map(
      selector => document.querySelector(selector).getBoundingClientRect().height,
    ),
  );
  assert.equal(heights[1], heights[0]);
});

test("a tile's sign sits at the top left, shows only the AI badge and opens on hover", async () => {
  const page = await storePage(
    `<a id="t" href="https://store.steampowered.com/app/111/" style="display:block;width:300px;height:140px">
      <div><img style="display:block;width:300px;height:140px"></div></a>
    <div style="height:60px"></div><span id="away">x</span>`,
    { cache: { 111: entry(["transl"]) }, settings: { minLevel: 2 } },
  );
  await page.mouse.move(5, 600);
  await page.waitForTimeout(400);
  const visibleWidth = () =>
    page.evaluate(() => {
      const sign = document.querySelector(".unslop-sign");
      const image = document.querySelector("img").getBoundingClientRect();
      const box = sign.getBoundingClientRect();
      const clip = getComputedStyle(sign.querySelector(".unslop-box")).clipPath;
      return {
        top: box.top - image.top,
        left: box.left - image.left,
        clip,
        height: box.height,
      };
    });
  const closed = await visibleWidth();
  assert.equal(closed.top, 6, "at the top");
  assert.equal(closed.left, 0, "flush with the left edge");
  assert.match(closed.clip, /^inset\(0px calc/, "only the badge shows, at full height");

  await page.hover("#t img");
  await page.waitForTimeout(400);
  const open = await visibleWidth();
  assert.match(open.clip, /^inset\(0px\)$/, "opens on hover");
  assert.equal(open.height, closed.height, "it grows only in width");
});

test("a sign with a short level and no tags is only as wide as its text", async () => {
  const page = await storePage(
    `<a id="t" href="https://store.steampowered.com/app/111/" style="display:block;width:300px;height:140px">
      <div><img style="display:block;width:300px;height:140px"></div></a>`,
    { cache: { 111: entry([]) }, settings: { minLevel: 2 }, language: "de" },
  );
  await page.hover("#t img");
  await page.waitForTimeout(400);
  const gap = await page.evaluate(() => {
    const box = document.querySelector(".unslop-sign .unslop-box").getBoundingClientRect();
    const level = document.querySelector(".unslop-sign .unslop-level").getBoundingClientRect();
    return box.right - level.right;
  });
  assert.ok(gap <= 6, `${gap}px of empty space after the level`);
});

test("a tile's sign moves below Steam's wishlist banner", async () => {
  const page = await storePage(
    `<a id="t" href="https://store.steampowered.com/app/111/" style="display:block;position:relative;width:300px;height:140px">
      <div><img style="display:block;width:300px;height:140px"></div>
      <div class="ds_flag ds_wishlist_flag" style="position:absolute;left:0;top:14px;height:18px">On wishlist</div></a>`,
    { cache: { 111: entry(["transl"]) }, settings: { minLevel: 2 } },
  );
  await page.waitForTimeout(400);
  const gap = await page.evaluate(
    () =>
      document.querySelector(".unslop-sign").getBoundingClientRect().top -
      document.querySelector(".ds_flag").getBoundingClientRect().bottom,
  );
  assert.equal(gap, 4);
});

test("Steam's options button moves to the bottom and its banner up, as far from the edges", async () => {
  // Steam's own rules for the banner and the "..." button, which covers the banner.
  const steamCss = `<style>
    .ds_flag { position: absolute; left: 0; top: 14px; height: 18px; font-size: 10px; padding-left: 18px; }
    .ds_options { position: absolute; top: 0; right: -5px; padding: 5px 5px 0 0; opacity: 0; z-index: 15; }
    .ds_options > div { position: absolute; right: 4px; width: 30px; height: 15px; }
    .search_result_row .ds_options { right: auto; left: 35px; }
  </style>`;
  const page = await storePage(
    `${steamCss}<a class="search_result_row ds_flagged" href="https://store.steampowered.com/app/111/" style="display:flex;position:relative;width:600px;height:60px">
      <div class="search_capsule"><img style="display:block;width:184px;height:60px"></div><span>Game</span>
      <div class="ds_flag ds_owned_flag">IN LIBRARY</div><div class="ds_options"><div></div></div></a>`,
    { cache: { 111: entry(["transl"]) }, settings: { minLevel: 2 } },
  );
  await page.waitForTimeout(400);
  const rects = await page.evaluate(() =>
    Object.fromEntries(
      [
        ["button", ".ds_options > div"],
        ["flag", ".ds_flag"],
        ["sign", ".unslop-sign"],
        ["row", "a"],
      ].map(([name, selector]) => {
        const { top, bottom } = document.querySelector(selector).getBoundingClientRect();
        return [name, { top, bottom }];
      }),
    ),
  );
  assert.ok(rects.button.top >= rects.flag.bottom, "the button is below the banner");
  assert.equal(rects.flag.top - rects.row.top, 5, "the banner moves up");
  assert.equal(rects.row.bottom - rects.button.bottom, rects.flag.top - rects.row.top);
  assert.equal(rects.row.bottom - rects.button.bottom, 5, "at the bottom of the tile");
  assert.ok(rects.sign.top >= rects.flag.bottom, "the sign is below the banner");
});

test("the sign moves below Steam's newer banners, which have no stable class", async () => {
  // A search suggestion as Steam renders it now, with its wishlist banner.
  const page = await storePage(
    `<div style="width:420px;background:#3d4450;padding:8px">
      <a class="QHiQcR8jG10-" href="https://store.steampowered.com/app/111/" style="display:flex;position:relative;gap:12px;height:57px">
        <div class="Jhq3hD97Ms8-"><img style="display:block;width:148px;height:57px"></div>
        <div>Game</div>
        <div class="UcrgejVf5aA-"><svg></svg><div>ON YOUR WISHLIST</div></div></a></div>
    <style>
      /* Steam's rules for the folded banner in the suggestions. */
      .UcrgejVf5aA- { position: absolute; left: 0; top: 18px; display: flex; align-items: center; height: 18px; padding-left: 4px; overflow: hidden; background: #d3deea; font-size: 10px; }
      .UcrgejVf5aA- > svg { width: 12px; height: 12px; margin-right: 4px; }
      .UcrgejVf5aA- > div { width: 0; min-width: 0; white-space: nowrap; }
    </style>`,
    { cache: { 111: entry(["transl"]) }, settings: { minLevel: 2 } },
  );
  await page.waitForTimeout(1500);
  const seen = await page.evaluate(() => {
    const image = document.querySelector("img").getBoundingClientRect();
    const banner = document.querySelector(".UcrgejVf5aA-").getBoundingClientRect();
    const sign = document.querySelector(".unslop-sign").getBoundingClientRect();
    return {
      bannerTop: banner.top - image.top,
      gap: sign.top - banner.bottom,
      width: banner.width,
    };
  });
  assert.deepEqual(
    seen,
    { bannerTop: 5, gap: 4, width: 18 },
    "the banner moves up, as wide as the folded sign, and the sign sits below it",
  );
});

test("a sign on a trailer laid out in an outer box does not move the trailer", async () => {
  // The wishlist: Steam puts the trailer into an empty box and places it over the capsule.
  const page = await storePage(
    `<a href="https://store.steampowered.com/app/111/" style="display:block;margin-top:80px;width:300px">
      <div id="art" style="position:relative;width:300px;height:140px">
        <div id="box"><video style="position:absolute;left:-20px;top:-40px;width:340px;height:200px;background:#333"></video></div>
        <img style="display:block;width:300px;height:140px"></div></a>`,
    { cache: { 111: entry(["transl"]) }, settings: { minLevel: 2 } },
  );
  const videoTop = () =>
    page.evaluate(() => {
      const video = document.querySelector("video").getBoundingClientRect();
      return Math.round(video.top - document.querySelector("#art").getBoundingClientRect().top);
    });
  const before = await videoTop();
  await page.hover("img");
  await page.waitForTimeout(1500);
  assert.equal(await videoTop(), before, "the trailer stays where Steam put it");
  const offset = await page.evaluate(() => {
    const sign = document.querySelector(".unslop-sign").getBoundingClientRect();
    const video = document.querySelector("video").getBoundingClientRect();
    return { left: sign.left - video.left, top: sign.top - video.top };
  });
  assert.deepEqual(offset, { left: 0, top: 6 }, "the sign sits on the trailer's corner");
  assert.equal(
    await page.evaluate(() => document.querySelector("#box").dataset.unslopHost),
    undefined,
  );
});
