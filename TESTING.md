# Manual test checklist

Every selector comes from reading Zen and Firefox source ([docs/selectors.md](docs/selectors.md)); this checklist is the runtime check. Run it on Windows before merging a release, and again after each Zen update.

Last full pass: v0.2.0 (sections 1–10) on Zen 1.25b, Windows 11, 2026-11-30.

📸 lines are optional screenshots for the README.

## Setup (once)

1. Install the branch under test with Sine: `mrsafalpiya/zen-better-containers/tree/<branch>` (for v0.1.0: `tree/milestone-1`).
2. Make a folder **with a space in its name**, e.g. `C:\Users\<you>\Pictures\Zen Icons\`, and put in it:
   - `work.png`: a PNG with a transparent background;
   - `bank.svg`: a multi-coloured SVG;
   - `shop.webp` or `shop.ico`.
3. Create (or reuse) three containers, A, B and C, each with a **different built-in icon**. Find their IDs ([README → Find a container's ID](README.md#1-find-a-containers-id)).
4. Open the Browser Toolbox once (`Ctrl+Alt+Shift+I`) and accept the prompt, so it's ready when something fails.

Record each result as ✅ / ❌ plus a note. For ❌, see [If something doesn't render](#if-something-doesnt-render).

## 1. Slots and image formats

| # | Steps | Expected |
|---|---|---|
| 1.1 | Slot for A = `url("file:///C:/Users/<you>/Pictures/Zen%20Icons/work.png")`. Open a tab in A. | PNG shows before the favicon, 16px, vertically centred. No change to non-container tabs. |
| 1.2 | Same as 1.1 but with a raw space: `url("file:///C:/Users/<you>/Pictures/Zen Icons/work.png")` | Same as 1.1. If not, note it: the README says to use `%20`. |
| 1.3 | Slot for B = the `bank.svg` path. | SVG shows in its own colours. |
| 1.4 | Slot for C = the `.webp`/`.ico` path. | Shows. |
| 1.5 | Slot for C = `url("resource://usercontext-content/pet.svg")` | Firefox's pet icon, filled with C's colour. |
| 1.6 | Clear A's slot. | Icon disappears with **no gap**; the favicon sits exactly where it does on a normal tab. |
| 1.7 | Container D with **no** slot and no remap. | Looks exactly like it does with the mod disabled. |
| 1.8 | Slot with a typo in the path. | An empty 16px gap (expected: the slot is on, the image failed). No console spam beyond a load error. |

## 2. Placements (repeat with the sidebar **expanded**)

| # | Placement | Expected |
|---|---|---|
| 2.1 | Before the favicon (default) | Icon, small gap, favicon, title. |
| 2.2 | Replace the favicon | Icon where the favicon was, same position, centred. While a page loads, the throbber shows instead. |
| 2.3 | Badge | 10px icon over the favicon's bottom-right corner, hanging slightly outside it. |
| 2.4 | After the title | Title, small gap, icon, then the close button on hover. Long titles still fade before the icon. |
| 2.5 | Each placement × sizes 12 / 14 / 16 / 20 | Size changes live (no restart). Tab height doesn't change at 20px. |
| 2.6 | Switch placements back and forth | Changes live; nothing left over from the previous placement. |

📸 Screenshots: `assets/preview.png` (600×400, several container tabs, default placement), `assets/placement-before.png`, `assets/placement-replace.png`, `assets/placement-badge.png`, `assets/placement-after.png`.

## 3. Kinds of tab

| # | Steps | Expected |
|---|---|---|
| 3.1 | Pin a container tab. | Icon shows in the pinned row, using the current placement. |
| 3.2 | Navigate the pinned tab elsewhere so Zen shows the reset-pin button. | Default placement: icon becomes a badge on the favicon; the reset-pin button still works. |
| 3.3 | Untick **Show on pinned tabs**. | Pinned container tabs lose the icon; normal tabs keep it. |
| 3.4 | Make a container tab an Essential. | 10px badge on the Essential tile's favicon, whatever the placement. |
| 3.5 | Untick **Show on Essentials**. | Badge disappears from Essentials only. |
| 3.6 | Put two container tabs (different containers) in split view. | Both show their icons; nothing overflows the narrow tabs. |
| 3.7 | Open a Glance from a container tab. | Parent tab keeps exactly one icon; the small Glance chip shows none. |

📸 `assets/essentials-badge.png`

## 4. Sidebar states

| # | Steps | Expected |
|---|---|---|
| 4.1 | Collapse the sidebar (icon-only). | Every container tab shows a badge on its favicon, centred tiles unchanged. |
| 4.2 | Collapsed + **In the collapsed sidebar: Hide** | No icons while collapsed; they come back on expanding. |
| 4.3 | Compact mode, sidebar expanded, hover to reveal. | Same as expanded. |
| 4.4 | Horizontal tabs (`zen.tabs.vertical` = false). | Same as expanded, in the horizontal strip. |

📸 `assets/collapsed-badge.png`

## 5. Tint and the container line

| # | Steps | Expected |
|---|---|---|
| 5.1 | Tick **Fill with the container colour**, using the PNG and the SVG. | Both become single-colour silhouettes in their container's colour; transparent areas stay transparent. |
| 5.2 | Untick it. | Original colours return live. |
| 5.3 | Tick **Hide the container colour line**. | The line disappears only on tabs that show a custom icon; container D (no icon) keeps its line. |
| 5.4 | With 5.3 on, collapse the sidebar with **Hide** collapsed mode. | Lines come back on those tabs (no icon shown, so the line stays). |

📸 `assets/tint.png`

## 6. Icon remaps

| # | Steps | Expected |
|---|---|---|
| 6.1 | Tick **Show icon remap settings**. | 13 remap fields appear; unticking hides them. |
| 6.2 | Remap B's built-in icon to `work.png`, leaving B's slot set. | B's tabs keep the **slot** image. The tab context menu → Open in New Container Tab shows `work.png` for B. |
| 6.3 | Clear B's slot. | B's tabs now use the remap image. |
| 6.4 | Long-press the new-tab button / File → New Container Tab. | Remapped icon in those menus too. |
| 6.5 | Set `zen.urlbar.show-contextual-id` to true and select a B tab. | URL bar container badge shows the remapped icon. |
| 6.6 | Hover a B tab for the tab preview. | Remapped icon in the preview (if your preview shows container icons). |
| 6.7 | Clear the remap. | Built-in icon returns everywhere. |

📸 `assets/remap-menu.png`

## 7. Containers changing

| # | Steps | Expected |
|---|---|---|
| 7.1 | Delete container C while a slot for C's ID is set. | No errors; the slot just matches nothing. |
| 7.2 | Create a new container. | Gets the next ID; no icon until you fill that slot. |
| 7.3 | Change container A's colour with tint on. | Silhouette colour follows. |

## 8. Windows, restart, RTL, disable

| # | Steps | Expected |
|---|---|---|
| 8.1 | Open a second window. | Icons show there too. |
| 8.2 | Restart Zen. | All icons and options persist. |
| 8.3 | Set `intl.l10n.pseudo` to `bidi` and restart (RTL layout). | Before-favicon icon sits on the favicon's right; badge on the bottom-left corner; after-title icon on the title's left. Undo afterwards. |
| 8.4 | Disable the mod in Sine. | Tabs, menus and URL bar look exactly like stock Zen. No leftover gaps. |
| 8.5 | Re-enable. | Everything returns without a restart. |

## 9. Other mods

| # | Steps | Expected |
|---|---|---|
| 9.1 | With Nebula (or your usual mods) installed, repeat 2.1–2.4 and 4.1. | Icons still show; no broken tab layout. Note conflicts. |

## 10. Pick icons by name (JS layer, v0.2.0)

Setup: in Sine's settings, turn on **Enable installing JS from unofficial sources**, then restart Zen. Keep the Browser Console (`Ctrl+Shift+J`) open and filter for `zen-better-containers`: there should be no errors throughout.

| # | Steps | Expected |
|---|---|---|
| 10.1 | Before enabling JS: open the mod's settings. | A **Container icons** heading with the hint about enabling JS. Slots work as in 0.1.0. |
| 10.2 | After enabling JS + restart: open the mod's settings. | The hint is gone; under **Container icons** every container is listed by name with its current icon, **Choose image…** and **Reset**. |
| 10.3 | Right-click a container tab. | Last items: a separator and **Icon for “<name>”** with **Choose image…**, **Reset to default** (disabled), **All container icons…**. Not shown on non-container tabs. The rest of the menu is unchanged. |
| 10.4 | **Choose image…** → pick `work.png` from `Zen Icons`. | Tab icon changes at once, in the current placement. `<profile>/chrome/zen-container-custom-icon/<ID>.png` exists. |
| 10.5 | Pick an SVG, then a WebP, then an ICO for the same container. | Each replaces the previous immediately (no stale image); only one `<ID>.*` file remains. |
| 10.6 | Container A has an ID slot set; pick an icon for A. | The picked icon wins. **Reset to default** brings the slot image back; the settings list says "(using ID slot)". |
| 10.7 | Container with ID above 30 (create several and delete some, or check `containers.json`). | Picking works. |
| 10.8 | Move or delete the original `work.png`, restart. | Icon still shows (the copy is used). |
| 10.9 | Open **Open in New Container Tab** (tab context menu, File menu, new-tab button long-press). | Picked icons show in those menus. |
| 10.10 | `zen.urlbar.show-contextual-id` = true; switch between tabs of different containers, including two containers with the same built-in icon and colour. | URL bar badge always shows the selected tab's picked icon. |
| 10.11 | Customize Toolbar → drag **Container icons** in. Click it. | A panel lists all containers; Choose/Reset work from it. |
| 10.12 | Open a second window; pick an icon in window 1. | Window 2 updates without reload. The toolbar button works in both. |
| 10.13 | Close the window that was opened first, then click the toolbar button in the remaining one. | Still works. |
| 10.14 | Create a container while the panel and the settings page are open; rename it. | Both lists update. |
| 10.15 | Delete a container that has a picked icon. | Its file is removed from the icon folder; no errors. |
| 10.16 | Toggle another Sine mod on and off (forces Sine to reload scripts). | Still exactly one "Icon for …" menu entry, one panel, icons intact. |
| 10.17 | Disable this mod in Sine. | Menu entries, panel, toolbar button and picked icons disappear; tabs look stock. Re-enable: everything returns (the toolbar button in its old place). |
| 10.18 | Restart. | Picked icons persist. |
| 10.19 | Set `mod.zcci.map` to `not json` in about:config, restart. | One console error; no picked icons; slots and remaps still work. Reset the pref afterwards. |

📸 `assets/picker-settings.png`, `assets/picker-context-menu.png` (optional)

## 11. Dynamic spaces (JS layer, v0.3.0)

Setup: JS allowed as in section 10. Containers A, B and C exist. Two spaces: **Dyn**, and **Plain** with container A as its Zen container. Browser Console open and filtered for `zen-better-containers`: no errors throughout.

| # | Steps | Expected |
|---|---|---|
| 11.1 | Right-click **Dyn**'s icon in the space switcher → **Dynamic space**. | Submenu: **Ask which container for each new tab** (unticked), an **Allowed containers** caption, then **No container**, A, B, C, with A, B and C ticked. Ticking an item keeps the menu open. |
| 11.2 | Give **Dyn** a Zen container (Zen's container item in the same menu), then tick **Ask which container…**. | Ticked. Zen's own container for **Dyn** is now "Default". |
| 11.3 | In **Dyn**, press Ctrl+T. | A chooser in the middle of the window: "New tab in Dyn", a focused filter box, rows A, B, C, each with a colour dot, its icon (the custom icon if picked) and key hints 1–3. |
| 11.4 | Type a few letters of B's name. | The list narrows; prefix matches above substring matches; key hints gone; top match highlighted. |
| 11.5 | Enter, then type `example.com` in Zen's URL bar and press Enter. | example.com opens in a new tab in container B, in **Dyn**. |
| 11.6 | Select that B tab, press Ctrl+T, then Enter, then Esc in the URL bar. | B was highlighted. After Esc, no tab opened. |
| 11.7 | Select a tab of A in **Dyn**, click **+ New Tab**, press 3, submit a URL. | A was highlighted; 3 picked C; the URL opens in C. |
| 11.8 | Ctrl+T, then Esc in the chooser. Ctrl+T, then click outside it. | Both times the chooser closes, with no tab and no URL bar. |
| 11.9 | Double-click empty space in the tab list; middle-click it. | The chooser appears both times. |
| 11.10 | Restart Zen. With **Dyn** active and no tab of an allowed container selected, Ctrl+T. | The container chosen last before the restart is highlighted. |
| 11.11 | In **Plain**, Ctrl+T. | No chooser; the new tab is in A, as before. |
| 11.12 | In **Dyn**: Ctrl+click a link on a page; right-click a link → Open Link in New Tab; long-press **+ New Tab** → pick a container; Ctrl+N. | No chooser for any of them. Links keep the page's container; the menu opens the picked container; the window opens normally. |
| 11.13 | Open a private window, Ctrl+T, right-click the space. | No chooser; no **Dynamic space** item. |
| 11.14 | Set `zen.urlbar.replace-newtab` = false. In **Dyn**, Ctrl+T, choose B. | A blank tab opens straight away in B. Reset the pref. |
| 11.15 | Set `zen.workspaces.force-container-workspace` = true. In **Dyn**, Ctrl+T, choose A (the container of **Plain**), submit a URL. | The tab stays in **Dyn**. Reset the pref. |
| 11.16 | In **Dyn**, press Ctrl+T twice quickly. | One chooser; the second press does nothing. |
| 11.17 | Space menu: untick A, then try to untick B. | A unticks; B is disabled while only 2 remain. |
| 11.18 | Untick **Ask which container…**, Ctrl+T. Then tick it again. | No chooser and no container. After re-ticking, the same allowed list is back. |
| 11.19 | Mod settings → **Dynamic spaces**. | Hint gone; every space listed with its switch and allowed containers, matching the space menu. A change in one shows in the other. |
| 11.20 | Allow only B and C in **Dyn**, then delete container C. | **Dyn** stops being dynamic; no errors. |
| 11.21 | Allow 3 containers, delete one. | **Dyn** stays dynamic with the other 2. |
| 11.22 | Rename a container, then Ctrl+T in **Dyn**. | The chooser shows the new name. |
| 11.23 | Toggle another Sine mod off and on, then Ctrl+T in **Dyn**. | Exactly one chooser; one **Dynamic space** item in the space menu. |
| 11.24 | Disable this mod in Sine, Ctrl+T in **Dyn**. Re-enable it. | Disabled: stock Zen (URL bar, no container). Re-enabled: the chooser is back without a restart. |
| 11.25 | Close Glance on the last tab of **Dyn**; restart with an empty **Dyn** active. | Zen's own new-tab behaviour, with no chooser. |
| 11.26 | Set `mod.zcci.dynamic` to `not json`, restart. | One console error; no space is dynamic; icons unaffected. Reset the pref. |

📸 `assets/dynamic-chooser.png` (optional)

## 12. Links from other apps (JS layer, v0.4.0)

Setup: as section 11 (spaces **Dyn**, dynamic with A, B, C allowed, and **Plain**, container A). On Windows, `start <url>` in a terminal opens a link "from another app". Browser Console open and filtered for `zen-better-containers`: no errors throughout.

| # | Steps | Expected |
|---|---|---|
| 12.1 | Mod settings → **Links from other apps**. | A checkbox **Ask which space to open links from other apps in…**, unticked. Tick it. |
| 12.2 | With Zen running and another app focused, open a link from it (e.g. `start https://example.com` in a terminal, or click a link in a mail app). | Zen comes to the front; a space chooser in the middle of the window: "Open link in which space?", the link's address below, the current space highlighted, every space listed with its emoji. |
| 12.3 | Choose **Plain** (Enter or its number key). | Zen switches to **Plain**; the link opens there in container A and is selected. |
| 12.4 | Open another link; choose **Dyn**. | A second chooser: "Open link in Dyn with which container?", the container last chosen in **Dyn** highlighted. Choosing B opens the link in **Dyn**, in B. |
| 12.5 | Open a link; click somewhere else in Zen, then switch to another app and back. | The chooser is still open. |
| 12.6 | Press Esc. | The chooser closes and the link isn't opened anywhere (no Little Window, no tab). |
| 12.7 | Open three links quickly (e.g. `start https://a.example & start https://b.example & start https://c.example`). | Three choosers in turn; each link opens where chosen. |
| 12.8 | Add a Space routing rule for `example.org` → **Plain**. Open `https://example.org` from another app. | No chooser; the rule's space is used. |
| 12.9 | A rule that sends a site to a Little Window; open that site from another app. | No chooser; Little Window, as before. |
| 12.10 | Delete every space but one; open a link. | No chooser; it opens in that space. Restore your spaces. |
| 12.11 | Open a private window and focus it, then open a link from another app. | Zen sends it to a normal window, which shows the chooser. The private window never shows one. |
| 12.12 | Two windows open. Open a link. | The chooser appears in the window Zen brings forward, once. |
| 12.13 | Close the window that was opened first, then open a link. | The chooser still appears (in the remaining window). |
| 12.14 | Quit Zen. Open a link from another app so Zen starts. | Usually the space chooser once Zen has started. If Zen's normal handling (Little Window) happens instead, note it: that's the known startup race. |
| 12.15 | Have the new-tab chooser open in **Dyn** (Ctrl+T), then open a link from another app. | The space chooser appears after the new-tab chooser closes; the link isn't lost. |
| 12.16 | Untick the setting; open a link. | Zen's normal handling (Little Window by default). |
| 12.17 | Toggle another Sine mod off and on; open a link. | Exactly one chooser. |
| 12.18 | Disable this mod in Sine; open a link. Re-enable it; open a link. | Disabled: Zen's normal handling. Re-enabled: the chooser again, without a restart. |

