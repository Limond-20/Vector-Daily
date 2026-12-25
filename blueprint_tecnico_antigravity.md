# Blueprint Técnico: VectorDaily (Android Personal)

Documento de especificación listo para llevar a **Google Antigravity**. Contiene la arquitectura exacta, el esquema de datos para los 8 tipos de ejercicios, las reglas de progresión (Opciones A + C + B), el modelo de base de datos offline y el plan de ejecución por fases sin necesidad de instalar Android Studio.

---

## 1. Resumen de Especificaciones Cerradas

* **Plataforma:** App Nativa para Android construida con **React Native + Expo (TypeScript)**.
* **Cero Android Studio:** Desarrollo y pruebas diarias directamente en tu celular físico con **Expo Go**, y compilación del archivo `.apk` instalable en la nube mediante **EAS Build** (tier gratuito de Expo).
* **Fuente de Contenido:** Repositorio propio en **GitHub** (`vectordaily-content`) con sincronización *offline-first* hacia SQLite local.
* **Niveles y Repaso:** Inicio en **Nivel 0** (cimientos algebraicos) hasta **Nivel 7** (álgebra de Deep Learning), con regreso libre a cualquier nivel desbloqueado para repasar.
* **Selector de Intensidad:** Cada sesión permite elegir entre **Ágil** (mental, 1–3 min), **Cuaderno** (papel y lápiz, 5–12 min) y **Profundo** (análisis largo, 15–25 min).
* **Motor de Progresión (A + C + B):**
  * **Opción A:** Acumular Puntos de Dominio ($\text{PD}$) para desbloquear el **Examen de Ascenso**.
  * **Opción C:** Cada nivel se divide en **sub-temas**; debes practicar al menos 1 ejercicio en cada sub-tema además de llegar a la meta de $\text{PD}$.
  * **Opción B:** Botón de **Examen de Salto** disponible desde $0\text{ PD}$ por si ya dominas el nivel actual.
* **Formatos de Ejercicios:** Los 8 formatos completos soportados por un renderizador unificado.

---

## 2. Arquitectura de Repositorios y Flujo sin Android Studio

Trabajarás con dos repositorios limpios (o un monorepo con dos carpetas principales) para que puedas actualizar problemas y apuntes sin tener que volver a compilar el `.apk`:

```text
1) vectordaily-content/          <-- Contenido vivo en GitHub (editado contigo o con Antigravity)
   ├── manifest.json             # Control de versiones del contenido
   ├── curriculum.json           # Definición de los niveles 0..7 y sus sub-temas (Opción C)
   ├── problems/
   │   ├── level_00.json
   │   ├── level_01.json
   │   └── ...
   ├── exams/
   │   ├── exam_00.json          # Banco de preguntas para Examen de Ascenso y de Salto
   │   └── ...
   ├── notes/
   │   ├── level_00.md           # Resúmenes teóricos en Markdown + LaTeX
   │   └── ...
   └── scripts/
       └── validate_content.ts   # Valida JSON y fórmulas antes de subir a GitHub

2) vectordaily-app/              <-- Código de la App Android (Expo + TypeScript)
   ├── app/                      # Rutas con Expo Router (tabs: Hoy, Ruta, Repaso, Perfil + /solve)
   ├── src/
   │   ├── engine/               # Generador paramétrico Ágil + evaluador de respuestas
   │   ├── progression/          # Lógica A + C + B, rachas, congeladores y bóveda de errores
   │   ├── sync/                 # Cliente GitHub raw/API + caché offline en SQLite
   │   ├── db/                   # Esquema y migraciones de expo-sqlite
   │   ├── components/
   │   │   ├── math/             # Renderizador KaTeX offline + gráficos SVG geométricos
   │   │   └── exercises/        # Los 8 componentes interactivos de ejercicios
   │   └── assets/seed/          # Copia inicial del Nivel 0 y 1 empaquetada para uso offline
   ├── app.json
   └── eas.json                  # Perfil para compilar APK directo en la nube
```

### Cómo probar e instalar en tu Android sin Android Studio
1. **Durante el desarrollo:** Corres `npx expo start` en tu PC y escaneas el código QR desde la app **Expo Go** en tu teléfono Android. Los cambios se ven al instante.
2. **Cuando quieras tu app instalada de forma permanente:** Ejecutas `eas build -p android --profile preview` en la terminal. Los servidores de Expo compilan tu proyecto en unos minutos y te dan un enlace/QR para descargar e instalar el `.apk` directamente en tu celular.
3. **Actualizaciones futuras de problemas:** Como el contenido viene de GitHub, cada vez que agreguemos problemas nuevos o apuntes, tu app los descarga sola al abrirse (sin recompilar el `.apk`).

