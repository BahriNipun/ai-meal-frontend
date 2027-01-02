#!/bin/sh
set -eu

invalid() {
    echo 'MEAL_API_UPSTREAM must be host:port (1-65535)' >&2
    exit 1
}

upstream=${MEAL_API_UPSTREAM:-}
case "$upstream" in
    *[!A-Za-z0-9.:-]*) invalid ;;
esac
printf '%s\n' "$upstream" | grep -Eq '^[A-Za-z0-9][A-Za-z0-9.-]*:[1-9][0-9]{0,4}$' || invalid
[ "${upstream##*:}" -le 65535 ] || invalid

tenant=${ENTRA_TENANT_ID:-}
client=${ENTRA_CLIENT_ID:-}
api=${ENTRA_API_CLIENT_ID:-f4b83178-2f1b-4864-9d4f-013a00170e55}
case "$tenant$client$api" in
    *[!0-9a-fA-F-]*) echo "Invalid Entra ID" >&2; exit 1 ;;
esac
printf '{"tenantId":"%s","clientId":"%s","apiClientId":"%s"}\n' "$tenant" "$client" "$api" > /tmp/auth-config.json

sed "s/@UPSTREAM@/$upstream/g" /etc/nginx/meal-web.conf.template > /tmp/nginx.conf
exec nginx -e stderr -c /tmp/nginx.conf -g 'daemon off;'
