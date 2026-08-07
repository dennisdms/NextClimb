# Build & publish the container image (ticket 06).
#
# IMAGE is required and has no default — there is no hardcoded registry. Pass the
# full image reference on the command line, e.g.:
#
#   make image IMAGE=registry.example.com/rockclimbing-tracker:latest
#   make push  IMAGE=registry.example.com/rockclimbing-tracker:latest
#
# `make image` builds a single-arch image for your host and loads it into the
# local Docker for testing. `make push` builds each architecture, pushes it, and
# stitches them into ONE multi-arch manifest, so a single tag runs on both an
# x86_64 box (e.g. a ThinkPad) and an arm64 host (e.g. an Apple Silicon Mac).

# Architectures published under the manifest, as bare `docker` platform arches
# (space-separated). Override to add/drop targets:
#   make push IMAGE=... ARCHES="amd64 arm64"
ARCHES ?= amd64 arm64

# Build on the docker-driver buildx builder (named after the active docker
# context), NOT a docker-container builder. This matters for cross-arch builds on
# Apple Silicon: the docker driver runs foreign-arch RUN steps through the VM's
# binfmt — i.e. Rosetta — whereas the docker-container driver bundles its own
# QEMU, which segfaults Node during `pnpm build` and core-dumps `pnpm install`
# (uv__io_poll assertion). Enable Rosetta once (requires colima vmType: vz):
#   colima stop && colima start --vz-rosetta
BUILDER ?= $(shell docker context show 2>/dev/null)

.PHONY: image push require-image

require-image:
ifndef IMAGE
	$(error IMAGE is required, e.g. `make $(MAKECMDGOALS) IMAGE=registry/rockclimbing-tracker:latest`)
endif

# Single-arch build for the host, loaded into local Docker for testing.
image: require-image
	docker buildx build -t "$(IMAGE)" --load .

# Build each arch (the docker driver can't push a manifest list itself, so we
# build + push per-arch, then combine). The `$(IMAGE)-<arch>` tags are the
# intermediate per-arch images; `$(IMAGE)` is the multi-arch manifest that
# clients actually pull.
push: require-image
	@for arch in $(ARCHES); do \
	  echo ">> building & pushing linux/$$arch"; \
	  docker buildx build --builder "$(BUILDER)" --platform "linux/$$arch" \
	    -t "$(IMAGE)-$$arch" --load . || exit 1; \
	  docker push "$(IMAGE)-$$arch" || exit 1; \
	done
	docker buildx imagetools create -t "$(IMAGE)" \
	  $(foreach arch,$(ARCHES),"$(IMAGE)-$(arch)")
