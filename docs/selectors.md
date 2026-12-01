# Selectors and APIs, traced to source

Everything the mod relies on from Zen or Firefox, why, and where it comes from. Read from source, then verified at runtime by a full [TESTING.md](../TESTING.md) pass on Zen 1.25b / Windows 11 (v0.1.0, 2026-11-30).

**Sources**
- **Zen**: `zen-browser/desktop` tag `1.25b` (commit `046d15f257de5cd1863173fe2b353692238efbe4`). Zen 1.25b builds on Firefox 161.0 (`surfer.json:6-11`).
- **FF**: `mozilla-firefox/firefox` tag `FIREFOX_161_0_RELEASE`.
- **Sine**: `CosmoCreeper/Sine` `main@fb0bd4ca6af888f10648e126947f7d1f82228433` (v2.3.4; latest stable release v2.3.3).

Line numbers are at those revisions. When Zen updates, re-check the rows marked **fragile** first.

## Tabs

| Selector / thing | Used in | Why | Source |
|---|---|---|---|
| `.tabbrowser-tab[usercontextid="N"]` | generated slot rules | The only per-container hook on a tab. Set only for container tabs; removed (never `"0"`) for others. | FF `browser/components/tabbrowser/content/tab.mjs:991-1005`, `:299-303`; FF `browser/components/tabbrowser/Tabbrowser.sys.mjs:4748-4751`, `:860-863` |
| `.tabbrowser-tab.identity-icon-<name>` | generated remap fallback | Firefox adds `identity-icon-<icon>` and `identity-color-<color>` classes to container tabs. Guarded by `[usercontextid]` because the classes may stay after a tab leaves its container (setTabStyle returns early). | FF `toolkit/components/contextualidentity/ContextualIdentityService.sys.mjs:941-964` |
| `--identity-icon-color` | tint, `fill` | Set by `.identity-color-<c>` on the tab. Zen locks Nova off, so `--identity-color` is not defined. | FF `browser/components/contextualidentity/content/usercontext.css:13-101`; Zen `prefs/firefox/browser.yaml:116-118` |
| `.tabbrowser-tab > .tab-stack > .tab-content` | every placement | Tab markup. Zen adds `.tab-reset-pin-button` first, `.zen-media-notes` in the icon stack, a sublabel, and makes close a `<box>`. | FF `tab.mjs:26-53`; Zen `src/browser/components/tabbrowser/content/tab-mjs.patch:9-26` |
| child combinators everywhere, `:not([zen-glance-tab])` | every rule | Glance appends a whole `.tabbrowser-tab[zen-glance-tab]` inside the parent's `.tab-content`. Descendant selectors would also hit it. **fragile** | Zen `src/zen/glance/ZenGlanceManager.mjs:392-393`, `:368-370`, `:388-390` |
| `.tab-content::before` | before-favicon | A zero-size flex item when the tab has no icon. Neither Firefox nor Zen styles `.tab-content::before/::after`. | `grep` of FF `browser/themes/shared/tabbrowser/tabs.css` and Zen `src/` |
| `.tab-content::after` + `order: -1` on `.tab-reset-pin-button, .tab-icon-stack, .tab-audio-button, .tab-label-container` | after-label | Moves the icon from after the close button to just after the title, keeping DOM order otherwise. Zen sets no `order` on tab content children. **fragile** | Zen `src/zen/tabs/zen-tabs/vertical-tabs.css` (only `order` rules are on toolbars: `:265`, `:929`, `:1115`, `:1128`, `:1223`) |
| `.tab-icon-stack::after` with `grid-area: 1 / 1` | badge, replace-favicon | `.tab-icon-stack` is a XUL `<stack>`, i.e. `display: grid` with every child in `1 / 1`. That rule matches elements only, so the pseudo-element places itself. | FF `toolkit/content/xul.css:472-482` |
| `--toolbarbutton-padding-inner` (as `--zcci-img-me`) | badge/replace alignment | The favicon's inline-end margin in the expanded sidebar is `var(--toolbarbutton-padding-inner)`; `0` when collapsed and on Essentials. The overlay copies it to line up with the favicon. **fragile** | Zen `vertical-tabs.css:730-734` (expanded), `:899-916` (collapsed), `:1284-1327` (Essentials) |
| `--icon-size` | replace-favicon centring | Width/height of the favicon. | FF `tabs.css:454-458` |
| `.tab-icon-image` `clip-path` | replace-favicon | Hides the favicon only when `--zcci-on` is 1. No Firefox or Zen rule sets `clip-path` on it. | grep FF `tabs.css`, Zen `src/` |
| `.tabbrowser-tab[busy]` | replace-favicon | Tab is loading; the replacement is hidden so Firefox's throbber shows. | FF tab `busy` attribute, `.tab-throbber` in `tab.mjs:26-53` |
| `.tabbrowser-tab[pinned]:not([zen-essential])` | show_on_pinned | Pinned tabs. Zen hides `#pinned-tabs-container` and shows pinned tabs as full rows in the space. | Zen `src/zen/spaces/ZenSpace.mjs:76`; `vertical-tabs.css:519-521` |
| `.tabbrowser-tab[zen-essential]` | Essentials always badge, show_on_essentials | `zen-essential="true"`; Essentials render as an icon-only grid. Essentials keep `usercontextid`. | Zen `src/zen/tabs/ZenPinnedTabManager.mjs:538`, `:553`, `:1055-1057`; `vertical-tabs.css:1242-1327` |
| `.tabbrowser-tab[zen-pinned-changed="true"]` | before-favicon falls back to badge | The favicon stack is `position: absolute` over the reset-pin button. **fragile** | Zen `ZenPinnedTabManager.mjs:1013`; `vertical-tabs.css:674-685` |
| `:root[zen-sidebar-expanded="true"]` / `:root:not(...)` | labelled vs labelless context | Set on `:root` and `#navigator-toolbox` when the sidebar is expanded; always set with horizontal tabs; absent in the collapsed sidebar and the little window. Labels are hidden when collapsed. | Zen `src/zen/common/modules/ZenVerticalTabsManager.mjs:397-398`, `:441-447`; `vertical-tabs.css:895-897` |
| `.tab-stack > .tab-background > .tab-context-line` | hide_container_line | Firefox's container line, coloured with `--identity-icon-color`; Zen makes it a 3px start-edge bar. No opacity rule on it in either. | FF `tabs.css:1193-1207`; Zen `vertical-tabs.css:390-398`, `src/zen/tabs/zen-tabs.css:14-18` |
| split view `tab-group[split-view-group]`, `[split-view="true"]` | (not targeted) | Split tabs are ordinary tabs in a narrow flex row; the default rules apply. | Zen `src/zen/split-view/ZenViewSplitter.mjs:1713-1714`, `zen-split-group.inc.css:34-103` |
| compact mode `:root[zen-compact-mode="true"]` | (not targeted) | Auto-hide only; independent of collapsed vs expanded. | Zen `src/zen/compact-mode/ZenCompactMode.mjs:379-380` |

