#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# Đọc cây Git trước khi dọn để có thể tạo lại gói từ bất kỳ bản phát hành nào.
revision=cada4aa3d6c9bd53617601503dc372ccc7f61325
mapfile -t paths < scripts/research-artifact-files.txt
test "${#paths[@]}" -gt 0

mkdir -p release-research
git archive --format=tar "$revision" -- "${paths[@]}" | gzip -n > release-research/quantlens-research.tar.gz
(
  cd release-research
  sha256sum quantlens-research.tar.gz > quantlens-research.tar.gz.sha256
)
