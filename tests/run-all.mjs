// Testes de ponta a ponta num Chrome/Edge de verdade (só precisa do Node instalado).
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
let fail = 0;
for (const f of ['edicao.test.mjs', 'apresentacao-e-salvamento.test.mjs', 'caneta-e-inicio.test.mjs']) {
  console.log('\n=== ' + f);
  try { execFileSync(process.execPath, [path.join(here, f)], { stdio: 'inherit' }); } catch (e) { fail++; }
}
process.exit(fail ? 1 : 0);
