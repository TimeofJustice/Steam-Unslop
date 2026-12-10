// Copyright 2026 Jonas Oelschner (TimeofJustice). Part of Steam Unslop, https://github.com/TimeofJustice/Steam-Unslop
// SPDX-License-Identifier: Apache-2.0

import { tagLabel, texts } from "./i18n.js";
import { compactLevelHTML, hintListText, sortBySeverity, tagsHTML } from "./render.js";
import { MEDIA_SELECTOR, addClass, appIdOf, areaOf, isGameMedia, removeClass } from "./dom.js";
import { storage } from "./cache.js";
import { handleIgnoreClick } from "./steam-api.js";
import { closeAction, openReasonDialog } from "./dialog.js";
import { dimRow, hideRow, isOwnWishlistRow, showHiddenRow, undimRow } from "./wishlist.js";
import { blurCard, unblurCard } from "./card.js";
import { revealAppId, revealedAppIds } from "./media.js";
import { rateForUser } from "./settings.js";

const NAME_SELECTOR = ".title, .tab_item_name, [class*='Title'], [class*='name']";

export function capsuleNameOf(element) {
  const name =
    element.querySelector(NAME_SELECTOR)?.textContent || element.querySelector("img")?.alt;
  return (name || "").trim();
}

/* A tile is a link with a real image, not just a small icon such as a platform logo. Some
   capsules, like the main carousel of the store front, show their art as background images,
   which they only set shortly before a slide comes in; their image box counts already. */
export function hasCapsuleImage(link) {
  const images = link.querySelectorAll('img, [style*="background-image"], .capsule_image_ctn');
  for (const image of images) {
    const width = image.getBoundingClientRect().width;
    if (width >= 40) return true;

    // Not laid out yet.
    const source = image.tagName === "IMG" ? image.src : image.style.backgroundImage;
    const looksLikeIcon = /icon|platform/i.test(`${source} ${image.className}`);
    if (!width && !looksLikeIcon) return true;
  }
  return false;
}

/* Links without a box of their own (display: contents, or inline around block children) cannot
   position an overlay; it would cover some ancestor such as the whole search dropdown. Their
   largest child hosts the overlay instead and stands in for their size. */
const canHostOverlay = element =>
  !/^(?:IMG|VIDEO|PICTURE|CANVAS|SVG|svg|INPUT|BUTTON|IFRAME|SOURCE)$/.test(element.tagName) &&
  !element.classList.contains("unslop-overlay");

function needsOverlayHost(link) {
  const display = getComputedStyle(link).display;
  if (display === "contents") return true;
  if (display !== "inline") return false;

  return [...link.children].some(
    child => canHostOverlay(child) && !/^inline/.test(getComputedStyle(child).display || "inline"),
  );
}

function largestHostChild(link) {
  let largestChild = null;
  let largestArea = -1;

  for (const child of link.children) {
    if (!canHostOverlay(child)) continue;

    const childArea = areaOf(child);
    if (childArea > largestArea) {
      largestChild = child;
      largestArea = childArea;
    }
  }
  return largestChild;
}

function overlayHostOf(link) {
  const needsHost = needsOverlayHost(link);
  const currentHost = link._unslopHost;

  // A host that was replaced on re-render or is not laid out yet is chosen again.
  const hostIsValid =
    currentHost?.isConnected && currentHost.parentElement === link && areaOf(currentHost);
  if (needsHost && hostIsValid) return currentHost;

  if (currentHost) {
    delete currentHost.dataset.unslopTileHost;
    link._unslopHost = null;
  }
  if (!needsHost) return link;

  const host = largestHostChild(link);
  if (!host) return link;

  const isStatic = /^(?:static)?$/.test(getComputedStyle(host).position);
  host.dataset.unslopTileHost = isStatic ? "static" : "1";

  link._unslopHost = host;
  return host;
}

export const boundsOf = link => overlayHostOf(link).getBoundingClientRect();
export const tileAreaOf = link => areaOf(overlayHostOf(link));

/* With blurring off the overlay is a small sign in the corner. It then sits on the tile's
   largest image like the sign of a game that is not blurred, so both look the same whatever the
   minimum level (in a search row on the capsule, not across the whole row). */
