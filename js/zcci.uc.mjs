// Zen Better Containers: optional JS layer (Sine .uc.mjs).
// https://github.com/mrsafalpiya/zen-better-containers
//
// - Custom icons: a picker by container name (tab context menu, a toolbar button,
//   and a section in the mod's Sine settings) copies the chosen image into
//   <profile>/chrome/zen-container-custom-icon/ and feeds it to the CSS layer
//   (chrome.css), which does all the drawing.
// - Dynamic spaces: in a space marked dynamic, a new blank tab first asks which of
//   the space's allowed containers to use (the container chooser). Set up from the
//   space's right-click menu or the mod's Sine settings.
// - Links from other apps (opt-in): when no Space routing rule matches, ask which
//   space to open the link in (the space chooser), then, for a dynamic space, which
//   container.
//
// Rules this file keeps:
// - One file. Sine keys unload callbacks by the calling file's URL and does not
//   cache-bust static imports (Sine manager.sys.mjs:123-140, module_loader.mjs:52-55).
// - Safe to run again: Sine unloads and re-imports this module in every window
//   whenever any Sine mod is toggled, installed or updated (manager.sys.mjs:50-75).
// - Never writes containers.json or container definitions; never writes the
//   mod.zcci.id_* slots. The only Zen data it changes is a space's own container,
//   set to "none" when the user marks that space dynamic. No network access, no
//   telemetry.
// - Methods of Zen/Firefox objects it wraps are restored on unload, and a wrapper
//   left by an earlier instance is never stacked on (see wrapMethod).
// - Any failure is logged and leaves chrome.css working on its own.
//
// Sources for every API used are in docs/selectors.md ("JS layer").

// Sine keeps the id a mod was first installed under, so installs from before the
// rename still use the old one (Sine manager.sys.mjs:598). Internal names stay
// "zcci" for the same reason (docs/adr/0002).
const MOD_IDS = ["zen-better-containers", "zen-container-custom-icon"];
const PREF_MAP = "mod.zcci.map";
const PREF_DYNAMIC = "mod.zcci.dynamic";
const NO_CONTAINER = "0";
const PREF_EXTERNAL = "mod.zcci.external_chooser";
const ORIGINAL = "__zcciOriginal"; // property a wrapper keeps its original method in
const EXTERNAL_OWNER = "__zcciOwner"; // the layer that installed the external-link wrapper
const EXTERNAL_ORIGINAL = "__zcciOriginalOpenExternal"; // Zen's own method, kept on the router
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

const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
  "resource://gre/modules/PrivateBrowsingUtils.sys.mjs",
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
    icon: identity.icon,
    colorName: identity.color,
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

// ---- Dynamic spaces model -----------------------------------------------------------

/** { "<space uuid>": { on, allowed: ["0", "3", …], last } }. "0" is "No container".
    `allowed` is kept while a space is switched off, so switching back restores it. */
function readDynamic() {
  const cfg = {};
  try {
    const parsed = JSON.parse(Services.prefs.getStringPref(PREF_DYNAMIC, "{}"));
    for (const [uuid, entry] of Object.entries(parsed ?? {})) {
      if (!entry || typeof entry !== "object") continue;
      const ids = Array.isArray(entry.allowed) ? entry.allowed.map(String) : [];
      const last = String(entry.last ?? "");
      cfg[uuid] = {
        on: entry.on === true,
        allowed: [...new Set(ids.filter((id) => /^\d+$/.test(id)))],
        last: /^\d+$/.test(last) ? last : null,
      };
    }
  } catch (e) {
    console.error(LOG, `ignoring unreadable ${PREF_DYNAMIC}`, e);
  }
  return cfg;
}

function writeDynamic(cfg) {
  Services.prefs.setStringPref(PREF_DYNAMIC, JSON.stringify(cfg));
}

/** Every container a space can allow: "No container" first, then Firefox's order
    (the order createUserContextMenu uses). */
function containerChoices() {
  return [{ id: NO_CONTAINER, name: "No container" }, ...listContainers()];
}

/** A space's allowed containers that still exist, in containerChoices order. */
function allowedChoices(entry) {
  const allowed = new Set(entry?.allowed ?? []);
  return containerChoices().filter((choice) => allowed.has(choice.id));
}

/** A space is dynamic only while switched on with at least 2 allowed containers. */
function isDynamic(entry) {
  return !!entry?.on && allowedChoices(entry).length >= 2;
}

/** A space never set up yet starts with every container allowed. */
function newEntry() {
  return { on: false, allowed: listContainers().map((c) => c.id), last: null };
}

function updateSpace(uuid, change) {
  const cfg = readDynamic();
  const entry = (cfg[uuid] ??= newEntry());
  change(entry);
  writeDynamic(cfg);
  return entry;
}

/** A non-private browser window, preferring the most recent. Spaces are shared by all
    of them (ZenSpaceManager.mjs:1556-1565, gZenWindowSync). */
