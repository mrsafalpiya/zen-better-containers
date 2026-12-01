# Zen Better Containers

A Zen Browser mod that improves containers: a user-chosen image for each container, spaces whose new tabs ask which container to use, and a choice of space and container for links from other apps.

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
A custom icon chosen by container name in the mod's own icon picker and kept in the mod's icon folder; it takes precedence over a slot and an icon remap.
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

**Space**:
A Zen space: a named group of tabs the user switches between in the sidebar.
_Avoid_: workspace (except when naming the Zen code that uses that word)

**Default container**:
The one container a space gives every new tab in it.
_Avoid_: space container, workspace container

**Dynamic space**:
A space with no default container, where each new blank tab asks which of its allowed containers to use.
_Avoid_: dynamic container, true dynamic container, container-per-tab space

**Allowed containers**:
The containers a dynamic space offers when a new tab is opened in it; set per space, and may include "No container".
_Avoid_: container list, selected containers

**Container chooser**:
The prompt that asks which allowed container a new tab should open in, filtered as the user types, with the most likely container already highlighted.
_Avoid_: container picker, container menu (the icon picker is a different thing)

**Space chooser**:
The prompt that asks which space a link opened from another app should open in.
_Avoid_: space picker, workspace selector

**External link**:
A link opened in Zen from another app (mail client, chat app, terminal), not from a page or the browser's own UI.
_Avoid_: outside link, OS link

**Space routing**:
Zen's own rules that send links from other apps to a particular space; a matching rule wins over the space chooser.
_Avoid_: link routing, routes

**Little Window**:
Zen's small floating window where it opens links from other apps when no space routing rule matches; the space chooser replaces it.
_Avoid_: popup window, mini window

**Silhouette tint**:
Drawing a custom icon as a single-colour shape filled with its container's colour, using only the image's transparency.
_Avoid_: tint SVG, context fill