## Built-in icon remaps

| Selector / thing | Used in | Why | Source |
|---|---|---|---|
| `.identity-icon-<name> { --identity-icon }` | generated remap-ui | Firefox sets `--identity-icon: url("resource://usercontext-content/<name>.svg")` per class. Overridden with `!important` because usercontext.css is author-origin and this mod is user-origin. | FF `usercontext.css:103-153` |
| Built-in names | `scripts/config.mjs` | fingerprint, briefcase, dollar, cart, vacation, gift, food, fruit, pet, tree, chill, circle, fence | FF `ContextualIdentityService.sys.mjs:99-113` |
| Consumers of `--identity-icon` | reached by remaps | URL bar `#userContext-indicator`, all-tabs `.subviewbutton[usercontextid]`, menus `.menuitem-iconic[data-usercontextid]` (via `--menuitem-icon`), tab hover preview, container editor swatches | FF `usercontext.css:198-229`; `toolkit/themes/shared/menu.css:396-400`; `browser/themes/shared/tabbrowser/tab-hover-preview.css:75-89`; `Tabbrowser.sys.mjs:890-944` |
| Not reached | known limits | URL-bar switch-to-tab results (`<img src>` + inline `--user-context-icon`), about:preferences list (`<img>` in `moz-box-item` shadow DOM, CSP without `file:`), container dialog (CSP `img-src resource: chrome:`), Zen little-window pill (`<image src>`), Zen settings window list | FF `browser/components/urlbar/UrlbarView.mjs:3916-3921`, `:4000-4001`; `browser/components/preferences/config/containers.mjs:139-154`; `toolkit/content/widgets/lit-utils.mjs:660-665`; `browser/components/preferences/preferences.xhtml:15`; `browser/components/preferences/dialogs/containers.xhtml:7-8`; Zen `src/zen/common/modules/ZenLittleWindowChrome.mjs:770-843`, `src/zen/settings/sections/ZenSettingsContainers.mjs:136-171` |