const blurIsOff = () => document.documentElement.hasAttribute("data-unslop-no-blur");
const overlayPlaceOf = link => (blurIsOff() ? signHostOf(link, link) : overlayHostOf(link));

const overlayOf = link => link.querySelector(".unslop-overlay:not(.unslop-sign)");

export function isOverlayPlaced(link) {
  const overlay = overlayOf(link);
  return !!overlay && overlay.parentElement === overlayPlaceOf(link);
}

/* The same game is often linked several times in one card (an image and a strip below it on
   hover cards). The main element holds the state; the largest member shows the info, a flat
   strip shows the actions and any other member is only blurred. */
export const tileGroupOf = mainLink => [mainLink, ...(mainLink._unslopPlain || [])];

const linksOtherGame = (root, appId) =>
  [...root.querySelectorAll('a[href*="/app/"]')].some(link => {
    const otherId = appIdOf(link);
    return otherId && otherId !== appId;
  });

// Only links within an area that shows no other game belong together; the same game listed
// twice in search results is two separate tiles.
function blurredTwinOf(link, appId) {
  let root = link.parentElement;

  for (let depth = 0; root && root !== document.body && depth < 4; depth++) {
    if (linksOtherGame(root, appId)) return null;

    const twin = [...root.querySelectorAll("a.unslop-blur")].find(
      other =>
        other !== link &&
        !other.dataset.unslopPlain &&
        appIdOf(other) === appId &&
        !other.contains(link) &&
        !link.contains(other),
    );
    if (twin) return twin;

    root = root.parentElement;
  }
  return null;
}

function blurAsPlainMember(link, mainLink) {
  unblurCard(link);
  addClass(link, "unslop-blur");

  link.dataset.unslopPlain = "1";
  link._unslopMain = mainLink;
  (mainLink._unslopPlain ||= []).push(link);
}

export function blurTile(link, info) {
  if (link.classList.contains("unslop-blur") || link.dataset.unslopShown) return;

  const twin = blurredTwinOf(link, link.dataset.unslopId);

  // The larger link becomes the main element of the group.
  if (twin && tileAreaOf(twin) >= tileAreaOf(link)) {
    blurAsPlainMember(link, twin);
    return arrangeOverlays(twin);
  }

  if (twin) {
    const twinMembers = twin._unslopPlain || [];
    twin._unslopPlain = null;
    blurAsPlainMember(twin, link);

    twinMembers.forEach(member => {
      member._unslopMain = link;
      link._unslopPlain.push(member);
    });
  }

  addClass(link, "unslop-blur");

  // Elements without their own box must not be clipped; it would hide the whole tile.
  if (/^(?:inline|contents)$/.test(getComputedStyle(link).display)) {
    link.dataset.unslopInline = "1";
  }

  link._unslopInfo = info;
  arrangeOverlays(link);
  dimRow(link);
  blurCard(link);
}

export function unblurTile(link) {
  undimRow(link);
  unblurCard(link);
  showHiddenRow(link);

  removeClass(link, "unslop-blur", "unslop-wait");
  overlayOf(link)?.remove();
  removeInfoSign(link);

  if (link._unslopHost) {
    delete link._unslopHost.dataset.unslopTileHost;
    link._unslopHost = null;
  }

  delete link.dataset.unslopShown;
  delete link.dataset.unslopPlain;
  delete link.dataset.unslopCard;
  delete link.dataset.unslopSigned;
}

/* Tiles covered by a hover card cannot offer usable buttons. When hovering shows a card of the
   same game on top of a tile, the tile's shape (classes of link and parent) is remembered and
   all tiles of that shape show the info only. */
export const HOVER_KEY = "unslopHoverTiles";
const MAX_HOVER_SHAPES = 50;
export let hoverTileShapes = new Set();

export const setHoverTileShapes = shapes => {
  hoverTileShapes = shapes;
};

function classShapeOf(element) {
  if (!element) return "";

  const ownClasses = [...element.classList].filter(className => !className.startsWith("unslop"));
  return `${element.tagName}.${ownClasses.sort().join(".")}`;
}

const tileShapeOf = link => `${classShapeOf(link)}>${classShapeOf(link.parentElement)}`;

const hasOwnClasses = link =>
  [link, link.parentElement].some(
    element => element && [...element.classList].some(name => !name.startsWith("unslop")),
  );