---

## 3. Contrato de Datos (TypeScript) para los 8 Formatos de Ejercicios

Todos los ejercicios (vengan de GitHub o del motor paramétrico local) comparten una cabecera común y un bloque `payload` tipado por `type`:

```ts
export type Difficulty = 'agile' | 'notebook' | 'deep';

export type ExerciseType =
  | 'numeric_expression' // 1. Número, fracción o expresión con tolerancia
  | 'vector_matrix_fill' // 2. Relleno de vector/matriz o celda de control
  | 'notebook_self_eval' // 3. Cuaderno con checkpoint opcional + autoevaluación Anki
  | 'multi_step'         // 4. Problema multi-paso encadenado
  | 'find_the_error'     // 5. Cazador de errores (tocar línea + razón)
  | 'order_steps'        // 6. Reconstrucción de pasos ordenables
  | 'visual_conceptual'  // 7. Gráfico SVG geométrico o V/F + justificación
  | 'code_bridge';       // 8. Puente Álgebra <-> NumPy / PyTorch

export interface BaseExercise {
  id: string;
  level: number;              // 0..7
  subtopicId: string;         // Clave del sub-tema (requerido para Opción C)
  difficulty: Difficulty;
  type: ExerciseType;
  title: string;
  statementLatex: string;
  aiContext: string;          // Tarjeta "¿Dónde se usa esto en IA?"
  hintsLatex: string[];       // 1 a 3 pistas progresivas
  solutionStepsLatex: string[];
  estimatedMinutes: number;
  payload: ExercisePayload;
}
```

### Detalle del `payload` por cada formato

```ts
export type ExercisePayload =
  // 1. Numérico / Fracción / Expresión exacta
  | {
      kind: 'numeric_expression';
      acceptedAnswers: string[]; // Ej: ["3/5", "0.6"]
      numericValue?: number;     // Para validar con tolerancia
      tolerance?: number;        // Ej: 0.01
    }

  // 2. Vectores y Matrices
  | {
      kind: 'vector_matrix_fill';
      rows: number;
      cols: number;
      mode: 'full_grid' | 'single_checkpoint';
      targetCell?: { row: number; col: number }; // Si es matriz grande (ej. entrada (2,3))
      expectedGrid: string[][];                  // Acepta enteros o fracciones
    }

  // 3. Cuaderno + Autoevaluación Honesta (Anki)
  | {
      kind: 'notebook_self_eval';
      checkpointPromptLatex?: string;   // Opcional: validar un valor intermedio
      checkpointAnswer?: string;
      selfEvalRubric: string[];         // Puntos clave a verificar en tu libreta
    }

  // 4. Multi-Paso Encadenado
  | {
      kind: 'multi_step';
      steps: Array<{
        promptLatex: string;
        inputKind: 'numeric' | 'choice' | 'vector';
        expected: string | string[];
        optionsLatex?: string[];
        hintLatex?: string;
      }>;
    }

  // 5. Cazador de Errores
  | {
      kind: 'find_the_error';
      linesLatex: string[];
      errorLineIndex: number;
      reasonOptions: string[];
      correctReasonIndex: number;
    }

  // 6. Reconstrucción de Pasos
  | {
      kind: 'order_steps';
      orderedBlocksLatex: string[]; // La app los baraja al mostrarlos
    }

  // 7. Intuición Geométrica y Conceptual
  | {
      kind: 'visual_conceptual';
      variant: 'svg_transform' | 'true_false_justify';
      svgConfig?: {
        gridRange: number;
        vectors?: Array<{ x: number; y: number; color: string; label: string }>;
        matrix2x2?: [[number, number], [number, number]];
      };
      statementChoice?: boolean;        // True/False si es variante V/F
      justificationOptionsLatex: string[];
      correctOptionIndex: number;
    }

  // 8. Puente Álgebra <-> Código IA
  | {
      kind: 'code_bridge';
      language: 'python_numpy' | 'python_pytorch';
      codeSnippet?: string;
      questionMode: 'predict_shape' | 'match_code' | 'fill_blank';
      options?: string[];
      expectedAnswer: string;
    };
```

---

## 4. Reglas Exactas de Progresión (Opciones A + C + B)

### 4.1 Puntos de Dominio ($\text{PD}$) y Sub-temas (A + C)
Cada nivel $L$ define en `curriculum.json`:
* `targetMasteryPoints`: meta de puntos del nivel (por defecto $100\text{ PD}$).
* `subtopics`: lista de $3$ a $5$ sub-temas del nivel (por ejemplo, en Nivel 0: `signos_jerarquia`, `fracciones_algebraicas`, `exponentes_raices`, `factorizacion_despejes`).