## Preferences and CSS plumbing

| Thing | Why | Source |
|---|---|---|
| `@media -moz-pref("p")` | True for a bool `true`, non-zero int, or **non-empty string**; false when the pref doesn't exist. Used to switch slots on only when filled. | FF `layout/style/GeckoBindings.cpp:1597-1619`, `:1654-1668` |
| `@media -moz-pref("p", "v")` / `-moz-pref("p", false)` | Exact typed match. A missing pref matches nothing, so `-moz-pref("p", false)` means "explicitly off". | FF `GeckoBindings.cpp:1669`; `servo/components/style/queries/condition.rs:592-602`, `:625-631` |
| `-moz-pref()` only in non-author sheets | Zen's mods sheet, Sine's chrome sheet and `userChrome.css` are user-origin. Re-evaluated on pref change. | FF `condition.rs:622-624`; `servo/components/style/parser.rs:304-306`; `GeckoBindings.cpp:1641-1651`; Zen `src/zen/mods/ZenStyleSheetCache.cpp:50`; Sine `src/services/stylesheets.sys.mjs:177` |
| String pref → `--mod-zcci-id_1` on `:root` | Dots become hyphens, underscores kept, value inserted raw. Zen: inline style, removed when `""`. Sine: a `:root {}` rule, only for prefs that exist. Only in browser windows (Zen). | Zen `src/zen/mods/ZenMods.mjs:10`, `:196`, `:242-249`, `src/zen/common/modules/ZenCommonUtils.mjs:31-33`; Sine `stylesheets.sys.mjs:147-160`, `:150` |
| Defaults are lazy in Sine | Defaults are written only when the settings page builds the pref, so CSS defaults must hold when a pref is missing. Strings without `defaultValue` become `""`. Since v2.3 only `defaultValue` (not `default`) is read. | Sine `src/core/preferences.sys.mjs:223-225`, `:253-258`; `manager.sys.mjs:906`; commits `c54dede`, `5e1474f` |
| Relative `url()` in a variable | Resolves against the stylesheet that uses the `var()`, not where it was set, so only absolute URLs are documented. | FF `servo/components/style/properties/mod.rs:1668-1701`; CSS Variables 1 §2.1 |
| `file:` images in browser.xhtml | Allowed: the document CSP has no `img-src`, and userChrome/mod sheets carry the system principal. | FF `browser/base/content/browser.xhtml:25`; `layout/style/GlobalStyleSheetCache.cpp:559-560`; `dom/security/nsCSPService.cpp:115-122` |
| SVG `context-fill` | Honoured only for `chrome:`, `resource:`, favicon URLs (pref `svg.context-properties.content.enabled` defaults to false), hence the mask-based silhouette tint. | FF `layout/svg/SVGContextPaint.cpp:26-90`; `image/VectorImage.cpp:1212-1239`; `modules/libpref/init/StaticPrefList.yaml:20011-20014` |
| `mask` + `background-color` | Tints any image's alpha; loads with CORS, which the system principal passes. | FF `servo/components/style/properties/longhands.toml:2375-2385`; `netwerk/protocol/http/nsCORSListenerProxy.cpp:1166-1171` |

## Mod packaging

