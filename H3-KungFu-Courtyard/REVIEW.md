# Verification and publication scope

This package shares the recorded workflows, prompts and input assets. It does not distribute third-party model weights, node code, music or private voice references.

## Static checks

- All 29 JSON files parse.
- All six UI graphs have consistent link endpoints and input/output slots; API references resolve to existing nodes.
- All ten bundled input files match the SHA256 values in `provenance/assets.json`.
- Documentation relative links and publication files were checked. No absolute Windows paths or credential patterns were found.
- The graphs preserve the recorded settings. This packaging check does not claim a new generation run on a fresh installation.

## Compatibility and rights boundaries

Install matching H3-era nodes and select locally acquired weights. See [DEPENDENCIES.md](DEPENDENCIES.md) for exact filenames, provider revisions and unresolved acquisition/license details. In particular, the Singularity adaptation source and some exact weight hashes remain unverified. No weights are bundled or granted a new license here.

Recorded runtime wrappers are disclosed in the dependency notes. Check class names, port schemas and dynamic reference inputs against `provenance/node-schemas.json`; newer node versions may differ. The six API files and UI files serve different import/submission paths.

The skill repositories have separate licenses. This workflow publication does not relicense H3 Fight's noncommercial library or imply that every dependency is approved for commercial use.
