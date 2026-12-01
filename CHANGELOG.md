# Changelog

All notable changes to this mod. Versions follow [Semantic Versioning](https://semver.org/).

Sine only offers an update when `updatedAt` in `theme.json` changes, so every release bumps it.

## [Unreleased]

## [0.4.0] - 2026-12-01 (Milestone 4: space chooser for links from other apps)

### Added
- **Space chooser for links from other apps** (JS layer, opt-in with `mod.zcci.external_chooser`): when no Space routing rule matches, the Zen window comes forward and asks which space to open the link in, then, for a dynamic space, which container (pre-highlighting the last one chosen there).
  - Replaces Zen's fallback for unmatched links (the Little Window by default); Space routing rules still win.
  - Esc drops the link; clicks elsewhere and app switches don't close the chooser. One chooser per link when several arrive. No question when there's only one space.
  - A link that starts Zen gets it too, unless the script loads after Zen has finished starting (then Zen's normal handling).

## [0.3.0] - 2026-12-01 (Milestone 3: dynamic spaces)

### Added
- **Dynamic spaces** (JS layer): a space with no fixed container, where Ctrl+T, **+ New Tab**, and double- or middle-clicking the tab list first ask which of the space's allowed containers to use.
  - The container chooser filters as you type (prefix matches first), pre-highlights the current tab's container or the last one chosen in the space, and takes Enter, ↑/↓, 1–9 and Esc.
  - Set up per space from the space's right-click menu (**Dynamic space**) or the new **Dynamic spaces** section of the mod's settings; stored in `mod.zcci.dynamic`.
  - Marking a space dynamic sets Zen's own container for it to none. Deleted containers leave every allowed list; a space left with fewer than 2 stops being dynamic.

## [0.2.1] - 2026-12-01 (renamed to Zen Better Containers)

### Changed
- Renamed from Zen Container Custom Icon to **Zen Better Containers**; the repo is now `mrsafalpiya/zen-better-containers` (the old address redirects). Upcoming releases add more container features.
- Existing installs update in place and keep every setting and picked icon: prefs stay `mod.zcci.*` and picked icons stay in `<profile>/chrome/zen-container-custom-icon/` (see `docs/adr/0002-keep-zcci-internal-identifiers-after-rename.md`).
- Browser Console messages are now tagged `[zen-better-containers]`.

## [0.2.0] - 2026-11-30 (Milestone 2: pick icons by name)

### Added
- Optional JS layer (`js/zcci.uc.mjs`, Sine with "Enable installing JS from unofficial sources" on):
  - choose a container's icon by name with a file picker, from the tab context menu (**Icon for "<container>"**), a **Container icons** toolbar button, or a **Container icons** section in the mod's settings;
  - the chosen image is copied to `<profile>/chrome/zen-container-custom-icon/<ID>.<ext>` and recorded in `mod.zcci.map`; **Reset to default** removes it;
  - picked icons have no ID limit, win over slots and remaps, update live in every window, and also show in container menus and the URL bar container badge;
  - deleting a container deletes its picked icon.
- A hint in the mod's settings explaining how to enable the picker.

### Unchanged
- Everything from 0.1.0 works as before without the JS layer.

## [0.1.0] - 2026-11-30 (Milestone 1: CSS-only core)

### Added
- 30 container-ID slots (`mod.zcci.id_1` … `mod.zcci.id_30`). A slot holds a full CSS image value, e.g. `url("file:///C:/Icons/work.png")`, and shows on every tab of that container.
- Icon remaps for the 13 built-in icons (`mod.zcci.icon_<name>`). They replace that built-in icon in menus, the URL bar indicator and tab previews, and act as the tab icon for containers with no slot.
- Placement: before the favicon (default), replacing the favicon, as a badge on the favicon, or after the tab title.
- Size: 12, 14, 16 (default) or 20px. Badges are always 10px.
- Silhouette tint: fill the icon with the container colour.
- Options to hide the container line on tabs with a custom icon, to show icons on pinned tabs and Essentials, and to show or hide icons in the collapsed sidebar.
- `scripts/build.mjs` generates `chrome.css` and `preferences.json`; CI checks they are up to date.
