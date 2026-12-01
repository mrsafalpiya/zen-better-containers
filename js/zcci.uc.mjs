// Zen Better Containers: optional JS layer (Sine .uc.mjs).
// https://github.com/mrsafalpiya/zen-better-containers
//
// Adds a picker for custom icons by container name (tab context menu, a toolbar
// button, and a section in the mod's Sine settings), copies the chosen image into
// <profile>/chrome/zen-container-custom-icon/, and feeds it to the CSS layer
// (chrome.css), which does all the drawing.
//
// Rules this file keeps:
// - One file. Sine keys unload callbacks by the calling file's URL and does not
//   cache-bust static imports (Sine manager.sys.mjs:123-140, module_loader.mjs:52-55).
// - Safe to run again: Sine unloads and re-imports this module in every window
//   whenever any Sine mod is toggled, installed or updated (manager.sys.mjs:50-75).
// - Never writes containers.json or container definitions; never writes the
//   mod.zcci.id_* slots. No network access, no telemetry.
// - Any failure is logged and leaves chrome.css working on its own.
//
// Sources for every API used are in docs/selectors.md ("JS layer").

// Sine keeps the id a mod was first installed under, so installs from before the
// rename still use the old one (Sine manager.sys.mjs:598). Internal names stay
// "zcci" for the same reason (docs/adr/0002).
const MOD_IDS = ["zen-better-containers", "zen-container-custom-icon"];
const PREF_MAP = "mod.zcci.map";
const RES_ROOT = "zcci"; // resource://zcci/ -> the icon folder
const EXTS = ["png", "svg", "webp", "ico"];
const WIDGET_ID = "zcci-button";
const HTML_NS = "http://www.w3.org/1999/xhtml";
const LOG = "[zen-better-containers]";
const IDENTITY_TOPICS = [
  "contextual-identity-created",
  "contextual-identity-updated",
  "contextual-identity-deleted",
];

// ContextualIdentityService lives at a moz-src:/// URL since Firefox 154
// (toolkit/components/contextualidentity/moz.build:14-16, FIREFOX_161_0_RELEASE).
const { ContextualIdentityService: CIS } = ChromeUtils.importESModule(
  "moz-src:///toolkit/components/contextualidentity/ContextualIdentityService.sys.mjs",
);

const ICON_DIR = PathUtils.join(PathUtils.profileDir, "chrome", "zen-container-custom-icon");

// ---- Shared model --------------------------------------------------------------

/** The icon map: { "<containerId>": { ext, v } }, v = a cache-busting version. */
function readMap() {
  const map = {};
  try {
    const parsed = JSON.parse(Services.prefs.getStringPref(PREF_MAP, "{}"));
    for (const [id, entry] of Object.entries(parsed ?? {})) {
      if (/^\d+$/.test(id) && EXTS.includes(entry?.ext) && Number.isFinite(entry?.v)) {
        map[id] = { ext: entry.ext, v: Math.trunc(entry.v) };
      }
    }
  } catch (e) {
    console.error(LOG, `ignoring unreadable ${PREF_MAP}`, e);
  }
  return map;
}

function writeMap(map) {
  Services.prefs.setStringPref(PREF_MAP, JSON.stringify(map));
}

/** resource:// URL for a picked icon. The ?v= query is ignored when locating the
    file but makes a new image-cache entry (SubstitutingProtocolHandler.cpp:680-745,
    nsURLHelper.cpp:170-180, ImageCacheKey.cpp:49-86). */
function iconUrl(id, entry) {
  return `resource://${RES_ROOT}/${id}.${entry.ext}?v=${entry.v}`;
}

/** Serve the icon folder as resource://zcci/. resource: images pass the context-paint
    gate and are exempt from image CSP (SVGContextPaint.cpp:66-72, nsCSPService.cpp:80-120).
    In-memory and process-wide, so set it once per session
    (nsISubstitutingProtocolHandler.idl:25-46; SubstitutingProtocolHandler.cpp:563-602). */