export const isHoverTile = link => hoverTileShapes.has(tileShapeOf(link));

// The share of the first element's area that the second one covers.
function coveredShare(covered, cover) {
  const coveredBounds = covered.getBoundingClientRect();
  const coverBounds = cover.getBoundingClientRect();

  const overlapWidth =
    Math.min(coveredBounds.right, coverBounds.right) -
    Math.max(coveredBounds.left, coverBounds.left);
  const overlapHeight =
    Math.min(coveredBounds.bottom, coverBounds.bottom) -
    Math.max(coveredBounds.top, coverBounds.top);

  const hasArea = coveredBounds.width && coveredBounds.height;
  if (overlapWidth <= 0 || overlapHeight <= 0 || !hasArea) return 0;

  return (overlapWidth * overlapHeight) / (coveredBounds.width * coveredBounds.height);
}

// The hover card of the same game lying on top of the tile, if there is one.
function coveringHoverCard(tile, appId) {
  const bounds = boundsOf(tile);
  const topElement = document.elementFromPoint?.(
    bounds.left + bounds.width / 2,
    bounds.top + bounds.height / 2,
  );
  if (!topElement || tile.contains(topElement)) return null;

  let element = topElement;
  for (let depth = 0; element && element !== document.body && depth < 8; depth++) {
    if (element.contains(tile)) return null;

    const showsSameGame =
      element.matches("[data-unslop-hover]") ||
      [...element.querySelectorAll('a[href*="/app/"]')].some(link => appIdOf(link) === appId);
    if (showsSameGame) return element;

    element = element.parentElement;
  }
  return null;
}

function rememberHoverTileShape(shape) {
  hoverTileShapes.add(shape);
  const shapes = [...hoverTileShapes].slice(-MAX_HOVER_SHAPES);

  storage.save(HOVER_KEY, shapes);
  try {
    sessionStorage.setItem(HOVER_KEY, JSON.stringify(shapes));
  } catch {
    // Storage blocked.
  }
}

// hovered: { appId, link } of the game link the pointer is on.
export function learnHoverTile(hovered) {
  const tile = hovered.link;
  const isBlurredMain = tile.classList.contains("unslop-blur") && !tile.dataset.unslopPlain;
  if (!isBlurredMain || !hasOwnClasses(tile)) return;

  const shape = tileShapeOf(tile);
  if (hoverTileShapes.has(shape)) return;

  const hoverCard = coveringHoverCard(tile, hovered.appId);
  if (!hoverCard || coveredShare(tile, hoverCard) < 0.5) return;

  rememberHoverTileShape(shape);

  for (const link of document.querySelectorAll("a.unslop-blur:not([data-unslop-plain])")) {
    if (link._unslopInfo && tileShapeOf(link) === shape) arrangeOverlays(link);
  }
}

const isStrip = (bounds, link, largest) =>
  link !== largest && bounds.height >= 22 && bounds.width >= bounds.height * 3;

// mode: "full" (info and actions), "info" or "actions".
function overlayLayoutOf(mainLink) {
  const members = tileGroupOf(mainLink).map(link => ({ link, bounds: boundsOf(link) }));
  const sizeOf = member => member.bounds.width * member.bounds.height;
  const largest = members.reduce((best, member) =>
    sizeOf(member) > sizeOf(best) ? member : best,
  ).link;

  const hoverTile = isHoverTile(mainLink);
  const flatness = member => member.bounds.width / member.bounds.height;
  const strip = hoverTile
    ? null
    : members
        .filter(member => isStrip(member.bounds, member.link, largest))
        .sort((first, second) => flatness(second) - flatness(first))[0]?.link || null;

  return { largest, strip, mode: strip || hoverTile ? "info" : "full" };
}

const sameLayout = (first, second) =>
  first.largest === second.largest && first.strip === second.strip && first.mode === second.mode;

export function arrangeOverlays(mainLink, onlyIfChanged) {
  const layout = overlayLayoutOf(mainLink);
  const previousLayout = mainLink._unslopLayout;
  if (onlyIfChanged && previousLayout && sameLayout(previousLayout, layout)) return;

  mainLink._unslopLayout = layout;
  tileGroupOf(mainLink).forEach(link => overlayOf(link)?.remove());

  addOverlay(layout.largest, mainLink, layout.mode);
  if (layout.strip) addOverlay(layout.strip, mainLink, "actions");
}

