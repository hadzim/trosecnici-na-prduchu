#!/usr/bin/env bash
set -euo pipefail

: "${VEDOS_FTP_HOST:?Set VEDOS_FTP_HOST to the FTP server hostname}"
: "${VEDOS_FTP_USER:?Set VEDOS_FTP_USER to the account restricted to the game directory}"
: "${VEDOS_FTP_PASSWORD:?Set VEDOS_FTP_PASSWORD}"

if [[ ! "$VEDOS_FTP_HOST" =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]]; then
  echo 'VEDOS_FTP_HOST must contain only the hostname shown by VEDOS.' >&2
  exit 1
fi

cd dist
test -s index.html
test -s factory-designs.html

# The FTP account starts inside the game directory. Publish assets before the HTML
# that references them and retain previous assets for browsers with cached pages.
while IFS= read -r -d '' file; do
  path="${file#./}"
  curl --silent --show-error --ssl-reqd --ftp-create-dirs \
    --connect-timeout 15 --max-time 120 --retry 2 \
    --user "$VEDOS_FTP_USER:$VEDOS_FTP_PASSWORD" \
    --upload-file "$file" --url "ftp://$VEDOS_FTP_HOST:21/$path"
  printf 'Uploaded %s\n' "$path"
done < <(find . -type f ! -name '*.html' -print0; find . -type f -name '*.html' -print0)