function ensureResourceRoot() {
  const res = Services.io.getProtocolHandler("resource").QueryInterface(Ci.nsIResProtocolHandler);
  if (res.hasSubstitution(RES_ROOT)) return;
  const base = PathUtils.toFileURI(ICON_DIR);
  res.setSubstitution(RES_ROOT, Services.io.newURI(base.endsWith("/") ? base : `${base}/`));
}

function listContainers() {
  return CIS.getPublicIdentities().map((identity) => ({
    id: String(identity.userContextId),
    // Default containers have no stored name; always ask for the label
    // (ContextualIdentityService.sys.mjs:873-888).
    name: CIS.getUserContextLabel(identity.userContextId),
    builtInUrl: CIS.getContainerIconURL(identity.icon),
    color: CIS.getContainerColorCode(identity.color),
  }));
}

function containerName(id) {
  try {
    return CIS.getUserContextLabel(Number(id)) || `Container ${id}`;
  } catch {
    return `Container ${id}`;
  }
}

async function removeIconFiles(id) {
  for (const ext of EXTS) {
    await IOUtils.remove(PathUtils.join(ICON_DIR, `${id}.${ext}`), { ignoreAbsent: true });
  }
}

/** Ask for an image and store it as this container's picked icon. */
async function pickIcon(win, id) {
  try {
    const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    // init(BrowsingContext, title, mode) since Firefox 126 (widget/nsIFilePicker.idl:76-77).
    fp.init(win.browsingContext, `Icon for ${containerName(id)}`, Ci.nsIFilePicker.modeOpen);
    fp.appendFilter("Images (PNG, SVG, WebP, ICO)", EXTS.map((ext) => `*.${ext}`).join("; "));
    const result = await new Promise((resolve) => fp.open(resolve));
    if (result !== Ci.nsIFilePicker.returnOK || !fp.file) return;

    const ext = fp.file.leafName.split(".").pop().toLowerCase();
    if (!EXTS.includes(ext)) {
      Services.prompt.alert(win, "Container icon", `Please choose a ${EXTS.join(", ")} file.`);
      return;
    }
    await IOUtils.makeDirectory(ICON_DIR, { ignoreExisting: true });
    await removeIconFiles(id);
    await IOUtils.copy(fp.file.path, PathUtils.join(ICON_DIR, `${id}.${ext}`));

    const map = readMap();
    map[id] = { ext, v: Date.now() };
    writeMap(map);
  } catch (e) {
    console.error(LOG, `could not set the icon for container ${id}`, e);
    Services.prompt.alert(win, "Container icon", `Could not use that image: ${e.message ?? e}`);
  }
}

/** Forget a container's picked icon (its ID slot, if any, takes over again). */
async function resetIcon(id) {
  try {
    const map = readMap();
    if (id in map) {
      delete map[id];
      writeMap(map);
    }
    await removeIconFiles(id);
  } catch (e) {
    console.error(LOG, `could not reset the icon for container ${id}`, e);
  }
}

// ---- Shared UI -------------------------------------------------------------------

const UI_CSS = `
.zcci-list { display: flex; flex-direction: column; gap: 6px; padding: 8px; min-width: 280px; max-height: 60vh; overflow-y: auto; }
.zcci-title { font-weight: 600; padding: 8px 8px 0; }
.zcci-row { display: flex; align-items: center; gap: 8px; }
.zcci-preview { width: 20px; height: 20px; flex-shrink: 0; object-fit: contain; -moz-context-properties: fill; }
.zcci-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.zcci-note { opacity: 0.7; font-size: 0.9em; }
.zcci-empty { opacity: 0.7; }
#${WIDGET_ID} { list-style-image: url("resource://usercontext-content/fingerprint.svg"); }
`;