**Recompensa al resolver un ejercicio del nivel actual:**
* **Ágil:** $+15\text{ PD}$ (y $+15\text{ XP}$).
* **Cuaderno:** $+35\text{ PD}$ (y $+35\text{ XP}$).
* **Profundo:** $+60\text{ PD}$ (y $+60\text{ XP}$).
* *Nota sobre autoevaluación en Cuaderno:* Si marcas **"Dominado"** recibes $100\%$ de los $\text{PD}$; si marcas **"Error menor de signo"** recibes $50\%$ y se sugiere repaso; si marcas **"No me salió"** recibes $0\text{ PD}$ y el ejercicio entra a la **Bóveda de Errores**.

**Condición exacta para desbloquear el Examen de Ascenso:**
$$\text{PD}_{\text{nivel}} \ge 100 \quad \land \quad \forall s \in \text{Subtemas}(L),\ \text{completados}(s) \ge 1$$

*(En la UI de la pestaña **Ruta**, verás tanto la barra de $\text{PD}$ como los chips de cada sub-tema marcándose con un check verde a medida que los cubres).*

### 4.2 Examen de Ascenso vs. Examen de Salto (Opción B)

| Característica | Examen de Ascenso (A + C) | Examen de Salto (Opción B) |
| :--- | :--- | :--- |
| **Cuándo está disponible** | Al llegar a $100\text{ PD}$ y cubrir todos los sub-temas. | Disponible desde el primer momento ($0\text{ PD}$) en el nivel actual. |
| **Composición** | 3 problemas (1 conceptual/error, 1 Cuaderno, 1 Profundo o Multi-paso) sin pistas. | 4 problemas (1 por cada sub-tema principal del nivel, nivel Cuaderno/Profundo) sin pistas. |
| **Criterio de aprobación** | $\ge 80\%$ de puntaje total. | $\ge 90\%$ (o todos los sub-temas aprobados). |
| **Si apruebas** | Subes al Nivel $L + 1$, ganas insignia del módulo y $+100\text{ XP}$. | Subes directo al Nivel $L + 1$ y el Nivel $L$ queda marcado como *"Aprobado por Salto"* (disponible para repasar cuando quieras). |
| **Si fallas** | No pierdes tus $\text{PD}$. Los sub-temas fallados van a la Bóveda de Errores; tras resolver 1 ejercicio de refuerzo puedes reintentar. | No penaliza racha; la app te indica exactamente qué sub-tema te conviene repasar primero antes de reintentar (cooldown de 24h o tras practicar 2 ejercicios). |

---

## 5. Esquema de Base de Datos Local (`expo-sqlite`)

Todo el estado vive 100% local en tu teléfono, con respaldo/exportación opcional a JSON:

* `user_state`: `current_level`, `xp`, `streak`, `best_streak`, `freezes`, `last_daily_date`, `daily_reminder_time`, `content_version`.
* `level_mastery`: `level_id`, `mastery_points`, `status` (`locked | in_progress | completed | skipped`), `exam_attempts`.
* `subtopic_progress`: `level_id`, `subtopic_id`, `agile_solved`, `notebook_solved`, `deep_solved`, `last_practiced_at`.
* `error_vault`: `id`, `exercise_id`, `level_id`, `subtopic_id`, `source` (`github | parametric`), `next_review_at`, `times_failed`, `resolved`.
* `activity_log`: `date_iso` (clave primaria `YYYY-MM-DD`), `daily_completed`, `problems_solved`, `xp_earned`, `freeze_used`.
* `cached_exercises`: `id`, `level_id`, `subtopic_id`, `difficulty`, `type`, `json_payload`.
* `cached_notes`: `level_id`, `markdown_content`, `updated_at`.

---

## 6. Librerías Clave para el Proyecto Expo

* **Navegación:** `expo-router` (navegación por pestañas: *Hoy*, *Ruta*, *Repaso*, *Perfil* + pantallas modales `/solve` y `/notes/[level]`).
* **Estilos:** `nativewind` (Tailwind CSS para React Native) en modo oscuro nativo.
* **Base de datos:** `expo-sqlite` (almacenamiento rápido y relacional offline).
* **Matemáticas (LaTeX):** `react-native-webview` con bundle local de **KaTeX** (renderizado instantáneo sin internet y soporte perfecto de matrices, fracciones y sumatorias).
* **Gráficos Geométricos:** `react-native-svg` (para el formato 7 de transformaciones vectoriales/matriciales interactivas).
* **Interacción Nativa:** `expo-haptics` (vibración sutil al acertar/fallar) y `expo-notifications` (recordatorio diario local a la hora que elijas).
* **Validación de contenido:** `zod` (valida que cada JSON descargado de GitHub cumpla exactamente el contrato antes de guardarlo en SQLite).

