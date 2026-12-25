import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ManifestSchema,
  validateContentBundle,
  type ContentValidationResult,
} from '../schemas/content.schema.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export function loadAndValidateContentDir(contentRoot: string): ContentValidationResult {
  const manifestPath = join(contentRoot, 'manifest.json');
  const rawManifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));

  const manifestParsed = ManifestSchema.safeParse(rawManifest);
  if (!manifestParsed.success) {
    return {
      ok: false,
      errors: manifestParsed.error.issues.map((issue) => ({
        scope: `manifest.json:${issue.path.join('.')}`,
        message: issue.message,
      })),
    };
  }

  const curriculumPath = join(contentRoot, manifestParsed.data.curriculumPath);
  const rawCurriculum = JSON.parse(readFileSync(curriculumPath, 'utf-8'));

  const problemsByLevel: Record<number, unknown> = {};
  const examsByLevel: Record<number, unknown> = {};
  const notesByLevel: Record<number, string> = {};

  for (const entry of manifestParsed.data.levels) {
    if (entry.problemsPath) {
      problemsByLevel[entry.level] = JSON.parse(
        readFileSync(join(contentRoot, entry.problemsPath), 'utf-8')
      );
    }
    if (entry.examPath) {
      examsByLevel[entry.level] = JSON.parse(
        readFileSync(join(contentRoot, entry.examPath), 'utf-8')
      );
    }
    if (entry.notesPath) {
      notesByLevel[entry.level] = readFileSync(join(contentRoot, entry.notesPath), 'utf-8');
    }
  }

  return validateContentBundle({
    manifest: rawManifest,
    curriculum: rawCurriculum,
    problemsByLevel,
    examsByLevel,
    notesByLevel,
  });
}

function main() {
  const contentRoot = resolve(__dirname, '..');
  const result = loadAndValidateContentDir(contentRoot);

  if (!result.ok) {
    console.error('❌ Validación fallida en vectordaily-content:');
    for (const err of result.errors) {
      console.error(`  - [${err.scope}] ${err.message}`);
    }
    process.exit(1);
  }

  const problemLevels = Object.keys(result.data.problemsByLevel).length;
  const totalExercises = Object.values(result.data.problemsByLevel).reduce(
    (sum, list) => sum + list.length,
    0
  );
  const examLevels = Object.keys(result.data.examsByLevel).length;
  const totalExamExercises = Object.values(result.data.examsByLevel).reduce(
    (sum, exam) => sum + exam.ascensionPool.length + exam.skipPool.length,
    0
  );
  const notesLevels = Object.keys(result.data.notesByLevel).length;

  console.log('✅ vectordaily-content válido');
  console.log(`   Manifest version: ${result.data.manifest.version}`);
  console.log(`   Niveles en currículo: ${result.data.curriculum.levels.length} (0..7)`);
  console.log(`   Bancos de problemas: ${problemLevels} niveles (${totalExercises} ejercicios)`);
  console.log(`   Bancos de exámenes: ${examLevels} niveles (${totalExamExercises} preguntas)`);
  console.log(`   Apuntes Markdown: ${notesLevels} niveles`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(__filename)) {
  main();
}