/* Tags in one line (low tiles, flat rows) that do not fit: the last ones are hidden and "+N"
   stands in for them, with their names as tooltip. The strongest tag stays as long as it fits;
   in small signs "+N" stands alone, and where not even that fits, the tags give way. */
function fitTags(tagList) {
  tagList.querySelector(".unslop-more")?.remove();
  const tags = [...tagList.children];
  tags.forEach(tag => (tag.hidden = false));

  const fits = () => tagList.scrollWidth <= tagList.clientWidth;
  if (getComputedStyle(tagList).flexWrap !== "nowrap" || fits()) return;

  const more = document.createElement("em");
  more.className = "unslop-more sev-0";
  tagList.append(more);

  for (let hiddenCount = 1; hiddenCount <= tags.length; hiddenCount++) {
    const hiddenTags = tags.slice(-hiddenCount);
    tags.forEach(tag => (tag.hidden = hiddenTags.includes(tag)));

    more.textContent = `+${hiddenCount}`;
    more.title = hiddenTags.map(tag => tag.textContent).join(", ");
    if (fits()) return;
  }

  // Not even "+N" fits: the tags stay in the tooltip and the reason dialog.
  more.hidden = true;
}

// Tiles change size with the page layout, so the tags are fitted again on every resize.
const tagFitter =
  typeof ResizeObserver === "function"
    ? new ResizeObserver(entries => {
        for (const entry of entries) entry.target.querySelectorAll(".unslop-tags").forEach(fitTags);
      })
    : null;

export const fitTagsOnResize = element => tagFitter?.observe(element);

const ignoredHTML = () => `<span class="unslop-ignored">${texts.ignored}</span>`;

export function actionButtonsHTML(info, withIgnore = true) {
  const whyButton = `<button class="unslop-btn unslop-btn-secondary" data-tile-action="why">${texts.why}</button>`;
  const showButton = `<button class="unslop-btn unslop-btn-primary" data-tile-action="show" title="${texts.showAnyway}">${texts.showShort}</button>`;

  let ignoreButton = "";
  if (withIgnore && !info.bundle) {
    ignoreButton = info.ignored
      ? ignoredHTML()
      : `<button class="unslop-btn unslop-btn-secondary unslop-btn-ignore" data-tile-action="ignore">${texts.ignore}</button>`;
  }

  return `<span class="unslop-btns">${whyButton}${ignoreButton}${showButton}</span>`;
}

export const ratingInfoHTML = (rating, tags) =>
  `${compactLevelHTML(rating)}<span class="unslop-tags">${tagsHTML(tags)}</span>`;

function overlayTooltip(info, rating) {
  const usedFor = sortBySeverity(info.tags).map(tagLabel).join(", ") || texts.noneGiven;
  const uncertainty = rating.uncertain ? `\n${texts.unsureTip}: ${hintListText(rating)}` : "";

  return `${texts.usedFor}: ${usedFor}${uncertainty}\n${texts.clickTip}`;
}

// isSign: the small info sign of a shown game instead of the blurred tile's overlay.
function addOverlay(target, mainLink, mode, isSign = false, host = overlayPlaceOf(target)) {
  const info = mainLink._unslopInfo;
  const appId = mainLink.dataset.unslopId;
  const rating = rateForUser(info);

  const overlay = document.createElement("div");
  overlay.className = `unslop-overlay unslop-mode-${mode}${isSign ? " unslop-sign" : ""}`;
  overlay.title = overlayTooltip(info, rating);

  const infoPart = mode !== "actions" ? ratingInfoHTML(rating, info.tags) : "";
  const actionsPart = mode !== "info" ? actionButtonsHTML(info) : "";
  overlay.innerHTML = `<div class="unslop-box">${infoPart}${actionsPart}</div>`;

  // Pressing a button must not take the focus from e.g. the search field, or its suggestions close.
  overlay.addEventListener("mousedown", event => event.preventDefault());

  // Capture phase, so the link underneath never navigates.
  overlay.addEventListener(
    "click",
    event => {
      event.preventDefault();
      event.stopPropagation();

      const button = event.target.closest("[data-tile-action]");
      const action = button?.dataset.tileAction;

      if (action === "show") {
        revealTileGroup(mainLink);
      } else if (action === "ignore") {
        handleIgnoreClick(button, appId, isOwnWishlistRow(mainLink), () => markIgnored(mainLink));
      } else {
        openTileReason(mainLink);
      }
    },
    true,
  );

  if (blurIsOff() && host !== target) makePositioned(host);
  host.appendChild(overlay);
  fitTagsOnResize(overlay);
  return overlay;
}

