#!/bin/sh
# Render the nginx config template and start nginx.
#
# apps/admin/nginx.conf.template is processed with envsubst, substituting
# ONLY ${INTERNAL_AUTH_TOKEN} (whitelisted) so nginx's own runtime variables
# ($uri, $host, $scheme, ...) pass through untouched. The rendered config is
# written to /tmp (world-writable) because the container runs as the non-root
# nginx user and cannot overwrite /etc/nginx.
#
# When INTERNAL_AUTH_TOKEN is empty, the X-Internal-Auth header line is
# dropped entirely: an empty proxy_set_header value is invalid nginx syntax,
# and the backend skips the header check when its own INTERNAL_AUTH_TOKEN
# is empty anyway.
set -eu

: "${INTERNAL_AUTH_TOKEN:=}"
export INTERNAL_AUTH_TOKEN

envsubst '${INTERNAL_AUTH_TOKEN}' \
    < /etc/nginx/nginx.conf.template \
    > /tmp/nginx.conf

if [ -z "$INTERNAL_AUTH_TOKEN" ]; then
    sed -i '/X-Internal-Auth/d' /tmp/nginx.conf
fi

exec nginx -c /tmp/nginx.conf -g 'daemon off;'