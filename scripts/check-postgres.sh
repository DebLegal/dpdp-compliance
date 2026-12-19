set -eu
export POSTGRES_PASSWORD=$(openssl rand -hex 24)
docker compose config --quiet
container=$(docker run --rm -d -e POSTGRES_PASSWORD -p 127.0.0.1:55439:5432 --tmpfs /var/lib/postgresql/data postgres:17)
trap 'docker stop "$container" > /dev/null' EXIT
for i in {1..40}; do if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi; sleep 1; done
export DATABASE_URL="postgresql://postgres:$POSTGRES_PASSWORD@127.0.0.1:55439/postgres"
export DESK_DIR=$(mktemp -d)
npm run setup
npm run setup
npm run sample
npm run sample
node --import tsx --input-type=module <<'JS'
import {save,read,close} from './db.ts'
import assert from 'node:assert/strict'
const a=await read(),b=await read()
assert.equal(a.body.clients.length,2)
a.body.clients[0].name='Fictional replacement'
await save(a)
await assert.rejects(save(b))
assert.deepEqual((await read()).body,a.body)
console.log('Postgres CAS passed')
await close()
JS