/* A game shown with "Show" stays sharp but keeps a small sign with its level and tags, which
   opens the reason; the rest of the tile works as a normal link again. */
// The sign sits on the largest image, so in a list row it covers the capsule, not the title.
/* A shown game's card: the largest area around the link that shows no other game, such as a
   hover card with its capsule, trailer and screenshots, which may be links of their own. */
function shownCardOf(link) {
  const appId = link.dataset.unslopId;
  let card = link;
  let twins = [link];

  let root = link.parentElement;
  for (let depth = 0; root && root !== document.body && depth < 4; depth++) {
    if (linksOtherGame(root, appId)) break;

    card = root;
    twins = [...root.querySelectorAll("a[data-unslop-shown], a[data-unslop-signed]")].filter(
      other => other.dataset.unslopId === appId,
    );
    root = root.parentElement;
  }
  return { card, twins: twins.includes(link) ? twins : [link] };
}

/* The sign sits on the card's largest image, video or background image: in a list row on the
   capsule rather than the title, on an opened hover card on its trailer or screenshot. */
function signHostOf(card, link) {
  const media = [...card.querySelectorAll(MEDIA_SELECTOR)].filter(
    element =>
      areaOf(element) > 0 &&
      isGameMedia(element) &&
      !element.closest(".unslop-overlay, .unslop-modal"),
  );
  const largest = media.sort((first, second) => areaOf(second) - areaOf(first))[0];
  if (!largest) return overlayHostOf(link);

  // A background image's element can hold the sign itself.
  if (!/^(?:IMG|VIDEO)$/.test(largest.tagName)) return largest;

  /* An image or video cannot, its box can. An absolutely placed one (such as the trailer on hover
     in the wishlist) is laid out in its positioned ancestor, not its parent; making the parent
     positioned for the sign would move it. */
  const isPlaced = /^(?:absolute|fixed)$/.test(getComputedStyle(largest).position);
  const placedIn = largest.offsetParent;
  return isPlaced && placedIn && card.contains(placedIn) ? placedIn : largest.parentElement;
}

const makePositioned = host => {
  if (/^(?:static)?$/.test(getComputedStyle(host).position)) host.dataset.unslopHost = "1";
};

// One sign per card, kept by its first shown link; it moves when a larger image has appeared.
export function addInfoSign(link) {
  if (!link._unslopInfo) return;

  const { card, twins } = shownCardOf(link);
  if (twins[0] !== link) return removeInfoSign(link);

  const host = signHostOf(card, link);
  const sign = link._unslopSign;

  if (sign?.isConnected) {
    if (sign.parentElement === host) return;
    makePositioned(host);
    host.appendChild(sign);
    return;
  }

  makePositioned(host);
  link._unslopSign = addOverlay(link, link, "info", true, host);
}

export function removeInfoSign(link) {
  link._unslopSign?.remove();
  link._unslopSign = null;
  link.querySelectorAll(".unslop-sign").forEach(sign => sign.remove());
}
// Hovering opens a card and changes its largest image, so its links place the sign again.
export function placeInfoSigns(link) {
  for (const twin of shownCardOf(link).twins) addInfoSign(twin);
}

/* Cards: the art spans (nearly) the whole width and a price or play time sits below or above
   it. There the overlay covers only the art and only images are blurred (data-unslop-card), so
   the price stays readable. Rows with text beside the art keep the overlay on the whole tile.
   Measured on every scan, as images get their size only when loaded. */
const CARD_MIN_ART_WIDTH = 0.6;
const CARD_MIN_OTHER_HEIGHT = 12;
const CARD_MIN_ART_HEIGHT = 30;
const OVERLAY_BOX = ["left", "top", "width", "height", "right", "bottom"];

/* The art is an image. Videos are left out: microtrailers start on hover and, when held, keep a
   size of their own that has nothing to do with the card. */