| Thing | Why | Source |
|---|---|---|
| Sine install string `user/repo` | Fetches `theme.json` from `main`, then the repo zip. `user/repo/tree/<branch>` installs a branch. | Sine `src/core/manager.sys.mjs:696-701`, `:728-769`, `:843` |
| `style.chrome`, `preferences` set explicitly | Sine guesses by filename otherwise. | Sine `manager.sys.mjs:781-814`, `:865-905` |
| `updatedAt` | Sine updates only when it gets newer; `version` is display-only. | Sine `manager.sys.mjs:580-583` |
| `readme`, `image` absolute URLs | Used as-is by Sine's marketplace view. | Sine `src/services/marketplace.sys.mjs:60`, `:117-120` |
| `separator`, `conditions` | Sine-only preference features. Zen's native Mods skip unknown types; the Zen store validator would reject them. | Sine `preferences.sys.mjs:18-25`, `:27-70`; Zen `src/browser/components/preferences/zen-settings.js:699-703` |
| Zen native Mods | Store-only install, CSS-only. | Zen `src/zen/mods/ZenMods.mjs:321-324`, `:636-659` |

## JS layer (`js/zcci.uc.mjs`, v0.2.0)

Read from source, then verified by [TESTING.md](../TESTING.md) section 10 on Zen 1.25b / Windows 11 (v0.2.0, 2026-11-30). Revisions as above; Firefox commit `9c70d5d4` = `FIREFOX_161_0_RELEASE`.

### Sine runtime

| Thing | Why | Source |
|---|---|---|
| `scripts` in theme.json, `*.uc.mjs`, `include` | Per-window ES module, imported in the window global with a `?v=` cache-buster; `include` is matched against `location.href` (`*` → `.*?`). | Sine `src/core/utils.sys.mjs:295-355`, `src/services/module_loader.mjs:11-17, 32-62` |
| JS only for store installs or `sine.allow-unsafe-js` | Repo installs run CSS only until the user enables JS. | Sine `utils.sys.mjs:232-234, 343`; `src/core/settings.json:26-30` |
| `window.addUnloadListener(cb)` called from the `.uc.mjs` itself | Keyed by the caller's file name; fires on window close, mod disable/uninstall, and every JS rebuild (any mod toggled, installed or updated). Hence one bundled file and idempotent init. | Sine `src/core/manager.sys.mjs:35-41, 50-75, 83-96, 104-140, 285-315` |
| `supportsUnload: true` | Only suppresses Sine's restart toasts. | Sine `manager.sys.mjs:520-524, 963-971` |
| `delayedStartupPromise` | A new window can run the module before delayed startup finishes. | FF `browser/base/content/browser-init.js:5-8, 423-424, 747-749` |
| `node.documentGlobal` (not `ownerGlobal`) | `ownerGlobal` no longer exists in Firefox 161. | FF `dom/webidl/Node.webidl:115-117` |

### Data and files

| Thing | Why | Source |
|---|---|---|
| `ContextualIdentityService` via `moz-src:///toolkit/components/contextualidentity/ContextualIdentityService.sys.mjs` | `getPublicIdentities`, `getUserContextLabel` (defaults have no stored name), `getContainerIconURL`, `getContainerColorCode`. | FF `toolkit/components/contextualidentity/moz.build:14-16`; `ContextualIdentityService.sys.mjs:827-833, 873-888, 906-921` |
| `contextual-identity-created/-updated/-deleted` | Live container changes; subject `{wrappedJSObject: {userContextId, …}}`. IDs never reused, so a deleted container's picked icon is removed. | FF `ContextualIdentityService.sys.mjs:397, 424-427, 506-509, 552-578, 702-711` |
| `nsIFilePicker.init(browsingContext, title, modeOpen)`, `appendFilter`, `open(cb)`, `fp.file.path` | File picker, in browser windows and in about:preferences. | FF `widget/nsIFilePicker.idl:65-77, 99-107, 169, 213-214`; `browser/components/preferences/main.js:1906-1932` |
| `IOUtils.makeDirectory/copy/remove`, `PathUtils.profileDir/join/toFileURI` | Copy into `<profile>/chrome/zen-container-custom-icon/`, outside `sine-mods/<id>/` so updates don't wipe it. | FF `dom/chrome-webidl/IOUtils.webidl:136, 146, 173`; `PathUtils.webidl:42-43, 98-99, 116-117`; Sine `manager.sys.mjs:312`, `utils.sys.mjs:53-55` |
| `mod.zcci.map` pref | JSON `{id: {ext, v}}`; small, far below the 4 KB warning. Not in preferences.json, or Sine would show it as a text box. | FF `modules/libpref/Preferences.cpp:170-172, 3178-3195`; Sine `src/core/preferences.sys.mjs` `applyString` |
| `resource://zcci/` via `nsIResProtocolHandler.setSubstitution` | Serves the icon folder; propagates to content processes, not web-exposed (no `ALLOW_CONTENT_ACCESS`), in-memory (set every session). `?v=` is ignored for the file but busts the image cache. resource: images pass the about:preferences CSP. | FF `netwerk/protocol/res/nsISubstitutingProtocolHandler.idl:25-46`; `SubstitutingProtocolHandler.cpp:384-411, 563-602, 680-745`; `netwerk/base/nsURLHelper.cpp:170-180`; `image/ImageCacheKey.cpp:49-86`; `dom/security/nsCSPService.cpp:80-120` |

