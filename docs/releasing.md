# Releasing

Sine installs from `main` and only offers an update when `updatedAt` in `theme.json` gets newer (`version` is display-only). So merging to `main` **is** the release.

1. Work on a branch; open a PR.
2. Test the branch in Sine with `mrsafalpiya/zen-container-custom-icon/tree/<branch>` and run [TESTING.md](../TESTING.md).
3. In the PR, before merging:
   - set `version` and `updatedAt` in `theme.json`. Use a full UTC timestamp (`date -u +%Y-%m-%dT%H:%M:%SZ`): Sine compares it with `new Date()` and only updates when it is strictly newer, so two releases on the same day need different times;
   - move the CHANGELOG entry from Unreleased to the version, with today's date;
   - run `node scripts/build.mjs`.
4. Merge, then tag the merge commit: `git tag v<version> && git push origin v<version>`.