const ART_SELECTOR = 'img, [style*="background-image"]';

function largestMediaBounds(link) {
  let largest = null;

  for (const media of link.querySelectorAll(ART_SELECTOR)) {
    if (media.closest(".unslop-overlay")) continue;

    const bounds = media.getBoundingClientRect();
    if (!largest || bounds.width * bounds.height > largest.width * largest.height) {
      largest = bounds;
    }
  }
  return largest?.width && largest.height ? largest : null;
}

function cardArtBounds(link, overlay) {
  const tile = overlay.parentElement.getBoundingClientRect();
  const art = largestMediaBounds(link);

  const isCard =
    !!art &&
    art.width >= tile.width * CARD_MIN_ART_WIDTH &&
    art.height >= CARD_MIN_ART_HEIGHT &&
    tile.height - art.height >= CARD_MIN_OTHER_HEIGHT;
  return isCard ? { art, tile } : null;
}

function placeOverlay(link, overlay, card) {
  link.toggleAttribute("data-unslop-card", !!card);
  if (!overlay) return;

  if (!card) {
    for (const side of OVERLAY_BOX) overlay.style[side] = "";
    return;
  }

  const { art, tile } = card;
  Object.assign(overlay.style, {
    left: `${art.left - tile.left}px`,
    top: `${art.top - tile.top}px`,
    width: `${art.width}px`,
    height: `${art.height}px`,
    right: "auto",
    bottom: "auto",
  });
}

/* Steam's banners on a tile (wishlist, owned, ...) sit at the top left like the sign. The sign
   moves below them; Steam places them at a different height on each kind of tile. The classic
   ones are .ds_flag; the newer React ones (e.g. in the search suggestions) have generated class
   names, so they are recognized by their shape: a low, absolutely placed element without an image
   at the top left of the image. */
const SIGN_SELECTOR = ".unslop-sign, html[data-unslop-no-blur] .unslop-overlay";
const FLAG_GAP = 4;
const MAX_BANNER_HEIGHT = 32;

function isBannerOver(element, hostRect) {
  if (element.closest(".unslop-overlay") || element.querySelector("img, video")) return false;

  const rect = element.getBoundingClientRect();
  if (!rect.height || rect.height > MAX_BANNER_HEIGHT) return false;
  if (!/^(?:absolute|fixed)$/.test(getComputedStyle(element).position)) return false;

  return (
    rect.left < hostRect.left + 20 &&
    rect.right > hostRect.left &&
    rect.top < hostRect.top + hostRect.height / 2 &&
    rect.bottom > hostRect.top
  );
}

const SIGN_INSET = 6;
// As far from the top as Steam's "..." button is from the bottom, see .ds_options in the styles.
const BANNER_INSET = 5;

/* Steam's newer banners have no stable class for a rule like the one for .ds_flag, so they are
   moved up here: as far from the top of the image as the classic ones, never down. */
function moveBannerUp(banner, artRect) {
  const shift = Number(banner.dataset.unslopShift || 0);
  const naturalTop = banner.getBoundingClientRect().top - shift;
  const wanted = Math.min(0, Math.round(artRect.top + BANNER_INSET - naturalTop));
  if (wanted === shift) return;

  banner.style.translate = wanted ? `0 ${wanted}px` : "";
  if (wanted) banner.dataset.unslopShift = String(wanted);
  else delete banner.dataset.unslopShift;
}

const isShown = element => {
  const style = getComputedStyle(element);
  return style.visibility !== "hidden" && Number(style.opacity) > 0;
};

// The largest image or video the sign sits on; it may reach past its box, like a trailer on hover.
function signArtOf(host) {
  const media = [...host.querySelectorAll("img, video")].filter(
    element => areaOf(element) > 0 && !element.closest(".unslop-overlay") && isShown(element),
  );
  return media.sort((first, second) => areaOf(second) - areaOf(first))[0];
}

