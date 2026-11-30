# CSS slots keyed by container ID, with an additive JS layer that takes precedence

CSS cannot compare an attribute against a variable, so the CSS-only layer exposes a fixed number of slots (30, set by one build constant), each keyed by a literal container ID rather than by name or list position. The optional JS layer stores its own mapping in `mod.zcci.map`, never writes to the slots, and wins over a slot when both cover the same container; if the JS layer is absent or fails, the slots keep working unchanged.

## Consequences

- Firefox does not reuse container IDs (except when the user turns containers off, which resets to the defaults; `ContextualIdentityService.sys.mjs:268-277, 320-324` at `FIREFOX_161_0_RELEASE`), so users who have created and deleted many containers can have live IDs above the slot count; the README explains how to check, and raising the count is a one-line build change.