### Styling and UI

| Thing | Why | Source |
|---|---|---|
| `windowUtils.loadSheetUsingURIString(data:…, USER_SHEET)` / `removeSheetUsingURIString` | Per-document user-origin sheet; same URI twice throws; removal needs the identical string; `encodeURIComponent` because `#` would truncate a data: URI. | FF `dom/interfaces/base/nsIDOMWindowUtils.idl:1761-1799`; `dom/base/Document.cpp:8376-8453`; `layout/style/nsStyleSheetService.cpp:88-107` |
| `:root .tabbrowser-tab[usercontextid="N"] { --zcci-icon; --zcci-has }` | Specificity 0,3,0 beats chrome.css slot rules (0,2,0) regardless of sheet order (Sine reloads its sheet after ours). | Sine `src/services/stylesheets.sys.mjs:169-183, 203-213` |
| `:root [data-usercontextid="N"] { --identity-icon … !important }` | Container menu items and the all-tabs container list. `!important` to beat author-origin usercontext.css; 0,2,0 beats chrome.css remaps (0,1,0 `!important`). | FF `browser/base/content/utilityOverlay.js:244-290` (`:267`); `browser/base/content/browser-allTabsMenu.js:165-184`; `usercontext.css:198-229` |
| `#userContext-indicator[zcci-usercontextid="N"]` | The URL bar badge carries no ID and is updated by a private method; the script mirrors the selected browser's `usercontextid` on `TabSelect` (dispatched before the badge update). Hidden by default in Zen (`zen.urlbar.show-contextual-id`). | FF `browser/components/tabbrowser/Tabbrowser.sys.mjs:890-944, 2165-2174, 2206`; Zen `prefs/zen/zen-urlbar.yaml:11-12` |
| `#tabContextMenu`, `popupshowing`, `TabContextMenu.contextTab` | Items appended at the end: Firefox 161 arranges the menu by declared sections and leaves trailing items alone. | FF `browser/base/content/main-popupset.inc.xhtml:5-8`, `main-popupset.js:725-731`; `browser/components/tabbrowser/content/tab-context-menu.js:128-136, 382-418, 525-538`; `browser/modules/MenuSectionLayout.sys.mjs:20-23, 168-189` |
| `CustomizableUI.createWidget({type: "button"})` / `destroyWidget`, `getWidget(id).forWindow(win).anchor` | One global button; created once, handed to another window if its creator closes; not placed by default. `destroyWidget` keeps the user's placement. | FF `browser/components/customizableui/CustomizableUI.sys.mjs:4114-4240, 4521-4600, 6285-6396`; Zen `src/zen/common/sys/ZenCustomizableUI.sys.mjs:29-49` |
| `<panel type="arrow">` in `#mainPopupSet`, `openPopup(anchor, "after_start")` | The container list panel, same pattern as Zen's own panels. | Zen `src/zen/common/emojis/ZenEmojiPicker.mjs:297` |
| `.sineItem[mod-id="zen-better-containers"], .sineItem[mod-id="zen-container-custom-icon"]` then `#zcci-anchor` | Sine renders a mod's prefs only in about:preferences (`#zenMarketplace`), wipes and rebuilds `#sineModsList`, and appends prefs asynchronously with no event, so a MutationObserver re-attaches the section after the `zcci-anchor` separator. | Sine `src/core/settings.mjs:84-90, 351-381`, `manager.sys.mjs:326-330, 418-478`, `preferences.sys.mjs:146-154, 211-217`; Zen `src/zen/settings/ZenSettingsWindow.mjs:403, 415-419` |

