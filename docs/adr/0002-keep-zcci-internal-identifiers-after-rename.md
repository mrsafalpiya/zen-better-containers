# Keep the `zcci` internal identifiers after renaming to zen-better-containers

The mod was renamed from zen-container-custom-icon to zen-better-containers when it grew beyond custom icons, but every identifier tied to an existing install keeps its old name: the `mod.zcci.*` prefs, the `--mod-zcci-*` CSS variables, the icon folder `<profile>/chrome/zen-container-custom-icon/`, `resource://zcci/` and `js/zcci.uc.mjs`. New features also use the `mod.zcci.*` prefix. Only the GitHub repo, the display name, theme.json's `id` and `homepage`, and the docs change. We chose this over a rename with migration because CSS-only users have no script to migrate their prefs and `userChrome.css` variables, and because Sine keeps the old mod id for existing installs no matter what theme.json says (Sine `manager.sys.mjs:598`, `main@fb0bd4c`). Renaming would break them silently for no user-visible gain.

## Consequences

- The JS layer must recognise both mod ids (`zen-container-custom-icon` for installs from before the rename, `zen-better-containers` for fresh ones), e.g. when finding its section in Sine's settings (`.sineItem[mod-id=…]`).
- A fresh install under the new id while the old one is still installed counts as a second, separate mod in Sine. The README tells users not to install both.
- Existing installs find the rename update only if GitHub redirects the old repo's raw `theme.json` and codeload zip URLs. This is checked with `curl` right after the repo rename, before anything else is pushed.
