# Zen Better Containers

A [Zen Browser](https://zen-browser.app) mod that makes containers better:

- **[Custom container icons](#custom-container-icons):** give each container its own icon image, shown on every tab in that container.
- **[Dynamic spaces](#dynamic-spaces):** a space with no fixed container, where each new tab asks which of the space's containers to use.
- **[Links from other apps](#links-from-other-apps):** choose the space, and in a dynamic space the container, for a link opened from your mail app, chat app or terminal.

> **Renamed:** this mod was called **Zen Container Custom Icon** (`mrsafalpiya/zen-container-custom-icon`). If you have it installed, Sine updates it in place and keeps all your settings and icons. Don't install it a second time under the new name: Sine would treat that as a separate mod.

## Custom container icons

Firefox only lets a container use one of 13 built-in icons (fingerprint, briefcase, dollar, …). Extensions can't change that: `browser.contextualIdentities` rejects any icon outside that list. This mod draws your own image instead, from the browser's own stylesheet.

- **Pick icons by container name** with a file picker: right-click a container tab, use the toolbar button, or open the mod's settings. Needs Sine with JS allowed (see [Install](#with-sine-recommended)).
- Also works with **CSS only**: set icons by container ID, no script needed.
- Shows on normal, pinned and split-view tabs and on Essentials, in the expanded or collapsed sidebar, and with horizontal tabs.
- Four placements: before the favicon, replacing it, as a badge on its corner, or after the tab title.
- PNG, SVG, WebP, ICO, GIF: any image Zen can show. Optionally filled with the container colour.
- Never touches your containers or `containers.json`.

Tested on Zen 1.25b (Firefox 161) on Windows 11. Linux and macOS should work the same.

## Dynamic spaces

Zen gives every new tab in a space that space's one container. A **dynamic space** asks instead. Press Ctrl+T, click **+ New Tab**, or double- or middle-click empty space in the tab list, and a small chooser opens in the middle of the window, listing the containers you allowed for that space.

- **Type to filter.** Names that start with what you type come first, then names that contain it.
- **Enter** opens the highlighted container. **↑/↓** move. **1–9** pick a row while the filter box is empty. **Esc** or a click outside cancels, and no tab opens.
- **The likely container is already highlighted**, so most of the time you only press Enter: the current tab's container if it's in this space and allowed, otherwise the one you chose last time in this space (kept across restarts), otherwise the first allowed one.
- With Zen's floating new-tab URL bar (on by default), the chooser comes first and the URL bar opens after it; what you type there opens in the chosen container. With that URL bar off, the chooser opens a blank tab in the chosen container.

**Set it up** from the space's right-click menu → **Dynamic space**: tick **Ask which container for each new tab** and the containers to allow (**No container** is one of them). The same settings are in the mod's settings under **Dynamic spaces**. A dynamic space needs at least 2 allowed containers. Marking a space dynamic sets Zen's own container for it to none ("Default"); switching it off later doesn't bring the old one back.

**When it doesn't ask:**
- Links opened from a page (Ctrl+click, "Open Link in New Tab") keep their usual container.
- **Open in New Container Tab**, and the container menu from long-pressing or right-clicking **+ New Tab**, open the container you pick there.
- New windows and private windows open as usual.
- Tabs Zen opens by itself (at startup in an empty space, after closing Glance on the last tab) get no container.
- A typed URL that matches one of Zen's **Space routing** rules follows the rule.

Tabs you open from the chooser stay in the dynamic space, even with Zen's `zen.workspaces.force-container-workspace` on.

Needs Sine with JS allowed (see [Install](#with-sine-recommended)); there is no CSS-only version.

## Links from other apps

Off by default. Turn on **Ask which space to open links from other apps in** in the mod's settings (under **Links from other apps**).

When another app opens a link in Zen, the Zen window comes to the front and a **space chooser** asks which space to open it in. It lists every space, highlights the current one, and shows the link's address at the top. It filters as you type and takes the same keys as the container chooser.

- **A normal space:** the link opens there, in that space's container.
- **A dynamic space:** the container chooser follows, with the container you last chose in that space highlighted.
- **Only one space:** no question; the link opens there.
- **Esc** cancels and the link isn't opened. Clicking elsewhere or switching apps does **not** close the chooser, so a link is never lost by accident.
- **Several links at once:** one chooser per link, one after another.

Your **Space routing** rules still come first: a link that matches a rule goes where the rule says, with no chooser. The chooser replaces only Zen's fallback for links no rule matches (by default the Little Window).

Needs Sine with JS allowed. Private windows never ask.

## Install

### With Sine (recommended)

1. Install [Sine](https://github.com/CosmoCreeper/Sine) if you don't have it.
2. Open Zen's settings, click **Mods**, and paste this into Sine's install box:

   ```
   mrsafalpiya/zen-better-containers
   ```

3. The mod's settings appear under it in the same page.
4. **To pick icons by name** (recommended): in Sine's settings, turn on **Enable installing JS from unofficial sources**, then restart Zen. Sine only runs scripts from mods installed by repo name when this is on. Without it, everything below that uses container IDs still works.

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

### By name (with JS allowed in Sine)

Any of these opens the picker:

- **Right-click a container tab** → **Icon for “<container>”** → **Choose image…** (or **Reset to default**).
- The mod's settings (Zen settings → **Mods** → this mod's settings button): the **Container icons** section lists every container by name.
- The **Container icons** toolbar button. It isn't placed by default: right-click the toolbar → **Customize Toolbar…** and drag it in.

Pick a PNG, SVG, WebP or ICO file. The mod copies it to `<profile>/chrome/zen-container-custom-icon/<ID>.<ext>`, so you can move or delete the original. The change shows at once in every window, including on menus such as **Open in New Container Tab** and the URL bar container badge.

A picked icon wins over the container's ID slot and icon remap. **Reset to default** deletes the copy, and the slot or remap (if any) takes over again. Deleting a container also deletes its picked icon.

### By container ID (CSS only)

#### 1. Find a container's ID

Each tab is matched to its container by number, the container ID. To list them:

- **Easiest:** open your profile folder (`about:support` → **Profile Folder** → **Open Folder**) and open `containers.json` in a text editor. Each entry has a `userContextId` and a `name`. Entries without a `name` are Firefox's default containers (Personal, Work, Banking, Shopping).
- **From the browser:** in `about:config` set `devtools.chrome.enabled` to `true`, open the Browser Console (`Ctrl+Shift+J`), and run:

  ```js
  const { ContextualIdentityService: C } = ChromeUtils.importESModule("moz-src:///toolkit/components/contextualidentity/ContextualIdentityService.sys.mjs");
  C.getPublicIdentities().map(i => `${i.userContextId}: ${C.getUserContextLabel(i.userContextId)}`).join("\n");
  ```

IDs are never reused. If you delete containers and make new ones, the numbers keep climbing. The mod has 30 slots (IDs 1–30). If a container's ID is higher, use an [icon remap](#icon-remaps-the-easy-path) for it, or raise `SLOT_COUNT` in `scripts/config.mjs` and rebuild.

#### 2. Put the image in a slot

In the mod's settings, type a full CSS image value into **Container ID &lt;n&gt;**:

```
url("file:///C:/Users/me/Pictures/icons/work.png")
```

Paths on Windows:

| Write | Works? |
|---|---|
| `url("file:///C:/Users/me/Pictures/work.png")` | Yes. Three slashes, forward slashes, drive letter. |
| `url("file:///C:/Users/me/My%20Icons/work.png")` | Yes. `%20` for each space always works. |
| `url("file:///C:/Users/me/My Icons/work.png")` | Yes, inside quotes. Without quotes it breaks, so `%20` is the safest habit. |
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
| `mod.zcci.map` | Written by the picker (container ID → copied file). Don't edit by hand. | empty |
| `mod.zcci.external_chooser` | Ask which space (and, for a dynamic space, which container) for links from other apps | off |
| `mod.zcci.dynamic` | Written by the dynamic space settings (per space: on/off, allowed containers, last choice). Don't edit by hand. | empty |

Notes:
- **Tint** uses the image's transparency as a stencil, so it suits icon-style images with transparent backgrounds. A photo becomes a solid square.
- **Hide the container line** only affects tabs that show a custom icon. Zen's own setting, "Hide the container indicator for a space's default container", is separate and still applies.
- A pinned tab whose page has changed (it shows Zen's "reset pin" button) shows the icon as a badge in the default placement, because there is no room before the favicon.

## Known limits

- **The container lists in settings** (about:preferences, Zen's settings window, the container edit dialog) keep the built-in icons. Their security policy blocks `file:` images, and they draw icons in ways stylesheets can't reach. The mod's own **Container icons** section shows your picked icons.
- **Address bar "Switch to tab" results**, Zen's **little-window container pill** and the **tab hover preview** (off by default in Zen) don't show picked icons: they set the icon directly. Icon remaps still reach the hover preview.
- **Remapped icons in menus aren't tinted.** Firefox can only recolour its own SVGs (from `chrome://` or `resource://`), not files from your disk. Tabs can be tinted with the **Tint** option.
- **Turning containers off and on** (`privacy.userContext.enabled`) resets Firefox's containers to the defaults, and old IDs can be reused, so check your slots afterwards.
- **30 slots** for the CSS-only setup. See [Find a container's ID](#1-find-a-containers-id). Picked icons have no limit.
- **Picked icons stay on disk after uninstalling.** Delete `<profile>/chrome/zen-container-custom-icon/` yourself if you no longer want them.
- **The picker and dynamic spaces need JS allowed in Sine.** Manual installs and Zen's built-in Mods can't run them.
- **A tab's container can't change once the tab exists** (a Firefox rule), which is why the chooser asks first.
- **A link that starts Zen** usually gets the space chooser, but if the mod's script loads after Zen has finished starting, that one link gets Zen's normal handling instead (Space routing or the Little Window). Links opened while Zen is running always get it.

## FAQ

**I don't see "Container icon" in the tab menu, or the Container icons section.**
Turn on Sine's **Enable installing JS from unofficial sources** and restart Zen. Errors from the script show in the Browser Console (`Ctrl+Shift+J`) tagged `[zen-better-containers]`.

**My icon (from a slot) doesn't show.**
1. The value must be a full `url("file:///…")`, with quotes and forward slashes.
2. Paste the URL into the address bar to check the file loads.
3. Check the slot number is the container's ID, not its position in the list.
4. If you installed manually, make sure both the `about:config` pref and the `--mod-zcci-id_<n>` variable are set.

**There's an empty gap where the icon should be.**
The slot is switched on but the image didn't load: usually a typo in the path, or a missing `url(…)`.

**Does it work with other mods like Nebula?**
It only adds rules for container tabs and draws with pseudo-elements, so it shouldn't conflict. If it does, please [open an issue](https://github.com/mrsafalpiya/zen-better-containers/issues/new?template=bug_report.md).

**Can it change the icons in the container list in settings?**
No; see [Known limits](#known-limits). Use the mod's own **Container icons** section instead.

## Development

- Edit `src/*.css` or `scripts/config.mjs`, never `chrome.css` or `preferences.json` directly.
- Run `node scripts/build.mjs` (Node 18+, no dependencies). CI runs `node scripts/build.mjs --check`.
- Every Zen and Firefox selector is traced to source in [`docs/selectors.md`](docs/selectors.md).
- Manual test checklist: [`TESTING.md`](TESTING.md). Release steps: [`docs/releasing.md`](docs/releasing.md).

## License

[MIT](LICENSE)
