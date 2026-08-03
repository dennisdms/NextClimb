# Build & publish the container image (ticket 06).
#
# IMAGE is required and has no default — there is no hardcoded registry. Pass the
# full image reference on the command line, e.g.:
#
#   make image IMAGE=registry.example.com/rockclimbing-tracker:latest
#   make push  IMAGE=registry.example.com/rockclimbing-tracker:latest

.PHONY: image push require-image

require-image:
ifndef IMAGE
	$(error IMAGE is required, e.g. `make $(MAKECMDGOALS) IMAGE=registry/rockclimbing-tracker:latest`)
endif

image: require-image
	docker build -t "$(IMAGE)" .

push: require-image
	docker push "$(IMAGE)"