function mainBrowserWindow() {
  const recent = Services.wm.getMostRecentWindow("navigator:browser");
  if (recent && !PrivateBrowsingUtils.isWindowPrivate(recent)) return recent;
  for (const win of Services.wm.getEnumerator("navigator:browser")) {
    if (!win.closed && !PrivateBrowsingUtils.isWindowPrivate(win)) return win;
  }
  return null;
}

/** [{ uuid, name, emoji }], or null when no browser window can tell us. */
function listSpaces() {
  const zw = mainBrowserWindow()?.gZenWorkspaces;
  if (typeof zw?.getWorkspaces !== "function") return null;
  return zw.getWorkspaces().map((space) => ({
    uuid: space.uuid,
    name: space.name || "Untitled space",
    // `icon` is an emoji or an image URL (ZenSpaceIcons.mjs); only show emoji.
    emoji: typeof space.icon === "string" && space.icon && !/[:/]/.test(space.icon) ? space.icon : "",
  }));
}

/** Mark a space dynamic or not. Marking it dynamic also sets Zen's own container for
    the space to "none", the way Zen's space menu does (ZenSpaceManager.mjs:3252-3265). */
function setDynamic(uuid, on) {
  const entry = updateSpace(uuid, (e) => {
    e.on = on && allowedChoices(e).length >= 2;
  });
  if (!entry.on) return;
  try {
    const zw = mainBrowserWindow()?.gZenWorkspaces;
    const space = zw?.getWorkspaceFromId(uuid);
    if (space && space.containerTabId) {
      space.containerTabId = 0;
      Promise.resolve(zw.saveWorkspace(space)).catch((e) =>
        console.error(LOG, "could not save the space's container", e),
      );
    }
  } catch (e) {
    console.error(LOG, "could not clear the space's own container", e);
  }
}

/** Allow or disallow one container. A dynamic space keeps at least 2. */
function toggleAllowed(uuid, id) {
  updateSpace(uuid, (e) => {
    if (e.allowed.includes(id)) {
      if (isDynamic(e) && allowedChoices(e).length <= 2) return;
      e.allowed = e.allowed.filter((x) => x !== id);
    } else {
      e.allowed.push(id);
    }
  });
}

/** A deleted container leaves every allowed list; a space left with fewer than 2
    stops being dynamic. */
function dropContainer(id) {
  const cfg = readDynamic();
  let changed = false;
  for (const entry of Object.values(cfg)) {
    if (entry.allowed.includes(id)) {
      entry.allowed = entry.allowed.filter((x) => x !== id);
      changed = true;
    }
    if (entry.last === id) {
      entry.last = null;
      changed = true;
    }
    if (entry.on && allowedChoices(entry).length < 2) {
      entry.on = false;
      changed = true;
    }
  }
  if (changed) writeDynamic(cfg);
}

/** Filter chooser options as the user types: prefix matches first, then substring
    matches, each in their original order, ignoring case. */
function filterOptions(options, query) {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return options;
  const prefix = [];
  const inside = [];
  for (const option of options) {
    const name = option.name.toLocaleLowerCase();
    if (name.startsWith(q)) prefix.push(option);
    else if (name.includes(q)) inside.push(option);
  }
  return [...prefix, ...inside];
}

/** Replace obj[name] with make(original) and return an undo function. A wrapper left
    by an earlier instance that missed its unload is unwrapped first, so wrappers
    never stack. */