📸 `assets/space-chooser.png` (optional)

---

## If something doesn't render

These are the riskiest assumptions, most likely first. Open the Browser Toolbox (`Ctrl+Alt+Shift+I`), use the element picker on the tab, and check the following.

1. **The slot variable isn't on `:root`.** Select the `<html>` root in the Inspector and look for `--mod-zcci-id_<N>` in the Rules or Computed view.
   - Missing under Sine: open Sine's settings page once (Sine writes vars when it builds the prefs), then press Enter in the field.
   - Present but no icon: go to check 2.
2. **`-moz-pref()` gating doesn't match.** In `about:config`, confirm `mod.zcci.id_<N>` exists as a **String** and is not empty. On the tab element, Computed view: `--zcci-has` should be `1` and `--zcci-on` should be `calc(1 * 1)`. If `--zcci-has` is missing, the `@media -moz-pref(...)` block isn't applying.
3. **The tab doesn't carry `usercontextid`** (or it's a different number). Check the `.tabbrowser-tab` attributes. Essentials and pinned tabs should have it too.
4. **The file doesn't load.** In the Rules view, hover the `url()` in `--zcci-icon`; check the Browser Console for a load or CSP error. Paste the URL into the address bar.
5. **The pseudo-element is there but has zero size.** Expand `.tab-content` in the Inspector and select `::before` / `::after` (or `.tab-icon-stack::after` for badge/replace). Look at `width`. Zero means `--zcci-on` is 0 (check `--zcci-allowed`), or the rule's context selector didn't match: check whether `:root` has `zen-sidebar-expanded="true"`.
6. **Badge or replacement is offset from the favicon.** Compare `.tab-icon-image`'s margins (Box Model) with `--zcci-img-me` on the tab. Zen may have changed the favicon margin rule (`vertical-tabs.css:730-734`).
7. **After-title icon appears at the far end, after the close button.** Something else set `order` on `.tab-content` children; check the Rules view of `.tab-label-container` for `order`.
8. **Tint shows a solid square.** The image has no transparency; expected. A blank box means `mask` failed: check the console.
9. **Remaps don't show in menus.** Select a menu item (`menuitem[data-usercontextid]`) and check `--identity-icon` in Computed: it should come from this mod's `!important` rule.
10. **(JS) Nothing from the picker appears.** Check `sine.allow-unsafe-js` is true, then the Browser Console for `[zen-better-containers]` errors. In the Inspector, `:root` of a browser window should list a `data:text/css…` user sheet in the Style Editor.
11. **(JS) Picked icon doesn't load.** Open `resource://zcci/<ID>.<ext>` in a new tab. If it fails, the resource mapping wasn't registered: look for an init error.
12. **(JS) Settings section missing.** Inspect the mod's settings dialog for `#zcci-anchor`. If Sine renamed its classes (`.sineItem[mod-id]`, `.sineItemPreferenceDialogContent`), the section can't find its place.