export function placeSignsBelowFlags() {
  for (const sign of document.querySelectorAll(SIGN_SELECTOR)) {
    const host = sign.parentElement;
    const tile = host.closest("a") || host.parentElement || host;
    const hostRect = host.getBoundingClientRect();
    const art = signArtOf(host);
    const artRect = art?.getBoundingClientRect() || hostRect;

    // A placed trailer covers the banners of the capsule below it.
    const coversBanners = !!art && /^(?:absolute|fixed)$/.test(getComputedStyle(art).position);

    let top = artRect.top - hostRect.top + SIGN_INSET;
    if (!coversBanners) {
      const candidates = new Set([
        ...tile.querySelectorAll(".ds_flag"),
        ...tile.children,
        ...host.children,
      ]);
      for (const element of candidates) {
        if (element === sign || element === host || element.contains(host)) continue;
        const isFlag = element.classList.contains("ds_flag");
        if (!isFlag && !isBannerOver(element, artRect)) continue;
        if (!isFlag) {
          element.dataset.unslopBanner = "1";
          moveBannerUp(element, artRect);
        }

        const rect = element.getBoundingClientRect();
        if (rect.height) top = Math.max(top, rect.bottom - hostRect.top + FLAG_GAP);
      }
    }

    setSignOffset(sign, "--unslop-top", Math.round(top), SIGN_INSET);
    setSignOffset(sign, "--unslop-left", Math.round(artRect.left - hostRect.left), 0);
  }
}

// Only a value that differs from the default is set, so most signs keep no inline style.
function setSignOffset(sign, name, pixels, fallback) {
  const value = pixels === fallback ? "" : `${pixels}px`;
  if (sign.style.getPropertyValue(name) !== value) sign.style.setProperty(name, value);
}

export function fitOverlaysToArt() {
  const noBlur = blurIsOff();

  for (const link of document.querySelectorAll("a.unslop-blur, a[data-unslop-card]")) {
    const overlay = overlayOf(link);
    const fits =
      !noBlur &&
      link.classList.contains("unslop-blur") &&
      overlay?.classList.contains("unslop-mode-full") &&
      !overlay.classList.contains("unslop-sign");

    placeOverlay(link, overlay, fits ? cardArtBounds(link, overlay) : null);
  }
}

// Rebuilds the overlays and signs, e.g. after the excluded kinds of use changed.
export function refreshOverlays() {
  for (const link of document.querySelectorAll("a.unslop-blur:not([data-unslop-plain])")) {
    if (link._unslopInfo) arrangeOverlays(link);
  }

  for (const link of document.querySelectorAll("a[data-unslop-shown], a[data-unslop-signed]")) {
    removeInfoSign(link);
    addInfoSign(link);
  }
}

export function unblurTileGroup(mainLink) {
  for (const link of tileGroupOf(mainLink)) unblurTile(link);
  mainLink._unslopPlain = null;
}

export function revealTileGroup(mainLink) {
  for (const link of tileGroupOf(mainLink)) {
    unblurTile(link);
    link.dataset.unslopShown = "1";
  }
  mainLink._unslopPlain = null;
  addInfoSign(mainLink);

  const appId = mainLink.dataset.unslopId;
  if (appId && !revealedAppIds.has(appId)) revealAppId(appId);
}

function markIgnored(mainLink) {
  if (isOwnWishlistRow(mainLink)) return hideRow(mainLink);

  for (const link of tileGroupOf(mainLink)) {
    const ignoreButton = overlayOf(link)?.querySelector('[data-tile-action="ignore"]');
    if (ignoreButton) ignoreButton.outerHTML = ignoredHTML();
  }
}

function openTileReason(mainLink) {
  const info = mainLink._unslopInfo;
  const appId = mainLink.dataset.unslopId;

  const ignoreAction = {
    label: texts.ignore,
    className: "unslop-btn-secondary",
    run: (close, button) =>
      handleIgnoreClick(button, appId, isOwnWishlistRow(mainLink), () => {
        markIgnored(mainLink);
        setTimeout(close, 900);
      }),
  };

  const showAction = {
    label: texts.showAnyway,
    className: "unslop-btn-primary",
    run: close => {
      close();
      revealTileGroup(mainLink);
    },
  };

  if (info.bundle) {
    openReasonDialog(info, {
      title: texts.disclosure,
      dismissable: true,
      intro: texts.bundleIntro,
      actions: [closeAction(), showAction],
    });
    return;
  }

  openReasonDialog(info, {
    title: texts.disclosure,
    dismissable: true,
    appId,
    allowId: appId,
    intro: texts.intro,
    actions: [closeAction(), ...(info.ignored ? [] : [ignoreAction]), showAction],
  });
}