### Dynamic spaces (v0.3.0)

Read from source; runtime check is [TESTING.md](../TESTING.md) section 11. Every row here is **fragile**: these are Zen internals, not public APIs.

| Thing | Why | Source |
|---|---|---|
| `BrowserCommands.openTab({event, url})`, wrapped | The single function behind Ctrl+T and the "+ New Tab" button (`cmd_newNavigatorTab`), double-click on the tab strip and Zen's middle-click on `#zen-tabs-wrapper`. Callers look it up on the object, so a wrapper reaches all of them. Calls with a `url`, or whose event means "window", are passed through. | FF `browser/base/content/browser-sets.js:41-42`, `browser-commands.js:228-283`, `browser/components/tabbrowser/content/tabs.mjs:445-464, 566`; Zen `src/zen/spaces/ZenSpace.mjs:90-93`, `src/browser/base/content/navigator-toolbox-js.patch` (`zen-tabs-wrapper` hunk) |
| Calls from `ZenSpaceManager` / `ZenGlanceManager` skipped (stack check) | Zen calls `openTab()` itself at startup to focus an empty space and when closing Glance leaves no tab; holding or cancelling those would break Zen. | Zen `src/zen/spaces/ZenSpaceManager.mjs:1129-1133`, `src/zen/glance/ZenGlanceManager.mjs:1192-1194` |
| `gZenUIManager.handleNewTab` → floating URL bar, `gURLBar[zen-newtab]` | Inside `openTab`, Zen opens its URL bar instead of a tab (`zen.urlbar.replace-newtab`, default true) and marks the URL bar with `zen-newtab` until it closes; Ctrl+T while it's open closes it, so the chooser stays out of the way then. The URL is loaded with `where = "tab"`. | Zen `src/browser/base/content/browser-commands-js.patch:28`, `src/zen/urlbar/ZenUrlbarController.mjs:85-160, 208-220`, `src/browser/components/urlbar/content/UrlbarChildController-mjs.patch` (`zen-newtab` hunk), `prefs/zen/zen-urlbar.yaml:5-6` |
| `openLinkIn(… "tab")` → `gBrowser.addTab` with no `userContextId` | Both the URL bar load and the plain new tab reach `addTab` synchronously without naming a container. | FF `browser/components/tabbrowser/URILoadingHelper.sys.mjs:495-520, 620-646` |
| `gZenWorkspaces.getContextIdIfNeeded(userContextId, fromExternal, principal)`, wrapped | Zen's patched `addTab` asks it for the container; it returns `[id, isSpaceDefault, spaceToMoveTo]`. The wrapper hands out the chosen container once, only for a tab that names none, isn't external, and opens during `openTab` or while `zen-newtab` is set, in the same space. Returning no space keeps the tab in place even with `force-container-workspace`. A matching Space Routing rule is applied before this call and wins. | Zen `src/browser/components/tabbrowser/Tabbrowser-sys-mjs.patch:359-382`, `src/zen/spaces/ZenSpaceManager.mjs:3381-3424` |
| `gZenWorkspaces.activeWorkspace`, `getWorkspaces()`, `getWorkspaceFromId()`, `getActiveWorkspaceFromCache()`, `shouldShowContainers`, `workspaceEnabled` | Space uuid, name and icon; whether containers are shown. `getWorkspaces()` returns the cached objects, shared by all windows. | Zen `src/zen/spaces/ZenSpaceManager.mjs:736-738, 790-805, 824-832, 1549-1554` |
| `space.containerTabId = 0; gZenWorkspaces.saveWorkspace(space)` | Sets a space's own container to "Default" (none), exactly as Zen's space menu does, and syncs it to every window. | Zen `src/zen/spaces/ZenSpaceManager.mjs:3252-3265, 1472-1480, 1556-1565` |
| `#zenWorkspaceMoreActions`, after `#context_zenWorkspacesOpenInContainerTab` | The space's right-click menu. Its space is the `toolbarbutton[zen-workspace-id]` it was opened on, else the active space (Zen's own rule; its record of that is private). `closemenu="none"` keeps the submenu open while ticking. | Zen `src/browser/base/content/zen-panels/popups.inc:13-40`, `src/zen/spaces/ZenSpaceManager.mjs:1376-1404` |
| Chooser rows: `identity-color-<c>`, `identity-icon-<i>`, `data-usercontextid` | The same hooks as Firefox's container menus, so `--identity-icon`, `--identity-icon-color`, `--identity-tab-color` and this mod's picked icons and remaps apply. | FF `usercontext.css:13-153`; this file's `[data-usercontextid]` row above |
| `panel.openPopupAtScreen(x, y)` with `mozInnerScreenX/Y` | Opens the chooser centred over the window. Escape and outside clicks close a panel by themselves (`popuphidden` = cancel). | FF `dom/webidl/XULPopupElement.webidl` (`openPopupAtScreen`) |
| `mod.zcci.dynamic` pref | JSON `{uuid: {on, allowed, last}}`, read on every new tab, so all windows agree with no sync code. | as `mod.zcci.map` |
| `PrivateBrowsingUtils.isWindowPrivate` | No chooser or menu in private windows (no containers there); spaces are saved from a non-private window, since `saveWorkspace` does nothing in a private one. | FF `toolkit/modules/PrivateBrowsingUtils.sys.mjs`; Zen `ZenSpaceManager.mjs:786-788, 1475-1477` |