---

## 7. Plan de Construcción por Fases en Google Antigravity

Construir por fases evita errores acumulados y permite probar en tu Android con Expo Go desde el día 1.

### Fase 0: Repositorio de Contenido (`vectordaily-content`)
* Crear `curriculum.json` con los Niveles 0 al 7 y todos sus sub-temas.
* Crear `manifest.json` y el script `validate_content.ts` usando `zod`.
* Poblar el **Nivel 0** y **Nivel 1** con problemas curados que cubran los 8 formatos, sus apuntes `level_00.md` / `level_01.md` y sus exámenes `exam_00.json` / `exam_01.json`.

### Fase 1: Esqueleto Expo + SQLite + Renderizador LaTeX + Sync GitHub
* Inicializar el proyecto Expo con TypeScript, Expo Router, NativeWind y `expo-sqlite`.
* Construir el componente `<MathView latex="..." />` basado en KaTeX embebido offline (sin depender de CDN).
* Implementar el servicio `GitHubSyncService` que lee `manifest.json` desde tu repo, valida con `zod` y actualiza `cached_exercises` y `cached_notes`.

### Fase 2: Motor de Sesión + Selector de Dificultad + Primeros 4 Formatos
* Crear la pantalla principal (**Hoy**) con selector de dificultad (**Ágil / Cuaderno / Profundo**), tarjeta de Reto Diario y acceso a Práctica Libre.
* Implementar el motor paramétrico local (para ejercicios Ágiles infinitos de Nivel 0 a 3).
* Construir los componentes interactivos de los formatos 1 al 4: `numeric_expression`, `vector_matrix_fill`, `notebook_self_eval` y `multi_step` + teclado matemático personalizado.

### Fase 3: Los 4 Formatos Avanzados + Apuntes Markdown/LaTeX
* Implementar los formatos 5 al 8: `find_the_error`, `order_steps`, `visual_conceptual` (con `react-native-svg`) y `code_bridge` (con bloque de código resaltado para NumPy/PyTorch).
* Construir el visor de apuntes por nivel (`notes/level_XX.md`) accesible desde la pestaña **Ruta** y **Repaso**.

### Fase 4: Progresión (A + C + B), Retención y Build del APK
* Implementar la lógica completa de **Puntos de Dominio + Cobertura de Sub-temas**, el flujo de **Examen de Ascenso** y el **Examen de Salto**.
* Implementar la pestaña **Ruta** (con regreso libre a niveles previos), la **Bóveda de Errores**, racha diaria con congeladores y recordatorio local con `expo-notifications`.
* Configurar `eas.json` y compilar tu `.apk` instalable en la nube con EAS Build.

---

## 8. Prompt Maestro Inicial para Copiar en Google Antigravity

Cuando abras un nuevo espacio de trabajo en Google Antigravity, puedes arrancar directamente con este prompt:

> "Vamos a construir **VectorDaily**, una aplicación nativa de Android de uso personal construida con **React Native + Expo (TypeScript)**, **Expo Router**, **NativeWind**, **expo-sqlite** y **zod**, para practicar álgebra aplicada a Inteligencia Artificial desde el Nivel 0 hasta el Nivel 7. No usaremos Android Studio localmente (probaremos con Expo Go y compilaremos el APK con EAS Build).
>
> Revisa la especificación adjunta (`blueprint_tecnico_antigravity.md`) y genera un plan de implementación comenzando por la **Fase 0 y Fase 1**:
> 1. Crea la estructura de carpetas para el repositorio de contenido (`vectordaily-content/`) con `curriculum.json` (Niveles 0..7 y sus sub-temas), `manifest.json`, esquemas `zod` estrictos para los 8 tipos de ejercicios (`numeric_expression`, `vector_matrix_fill`, `notebook_self_eval`, `multi_step`, `find_the_error`, `order_steps`, `visual_conceptual`, `code_bridge`) y un script `validate_content.ts`.
> 2. Inicializa la app Expo en `vectordaily-app/` con las 4 pestañas principales (*Hoy*, *Ruta*, *Repaso*, *Perfil*) en modo oscuro, el esquema `expo-sqlite` completo (soportando progresión A+C+B: Puntos de Dominio, cobertura por sub-temas, Examen de Ascenso y Examen de Salto) y un componente `<MathView />` con KaTeX local offline.
> 3. Incluye pruebas unitarias con Jest/Vitest para validar la lógica de progresión (A+C+B) y el validador de JSON."
