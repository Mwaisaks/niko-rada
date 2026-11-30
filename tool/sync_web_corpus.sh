#!/usr/bin/env sh
# Copies the single source of truth for the corpus into the web companion, byte for byte, and prints both hashes.
# web/test/rag.test.mjs fails if the two files differ, so a corpus edit without a re-sync turns the web tests red.
set -eu
cd "$(dirname "$0")/.."
mkdir -p web/corpus
cp assets/corpus/cards.jsonl web/corpus/cards.jsonl
sha256sum assets/corpus/cards.jsonl web/corpus/cards.jsonl
