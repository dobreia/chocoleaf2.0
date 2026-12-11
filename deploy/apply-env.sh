#!/usr/bin/env bash
set -euo pipefail

export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
node_dir=/opt/chocoleaf-node24/bin
site=https://www.chocoleaf.hu
unit=chocoleaf.service

if (( EUID != 0 )); then
    echo 'Ezt a ChocoLeaf szerver root munkamenetében futtasd.' >&2
    exit 1
fi

if (( $# > 1 )) || [[ ${1:-} != "" && ${1:-} != --check ]]; then
    echo 'Használat: chocoleaf-apply-env [--check]' >&2
    exit 1
fi

# Use the same lock as the GitHub Actions deployer.
exec 9>>/run/lock/chocoleaf-deploy.lock
if ! flock -w 10 9; then
    echo 'Telepítés vagy másik újraindítás fut. Próbáld újra annak befejezése után.' >&2
    exit 1
fi

cd /var/www/chocoleaf-current/backend
run_node_as_app() {
    runuser -u chocoleaf -- env -i NODE_ENV=production "$node_dir/node" "$@"
}

echo 'ChocoLeaf-beállítások ellenőrzése…'
mode=$(run_node_as_app -e '
    const config = require("dotenv").config({ path: ".env", quiet: true });
    if (config.error) throw new Error("A ChocoLeaf .env fájlja nem olvasható.");
    require("./src/lib/siteConfig")();
    const mode = require("./src/payments/providers").provider();
    if (mode === "transfer") require("./src/domain/transfers").configuration();
    process.stdout.write(mode);
')

if [[ $mode == stripe ]]; then
    run_node_as_app src/payments/check.js
fi

echo "Beállított fizetési mód: $mode"
if [[ ${1:-} == --check ]]; then
    echo 'Az ellenőrzés sikerült. A szolgáltatás fut tovább.'
    exit 0
fi

echo 'ChocoLeaf újraindítása…'
systemctl restart "$unit"

for (( attempt=0; attempt<12; attempt++ )); do
    if curl --fail --silent --max-time 3 "$site/api/health" >/dev/null &&
       config=$(curl --fail --silent --max-time 3 "$site/api/payments/config") &&
       active_mode=$("$node_dir/node" -p 'JSON.parse(require("node:fs").readFileSync(0, "utf8")).provider' <<<"$config" 2>/dev/null) &&
       [[ $active_mode == "$mode" ]]; then
        echo "A ChocoLeaf elérhető. Aktív fizetési mód: $active_mode"
        exit 0
    fi
    sleep 2
done

echo 'Az újraindítás után az éles oldal állapotát vagy fizetési módját nem sikerült igazolni.' >&2
exit 1
