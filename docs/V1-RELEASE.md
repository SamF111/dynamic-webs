# Dynamic Webs 1.0 release notes

## 1.0.1

- Fixed [#9](https://github.com/SamF111/dynamic-webs/issues/9). Selecting Dynamic Webs on a Token or Prototype Token in Foundry 14 now switches tabs without opening the world's login page in a browser.
- Fixed a Foundry 14 error when saving and closing a Token or Prototype Token with the Dynamic Webs tab selected.
- Fixed overlapping Token tabs and a Region tab that could show the wrong controls after a refresh with Ambient Critters enabled.
- Removed the private GM welcome message and the Ambient Critters link in module settings. Existing chat history and user flags are untouched. Shared Region tags and the public API still work as before.

## 1.0.0

Dynamic Webs remains a standalone module. Ambient Critters is an optional companion, never a required dependency. Existing APIs, macros and diagnostic observers retain their signatures, result shapes and immutable snapshots.

Movement diagnostics now freeze their query-owned objects directly. Each callback still receives a fresh, deeply frozen snapshot with ordinary object prototypes and the same fields. Observer failures remain isolated and nested queries are safe. This reduces opt-in profiling overhead; normal gameplay does not create these diagnostics.

The installed manifest uses the latest published GitHub release for update checks. Its download URL and the manifest URL submitted to the Foundry package directory point to the specific release.
