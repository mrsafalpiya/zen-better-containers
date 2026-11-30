# Zen Container Custom Icon

A [Zen Browser](https://zen-browser.app) mod that gives each container its own icon image and shows it on every tab in that container.

Firefox only lets a container use one of 13 built-in icons (fingerprint, briefcase, dollar, …). Extensions can't change that: `browser.contextualIdentities` rejects any icon outside that list. This mod draws your own image instead, from the browser's own stylesheet.

- Works with **CSS only**. No script is needed.
- Shows on normal, pinned and split-view tabs and on Essentials, in the expanded or collapsed sidebar, and with horizontal tabs.
- Four placements: before the favicon, replacing it, as a badge on its corner, or after the tab title.
- PNG, SVG, WebP, ICO, GIF: any image Zen can show. Optionally filled with the container colour.
- Never touches your containers or `containers.json`.

Tested against Zen 1.25b (Firefox 161) on Windows. Linux and macOS should work the same.

## Screenshots

_Coming with v0.1.0._

## Install

### With Sine (recommended)

1. Install [Sine](https://github.com/CosmoCreeper/Sine) if you don't have it.
2. Open Zen's settings, go to **Sine Mods**, and paste this into the install box:

   ```
   mrsafalpiya/zen-container-custom-icon
   ```

3. The mod's settings appear under it in the same page.

Sine checks for updates on startup.

### Zen's built-in Mods

Not available yet. Zen's built-in Mods can only install mods listed in the Zen Mods store, and this mod isn't listed. Use Sine or the manual install.

### Manual (userChrome.css)

1. In `about:config`, set `toolkit.legacyUserProfileCustomizations.stylesheets` to `true`.
2. Open `about:support`, click **Open Folder** next to **Profile Folder**, and create a `chrome` folder there if it doesn't exist.
3. Copy [`chrome.css`](chrome.css) into that folder, and add this line at the top of `chrome/userChrome.css` (create the file if needed):

   ```css
   @import url("chrome.css");
   ```

4. Without Sine, nothing turns your settings into CSS variables, so you set both halves yourself. For every container you want an icon on:
   - in `about:config`, add a **String** pref `mod.zcci.id_<ID>` with any non-empty value (this switches the slot on);
   - in `userChrome.css`, below the `@import`, add the image:

     ```css
     :root {
       --mod-zcci-id_3: url("file:///C:/Users/me/Pictures/icons/work.png");
     }
     ```

   Options such as `mod.zcci.placement` are ordinary `about:config` prefs (see [Settings](#settings)); leave them out to keep the defaults.
5. Restart Zen.

## Set up your icons

### 1. Find a container's ID

Each tab is matched to its container by number, the container ID. To list them:

- **Easiest:** open your profile folder (`about:support` → **Profile Folder** → **Open Folder**) and open `containers.json` in a text editor. Each entry has a `userContextId` and a `name`. Entries without a `name` are Firefox's default containers (Personal, Work, Banking, Shopping).
- **From the browser:** in `about:config` set `devtools.chrome.enabled` to `true`, open the Browser Console (`Ctrl+Shift+J`), and run:

  ```js
  const { ContextualIdentityService: C } = ChromeUtils.importESModule("moz-src:///toolkit/components/contextualidentity/ContextualIdentityService.sys.mjs");
  C.getPublicIdentities().map(i => `${i.userContextId}: ${C.getUserContextLabel(i.userContextId)}`).join("\n");
  ```

IDs are never reused. If you delete containers and make new ones, the numbers keep climbing. The mod has 30 slots (IDs 1–30). If a container's ID is higher, use an [icon remap](#icon-remaps-the-easy-path) for it, or raise `SLOT_COUNT` in `scripts/config.mjs` and rebuild.

### 2. Put the image in a slot

In the mod's settings, type a full CSS image value into **Container ID &lt;n&gt;**:

```
url("file:///C:/Users/me/Pictures/icons/work.png")
```

Paths on Windows:

| Write | Works? |
|---|---|
| `url("file:///C:/Users/me/Pictures/work.png")` | Yes. Three slashes, forward slashes, drive letter. |
| `url("file:///C:/Users/me/My%20Icons/work.png")` | Yes. `%20` for each space always works. |
| `url("file:///C:/Users/me/My Icons/work.png")` | Should work (spaces inside quotes are encoded by Firefox), but use `%20` if it doesn't. |
| `url("data:image/png;base64,iVBOR…")` | Yes. No file needed. |
| `url("resource://usercontext-content/briefcase.svg")` | Yes. Any built-in container icon. |
| `C:\Users\me\work.png`, or a path without `url(…)` | No. It must be a `url(…)` with a `file:///` URL. |
| `url("icons/work.png")` (relative) | No. A relative URL resolves against whichever stylesheet uses it, which differs per install method. |

To check a path, paste the URL (without `url("…")`) into Zen's address bar. If the image opens, the mod can load it.

A good place for your images is `<profile>/chrome/zen-container-custom-icon/`. You still need the full `file:///` path.

### Icon remaps (the easy path)

Firefox's menus and URL bar only know a container's built-in icon name, not its ID. A remap replaces one built-in icon everywhere, and container tabs use it too when their slot is empty.

**The trick:** give each container a different built-in icon (edit it wherever you manage containers, e.g. `about:preferences#containers`), then remap each of those icons to your image. You get custom icons in tabs, in the "Open in container" menus and in the URL bar, without ever looking up an ID.

Tick **Show icon remap settings** in the mod's settings to see the 13 remap fields. Values use the same `url("…")` format as slots.

If a container has both a slot and a remap, the slot wins on its tabs.

## Settings

| Pref | Values | Default |
|---|---|---|
| `mod.zcci.placement` | `before-favicon`, `replace-favicon`, `badge`, `after-label` | `before-favicon` |
| `mod.zcci.size` | `12`, `14`, `16`, `20` (pixels; badges are always 10px) | `16` |
| `mod.zcci.tint` | Fill the icon with the container colour, as a single-colour silhouette | off |
| `mod.zcci.hide_container_line` | Hide the container colour line on tabs that show a custom icon | off |
| `mod.zcci.show_on_pinned` | Show on pinned tabs | on |
| `mod.zcci.show_on_essentials` | Show on Essentials (always as a badge, since they have no title) | on |
| `mod.zcci.collapsed_mode` | `badge` or `hide` in the collapsed (icon-only) sidebar | `badge` |
| `mod.zcci.id_1` … `mod.zcci.id_30` | Custom icon for the container with that ID | empty |
| `mod.zcci.icon_<name>` | Replacement for a built-in icon (`fingerprint`, `briefcase`, `dollar`, `cart`, `vacation`, `gift`, `food`, `fruit`, `pet`, `tree`, `chill`, `circle`, `fence`) | empty |

Notes:
- **Tint** uses the image's transparency as a stencil, so it suits icon-style images with transparent backgrounds. A photo becomes a solid square.
- **Hide the container line** only affects tabs that show a custom icon. Zen's own setting, "Hide the container indicator for a space's default container", is separate and still applies.
- A pinned tab whose page has changed (it shows Zen's "reset pin" button) shows the icon as a badge in the default placement, because there is no room before the favicon.

## Known limits

- **about:preferences and the container edit dialog keep the built-in icons.** Their security policy blocks `file:` images, and the list draws its icons inside a component that stylesheets can't reach.
- **Address bar "Switch to tab" results** and Zen's **little-window container pill** keep the built-in icon: they set the icon directly, with no class or ID to hook into.
- **Remapped icons in menus aren't tinted.** Firefox can only recolour its own SVGs (from `chrome://` or `resource://`), not files from your disk. Tabs can be tinted with the **Tint** option.
- **Turning containers off and on** (`privacy.userContext.enabled`) resets Firefox's containers to the defaults, and old IDs can be reused, so check your slots afterwards.
- **30 slots.** See [Find a container's ID](#1-find-a-containers-id).

## FAQ

**My icon doesn't show.**
1. The value must be a full `url("file:///…")`, with quotes and forward slashes.
2. Paste the URL into the address bar to check the file loads.
3. Check the slot number is the container's ID, not its position in the list.
4. If you installed manually, make sure both the `about:config` pref and the `--mod-zcci-id_<n>` variable are set.

**There's an empty gap where the icon should be.**
The slot is switched on but the image didn't load: usually a typo in the path, or a missing `url(…)`.

**Does it work with other mods like Nebula?**
It only adds rules for container tabs and draws with pseudo-elements, so it shouldn't conflict. If it does, please [open an issue](https://github.com/mrsafalpiya/zen-container-custom-icon/issues/new?template=bug_report.md).

**Can it change the icons in the container list in settings?**
Not with CSS; see [Known limits](#known-limits).

## Development

- Edit `src/*.css` or `scripts/config.mjs`, never `chrome.css` or `preferences.json` directly.
- Run `node scripts/build.mjs` (Node 18+, no dependencies). CI runs `node scripts/build.mjs --check`.
- Every Zen and Firefox selector is traced to source in [`docs/selectors.md`](docs/selectors.md).
- Manual test checklist: [`TESTING.md`](TESTING.md). Release steps: [`docs/releasing.md`](docs/releasing.md).

## License

[MIT](LICENSE)
