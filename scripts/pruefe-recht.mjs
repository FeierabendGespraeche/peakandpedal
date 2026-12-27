// A store version needs a named publisher. Stops the build with a clear message instead of a rejection weeks later.
import { runnerImport } from 'vite';
const { module: L } = await runnerImport('./src/lib/legal.ts');
if (!L.complete) { console.error('::error file=rechtliches.json::Bitte Name, Straße, Ort und E-Mail eintragen. Ohne sie sind Datenschutzerklärung und Impressum ungültig.'); process.exit(1); } console.log('Angaben zum Herausgeber vollständig.');
