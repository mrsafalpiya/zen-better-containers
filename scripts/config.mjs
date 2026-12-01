// Single source of truth for everything scripts/build.mjs generates.
// Edit this file (or src/*.css), then run `node scripts/build.mjs`.

/** Pref prefix. Zen and Sine expose a string pref `mod.zcci.x` as the CSS variable `--mod-zcci-x`. */
export const PREFIX = "mod.zcci";

/**
 * Number of container-ID slots (`mod.zcci.id_1` … `mod.zcci.id_<SLOT_COUNT>`).
 * Slots are keyed by container ID, not by position, so raise this if you have container IDs above it.
 * See docs/adr/0001-css-slots-keyed-by-container-id-with-additive-js-layer.md.
 */
export const SLOT_COUNT = 30;

/**
 * Built-in container icons in Firefox 161, in Firefox's own order:
 * CONTAINER_ICONS in toolkit/components/contextualidentity/ContextualIdentityService.sys.mjs:99-113
 * (FIREFOX_161_0_RELEASE). Each is drawn from resource://usercontext-content/<name>.svg
 * (browser/components/contextualidentity/content/usercontext.css:103-153).
 */
export const BUILT_IN_ICONS = [
  "fingerprint",
  "briefcase",
  "dollar",
  "cart",
  "vacation",
  "gift",
  "food",
  "fruit",
  "pet",
  "tree",
  "chill",
  "circle",
  "fence",
];

/** Order in which src/*.css and generated blocks are concatenated into chrome.css. */
export const CSS_PARTS = [
  { src: "src/00-settings.css" },
  { generated: "slots" },
  { generated: "remap-tabs" },
  { src: "src/10-tab-state.css" },
  { src: "src/20-placement.css" },
  { src: "src/30-container-line.css" },
  { generated: "remap-ui" },
];

const placeholderUrl = "url('file:///C:/Users/you/Pictures/icons/work.png')";

/**
 * Hand-written preferences. Slot and remap prefs are appended by the build.
 * Types and fields follow Sine (CosmoCreeper/Sine src/core/preferences.sys.mjs):
 * `separator` and `conditions` are Sine-only; Zen's native Mods skip unknown types.
 * Labels are inserted into XUL markup by Sine, so avoid double quotes, <, >, * and ~ in them.
 */
export const OPTIONS = [
  // js/zcci.uc.mjs inserts the by-name container list right after this separator
  // and hides the hint below. Without the JS layer, the hint explains why.
  { type: "separator", id: "zcci-anchor", label: "Container icons" },
  {
    type: "text",
    id: "zcci-js-hint",
    label:
      "To choose icons by container name with a file picker, turn on Sine's setting 'Enable installing JS from unofficial sources', then restart Zen. Until then, use the container ID slots below.",
  },
  { type: "separator", label: "Appearance" },
  {
    property: `${PREFIX}.placement`,
    label: "Where to draw the custom icon on a tab",
    type: "dropdown",
    placeholder: false,
    defaultValue: "before-favicon",
    options: [
      { label: "Before the favicon", value: "before-favicon" },
      { label: "Replace the favicon", value: "replace-favicon" },
      { label: "Badge on the favicon corner", value: "badge" },
      { label: "After the tab title", value: "after-label" },
    ],
  },
  {
    property: `${PREFIX}.size`,
    label: "Icon size (badges are always 10px)",
    type: "dropdown",
    placeholder: false,
    defaultValue: "16",
    options: [
      { label: "12px", value: "12" },
      { label: "14px", value: "14" },
      { label: "16px", value: "16" },
      { label: "20px", value: "20" },
    ],
  },
  {
    property: `${PREFIX}.tint`,
    label: "Fill custom icons with the container colour (single-colour silhouette)",
    type: "checkbox",
    defaultValue: false,
  },
  {
    property: `${PREFIX}.hide_container_line`,
    label: "Hide the container colour line on tabs that show a custom icon",
    type: "checkbox",
    defaultValue: false,
  },
  { type: "separator", label: "Where custom icons appear" },
  {
    property: `${PREFIX}.show_on_pinned`,
    label: "Show on pinned tabs",
    type: "checkbox",
    defaultValue: true,
  },
  {
    property: `${PREFIX}.show_on_essentials`,
    label: "Show on Essentials (always as a badge)",
    type: "checkbox",
    defaultValue: true,
  },
  {
    property: `${PREFIX}.collapsed_mode`,
    label: "In the collapsed (icon-only) sidebar",
    type: "dropdown",
    placeholder: false,
    defaultValue: "badge",
    options: [
      { label: "Show as a badge", value: "badge" },
      { label: "Hide", value: "hide" },
    ],
  },
  // js/zcci.uc.mjs inserts the per-space settings right after this separator and
  // hides the hint below. Dynamic spaces need the JS layer; there is no CSS fallback.
  { type: "separator", id: "zcci-dynamic-anchor", label: "Dynamic spaces" },
  {
    type: "text",
    id: "zcci-dynamic-hint",
    label:
      "A dynamic space asks which container to use for each new tab. It needs Sine's setting 'Enable installing JS from unofficial sources' turned on, then a restart of Zen.",
  },
  { type: "separator", label: "Links from other apps" },
  {
    property: `${PREFIX}.external_chooser`,
    label:
      "Ask which space to open links from other apps in (and which container, for a dynamic space). A matching Space routing rule still decides first. Needs JS allowed in Sine.",
    type: "checkbox",
    defaultValue: false,
  },
];

export const slotPref = (id) => ({
  property: `${PREFIX}.id_${id}`,
  label: `Container ID ${id}`,
  type: "string",
  placeholder: placeholderUrl,
});

export const SLOTS_HEADER = {
  type: "separator",
  label: "Custom icon per container ID (value: url('file:///...'))",
};

export const REMAPS_HEADER = { type: "separator", label: "Icon remaps (by built-in icon)" };

export const SHOW_REMAPS = {
  property: `${PREFIX}.show_remaps`,
  label: "Show icon remap settings",
  type: "checkbox",
  defaultValue: false,
};

export const remapPref = (icon) => ({
  property: `${PREFIX}.icon_${icon}`,
  label: `Replace the built-in ${icon} icon`,
  type: "string",
  placeholder: placeholderUrl,
  conditions: [{ if: { property: SHOW_REMAPS.property, value: true } }],
});
