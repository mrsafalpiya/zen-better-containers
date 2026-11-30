# Zen Container Custom Icon

A Zen Browser mod that lets each container show a user-chosen image instead of (or alongside) its built-in glyph.

## Language

**Container**:
A Firefox container: a named, coloured browsing identity with its own cookies and storage, identified by a numeric ID.
_Avoid_: contextual identity, user context (except when naming the Firefox APIs that use those words)

**Built-in icon**:
One of the fixed, named glyphs Firefox ships for containers (fingerprint, briefcase, … fence).
_Avoid_: icon type, container icon (ambiguous)

**Custom icon**:
The user's own image file assigned to one container.
_Avoid_: icon image, container image, icon (ambiguous)

**Picked icon**:
A custom icon chosen by container name in the mod's own picker and kept in the mod's icon folder; it takes precedence over a slot and an icon remap.
_Avoid_: mapped icon, JS icon

**Slot**:
One fixed preference that holds the custom icon for the container with a specific ID.
_Avoid_: ID pref, mapping entry

**Icon remap**:
Replacing a built-in icon's image wherever that built-in icon is shown, regardless of which container uses it.
_Avoid_: icon override, type remap

**Placement**:
Where on a tab the custom icon is drawn relative to the favicon and label.
_Avoid_: position, mode

**Badge**:
A placement where a small custom icon overlaps the corner of the favicon; always used where a tab shows no label (Essentials, collapsed sidebar).
_Avoid_: overlay, corner icon

**Container line**:
The coloured bar drawn on a tab to show its container's colour.
_Avoid_: indicator, context line, default container indicator

**Silhouette tint**:
Drawing a custom icon as a single-colour shape filled with its container's colour, using only the image's transparency.
_Avoid_: tint SVG, context fill
