# Changelog

All notable changes to this mod. Versions follow [Semantic Versioning](https://semver.org/).

Sine only offers an update when `updatedAt` in `theme.json` changes, so every release bumps it.

## [Unreleased]

## [0.1.0] - unreleased (Milestone 1: CSS-only core)

### Added
- 30 container-ID slots (`mod.zcci.id_1` … `mod.zcci.id_30`). A slot holds a full CSS image value, e.g. `url("file:///C:/Icons/work.png")`, and shows on every tab of that container.
- Icon remaps for the 13 built-in icons (`mod.zcci.icon_<name>`). They replace that built-in icon in menus, the URL bar indicator and tab previews, and act as the tab icon for containers with no slot.
- Placement: before the favicon (default), replacing the favicon, as a badge on the favicon, or after the tab title.
- Size: 12, 14, 16 (default) or 20px. Badges are always 10px.
- Silhouette tint: fill the icon with the container colour.
- Options to hide the container line on tabs with a custom icon, to show icons on pinned tabs and Essentials, and to show or hide icons in the collapsed sidebar.
- `scripts/build.mjs` generates `chrome.css` and `preferences.json`; CI checks they are up to date.
