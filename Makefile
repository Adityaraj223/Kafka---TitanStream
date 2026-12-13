.PHONY: build test dev
build test:
	mvn clean verify
dev:
	bash scripts/titanstream server data 9092
