# Manual test checklist

Every selector comes from reading Zen and Firefox source ([docs/selectors.md](docs/selectors.md)); this checklist is the runtime check. Run it on Windows before merging a release, and again after each Zen update.

Last full pass: v0.1.0 on Zen 1.25b, Windows 11, 2026-11-30.

📸 lines are optional screenshots for the README.

## Setup (once)

1. Install the branch under test with Sine: `mrsafalpiya/zen-container-custom-icon/tree/<branch>` (for v0.1.0: `tree/milestone-1`).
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
