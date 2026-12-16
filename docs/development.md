# Development Notes

This document contains notes for developers.

## CI

CI will run some checks (mainly on the Python code) for this repo.
See [scripts/check_all.sh](scripts/check_all.sh) for most the checks that are done in CI.

## Building Executables

See [scripts/build_bundled_dist.sh](scripts/build_bundled_dist.sh) for how we build the executables for this project.

Make sure to install this repo/package before building (e.g., `pip install -e .`).
