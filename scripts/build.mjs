#!/usr/bin/env node
// Generates chrome.css and preferences.json from scripts/config.mjs and src/*.css.
//
//   node scripts/build.mjs           write the generated files
//   node scripts/build.mjs --check   exit 1 if the committed files are out of date (used by CI)
//
// No dependencies; Node 18+.

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  PREFIX,
  SLOT_COUNT,
  BUILT_IN_ICONS,
  CSS_PARTS,
  OPTIONS,
  SLOTS_HEADER,
  REMAPS_HEADER,
  SHOW_REMAPS,
  slotPref,
  remapPref,
} from "./config.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");

/** `mod.zcci.id_1` -> `--mod-zcci-id_1` (Zen: ZenMods.mjs:10,196 at 1.25b; Sine: stylesheets.sys.mjs:151). */
const cssVar = (property) => `--${property.replaceAll(".", "-")}`;

const BANNER = `/*
 * Zen Container Custom Icon
 * https://github.com/mrsafalpiya/zen-container-custom-icon
 *
 * GENERATED FILE: do not edit. Edit src/*.css or scripts/config.mjs,
 * then run \`node scripts/build.mjs\`.
 *
 * Every Zen/Firefox selector used here is traced to source in docs/selectors.md.
 */
`;

const generators = {
  // One rule per container-ID slot. A slot only takes effect when its pref is a
  // non-empty string: -moz-pref("x") with one argument is true for a non-empty
  // string pref (layout/style/GeckoBindings.cpp:1654-1668, FIREFOX_161_0_RELEASE).
  // That also covers Sine creating empty string prefs as "" (Sine preferences.sys.mjs:253-258).
  slots() {
    const lines = [
      "/* ---- Generated: container-ID slots ------------------------------------ */",
      "/* usercontextid is set only on container tabs (Firefox tab.mjs:991-1005). */",
    ];
    for (let id = 1; id <= SLOT_COUNT; id++) {
      const property = `${PREFIX}.id_${id}`;
      lines.push(
        `@media -moz-pref("${property}") {`,
        `  .tabbrowser-tab[usercontextid="${id}"] {`,
        `    --zcci-icon: var(${cssVar(property)});`,
        `    --zcci-has: 1;`,
        `  }`,
        `}`,
      );
    }
    return lines.join("\n");
  },

  // Remaps are the fallback on tabs: Firefox puts identity-icon-<name> on every
  // container tab (ContextualIdentityService.sys.mjs:941-964). :where() gives these
  // zero specificity so a filled slot (specificity 0,2,0) always wins.
  "remap-tabs"() {
    const lines = [
      "/* ---- Generated: icon remaps as the tab fallback ------------------------ */",
    ];
    for (const icon of BUILT_IN_ICONS) {
      const property = `${PREFIX}.icon_${icon}`;
      lines.push(
        `@media -moz-pref("${property}") {`,
        `  :where(.tabbrowser-tab[usercontextid].identity-icon-${icon}) {`,
        `    --zcci-icon: var(${cssVar(property)});`,
        `    --zcci-has: 1;`,
        `  }`,
        `}`,
      );
    }
    return lines.join("\n");
  },

  // Remaps everywhere else that draws a container icon from --identity-icon:
  // URL bar indicator, container menus, all-tabs menu, tab hover preview
  // (usercontext.css:103-153, 198-229). The fallback keeps the built-in icon in
  // windows where Zen/Sine have not set the variable.
  "remap-ui"() {
    const lines = [
      "/* ---- Generated: icon remaps in menus, URL bar and previews ------------- */",
      "/* !important: usercontext.css is an author-origin sheet and sets --identity-icon",
      "   on the same class; a user-origin rule (this mod) only wins with !important. */",
    ];
    for (const icon of BUILT_IN_ICONS) {
      const property = `${PREFIX}.icon_${icon}`;
      lines.push(
        `@media -moz-pref("${property}") {`,
        `  .identity-icon-${icon} {`,
        `    --identity-icon: var(${cssVar(property)}, url("resource://usercontext-content/${icon}.svg")) !important;`,
        `  }`,
        `}`,
      );
    }
    return lines.join("\n");
  },
};

async function buildCss() {
  const parts = [BANNER.trimEnd()];
  for (const part of CSS_PARTS) {
    if (part.src) {
      const text = await readFile(path.join(root, part.src), "utf8");
      parts.push(`/* ==== ${part.src} ==== */\n${text.replaceAll("\r\n", "\n").trim()}`);
    } else {
      parts.push(generators[part.generated]());
    }
  }
  return parts.join("\n\n") + "\n";
}

function buildPreferences() {
  const prefs = [...OPTIONS, SLOTS_HEADER];
  for (let id = 1; id <= SLOT_COUNT; id++) prefs.push(slotPref(id));
  prefs.push(REMAPS_HEADER, SHOW_REMAPS);
  for (const icon of BUILT_IN_ICONS) prefs.push(remapPref(icon));
  return JSON.stringify(prefs, null, 2) + "\n";
}

const outputs = {
  "chrome.css": await buildCss(),
  "preferences.json": buildPreferences(),
};

let stale = false;
for (const [file, content] of Object.entries(outputs)) {
  const target = path.join(root, file);
  if (check) {
    const current = await readFile(target, "utf8").catch(() => null);
    if (current?.replaceAll("\r\n", "\n") !== content) {
      console.error(`${file} is out of date. Run: node scripts/build.mjs`);
      stale = true;
    }
  } else {
    await writeFile(target, content);
    console.log(`wrote ${file}`);
  }
}
if (stale) process.exit(1);