function html(doc, tag, className, text) {
  const el = doc.createElementNS(HTML_NS, tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/** Fill `list` with one row per container: preview, name, Choose image…, Reset. */
function renderList(doc, list, win) {
  const map = readMap();
  const rows = [];
  for (const container of listContainers()) {
    const entry = map[container.id];
    const row = html(doc, "div", "zcci-row");
    row.title = `Container ID ${container.id}`;

    const preview = html(doc, "img", "zcci-preview");
    preview.alt = "";
    if (entry) {
      preview.src = iconUrl(container.id, entry);
    } else if (container.builtInUrl) {
      preview.src = container.builtInUrl;
      preview.style.fill = container.color;
    }

    const name = html(doc, "span", "zcci-name", container.name);
    if (!entry && Services.prefs.getStringPref(`mod.zcci.id_${container.id}`, "")) {
      name.append(" ", html(doc, "span", "zcci-note", "(using ID slot)"));
    }

    const choose = html(doc, "button", "zcci-choose", "Choose image…");
    choose.addEventListener("click", () => pickIcon(win, container.id));

    const reset = html(doc, "button", "zcci-reset", "Reset");
    reset.disabled = !entry;
    reset.addEventListener("click", () => resetIcon(container.id));

    row.append(preview, name, choose, reset);
    rows.push(row);
  }
  if (!rows.length) rows.push(html(doc, "div", "zcci-empty", "No containers yet."));
  list.replaceChildren(...rows);
}

function loadUserSheet(win, css) {
  // An unescaped # would end a data: URI early, so encode everything
  // (nsStyleSheetService.cpp:88-107). USER_SHEET = user origin, this document only
  // (nsIDOMWindowUtils.idl:1761-1799; Document.cpp:8398-8453).
  const uri = `data:text/css;charset=utf-8,${encodeURIComponent(css)}`;
  win.windowUtils.loadSheetUsingURIString(uri, Ci.nsIDOMWindowUtils.USER_SHEET);
  return uri;
}

function unloadUserSheet(win, uri) {
  if (!uri) return;
  try {
    win.windowUtils.removeSheetUsingURIString(uri, Ci.nsIDOMWindowUtils.USER_SHEET);
  } catch (e) {
    console.error(LOG, "could not remove stylesheet", e);
  }
}

/** Generated per-container rules. They only set variables; chrome.css draws. */
function buildIconCss(map) {
  const rules = [];
  for (const [id, entry] of Object.entries(map)) {
    const url = `url("${iconUrl(id, entry)}")`;
    // Specificity 0,3,0 beats chrome.css's slot rules (0,2,0) whatever the sheet order.
    rules.push(`:root .tabbrowser-tab[usercontextid="${id}"] { --zcci-icon: ${url}; --zcci-has: 1; }`);
    // Menus (createUserContextMenu items, all-tabs container list) carry
    // data-usercontextid (utilityOverlay.js:267, browser-allTabsMenu.js:173-175).
    // The URL bar indicator gets zcci-usercontextid from this script (see mirrorIndicator).
    // !important: usercontext.css (author origin) sets --identity-icon on the
    // identity-icon-* class; a user-origin rule needs !important to win. 0,2,0 also
    // beats chrome.css's icon remaps (0,1,0, also !important).
    rules.push(
      `:root [data-usercontextid="${id}"], :root #userContext-indicator[zcci-usercontextid="${id}"] { --identity-icon: ${url} !important; }`,
    );
  }
  return rules.join("\n");
}

// ---- Browser windows ---------------------------------------------------------------

class BrowserWindowLayer {
  constructor(win) {
    this.win = win;
    this.doc = win.document;
    this.sheetUri = null;
    this.ctxId = null;
    this.ownsWidget = false;
    this.prefObserver = { observe: () => this.onMapChanged() };
    this.identityObserver = { observe: (subject, topic) => this.onIdentityChanged(subject, topic) };
    this.onTabSelect = () => this.mirrorIndicator();
  }

  async init() {
    const { win } = this;
    // gBrowser exists when Sine runs us, but delayed startup may not have finished
    // (browser-init.js:423-424, 747-749).
    if (!win.gBrowserInit?.delayedStartupFinished) await win.delayedStartupPromise;
    if (this.unloaded) return;

    ensureResourceRoot();
    this.applySheet();
    Services.prefs.addObserver(PREF_MAP, this.prefObserver);
    for (const topic of IDENTITY_TOPICS) Services.obs.addObserver(this.identityObserver, topic);

    win.gBrowser.tabContainer.addEventListener("TabSelect", this.onTabSelect);
    this.mirrorIndicator();
    this.addContextMenu();
    // `||`: another window may already have handed us the widget during our await.
    this.ownsWidget = ensureWidget(win) || this.ownsWidget;
  }

  applySheet() {
    const css = `${buildIconCss(readMap())}\n${UI_CSS}`;
    const old = this.sheetUri;
    this.sheetUri = loadUserSheet(this.win, css);
    if (old !== this.sheetUri) unloadUserSheet(this.win, old);
  }

  onMapChanged() {
    try {
      // Loading an identical URI twice throws (Document.cpp:8393-8396): drop it first.
      unloadUserSheet(this.win, this.sheetUri);
      this.sheetUri = null;
      this.applySheet();
      if (this.panel?.state === "open") renderList(this.doc, this.panelList, this.win);
    } catch (e) {
      console.error(LOG, "could not refresh icons", e);
    }
  }

  onIdentityChanged(subject, topic) {
    try {
      if (this.panel?.state === "open") renderList(this.doc, this.panelList, this.win);
      // A deleted container's ID is never reused (ContextualIdentityService.sys.mjs:397, 552-578),
      // so its picked icon can go. Only one window does the clean-up.
      if (
        topic === "contextual-identity-deleted" &&
        Services.wm.getMostRecentWindow("navigator:browser") === this.win
      ) {
        const id = String(subject?.wrappedJSObject?.userContextId ?? "");
        if (id && id in readMap()) resetIcon(id);
      }
    } catch (e) {
      console.error(LOG, "could not handle a container change", e);
    }
  }

  /** The URL bar badge has no container ID (Tabbrowser.sys.mjs:890-944, a private
      method), so mirror the selected tab's onto it. */
  mirrorIndicator() {
    const indicator = this.doc.getElementById("userContext-indicator");
    const id = this.win.gBrowser.selectedBrowser?.getAttribute("usercontextid");
    if (!indicator) return;
    if (id) indicator.setAttribute("zcci-usercontextid", id);
    else indicator.removeAttribute("zcci-usercontextid");
  }

  addContextMenu() {
    const popup = this.doc.getElementById("tabContextMenu");
    if (!popup) return;
    const xul = (tag, attrs = {}) => {
      const el = this.doc.createXULElement(tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      return el;
    };
    this.ctxSeparator = xul("menuseparator", { id: "zcci-tabctx-separator" });
    this.ctxMenu = xul("menu", { id: "zcci-tabctx-menu", label: "Container icon" });
    const menupopup = xul("menupopup");
    const choose = xul("menuitem", { id: "zcci-tabctx-choose", label: "Choose image…" });
    this.ctxReset = xul("menuitem", { id: "zcci-tabctx-reset", label: "Reset to default" });
    const all = xul("menuitem", { id: "zcci-tabctx-all", label: "All container icons…" });
    choose.addEventListener("command", () => this.ctxId && pickIcon(this.win, this.ctxId));
    this.ctxReset.addEventListener("command", () => this.ctxId && resetIcon(this.ctxId));
    all.addEventListener("command", () => this.openPanel(this.ctxTab));
    menupopup.append(choose, this.ctxReset, all);
    this.ctxMenu.append(menupopup);
    // Append at the very end: Firefox 161 arranges this menu by declared sections and
    // leaves trailing unknown items alone (tab-context-menu.js:128-136, 382-418;
    // MenuSectionLayout.sys.mjs:20-23, 168-189).
    popup.append(this.ctxSeparator, this.ctxMenu);

    this.ctxPopup = popup;
    this.onCtxShowing = (event) => {
      if (event.target !== popup) return;
      const tab = this.win.TabContextMenu?.contextTab ?? popup.triggerNode?.closest?.("tab");
      const id = tab?.getAttribute("usercontextid") || null;
      this.ctxTab = tab;
      this.ctxId = id;
      this.ctxSeparator.hidden = this.ctxMenu.hidden = !id;
      if (id) {
        this.ctxMenu.setAttribute("label", `Icon for “${containerName(id)}”`);
        this.ctxReset.disabled = !(id in readMap());
      }
    };
    popup.addEventListener("popupshowing", this.onCtxShowing);
  }

  ensurePanel() {
    if (this.panel) return this.panel;
    const panel = this.doc.createXULElement("panel");
    panel.id = "zcci-panel";
    panel.setAttribute("type", "arrow");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Container icons");
    this.panelList = html(this.doc, "div", "zcci-list");
    panel.append(html(this.doc, "div", "zcci-title", "Container icons"), this.panelList);
    panel.addEventListener("popupshowing", () => renderList(this.doc, this.panelList, this.win));
    this.doc.getElementById("mainPopupSet").append(panel);
    this.panel = panel;
    return panel;
  }

  openPanel(anchor) {
    const widget = this.win.CustomizableUI?.getWidget(WIDGET_ID)?.forWindow(this.win);
    const target = (widget?.node?.isConnected && widget.anchor) || anchor || this.win.gBrowser.selectedTab;
    this.ensurePanel().openPopup(target, "after_start");
  }

  unload() {
    if (this.unloaded) return;
    this.unloaded = true;
    const { win } = this;
    try {
      Services.prefs.removeObserver(PREF_MAP, this.prefObserver);
      for (const topic of IDENTITY_TOPICS) {
        try {
          Services.obs.removeObserver(this.identityObserver, topic);
        } catch {}
      }
      win.gBrowser?.tabContainer.removeEventListener("TabSelect", this.onTabSelect);
      this.ctxPopup?.removeEventListener("popupshowing", this.onCtxShowing);
      this.ctxSeparator?.remove();
      this.ctxMenu?.remove();
      this.panel?.remove();
      this.doc.getElementById("userContext-indicator")?.removeAttribute("zcci-usercontextid");
      unloadUserSheet(win, this.sheetUri);
      this.sheetUri = null;
    } catch (e) {
      console.error(LOG, "unload failed", e);
    }
    if (win.__zcci === this) win.__zcci = null;
    // The widget is global, but its handler was created in one window's realm and
    // dies with it. If this window owns it, hand it to another window running the mod;
    // if none is left (mod disabled, or last window), just remove it.
    // destroyWidget keeps the user's placement (CustomizableUI.sys.mjs:4549-4551).
    try {
      if (this.ownsWidget) {
        win.CustomizableUI?.destroyWidget(WIDGET_ID);
        const heir = [...Services.wm.getEnumerator("navigator:browser")].find(
          // Not `instanceof`: each window has its own realm.
          (w) => w !== win && typeof w.__zcci === "object" && w.__zcci && "ownsWidget" in w.__zcci,
        );
        if (heir) heir.__zcci.ownsWidget = ensureWidget(heir);
      }
    } catch (e) {
      console.error(LOG, "could not move the toolbar button", e);
    }
  }
}

/** One toolbar button for the whole browser, created by whichever window gets here
    first. Not placed by default: add it from Customize Toolbar.
    Returns true when this call created it. */
function ensureWidget(win) {
  const CUI = win.CustomizableUI;
  if (!CUI || CUI.getWidget(WIDGET_ID)?.provider === CUI.PROVIDER_API) return false;
  CUI.createWidget({
    id: WIDGET_ID,
    type: "button",
    label: "Container icons",
    tooltiptext: "Choose custom icons for your containers",
    // Handlers must find their own window: `ownerGlobal` is gone in Firefox 161,
    // use documentGlobal (dom/webidl/Node.webidl:115-117).
    onCommand(event) {
      const w = event.target.documentGlobal;
      w.__zcci?.openPanel?.(CUI.getWidget(WIDGET_ID).forWindow(w).anchor);
    },
  });
  return true;
}

// ---- The mod's settings in about:preferences ----------------------------------------

class SettingsPageLayer {
  constructor(win) {
    this.win = win;
    this.doc = win.document;
    this.prefObserver = { observe: () => this.render() };
    this.identityObserver = { observe: () => this.render() };
  }

  init() {
    ensureResourceRoot();
    this.sheetUri = loadUserSheet(this.win, UI_CSS);
    // Sine rebuilds #sineModsList and appends prefs asynchronously, with no event
    // (Sine manager.sys.mjs:418-478), so watch the DOM and re-attach.
    this.observer = new this.win.MutationObserver(() => this.attach());
    this.observer.observe(this.doc.documentElement, { childList: true, subtree: true });
    Services.prefs.addObserver(PREF_MAP, this.prefObserver);
    for (const topic of IDENTITY_TOPICS) Services.obs.addObserver(this.identityObserver, topic);
    this.attach();
  }

  /** Our section goes right after the `zcci-anchor` separator from preferences.json. */
  attach() {
    const item = this.doc.querySelector(MOD_IDS.map((id) => `.sineItem[mod-id="${id}"]`).join(", "));
    const anchor = item?.querySelector("#zcci-anchor");
    if (!anchor) return;
    item.querySelector("#zcci-js-hint")?.setAttribute("hidden", "true");
    if (anchor.nextElementSibling?.classList?.contains("zcci-list")) return;
    this.list = html(this.doc, "div", "zcci-list");
    anchor.after(this.list);
    this.render();
  }

  render() {
    try {
      if (this.list?.isConnected) renderList(this.doc, this.list, this.win);
    } catch (e) {
      console.error(LOG, "could not show the container list", e);
    }
  }

  unload() {
    if (this.unloaded) return;
    this.unloaded = true;
    try {
      this.observer?.disconnect();
      Services.prefs.removeObserver(PREF_MAP, this.prefObserver);
      for (const topic of IDENTITY_TOPICS) {
        try {
          Services.obs.removeObserver(this.identityObserver, topic);
        } catch {}
      }
      this.doc.querySelectorAll(".zcci-list").forEach((el) => el.remove());
      this.doc.querySelector("#zcci-js-hint")?.removeAttribute("hidden");
      unloadUserSheet(this.win, this.sheetUri);
    } catch (e) {
      console.error(LOG, "unload failed", e);
    }
    if (this.win.__zcci === this) this.win.__zcci = null;
  }
}

// ---- Entry point --------------------------------------------------------------------

try {
  // A previous instance in this window that missed its unload (see Sine
  // module_loader.mjs:48-55): clean it up first so we never run twice.
  window.__zcci?.unload?.();

  const href = window.location.href;
  let layer = null;
  if (href.startsWith("chrome://browser/content/browser.xhtml")) {
    layer = new BrowserWindowLayer(window);
  } else if (/^about:(preferences|settings)/.test(href)) {
    layer = new SettingsPageLayer(window);
  }

  if (layer) {
    window.__zcci = layer;
    // Must be called from this file: Sine keys the callback by the caller's file
    // name (Sine manager.sys.mjs:123-140). Without Sine, fall back to `unload`.
    if (typeof window.addUnloadListener === "function") {
      window.addUnloadListener(() => layer.unload());
    } else {
      window.addEventListener("unload", () => layer.unload(), { once: true });
    }
    Promise.resolve(layer.init()).catch((e) => console.error(LOG, "init failed", e));
  }
} catch (e) {
  console.error(LOG, "failed to start; the CSS layer still works", e);
}