function wrapMethod(obj, name, make) {
  let original = obj[name];
  while (typeof original?.[ORIGINAL] === "function") original = original[ORIGINAL];
  const wrapper = make(original);
  wrapper[ORIGINAL] = original;
  obj[name] = wrapper;
  return () => {
    if (obj[name] === wrapper) obj[name] = original;
  };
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

#zcci-chooser { --panel-padding: 0; }
.zcci-chooser { width: 420px; display: flex; flex-direction: column; gap: 6px; padding: 8px; }
.zcci-chooser-title { padding: 2px 6px; font-size: 0.9em; opacity: 0.75; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.zcci-chooser-detail { padding: 0 6px; font-size: 0.85em; opacity: 0.6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.zcci-chooser-input { font: inherit; font-size: 1.1em; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--arrowpanel-border-color, ThreeDShadow); background: var(--toolbar-field-background-color, Field); color: var(--toolbar-field-color, FieldText); outline: none; }
.zcci-chooser-list { display: flex; flex-direction: column; max-height: 50vh; overflow-y: auto; }
.zcci-option { display: flex; align-items: center; gap: 10px; padding: 7px 10px; border-radius: 6px; }
.zcci-option[aria-selected="true"] { background: color-mix(in srgb, var(--zen-primary-color, AccentColor) 30%, transparent); }
.zcci-option-dot { width: 8px; height: 8px; flex-shrink: 0; border-radius: 50%; background: var(--identity-tab-color, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 35%, transparent); }
.zcci-option-icon { width: 16px; height: 16px; flex-shrink: 0; background: var(--identity-icon, none) center / contain no-repeat; -moz-context-properties: fill; fill: var(--identity-icon-color, currentColor); }
.zcci-option-emoji { width: 16px; flex-shrink: 0; text-align: center; }
.zcci-option-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.zcci-option-key { opacity: 0.55; font-size: 0.85em; }
.zcci-chooser-empty { padding: 7px 10px; opacity: 0.7; }

.zcci-dynamic { display: flex; flex-direction: column; gap: 14px; padding: 8px; }
.zcci-space { display: flex; flex-direction: column; gap: 6px; }
.zcci-space-head { display: flex; align-items: center; gap: 8px; font-weight: 600; }
.zcci-space-allowed { display: flex; flex-wrap: wrap; gap: 4px 16px; padding-inline-start: 28px; }
.zcci-space-allowed label { display: flex; align-items: center; gap: 6px; }
.zcci-space-allowed label.zcci-disabled { opacity: 0.6; }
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

/** A chooser option for a container (or "No container"). The icon carries the same
    classes and data-usercontextid as Firefox's container menus, so custom icons and
    remaps show here too (usercontext.css; buildIconCss). */
function containerOption(choice) {
  return {
    id: choice.id,
    name: choice.name,
    render(doc, row) {
      const dot = html(doc, "span", "zcci-option-dot");
      const icon = html(doc, "span", "zcci-option-icon");
      if (choice.id !== NO_CONTAINER) {
        row.classList.add(`identity-color-${choice.colorName}`);
        icon.classList.add(`identity-icon-${choice.icon}`);
        icon.dataset.usercontextid = choice.id;
      }
      row.append(dot, icon);
    },
  };
}

/** A space chooser option: the space's emoji (if it has one) and name. */
function spaceOption(space) {
  return {
    id: space.uuid,
    name: space.name,
    render(doc, row) {
      row.append(html(doc, "span", "zcci-option-emoji", space.emoji || "•"));
    },
  };
}

/** Whether a link from another app should get the space chooser: switched on, not
    for a private window, and no Space routing rule matches it. routeUri tries the
    rules first and falls back to the default external route only when none matches
    (ZenSpaceRoutingManager.sys.mjs:601-620); we replace only that fallback. */
function wantsSpaceChooser(router, uri, defaultWindow) {
  if (!Services.prefs.getBoolPref(PREF_EXTERNAL, false)) return false;
  if (!uri?.spec || !defaultWindow || defaultWindow.closed) return false;
  if (PrivateBrowsingUtils.isWindowPrivate(defaultWindow)) return false;
  if (!defaultWindow.gZenWorkspaces?.workspaceEnabled) return false;
  return !router.getAllRoutes().some((route) => router.isRouteMatching(uri.spec, route));
}

/** Restore and focus a window so a prompt in it is seen. */
function bringToFront(win) {
  try {
    if (win.windowState === win.STATE_MINIMIZED) win.restore();
    win.focus();
  } catch (e) {
    console.error(LOG, "could not bring the window to the front", e);
  }
}

/** A prompt in the middle of the window: a filter box over a list of options.
    open() resolves with the chosen option's id, or null if dismissed. */
class Chooser {
  constructor(win) {
    this.win = win;
    this.doc = win.document;
    this.panel = null;
  }

  get isOpen() {
    return this.panel?.state === "open" || this.panel?.state === "showing";
  }

  build() {
    const { doc } = this;
    const panel = doc.createXULElement("panel");
    panel.id = "zcci-chooser";
    panel.setAttribute("type", "arrow");
    panel.setAttribute("role", "dialog");
    const box = html(doc, "div", "zcci-chooser");
    this.titleEl = html(doc, "div", "zcci-chooser-title");
    this.detailEl = html(doc, "div", "zcci-chooser-detail");
    this.input = html(doc, "input", "zcci-chooser-input");
    this.input.type = "text";
    this.input.placeholder = "Type to filter, Enter to open";
    this.input.setAttribute("aria-controls", "zcci-chooser-list");
    this.listEl = html(doc, "div", "zcci-chooser-list");
    this.listEl.id = "zcci-chooser-list";
    this.listEl.setAttribute("role", "listbox");
    box.append(this.titleEl, this.detailEl, this.input, this.listEl);
    panel.append(box);

    this.input.addEventListener("input", () => this.refilter());
    this.input.addEventListener("keydown", (event) => this.onKey(event));
    this.listEl.addEventListener("click", (event) => {
      const row = event.target.closest(".zcci-option");
      if (row) this.finish(row.dataset.id);
    });
    this.listEl.addEventListener("mousemove", (event) => {
      const row = event.target.closest(".zcci-option");
      if (row) this.select(Number(row.dataset.index), false);
    });
    panel.addEventListener("popupshown", () => this.input.focus());
    panel.addEventListener("popuphidden", () => {
      const resolve = this.resolve;
      this.resolve = null;
      resolve?.(this.result);
    });
    doc.getElementById("mainPopupSet").append(panel);
    this.panel = panel;
  }

  /**
   * @param {object} spec
   * @param {string} spec.title
   * @param {string} [spec.detail] A second line, e.g. the link being opened.
   * @param {Array<{id, name, render}>} spec.options
   * @param {string} [spec.selectedId] Highlighted while the filter is empty.
   * @param {boolean} [spec.sticky] Only Esc or a choice closes it, not a click
   *   outside or a focus change (noautohide).
   */
  open({ title, detail, options, selectedId, sticky = false }) {
    if (this.isOpen) return Promise.resolve(null);
    if (!this.panel) this.build();
    this.options = options;
    this.preferredId = selectedId;
    this.result = null;
    this.titleEl.textContent = title;
    this.detailEl.textContent = detail ?? "";
    this.detailEl.hidden = !detail;
    this.panel.setAttribute("noautohide", String(sticky));
    this.panel.setAttribute("aria-label", title);
    this.input.value = "";
    this.refilter();
    return new Promise((resolve) => {
      this.resolve = resolve;
      const { win } = this;
      const width = 420;
      const x = win.mozInnerScreenX + Math.max(0, (win.innerWidth - width) / 2);
      const y = win.mozInnerScreenY + Math.round(win.innerHeight * 0.18);
      this.panel.openPopupAtScreen(x, y, false);
    });
  }

  refilter() {
    const query = this.input.value;
    this.visible = filterOptions(this.options, query);
    const preferred = this.visible.findIndex((option) => option.id === this.preferredId);
    this.index = !query.trim() && preferred >= 0 ? preferred : 0;
    this.render(!query);
  }

  render(showKeys) {
    const { doc } = this;
    const rows = this.visible.map((option, index) => {
      const row = html(doc, "div", "zcci-option");
      row.setAttribute("role", "option");
      row.dataset.id = option.id;
      row.dataset.index = String(index);
      option.render?.(doc, row);
      row.append(html(doc, "span", "zcci-option-name", option.name));
      if (showKeys && index < 9) row.append(html(doc, "span", "zcci-option-key", String(index + 1)));
      return row;
    });
    if (!rows.length) rows.push(html(doc, "div", "zcci-chooser-empty", "No match"));
    this.listEl.replaceChildren(...rows);
    this.select(this.index, true);
  }

  select(index, scroll) {
    this.index = index;
    for (const row of this.listEl.querySelectorAll(".zcci-option")) {
      const selected = Number(row.dataset.index) === index;
      row.setAttribute("aria-selected", String(selected));
      if (selected && scroll) row.scrollIntoView({ block: "nearest" });
    }
  }

  onKey(event) {
    const count = this.visible.length;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (count) this.select((this.index + (event.key === "ArrowDown" ? 1 : count - 1)) % count, true);
    } else if (event.key === "Enter") {
      event.preventDefault();
      this.finish(this.visible[this.index]?.id);
    } else if (
      /^[1-9]$/.test(event.key) &&
      !this.input.value &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey
    ) {
      // Number keys pick a row only while the filter is empty.
      const option = this.visible[Number(event.key) - 1];
      if (option) {
        event.preventDefault();
        this.finish(option.id);
      }
    }
    if (event.key === "Escape") {
      // Handled here too: a noautohide panel doesn't close on Escape by itself.
      event.preventDefault();
      this.panel.hidePopup(); // popuphidden resolves with null
    }
  }

  /** Like open(), but waits for a chooser that's already open to close first. */
  async openWhenFree(spec) {
    while (this.isOpen) {
      await new Promise((resolve) => this.panel.addEventListener("popuphidden", resolve, { once: true }));
    }
    return this.open(spec);
  }

  finish(id) {
    if (id === undefined || id === null) return;
    this.result = id;
    this.panel.hidePopup();
  }

  destroy() {
    if (this.isOpen) this.panel.hidePopup();
    this.panel?.remove();
    this.panel = null;
  }
}

/** The "Dynamic spaces" section of the mod's settings: per space, a switch and its
    allowed containers. */
function renderDynamic(doc, list) {
  const spaces = listSpaces();
  const rows = [];
  if (!spaces) {
    rows.push(html(doc, "div", "zcci-empty", "Open a browser window to see your spaces here."));
  } else if (!listContainers().length) {
    rows.push(html(doc, "div", "zcci-empty", "No containers yet."));
  } else {
    const cfg = readDynamic();
    for (const space of spaces) {
      const entry = cfg[space.uuid] ?? newEntry();
      const dynamic = isDynamic(entry);
      const allowed = allowedChoices(entry);
      const block = html(doc, "div", "zcci-space");

      const head = html(doc, "label", "zcci-space-head");
      const on = html(doc, "input");
      on.type = "checkbox";
      on.checked = dynamic;
      on.disabled = !dynamic && allowed.length < 2;
      on.addEventListener("change", () => setDynamic(space.uuid, on.checked));
      head.append(on, `${space.emoji ? `${space.emoji} ` : ""}${space.name}: ask which container for each new tab`);
      block.append(head);

      const boxes = html(doc, "div", "zcci-space-allowed");
      const allowedIds = new Set(allowed.map((c) => c.id));
      for (const choice of containerChoices()) {
        const label = html(doc, "label");
        const box = html(doc, "input");
        box.type = "checkbox";
        box.checked = allowedIds.has(choice.id);
        box.disabled = dynamic && box.checked && allowed.length <= 2;
        if (box.disabled) {
          label.classList.add("zcci-disabled");
          label.title = "A dynamic space needs at least 2 allowed containers";
        }
        box.addEventListener("change", () => toggleAllowed(space.uuid, choice.id));
        label.append(box, choice.name);
        boxes.append(label);
      }
      block.append(boxes);
      rows.push(block);
    }
    if (!rows.length) rows.push(html(doc, "div", "zcci-empty", "No spaces yet."));
  }
  list.replaceChildren(...rows);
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
    // Before any await: a link that started Zen is opened once startup finishes
    // (ZenSpaceRoutingManager.sys.mjs:430-474), and the wrapper should be there by then.
    try {
      this.installExternalHook();
    } catch (e) {
      console.error(LOG, "the space chooser for links from other apps is unavailable", e);
    }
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
    try {
      this.installDynamicSpaces();
    } catch (e) {
      console.error(LOG, "dynamic spaces are unavailable", e);
    }
  }

  // ---- Dynamic spaces --------------------------------------------------------------

  /**
   * Ctrl+T (cmd_newNavigatorTab), the space's "+ New Tab" button (ZenSpace.mjs:90-93),
   * double-click on the tab strip (tabs.mjs:445-464) and middle-click on it
   * (navigator-toolbox-js.patch, zen-tabs-wrapper) all call BrowserCommands.openTab
   * (browser-sets.js:41-42). In a dynamic space we ask for a container first, then
   * let openTab run as usual. Zen then opens its floating URL bar and only creates the
   * tab when a URL is submitted, or opens a blank tab straight away when that URL bar
   * is off (browser-commands-js.patch:28; ZenUrlbarController.mjs:85-160). Either
   * way the tab gets its container from gZenWorkspaces.getContextIdIfNeeded inside
   * addTab (Tabbrowser-sys-mjs.patch:382), which we wrap to hand out the choice.
   */
  installDynamicSpaces() {
    const { win } = this;
    const layer = this;
    if (typeof win.BrowserCommands?.openTab !== "function") return;
    if (typeof win.gZenWorkspaces?.getContextIdIfNeeded !== "function") return;

    this.chooser = new Chooser(win);
    this.pending = null;
    this.openingNow = false;
    this.unwraps = [
      wrapMethod(win.BrowserCommands, "openTab", (original) =>
        function zcciOpenTab(options) {
          if (layer.unloaded) return original.apply(this, arguments);
          // A second Ctrl+T while the chooser is open does nothing.
          if (layer.chooser.isOpen) return undefined;
          if (!layer.wantsChooser(options)) return original.apply(this, arguments);
          const args = arguments;
          layer.chooseThenOpen(() => original.apply(this, args));
          return undefined;
        },
      ),
      wrapMethod(win.gZenWorkspaces, "getContextIdIfNeeded", (original) =>
        function zcciGetContextIdIfNeeded(userContextId, fromExternal) {
          const chosen = layer.unloaded ? null : layer.takeChosenContainer(userContextId, fromExternal);
          // [container, is the space's default, space to move the tab to]. No space to
          // move to: a chosen tab stays in its dynamic space even with
          // zen.workspaces.force-container-workspace on (ZenSpaceManager.mjs:3381-3424).
          if (chosen !== null) return [chosen, false, undefined];
          return original.apply(this, arguments);
        },
      ),
    ];
    // Zen removes zen-newtab when its floating URL bar closes (ZenUrlbarController.mjs:208-220):
    // a choice not used by then is dropped.
    this.urlbarObserver = new win.MutationObserver(() => {
      if (!win.gURLBar.hasAttribute("zen-newtab")) this.pending = null;
    });
    this.urlbarObserver.observe(win.gURLBar, { attributes: true, attributeFilter: ["zen-newtab"] });
    this.addSpaceMenu();
  }

  wantsChooser(options) {
    const { win } = this;
    if (options?.url) return false;
    if (PrivateBrowsingUtils.isWindowPrivate(win)) return false;
    // Ctrl+T while Zen's new-tab URL bar is open closes it (ZenUrlbarController.mjs:121-130).
    if (win.gURLBar?.hasAttribute("zen-newtab")) return false;
    if (options?.event && win.BrowserUtils.whereToOpenLink(options.event, false, true) === "window") {
      return false;
    }
    // Zen also calls openTab by itself: at startup to focus an empty space
    // (ZenSpaceManager.mjs:1129-1133) and when closing Glance leaves no tab
    // (ZenGlanceManager.mjs:1192-1194). Those must not be held up or cancelled.
    const stack = new Error().stack ?? "";
    if (/ZenSpaceManager|ZenGlanceManager/.test(stack)) return false;
    const zw = win.gZenWorkspaces;
    return !!zw.workspaceEnabled && isDynamic(readDynamic()[zw.activeWorkspace]);
  }

  async chooseThenOpen(open) {
    const { win } = this;
    try {
      const zw = win.gZenWorkspaces;
      const space = zw.activeWorkspace;
      const entry = readDynamic()[space];
      const choices = allowedChoices(entry);
      const id =
        choices.length === 1
          ? choices[0].id
          : await this.chooser.open({
              title: `New tab in ${zw.getActiveWorkspaceFromCache()?.name || "this space"}`,
              options: choices.map(containerOption),
              selectedId: this.preselect(space, entry, choices),
            });
      if (id === null || this.unloaded) return;
      updateSpace(space, (e) => {
        e.last = id;
      });
      // The user switched space while choosing: the tab would land elsewhere.
      if (zw.activeWorkspace !== space) return;
      this.pending = { id: Number(id), space };
      this.openingNow = true;
      try {
        open();
      } finally {
        this.openingNow = false;
      }
      // Zen's URL bar didn't open, so the tab (if any) was created just now.
      if (!win.gURLBar.hasAttribute("zen-newtab")) this.pending = null;
    } catch (e) {
      this.pending = null;
      console.error(LOG, "could not open a tab in the chosen container", e);
    }
  }

  /** The selected tab's container if it's in this space and allowed, else the last
      container chosen in this space, else the first allowed one. */
  preselect(space, entry, choices) {
    const ids = new Set(choices.map((c) => c.id));
    const tab = this.win.gBrowser.selectedTab;
    if (tab?.getAttribute("zen-workspace-id") === space && !tab.hasAttribute("zen-empty-tab")) {
      const id = tab.getAttribute("usercontextid") || NO_CONTAINER;
      if (ids.has(id)) return id;
    }
    if (entry?.last && ids.has(entry.last)) return entry.last;
    return choices[0]?.id;
  }

  /** The chosen container, once, for the tab opened right after choosing: during
      openTab itself, or while Zen's new-tab URL bar is open. Only for tabs that don't
      name a container and aren't external links. */
  takeChosenContainer(userContextId, fromExternal) {
    const { pending, win } = this;
    if (!pending || userContextId != null || fromExternal === true) return null;
    if (!this.openingNow && !win.gURLBar.hasAttribute("zen-newtab")) return null;
    if (win.gZenWorkspaces.activeWorkspace !== pending.space) return null;
    this.pending = null;
    return pending.id;
  }

  // ---- Links from other apps ---------------------------------------------------------

  /**
   * Every link from another app reaches gZenSpaceRoutingManager.openExternalUriInLittleWindow
   * once Zen is ready, both while it runs (handleExternalUri) and when the link
   * started Zen (openExternalUrisAfterStartup); returning true means "taken, open
   * nothing else" (ZenSpaceRoutingManager.sys.mjs:377-474;
   * BrowserContentHandler-sys-mjs.patch, handURIToExistingBrowser hunk). The router is
   * one module shared by all windows, so one window owns the wrapper and hands it
   * on when it unloads. Zen's own method is kept on the router, so a wrapper from
   * a closed window can always be replaced.
   */
  installExternalHook() {
    const { win } = this;
    if (this.ownsExternalHook || PrivateBrowsingUtils.isWindowPrivate(win)) return;
    const router = win.gZenSpaceRoutingManager;
    if (typeof router?.openExternalUriInLittleWindow !== "function") return;
    try {
      const owner = router.openExternalUriInLittleWindow[EXTERNAL_OWNER];
      if (owner && owner !== this && !owner.unloaded && !owner.win.closed) return;
    } catch {
      // The owner's window is gone (dead wrapper): take over.
    }
    const original = router[EXTERNAL_ORIGINAL] ?? router.openExternalUriInLittleWindow;
    router[EXTERNAL_ORIGINAL] = original;
    const layer = this;
    const wrapper = function zcciOpenExternalUri(uri, defaultWindow, principal) {
      try {
        if (!layer.unloaded && wantsSpaceChooser(this, uri, defaultWindow)) {
          layer.queueExternalLink(uri, defaultWindow, principal);
          return true;
        }
      } catch (e) {
        console.error(LOG, "could not take a link from another app", e);
      }
      return original.apply(this, arguments);
    };
    wrapper[EXTERNAL_OWNER] = this;
    router.openExternalUriInLittleWindow = wrapper;
    this.ownsExternalHook = true;
    this.externalQueue = Promise.resolve();
    // Sine's unload callback may not run when a window closes; this always does.
    this.onWindowUnload = () => this.releaseExternalHook();
    win.addEventListener("unload", this.onWindowUnload, { once: true });
  }

  /** Put Zen's method back and let another window running the mod take over. */
  releaseExternalHook() {
    if (!this.ownsExternalHook) return;
    this.ownsExternalHook = false;
    const { win } = this;
    try {
      win.removeEventListener("unload", this.onWindowUnload);
      const router = win.gZenSpaceRoutingManager;
      if (router?.openExternalUriInLittleWindow?.[EXTERNAL_OWNER] === this) {
        router.openExternalUriInLittleWindow = router[EXTERNAL_ORIGINAL];
      }
      const heir = [...Services.wm.getEnumerator("navigator:browser")].find(
        (w) => w !== win && !w.closed && typeof w.__zcci?.installExternalHook === "function" && !w.__zcci.unloaded,
      );
      heir?.__zcci.installExternalHook();
    } catch (e) {
      console.error(LOG, "could not hand over links from other apps", e);
    }
  }

  /** One chooser per link, one link at a time, shown in the window Zen picked. */
  queueExternalLink(uri, defaultWindow, principal) {
    this.externalQueue = this.externalQueue
      .then(() => {
        let target = this;
        try {
          const other = defaultWindow.__zcci;
          if (other !== this && !defaultWindow.closed && !other?.unloaded && other?.openExternalLink) target = other;
        } catch {}
        return target.openExternalLink(uri, principal);
      })
      .catch((e) => console.error(LOG, "could not open a link from another app", e));
  }

  /** Ask for a space, then (in a dynamic space) a container, and open the link there.
      Esc at either step drops the link, as asked for. */
  async openExternalLink(uri, principal) {
    const { win } = this;
    const spec = uri.spec;
    try {
      const zw = win.gZenWorkspaces;
      this.chooser ??= new Chooser(win);
      bringToFront(win);
      const spaces = listSpaces() ?? [];
      // With only one space there's nothing to ask.
      let uuid = spaces.length === 1 ? spaces[0].uuid : zw.activeWorkspace;
      if (spaces.length > 1) {
        uuid = await this.chooser.openWhenFree({
          title: "Open link in which space?",
          detail: spec,
          options: spaces.map(spaceOption),
          selectedId: zw.activeWorkspace,
          sticky: true,
        });
        if (uuid === null || this.unloaded) return;
      }
      const space = zw.getWorkspaceFromId(uuid);
      if (!space) throw new Error(`no space ${uuid}`);

      let userContextId = space.containerTabId ?? 0;
      const entry = readDynamic()[uuid];
      if (isDynamic(entry)) {
        const choices = allowedChoices(entry);
        let id = choices.length === 1 ? choices[0].id : null;
        if (id === null) {
          id = await this.chooser.openWhenFree({
            title: `Open link in ${space.name || "this space"} with which container?`,
            detail: spec,
            options: choices.map(containerOption),
            // No "current tab" for a link from another app: the last choice here.
            selectedId: choices.some((c) => c.id === entry.last) ? entry.last : choices[0].id,
            sticky: true,
          });
          if (id === null || this.unloaded) return;
        }
        updateSpace(uuid, (e) => {
          e.last = id;
        });
        userContextId = Number(id);
      }
      await this.openInSpace(spec, uuid, userContextId, principal);
    } catch (e) {
      // Never lose a link to a bug here: open it the plain way in the current space.
      console.error(LOG, "space chooser failed; opening the link in the current space", e);
      win.openTrustedLinkIn(spec, "tab", { fromExternal: true, triggeringPrincipal: principal });
    }
  }

  /** Open a tab in a space and show it, the way Zen routes a tab to a space
      (ZenSpaceRoutingManager.sys.mjs:555-587). skipRoute: the routing rules have
      already had their say. */
  async openInSpace(spec, uuid, userContextId, principal) {
    const { win } = this;
    const zw = win.gZenWorkspaces;
    const gb = win.gBrowser;
    const tab = gb.addTab(spec, {
      triggeringPrincipal: principal ?? Services.scriptSecurityManager.getSystemPrincipal(),
      userContextId,
      skipRoute: true,
    });
    if (!tab) return;
    if (tab.getAttribute("zen-workspace-id") !== uuid) zw.moveTabToWorkspace(tab, uuid);
    if (zw.activeWorkspace !== uuid) {
      zw.lastSelectedWorkspaceTabs[uuid] = tab;
      await zw.changeWorkspaceWithID(uuid);
    }
    if (gb.selectedTab !== tab) gb.selectedTab = tab;
  }

  /** "Dynamic space" submenu in the space's right-click menu (popups.inc:13-40). */
  addSpaceMenu() {
    const { doc } = this;
    const popup = doc.getElementById("zenWorkspaceMoreActions");
    if (!popup) return;
    this.spaceMenu = doc.createXULElement("menu");
    this.spaceMenu.id = "zcci-space-menu";
    this.spaceMenu.setAttribute("label", "Dynamic space");
    this.spaceMenuPopup = doc.createXULElement("menupopup");
    this.spaceMenu.append(this.spaceMenuPopup);
    const after = doc.getElementById("context_zenWorkspacesOpenInContainerTab");
    if (after) after.after(this.spaceMenu);
    else popup.prepend(this.spaceMenu);

    this.spacePopup = popup;
    this.onSpaceMenuShowing = (event) => {
      try {
        if (event.target === popup) {
          // Same target rule as Zen's own handler (ZenSpaceManager.mjs:1393-1404): a
          // space icon button names its space; anywhere else means the active space.
          const node = popup.anchorNode || popup.triggerNode || event.explicitOriginalTarget;
          const button = node?.closest?.("toolbarbutton");
          this.spaceMenuUuid = button?.getAttribute("zen-workspace-id") || this.win.gZenWorkspaces.activeWorkspace;
          this.spaceMenu.hidden =
            PrivateBrowsingUtils.isWindowPrivate(this.win) ||
            !this.win.gZenWorkspaces.shouldShowContainers ||
            !listContainers().length;
        } else if (event.target === this.spaceMenuPopup) {
          this.fillSpaceMenu();
        }
      } catch (e) {
        console.error(LOG, "could not show the Dynamic space menu", e);
      }
    };
    popup.addEventListener("popupshowing", this.onSpaceMenuShowing);
  }

  fillSpaceMenu() {
    const { doc } = this;
    const uuid = this.spaceMenuUuid;
    const entry = readDynamic()[uuid] ?? newEntry();
    const dynamic = isDynamic(entry);
    const allowed = allowedChoices(entry);
    const allowedIds = new Set(allowed.map((c) => c.id));
    const item = (attrs, onCommand) => {
      const el = doc.createXULElement("menuitem");
      for (const [k, v] of Object.entries(attrs)) {
        if (v !== false && v !== undefined) el.setAttribute(k, v === true ? "true" : v);
      }
      if (onCommand) {
        el.addEventListener("command", () => {
          onCommand();
          this.fillSpaceMenu();
        });
      }
      return el;
    };
    const items = [
      item(
        {
          type: "checkbox",
          label: "Ask which container for each new tab",
          checked: dynamic,
          disabled: !dynamic && allowed.length < 2,
          closemenu: "none",
        },
        () => setDynamic(uuid, !dynamic),
      ),
      doc.createXULElement("menuseparator"),
      item({ label: "Allowed containers", disabled: true }),
    ];
    for (const choice of containerChoices()) {
      const checked = allowedIds.has(choice.id);
      items.push(
        item(
          {
            type: "checkbox",
            label: choice.name,
            checked,
            disabled: dynamic && checked && allowed.length <= 2,
            closemenu: "none",
          },
          () => toggleAllowed(uuid, choice.id),
        ),
      );
    }
    this.spaceMenuPopup.replaceChildren(...items);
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
        if (id) dropContainer(id);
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
      for (const undo of this.unwraps ?? []) undo();
      this.unwraps = null;
      this.releaseExternalHook();
      this.pending = null;
      this.urlbarObserver?.disconnect();
      this.chooser?.destroy();
      this.spacePopup?.removeEventListener("popupshowing", this.onSpaceMenuShowing);
      this.spaceMenu?.remove();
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
    Services.prefs.addObserver(PREF_DYNAMIC, this.prefObserver);
    for (const topic of IDENTITY_TOPICS) Services.obs.addObserver(this.identityObserver, topic);
    // Spaces can change in a browser window meanwhile; refresh when coming back.
    this.onFocus = () => this.render();
    this.win.addEventListener("focus", this.onFocus);
    this.attach();
  }

  /** Our sections go right after the `zcci-anchor` and `zcci-dynamic-anchor`
      separators from preferences.json. */
  attach() {
    const item = this.doc.querySelector(MOD_IDS.map((id) => `.sineItem[mod-id="${id}"]`).join(", "));
    if (!item) return;
    let added = false;
    const anchor = item.querySelector("#zcci-anchor");
    if (anchor) {
      item.querySelector("#zcci-js-hint")?.setAttribute("hidden", "true");
      if (!anchor.nextElementSibling?.classList?.contains("zcci-list")) {
        this.list = html(this.doc, "div", "zcci-list");
        anchor.after(this.list);
        added = true;
      }
    }
    const dynamicAnchor = item.querySelector("#zcci-dynamic-anchor");
    if (dynamicAnchor) {
      item.querySelector("#zcci-dynamic-hint")?.setAttribute("hidden", "true");
      if (!dynamicAnchor.nextElementSibling?.classList?.contains("zcci-dynamic")) {
        this.dynamicList = html(this.doc, "div", "zcci-dynamic");
        dynamicAnchor.after(this.dynamicList);
        added = true;
      }
    }
    if (added) this.render();
  }

  render() {
    try {
      if (this.list?.isConnected) renderList(this.doc, this.list, this.win);
    } catch (e) {
      console.error(LOG, "could not show the container list", e);
    }
    try {
      if (this.dynamicList?.isConnected) renderDynamic(this.doc, this.dynamicList);
    } catch (e) {
      console.error(LOG, "could not show the dynamic spaces", e);
    }
  }

  unload() {
    if (this.unloaded) return;
    this.unloaded = true;
    try {
      this.observer?.disconnect();
      this.win.removeEventListener("focus", this.onFocus);
      Services.prefs.removeObserver(PREF_MAP, this.prefObserver);
      Services.prefs.removeObserver(PREF_DYNAMIC, this.prefObserver);
      for (const topic of IDENTITY_TOPICS) {
        try {
          Services.obs.removeObserver(this.identityObserver, topic);
        } catch {}
      }
      this.doc.querySelectorAll(".zcci-list, .zcci-dynamic").forEach((el) => el.remove());
      this.doc.querySelector("#zcci-js-hint")?.removeAttribute("hidden");
      this.doc.querySelector("#zcci-dynamic-hint")?.removeAttribute("hidden");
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
