import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useVectorDB } from '../src/db/DatabaseProvider';
import {
  getCachedExamForLevel,
  getRoadmapData,
  recordExamSubmission,
  type RecordExamResult,
  type RoadmapLevelItem,
} from '../src/db/client';
import type { ExamAnswerItem, SelfEvalOutcome } from '../src/progression/progressionEngine';
import {
  buildExamSession,
  type ExamQuestionItem,
  type ExamType,
} from '../src/engine/examEngine';
import { ExerciseRenderer } from '../src/components/exercises/ExerciseRenderer';

type Stage = 'loading' | 'ineligible' | 'intro' | 'active' | 'result';

export default function ExamScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ levelId?: string; examType?: string }>();
  const levelId = Number(params.levelId ?? 0);
  const examType: ExamType = params.examType === 'skip' ? 'skip' : 'ascension';

  const { db, refresh } = useVectorDB();
  const [stage, setStage] = useState<Stage>('loading');
  const [levelItem, setLevelItem] = useState<RoadmapLevelItem | null>(null);
  const [questions, setQuestions] = useState<ExamQuestionItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<ExamAnswerItem[]>([]);
  const [currentAnswered, setCurrentAnswered] = useState<boolean>(false);
  const [finalResult, setFinalResult] = useState<RecordExamResult | null>(null);
  const [ineligibleReason, setIneligibleReason] = useState<string>('');

  useEffect(() => {
    if (!db) return;
    let active = true;
    (async () => {
      const [roadmap, cachedExam] = await Promise.all([
        getRoadmapData(db),
        getCachedExamForLevel(db, levelId),
      ]);
      if (!active) return;

      const entry = roadmap.find((r) => r.curriculum.level === levelId) ?? null;
      setLevelItem(entry);

      if (!entry) {
        setIneligibleReason('Nivel no encontrado en el currículo.');
        setStage('ineligible');
        return;
      }

      if (examType === 'ascension' && !entry.ascension.eligible) {
        if (entry.ascension.remediationRequired) {
          setIneligibleReason(
            'Resuelve 1 ejercicio de refuerzo en este nivel antes de reintentar el Examen de Ascenso.'
          );
        } else if (entry.ascension.masteryPoints < entry.ascension.targetMasteryPoints) {
          setIneligibleReason(
            `Necesitas llegar a ${entry.ascension.targetMasteryPoints} PD (actual: ${entry.ascension.masteryPoints} PD).`
          );
        } else {
          setIneligibleReason(
            `Cubre los sub-temas pendientes antes del Ascenso (${entry.ascension.missingSubtopics.join(', ')}).`
          );
        }
        setStage('ineligible');
        return;
      }

      if (examType === 'skip' && !entry.skip.eligible) {
        if (entry.skip.reason === 'cooldown_active') {
          setIneligibleReason(
            `Examen de Salto en espera. Practica ${entry.skip.practiceRemaining} ejercicio(s) más o espera 24 h.`
          );
        } else {
          setIneligibleReason('El Examen de Salto solo está disponible en tu nivel en progreso.');
        }
        setStage('ineligible');
        return;
      }

      const built = buildExamSession({
        levelId,
        examType,
        cachedExam,
        curriculumLevel: entry.curriculum,
        seed: Date.now(),
      });

      if (!built || built.length === 0) {
        setIneligibleReason(
          'Aún no hay banco de examen descargado para este nivel. Sincroniza desde GitHub en Perfil.'
        );
        setStage('ineligible');
        return;
      }

      setQuestions(built);
      setStage('intro');
    })();

    return () => {
      active = false;
    };
  }, [db, examType, levelId]);

  const handleQuestionComplete = (outcome: {
    correct?: boolean;
    selfEvalOutcome?: SelfEvalOutcome;
  }) => {
    const q = questions[currentIdx];
    if (!q || currentAnswered) return;

    const isCorrect =
      outcome.correct !== undefined
        ? outcome.correct
        : outcome.selfEvalOutcome === 'mastered';

    setAnswers((prev) => [
      ...prev,
      {
        exerciseId: q.exercise.id,
        subtopicId: q.exercise.subtopicId,
        correct: isCorrect,
        source: q.source,
      },
    ]);
    setCurrentAnswered(true);
  };

  const handleNextOrFinish = async () => {
    if (!db) return;
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setCurrentAnswered(false);
      return;
    }

    const res = await recordExamSubmission(db, {
      levelId,
      examType,
      answers,
    });
    setFinalResult(res);
    setStage('result');
    refresh();

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(
        res.passed
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Warning
      ).catch(() => {});
    }
  };

  if (stage === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-canvas p-6">
        <ActivityIndicator size="large" color="#38BDF8" />
        <Text className="mt-3 text-xs text-slate-400">Preparando examen…</Text>
      </View>
    );
  }

  if (stage === 'ineligible') {
    return (
      <View className="flex-1 items-center justify-center bg-canvas p-6 gap-4">
        <View className="w-full rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5">
          <Text className="text-lg font-bold text-amber-300">Examen no disponible aún</Text>
          <Text className="mt-2 text-sm leading-5 text-slate-200">{ineligibleReason}</Text>
        </View>
        <Pressable
          onPress={() => router.back()}
          className="w-full items-center rounded-xl bg-accentDeep py-3.5"
        >
          <Text className="text-sm font-bold text-white">Volver a Ruta</Text>
        </Pressable>
      </View>
    );
  }

  if (stage === 'intro') {
    const isAscension = examType === 'ascension';
    return (
      <ScrollView className="flex-1 bg-canvas" contentContainerClassName="p-4 pb-10 gap-5">
        <View
          className={`rounded-2xl border p-5 ${
            isAscension
              ? 'border-emerald-500/40 bg-emerald-500/10'
              : 'border-amber-500/40 bg-amber-500/10'
          }`}
        >
          <Text className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Nivel {levelId} · {levelItem?.curriculum.title}
          </Text>
          <Text className="mt-1 text-2xl font-bold text-slate-100">
            {isAscension ? '🏆 Examen de Ascenso (A + C)' : '⚡ Examen de Salto (Opción B)'}
          </Text>
          <Text className="mt-2 text-sm leading-6 text-slate-200">
            {isAscension
              ? `Responde ${questions.length} preguntas sin pistas. Apruebas con ≥ 80% y ganas +100 XP, insignia de módulo, +1 congelador de racha y acceso al Nivel ${Math.min(levelId + 1, 7)}.`
              : `Responde ${questions.length} preguntas (1 por cada sub-tema) sin pistas. Apruebas con ≥ 90% (o 100% de sub-temas). No penaliza tu racha si fallas.`}
          </Text>
        </View>

        <View className="rounded-2xl border border-slate-800 bg-surface p-4 gap-2">
          <Text className="text-sm font-bold text-slate-100">Reglas del intento</Text>
          <Text className="text-xs leading-5 text-slate-300">
            • Sin pistas ni reintentos por pregunta.
          </Text>
          <Text className="text-xs leading-5 text-slate-300">
            •{' '}
            {isAscension
              ? 'Si fallas, conservas tus PD y tras 1 ejercicio de refuerzo podrás reintentar.'
              : 'Si fallas, tu racha queda intacta y podrás reintentar tras 24 h o practicar 2 ejercicios.'}
          </Text>
        </View>

        <Pressable
          onPress={() => setStage('active')}
          className={`items-center rounded-xl py-4 ${
            isAscension ? 'bg-emerald-600' : 'bg-amber-600'
          }`}
        >
          <Text className="text-base font-bold text-white">Comenzar Examen</Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (stage === 'result' && finalResult) {
    const pct = Math.round(finalResult.scoreRatio * 100);
    const correctCount = answers.filter((a) => a.correct).length;
    const isAscension = finalResult.examType === 'ascension';
    const firstWeakSubtopic = finalResult.recommendedSubtopics[0];

    return (
      <ScrollView className="flex-1 bg-canvas" contentContainerClassName="p-4 pb-12 gap-5">
        <View
          className={`rounded-2xl border p-5 ${
            finalResult.passed
              ? 'border-emerald-500/50 bg-emerald-500/15'
              : 'border-rose-500/50 bg-rose-500/10'
          }`}
        >
          <Text className="text-3xl font-bold text-slate-100">
            {finalResult.passed
              ? isAscension
                ? '🏆 ¡Nivel Dominado!'
                : '⚡ ¡Aprobado por Salto!'
              : 'Sigue practicando'}
          </Text>
          <Text className="mt-2 text-lg font-bold text-slate-200">
            Puntaje: {pct}% ({correctCount}/{answers.length})
          </Text>
          {finalResult.passed ? (
            <Text className="mt-2 text-sm leading-5 text-emerald-200">
              {isAscension
                ? `Desbloqueaste el Nivel ${finalResult.nextLevelId}, ganaste +${finalResult.xpAwarded} XP${
                    finalResult.freezeAwarded ? ' y +1 congelador de racha' : ''
                  }.`
                : `Saltaste directo al Nivel ${finalResult.nextLevelId}. El Nivel ${levelId} queda disponible para repasar cuando quieras.`}
            </Text>
          ) : (
            <Text className="mt-2 text-sm leading-5 text-rose-200">
              {isAscension
                ? 'Conservaste todos tus PD. Resuelve 1 ejercicio de refuerzo en este nivel y vuelve a intentarlo.'
                : 'Tu racha quedó intacta. Repasa los sub-temas recomendados y reintenta en 24 h o tras practicar 2 ejercicios.'}
            </Text>
          )}
        </View>

        <View className="rounded-2xl border border-slate-800 bg-surface p-4 gap-2">
          <Text className="text-sm font-bold text-slate-100">Resumen por pregunta</Text>
          {answers.map((ans, idx) => (
            <View
              key={`${ans.exerciseId}-${idx}`}
              className="flex-row items-center justify-between rounded-xl bg-slate-900/70 px-3 py-2"
            >
              <Text className="text-xs text-slate-300">
                P{idx + 1} · {ans.subtopicId}
              </Text>
              <Text
                className={`text-xs font-bold ${ans.correct ? 'text-emerald-300' : 'text-rose-300'}`}
              >
                {ans.correct ? '✓ Correcta' : '✕ Por reforzar'}
              </Text>
            </View>
          ))}
        </View>

        {!finalResult.passed && firstWeakSubtopic ? (
          <Pressable
            onPress={() =>
              router.replace({
                pathname: '/solve',
                params: {
                  mode: 'practice',
                  levelId: String(levelId),
                  subtopicId: firstWeakSubtopic,
                  difficulty: 'agile',
                },
              })
            }
            className="items-center rounded-xl bg-accentDeep py-3.5"
          >
            <Text className="text-sm font-bold text-white">
              Practicar refuerzo ({firstWeakSubtopic})
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => router.back()}
          className="items-center rounded-xl border border-slate-700 bg-slate-900 py-3.5"
        >
          <Text className="text-sm font-bold text-slate-100">Volver a Ruta</Text>
        </Pressable>
      </ScrollView>
    );
  }

  const currentQuestion = questions[currentIdx]!;
  const isLast = currentIdx + 1 === questions.length;

  return (
    <ScrollView
      className="flex-1 bg-canvas"
      contentContainerClassName="p-4 pb-12"
      keyboardShouldPersistTaps="handled"
    >
      <ExerciseRenderer
        key={currentQuestion.exercise.id}
        exercise={currentQuestion.exercise}
        source={currentQuestion.source}
        mode="practice"
        attemptResult={null}
        examMode
        examProgress={{ current: currentIdx + 1, total: questions.length }}
        onComplete={handleQuestionComplete}
        onNext={handleNextOrFinish}
        onClose={() => router.back()}
        examFooter={
          currentAnswered ? (
            <Pressable
              onPress={handleNextOrFinish}
              className="items-center rounded-xl bg-accentDeep py-3.5"
            >
              <Text className="text-sm font-bold text-white">
                {isLast ? 'Finalizar examen y ver resultado' : 'Siguiente pregunta'}
              </Text>
            </Pressable>
          ) : null
        }
      />
    </ScrollView>
  );
}