### Links from other apps (v0.4.0)

Read from source; runtime check is [TESTING.md](../TESTING.md) section 12. **fragile**: Zen internals.

| Thing | Why | Source |
|---|---|---|
| `gZenSpaceRoutingManager.openExternalUriInLittleWindow(uri, defaultWindow, principal)`, wrapped | Every link from another app reaches it once Zen is ready: from `handleExternalUri` while Zen runs, and from `openExternalUrisAfterStartup` when the link started Zen (which waits for the window's delayed startup and `gZenStartup.promiseInitialized`). Returning true means "taken", so Zen opens nothing else. Called through the shared object, so one wrapper covers all windows. | Zen `src/zen/space-routing/ZenSpaceRoutingManager.sys.mjs:377-474, 888`; `src/browser/components/BrowserContentHandler-sys-mjs.patch` (`handURIToExistingBrowser` and `nsDefaultCommandLineHandler` hunks) |
| `getAllRoutes()`, `isRouteMatching(uri, route)` | `routeUri` returns the first matching rule's target and only falls back to the default external route (`defaultRouteExternal`, default `"little-window"`) when none matches. The wrapper steps aside when any rule matches, so it replaces only that fallback. | Zen `ZenSpaceRoutingManager.sys.mjs:601-620, 629-676, 722-733, 784-786` |
| `window.gZenSpaceRoutingManager` | The same singleton in every window (an exported module instance). A wrapper is a function of the window that made it, so one window owns it, Zen's original is kept on the router (`__zcciOriginalOpenExternal`), and the owner restores it on unload (Sine's callback and the window's own `unload` event) and hands it to another window. | Zen `ZenSpaceRoutingManager.sys.mjs:888`; `Tabbrowser-sys-mjs.patch:368` (`documentGlobal.gZenSpaceRoutingManager`) |
| `gBrowser.addTab(url, {triggeringPrincipal, userContextId, skipRoute: true})`, `gZenWorkspaces.moveTabToWorkspace`, `lastSelectedWorkspaceTabs`, `changeWorkspaceWithID` | Opens the link in the chosen space and container and shows it, the way Zen routes a tab to a space. `skipRoute` stops routing from moving it again; no `fromExternal`, which would force the active space's container. | Zen `Tabbrowser-sys-mjs.patch:359-417`, `ZenSpaceRoutingManager.sys.mjs:531-587`, `ZenSpaceManager.mjs:49, 1855-1905, 1953-1956`, `:3395-3424` |
| `<panel noautohide="true">` | The space chooser (and the container chooser after it) stays open on outside clicks and focus changes; Esc is handled by the chooser, since a noautohide panel doesn't close on it by itself. | FF `dom/webidl/XULPopupElement.webidl`; `layout/xul/nsXULPopupManager.cpp` (noautohide) |
| `win.restore()`, `win.focus()` | Brings the Zen window forward before asking. | FF `dom/chrome-webidl/ChromeWindow` (`windowState`, `restore`) |
