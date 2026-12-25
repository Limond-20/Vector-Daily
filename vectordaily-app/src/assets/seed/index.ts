import manifestJson from './manifest.json';
import curriculumJson from './curriculum.json';
import level00Json from './level_00.json';
import level01Json from './level_01.json';
import exam00Json from './exam_00.json';
import exam01Json from './exam_01.json';
import { SEED_NOTES } from './notesSeed';
import {
  CurriculumSchema,
  ExamFileSchema,
  ExerciseListSchema,
  ManifestSchema,
  type ValidatedContentBundle,
} from '../../types/content';

export function getSeedContentBundle(): ValidatedContentBundle {
  return {
    manifest: ManifestSchema.parse(manifestJson),
    curriculum: CurriculumSchema.parse(curriculumJson),
    problemsByLevel: {
      0: ExerciseListSchema.parse(level00Json),
      1: ExerciseListSchema.parse(level01Json),
    },
    examsByLevel: {
      0: ExamFileSchema.parse(exam00Json),
      1: ExamFileSchema.parse(exam01Json),
    },
    notesByLevel: SEED_NOTES,
  };
}
