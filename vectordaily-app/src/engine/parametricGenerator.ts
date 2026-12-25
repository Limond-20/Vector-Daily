import type { BaseExercise } from '../types/content';

export type Rng = () => number;

export function createRng(seed?: number): Rng {
  if (seed === undefined) {
    return () => Math.random();
  }
  // Mulberry32 deterministic PRNG
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: Rng, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pickOne<T>(rng: Rng, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)]!;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0 ? 1 : x;
}

function formatFraction(num: number, den: number): { text: string; numeric: number; latex: string } {
  let n = num;
  let d = den;
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d);
  n /= g;
  d /= g;
  if (d === 1) {
    return { text: String(n), numeric: n, latex: String(n) };
  }
  const sign = n < 0 ? '-' : '';
  return {
    text: `${n}/${d}`,
    numeric: n / d,
    latex: `${sign}\\frac{${Math.abs(n)}}{${d}}`,
  };
}

function fmtSigned(value: number): string {
  return value >= 0 ? `+ ${value}` : `- ${Math.abs(value)}`;
}

function fmtCoeff(value: number, variable: string, isFirst = false): string {
  if (value === 0) return isFirst ? '0' : '';
  const abs = Math.abs(value);
  const coeffStr = abs === 1 ? '' : String(abs);
  if (isFirst) {
    return `${value < 0 ? '-' : ''}${coeffStr}${variable}`;
  }
  return `${value < 0 ? ' - ' : ' + '}${coeffStr}${variable}`;
}

export const PARAMETRIC_SUBTOPICS_BY_LEVEL: Record<number, readonly string[]> = {
  0: [
    'signos_jerarquia',
    'fracciones_algebraicas',
    'exponentes_raices',
    'factorizacion_despejes',
  ],
  1: [
    'sistemas_lineales_2x2',
    'funciones_composicion',
    'sumatorias_productorias',
    'logaritmos_exponenciales',
  ],
  2: [
    'operaciones_vectoriales',
    'producto_punto_angulo',
    'normas_distancias',
    'proyecciones_similitud_coseno',
  ],
  3: [
    'operaciones_matriciales',
    'multiplicacion_shapes',
    'transpuesta_simetria',
    'transformaciones_lineales_2d',
  ],
};

function makeTag(rng: Rng, seed?: number): string {
  const n = Math.floor(rng() * 999999);
  return seed !== undefined ? `s${Math.abs(seed)}_${n}` : `r${n}`;
}

// --- LEVEL 0 ---
function genL0Signos(rng: Rng, tag: string): BaseExercise {
  const a = randInt(rng, 2, 5);
  const b = randInt(rng, 2, 6);
  const c = randInt(rng, 1, 5);
  const d = randInt(rng, 4, 9);
  const e = randInt(rng, 2, 5);
  const t1 = -(a * a);
  const t2 = b * (c - d);
  const t3 = e * e;
  const ans = t1 + t2 + t3;

  return {
    id: `param_l0_signos_jerarquia_${tag}`,
    level: 0,
    subtopicId: 'signos_jerarquia',
    difficulty: 'agile',
    type: 'numeric_expression',
    title: 'Jerarquía y signos rápidos',
    statementLatex: `\\text{Evalúa: } -${a}^2 + ${b}(${c} - ${d}) + (-${e})^2`,
    aiContext:
      'Confundir -x^2 con (-x)^2 al escribir pérdidas cuadráticas o penalizaciones L2 invierte el signo de la actualización.',
    hintsLatex: [
      `Recuerda que -${a}^2 = -(${a}^2) = ${t1}, mientras que (-${e})^2 = +${t3}.`,
      `Resuelve el paréntesis (${c} - ${d}) = ${c - d} antes de multiplicar por ${b}.`,
    ],
    solutionStepsLatex: [
      `-${a}^2 = ${t1}`,
      `${b}(${c} - ${d}) = ${b}(${c - d}) = ${t2}`,
      `(-${e})^2 = ${t3}`,
      `${t1} ${fmtSigned(t2)} + ${t3} = ${ans}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'numeric_expression',
      acceptedAnswers: [String(ans)],
      numericValue: ans,
      tolerance: 0.001,
    },
  };
}

function genL0Fracciones(rng: Rng, tag: string): BaseExercise {
  const dens = [2, 3, 4, 5, 6] as const;
  const b = pickOne(rng, dens);
  const d = pickOne(rng, dens);
  const a = randInt(rng, 1, b + 2);
  const c = randInt(rng, 1, d + 1);
  const isAdd = rng() >= 0.4;
  const num = isAdd ? a * d + c * b : a * d - c * b;
  const den = b * d;
  const res = formatFraction(num, den);
  const op = isAdd ? '+' : '-';

  return {
    id: `param_l0_fracciones_algebraicas_${tag}`,
    level: 0,
    subtopicId: 'fracciones_algebraicas',
    difficulty: 'agile',
    type: 'numeric_expression',
    title: 'Suma y resta de fracciones exactas',
    statementLatex: `\\text{Calcula como fracción irreducible o entero: } \\frac{${a}}{${b}} ${op} \\frac{${c}}{${d}}`,
    aiContext:
      'Las probabilidades discretas, ponderaciones de modelos y tasas de aprendizaje fraccionarias se combinan con operaciones exactas.',
    hintsLatex: [
      `Multiplica numerador y denominador usando denominador común ${den}.`,
      'Simplifica la fracción final dividiendo por el máximo común divisor.',
    ],
    solutionStepsLatex: [
      `\\frac{${a}}{${b}} ${op} \\frac{${c}}{${d}} = \\frac{${a * d} ${op} ${c * b}}{${den}} = \\frac{${num}}{${den}}`,
      `\\text{Simplificando: } ${res.latex}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'numeric_expression',
      acceptedAnswers: [res.text],
      numericValue: res.numeric,
      tolerance: 0.005,
    },
  };
}

function genL0Exponentes(rng: Rng, tag: string): BaseExercise {
  const b = pickOne(rng, [2, 3, 5] as const);
  const m = randInt(rng, 2, 5);
  const n = randInt(rng, 1, 4);
  const maxK = m + n;
  const minK = Math.max(1, maxK - (b === 5 ? 3 : 4));
  const k = randInt(rng, minK, maxK);
  const exp = m + n - k;
  const ans = Math.pow(b, exp);

  return {
    id: `param_l0_exponentes_raices_${tag}`,
    level: 0,
    subtopicId: 'exponentes_raices',
    difficulty: 'agile',
    type: 'numeric_expression',
    title: 'Cociente de potencias',
    statementLatex: `\\text{Evalúa: } \\frac{${b}^{${m}} \\cdot ${b}^{${n}}}{${b}^{${k}}}`,
    aiContext:
      'Las leyes de exponentes simplifican expresiones de decaimiento exponencial (momentum/Adam) y complejidad computacional.',
    hintsLatex: [
      `Suma los exponentes del numerador: ${m} + ${n} = ${m + n}.`,
      `Resta el exponente del denominador: ${m + n} - ${k} = ${exp}.`,
    ],
    solutionStepsLatex: [
      `\\frac{${b}^{${m + n}}}{${b}^{${k}}} = ${b}^{${m + n} - ${k}} = ${b}^{${exp}}`,
      `${b}^{${exp}} = ${ans}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'numeric_expression',
      acceptedAnswers: [String(ans)],
      numericValue: ans,
      tolerance: 0.001,
    },
  };
}

function genL0Despejes(rng: Rng, tag: string): BaseExercise {
  const a = randInt(rng, 2, 6);
  const wSol = randInt(rng, -4, 7);
  const b = randInt(rng, -3, 5);
  const c = a * (wSol - b);
  const innerSign = b >= 0 ? `- ${b}` : `+ ${Math.abs(b)}`;

  return {
    id: `param_l0_factorizacion_despejes_${tag}`,
    level: 0,
    subtopicId: 'factorizacion_despejes',
    difficulty: 'agile',
    type: 'numeric_expression',
    title: 'Despeje lineal del peso w',
    statementLatex: `\\text{Despeja } w \\text{ en: } ${a}(w ${innerSign}) = ${c}`,
    aiContext:
      'Aislar parámetros en ecuaciones lineales es el primer paso para resolver condiciones de optimalidad dL/dw = 0.',
    hintsLatex: [
      `Divide ambos lados entre ${a} para despejar el paréntesis.`,
      `Luego suma ${b} a ambos lados para aislar w.`,
    ],
    solutionStepsLatex: [
      `w ${innerSign} = \\frac{${c}}{${a}} = ${wSol - b}`,
      `w = ${wSol - b} ${fmtSigned(b)} = ${wSol}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'numeric_expression',
      acceptedAnswers: [String(wSol)],
      numericValue: wSol,
      tolerance: 0.001,
    },
  };
}

// --- LEVEL 1 ---
function genL1Sistemas(rng: Rng, tag: string): BaseExercise {
  const x = randInt(rng, -3, 5);
  const y = randInt(rng, -3, 5);
  let a1 = 1;
  let b1 = 1;
  let a2 = 1;
  let b2 = -1;
  for (let tries = 0; tries < 20; tries += 1) {
    a1 = randInt(rng, 1, 4);
    b1 = pickOne(rng, [-3, -2, -1, 1, 2, 3] as const);
    a2 = randInt(rng, 1, 4);
    b2 = pickOne(rng, [-3, -2, -1, 1, 2, 3] as const);
    if (a1 * b2 - a2 * b1 !== 0) break;
  }
  const c1 = a1 * x + b1 * y;
  const c2 = a2 * x + b2 * y;

  return {
    id: `param_l1_sistemas_lineales_2x2_${tag}`,
    level: 1,
    subtopicId: 'sistemas_lineales_2x2',
    difficulty: 'agile',
    type: 'vector_matrix_fill',
    title: 'Vector solución 2×2',
    statementLatex: `\\text{Halla } \\begin{bmatrix} x \\\\ y \\end{bmatrix} \\text{ en } \\begin{cases} ${fmtCoeff(a1, 'x', true)}${fmtCoeff(b1, 'y')} = ${c1} \\\\ ${fmtCoeff(a2, 'x', true)}${fmtCoeff(b2, 'y')} = ${c2} \\end{cases}`,
    aiContext:
      'Los sistemas lineales 2×2 son el caso más pequeño del problema Ax = b presente en regresión lineal y filtros.',
    hintsLatex: [
      'Usa eliminación para cancelar una incógnita o despeja una variable en la ecuación más simple.',
      'Comprueba tu par (x, y) sustituyendo en ambas ecuaciones.',
    ],
    solutionStepsLatex: [
      `\\text{Verificando en la ec. 1: } ${a1}(${x}) + (${b1})(${y}) = ${c1}`,
      `\\text{Verificando en la ec. 2: } ${a2}(${x}) + (${b2})(${y}) = ${c2}`,
      `\\begin{bmatrix} x \\\\ y \\end{bmatrix} = \\begin{bmatrix} ${x} \\\\ ${y} \\end{bmatrix}`,
    ],
    estimatedMinutes: 3,
    payload: {
      kind: 'vector_matrix_fill',
      rows: 2,
      cols: 1,
      mode: 'full_grid',
      expectedGrid: [[String(x)], [String(y)]],
    },
  };
}

function genL1Composicion(rng: Rng, tag: string): BaseExercise {
  const a = randInt(rng, 2, 4);
  const b = randInt(rng, -4, 5);
  const c = randInt(rng, -2, 4);
  const x0 = randInt(rng, -2, 3);
  const z = x0 * x0 + c;
  const out = a * z + b;

  return {
    id: `param_l1_funciones_composicion_${tag}`,
    level: 1,
    subtopicId: 'funciones_composicion',
    difficulty: 'agile',
    type: 'multi_step',
    title: 'Forward pass de 2 funciones',
    statementLatex: `\\text{Con } f(z) = ${a}z ${fmtSigned(b)} \\text{ y } g(x) = x^2 ${fmtSigned(c)}, \\text{ evalúa } f(g(${x0})).`,
    aiContext:
      'Evaluar una composición paso a paso es exactamente el forward pass de una red neuronal de dos capas.',
    hintsLatex: [
      `Calcula primero z = g(${x0}) = (${x0})^2 ${fmtSigned(c)}.`,
      'Luego sustituye ese valor z en f(z).',
    ],
    solutionStepsLatex: [
      `z = g(${x0}) = ${x0 * x0} ${fmtSigned(c)} = ${z}`,
      `f(${z}) = ${a}(${z}) ${fmtSigned(b)} = ${out}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'multi_step',
      steps: [
        {
          promptLatex: `\\text{Paso 1: Calcula } z = g(${x0}).`,
          inputKind: 'numeric',
          expected: String(z),
        },
        {
          promptLatex: '\\text{Paso 2: Evalúa } f(z).',
          inputKind: 'numeric',
          expected: String(out),
        },
      ],
    },
  };
}

function genL1Sumatorias(rng: Rng, tag: string): BaseExercise {
  const n = pickOne(rng, [3, 4, 5] as const);
  const a = randInt(rng, 1, 4);
  const b = randInt(rng, -2, 4);
  const sumI = (n * (n + 1)) / 2;
  const ans = a * sumI + n * b;
  const expr = b === 0 ? `${a}i` : `${a}i ${fmtSigned(b)}`;

  return {
    id: `param_l1_sumatorias_productorias_${tag}`,
    level: 1,
    subtopicId: 'sumatorias_productorias',
    difficulty: 'agile',
    type: 'numeric_expression',
    title: 'Sumatoria lineal rápida',
    statementLatex: `\\text{Calcula: } \\sum_{i=1}^{${n}} (${expr})`,
    aiContext:
      'Aplicar linealidad de la notación Σ te permite calcular promedios de pérdida y gradientes por mini-lotes.',
    hintsLatex: [
      `Usa la propiedad: \\sum_{i=1}^{${n}} (${expr}) = ${a}\\sum_{i=1}^{${n}} i ${fmtSigned(n * b)}.`,
      `Recuerda que \\sum_{i=1}^{${n}} i = \\frac{${n}(${n + 1})}{2} = ${sumI}.`,
    ],
    solutionStepsLatex: [
      `${a} \\cdot (${sumI}) ${fmtSigned(n * b)} = ${a * sumI} ${fmtSigned(n * b)}`,
      `= ${ans}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'numeric_expression',
      acceptedAnswers: [String(ans)],
      numericValue: ans,
      tolerance: 0.001,
    },
  };
}

function genL1Logaritmos(rng: Rng, tag: string): BaseExercise {
  const a = randInt(rng, 2, 8);
  const b = randInt(rng, 1, 7);
  const c = randInt(rng, 1, 6);
  const ans = a + b - c;

  return {
    id: `param_l1_logaritmos_exponenciales_${tag}`,
    level: 1,
    subtopicId: 'logaritmos_exponenciales',
    difficulty: 'agile',
    type: 'numeric_expression',
    title: 'Logaritmo natural de exponenciales',
    statementLatex: `\\text{Evalúa: } \\ln(e^{${a}} \\cdot e^{${b}}) - \\ln(e^{${c}})`,
    aiContext:
      'En cross-entropy y log-verosimilitud, cancelar ln con exp convierte productos inestables en sumas limpias.',
    hintsLatex: [
      `Combina primero e^{${a}} \\cdot e^{${b}} = e^{${a + b}}.`,
      'Aplica la identidad \\ln(e^x) = x.',
    ],
    solutionStepsLatex: [
      `\\ln(e^{${a + b}}) - \\ln(e^{${c}}) = ${a + b} - ${c}`,
      `= ${ans}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'numeric_expression',
      acceptedAnswers: [String(ans)],
      numericValue: ans,
      tolerance: 0.001,
    },
  };
}

// --- LEVEL 2 ---
function genL2Operaciones(rng: Rng, tag: string): BaseExercise {
  const alpha = pickOne(rng, [-2, -1, 2, 3] as const);
  const beta = pickOne(rng, [-2, -1, 1, 2] as const);
  const u = [randInt(rng, -3, 4), randInt(rng, -3, 4), randInt(rng, -3, 4)];
  const v = [randInt(rng, -3, 4), randInt(rng, -3, 4), randInt(rng, -3, 4)];
  const res = [
    alpha * u[0] + beta * v[0],
    alpha * u[1] + beta * v[1],
    alpha * u[2] + beta * v[2],
  ];

  return {
    id: `param_l2_operaciones_vectoriales_${tag}`,
    level: 2,
    subtopicId: 'operaciones_vectoriales',
    difficulty: 'agile',
    type: 'vector_matrix_fill',
    title: 'Combinación lineal en ℝ³',
    statementLatex: `\\text{Calcula } ${alpha}\\begin{bmatrix}${u[0]}\\\\${u[1]}\\\\${u[2]}\\end{bmatrix} ${beta >= 0 ? '+' : '-'} ${Math.abs(beta)}\\begin{bmatrix}${v[0]}\\\\${v[1]}\\\\${v[2]}\\end{bmatrix}`,
    aiContext:
      'La aritmética de embeddings (ej. king - man + woman) y las conexiones residuales x + F(x) son combinaciones lineales.',
    hintsLatex: [
      'Opera componente a componente: multiplica primero por los escalares y luego suma.',
    ],
    solutionStepsLatex: [
      `c_1 = ${alpha}(${u[0]}) + (${beta})(${v[0]}) = ${res[0]}`,
      `c_2 = ${alpha}(${u[1]}) + (${beta})(${v[1]}) = ${res[1]}`,
      `c_3 = ${alpha}(${u[2]}) + (${beta})(${v[2]}) = ${res[2]}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'vector_matrix_fill',
      rows: 3,
      cols: 1,
      mode: 'full_grid',
      expectedGrid: [[String(res[0])], [String(res[1])], [String(res[2])]],
    },
  };
}

function genL2ProductoPunto(rng: Rng, tag: string): BaseExercise {
  const u = [randInt(rng, -4, 5), randInt(rng, -4, 5), randInt(rng, -4, 5)];
  const v = [randInt(rng, -4, 5), randInt(rng, -4, 5), randInt(rng, -4, 5)];
  const dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];

  return {
    id: `param_l2_producto_punto_angulo_${tag}`,
    level: 2,
    subtopicId: 'producto_punto_angulo',
    difficulty: 'agile',
    type: 'numeric_expression',
    title: 'Producto punto en ℝ³',
    statementLatex: `\\text{Calcula } u \\cdot v \\text{ para } u = (${u.join(', ')}),\\ v = (${v.join(', ')})`,
    aiContext:
      'Cada neurona lineal calcula un producto punto w · x para medir cuánto se alinea la entrada con el patrón aprendido.',
    hintsLatex: [
      'Multiplica las coordenadas correspondientes y suma los tres productos.',
    ],
    solutionStepsLatex: [
      `u \\cdot v = (${u[0]})(${v[0]}) + (${u[1]})(${v[1]}) + (${u[2]})(${v[2]})`,
      `= ${u[0] * v[0]} ${fmtSigned(u[1] * v[1])} ${fmtSigned(u[2] * v[2])} = ${dot}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'numeric_expression',
      acceptedAnswers: [String(dot)],
      numericValue: dot,
      tolerance: 0.001,
    },
  };
}

function genL2Norma(rng: Rng, tag: string): BaseExercise {
  const baseTriples = [
    [3, 4, 0, 5],
    [0, 5, 12, 13],
    [1, 2, 2, 3],
    [2, 3, 6, 7],
  ] as const;
  const chosen = pickOne(rng, baseTriples);
  const scale = randInt(rng, 1, 2);
  const signs = [rng() < 0.5 ? -1 : 1, rng() < 0.5 ? -1 : 1, rng() < 0.5 ? -1 : 1];
  const v = [chosen[0] * scale * signs[0], chosen[1] * scale * signs[1], chosen[2] * scale * signs[2]];
  const norm = chosen[3] * scale;

  return {
    id: `param_l2_normas_distancias_${tag}`,
    level: 2,
    subtopicId: 'normas_distancias',
    difficulty: 'agile',
    type: 'numeric_expression',
    title: 'Norma euclidiana L2 exacta',
    statementLatex: `\\text{Calcula } \\|v\\|_2 \\text{ para } v = (${v.join(', ')})`,
    aiContext:
      'La norma L2 se usa en regularización Weight Decay, gradient clipping y normalización de embeddings.',
    hintsLatex: [
      'Eleva al cuadrado cada componente (los signos negativos desaparecen), suma y saca raíz.',
    ],
    solutionStepsLatex: [
      `\\|v\\|_2 = \\sqrt{(${v[0]})^2 + (${v[1]})^2 + (${v[2]})^2}`,
      `= \\sqrt{${v[0] * v[0]} + ${v[1] * v[1]} + ${v[2] * v[2]}} = \\sqrt{${norm * norm}} = ${norm}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'numeric_expression',
      acceptedAnswers: [String(norm)],
      numericValue: norm,
      tolerance: 0.001,
    },
  };
}

function genL2Coseno(rng: Rng, tag: string): BaseExercise {
  const candidates = [
    { u: [3, 4], nu: 5 },
    { u: [4, 3], nu: 5 },
    { u: [5, 12], nu: 13 },
    { u: [12, 5], nu: 13 },
  ] as const;
  const uBase = pickOne(rng, candidates);
  const vVec = pickOne(rng, [
    { v: [1, 0], nv: 1 },
    { v: [0, 1], nv: 1 },
    { v: [3, 4], nv: 5 },
    { v: [-1, 0], nv: 1 },
  ] as const);
  const dot = uBase.u[0] * vVec.v[0] + uBase.u[1] * vVec.v[1];
  const res = formatFraction(dot, uBase.nu * vVec.nv);

  return {
    id: `param_l2_proyecciones_similitud_coseno_${tag}`,
    level: 2,
    subtopicId: 'proyecciones_similitud_coseno',
    difficulty: 'agile',
    type: 'numeric_expression',
    title: 'Similitud coseno exacta',
    statementLatex: `\\text{Calcula } \\cos(\\theta) = \\frac{u \\cdot v}{\\|u\\|_2 \\|v\\|_2} \\text{ con } u=(${uBase.u.join(',')}),\\ v=(${vVec.v.join(',')})`,
    aiContext:
      'La similitud coseno es la métrica principal en búsqueda semántica y sistemas RAG para comparar embeddings.',
    hintsLatex: [
      `Calcula u · v = ${dot}.`,
      `Las normas son ||u|| = ${uBase.nu} y ||v|| = ${vVec.nv}.`,
    ],
    solutionStepsLatex: [
      `u \\cdot v = ${dot},\\quad \\|u\\|_2 = ${uBase.nu},\\quad \\|v\\|_2 = ${vVec.nv}`,
      `\\cos(\\theta) = \\frac{${dot}}{${uBase.nu * vVec.nv}} = ${res.latex}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'numeric_expression',
      acceptedAnswers: [res.text],
      numericValue: res.numeric,
      tolerance: 0.005,
    },
  };
}

// --- LEVEL 3 ---
function genL3Operaciones(rng: Rng, tag: string): BaseExercise {
  const c = pickOne(rng, [-2, -1, 2, 3] as const);
  const A = [
    [randInt(rng, -3, 4), randInt(rng, -3, 4)],
    [randInt(rng, -3, 4), randInt(rng, -3, 4)],
  ];
  const B = [
    [randInt(rng, -2, 3), randInt(rng, -2, 3)],
    [randInt(rng, -2, 3), randInt(rng, -2, 3)],
  ];
  const R = [
    [A[0][0] + c * B[0][0], A[0][1] + c * B[0][1]],
    [A[1][0] + c * B[1][0], A[1][1] + c * B[1][1]],
  ];

  return {
    id: `param_l3_operaciones_matriciales_${tag}`,
    level: 3,
    subtopicId: 'operaciones_matriciales',
    difficulty: 'agile',
    type: 'vector_matrix_fill',
    title: 'Suma matricial escalada 2×2',
    statementLatex: `\\text{Calcula } A ${c >= 0 ? '+' : '-'} ${Math.abs(c)}B,\\quad A=\\begin{bmatrix}${A[0][0]}&${A[0][1]}\\\\${A[1][0]}&${A[1][1]}\\end{bmatrix},\\ B=\\begin{bmatrix}${B[0][0]}&${B[0][1]}\\\\${B[1][0]}&${B[1][1]}\\end{bmatrix}`,
    aiContext:
      'Las actualizaciones de pesos W ← W - η∇W en redes neuronales son sumas matriciales escaladas.',
    hintsLatex: ['Opera elemento por elemento respetando la misma posición (fila, columna).'],
    solutionStepsLatex: [
      `R_{1,1} = ${A[0][0]} + (${c})(${B[0][0]}) = ${R[0][0]},\\quad R_{1,2} = ${R[0][1]}`,
      `R_{2,1} = ${A[1][0]} + (${c})(${B[1][0]}) = ${R[1][0]},\\quad R_{2,2} = ${R[1][1]}`,
    ],
    estimatedMinutes: 3,
    payload: {
      kind: 'vector_matrix_fill',
      rows: 2,
      cols: 2,
      mode: 'full_grid',
      expectedGrid: [
        [String(R[0][0]), String(R[0][1])],
        [String(R[1][0]), String(R[1][1])],
      ],
    },
  };
}

function genL3Multiplicacion(rng: Rng, tag: string): BaseExercise {
  const A = [
    [randInt(rng, -2, 4), randInt(rng, -2, 4)],
    [randInt(rng, -2, 4), randInt(rng, -2, 4)],
  ];
  const B = [
    [randInt(rng, -2, 4), randInt(rng, -2, 4)],
    [randInt(rng, -2, 4), randInt(rng, -2, 4)],
  ];
  const C = [
    [A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
    [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]],
  ];
  const targetRow = randInt(rng, 0, 1);
  const targetCol = randInt(rng, 0, 1);

  return {
    id: `param_l3_multiplicacion_shapes_${tag}`,
    level: 3,
    subtopicId: 'multiplicacion_shapes',
    difficulty: 'agile',
    type: 'vector_matrix_fill',
    title: 'Celda de control en AB',
    statementLatex: `\\text{Calcula únicamente la entrada } (AB)_{${targetRow + 1},${targetCol + 1}}: \\quad A=\\begin{bmatrix}${A[0][0]}&${A[0][1]}\\\\${A[1][0]}&${A[1][1]}\\end{bmatrix},\\ B=\\begin{bmatrix}${B[0][0]}&${B[0][1]}\\\\${B[1][0]}&${B[1][1]}\\end{bmatrix}`,
    aiContext:
      'Una capa densa multiplica matrices grandes; practicar celdas de control entrena tu intuición de fila × columna.',
    hintsLatex: [
      `Haz el producto punto entre la fila ${targetRow + 1} de A y la columna ${targetCol + 1} de B.`,
    ],
    solutionStepsLatex: [
      `(AB)_{${targetRow + 1},${targetCol + 1}} = (${A[targetRow][0]})(${B[0][targetCol]}) + (${A[targetRow][1]})(${B[1][targetCol]})`,
      `= ${C[targetRow][targetCol]}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'vector_matrix_fill',
      rows: 2,
      cols: 2,
      mode: 'single_checkpoint',
      targetCell: { row: targetRow, col: targetCol },
      expectedGrid: [
        [String(C[0][0]), String(C[0][1])],
        [String(C[1][0]), String(C[1][1])],
      ],
    },
  };
}

function genL3Transpuesta(rng: Rng, tag: string): BaseExercise {
  const k = randInt(rng, 1, 3);
  const A = [
    [randInt(rng, -3, 5), randInt(rng, -3, 5)],
    [randInt(rng, -3, 5), randInt(rng, -3, 5)],
  ];
  const B = [
    [randInt(rng, -3, 5), randInt(rng, -3, 5)],
    [randInt(rng, -3, 5), randInt(rng, -3, 5)],
  ];
  // Trace is invariant under transpose: tr(A^T + kB) = tr(A) + k*tr(B)
  const trA = A[0][0] + A[1][1];
  const trB = B[0][0] + B[1][1];
  const ans = trA + k * trB;

  return {
    id: `param_l3_transpuesta_simetria_${tag}`,
    level: 3,
    subtopicId: 'transpuesta_simetria',
    difficulty: 'agile',
    type: 'numeric_expression',
    title: 'Traza con transpuesta',
    statementLatex: `\\text{Calcula } \\operatorname{tr}(A^T + ${k}B),\\quad A=\\begin{bmatrix}${A[0][0]}&${A[0][1]}\\\\${A[1][0]}&${A[1][1]}\\end{bmatrix},\\ B=\\begin{bmatrix}${B[0][0]}&${B[0][1]}\\\\${B[1][0]}&${B[1][1]}\\end{bmatrix}`,
    aiContext:
      'La traza y la transpuesta aparecen en normas de Frobenius, matrices de covarianza y gradientes de capas lineales.',
    hintsLatex: ['La diagonal principal no cambia al transponer: tr(A^T) = tr(A).'],
    solutionStepsLatex: [
      `\\operatorname{tr}(A^T) = ${A[0][0]} + (${A[1][1]}) = ${trA}`,
      `\\operatorname{tr}(B) = ${B[0][0]} + (${B[1][1]}) = ${trB}`,
      `\\operatorname{tr}(A^T + ${k}B) = ${trA} + ${k}(${trB}) = ${ans}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'numeric_expression',
      acceptedAnswers: [String(ans)],
      numericValue: ans,
      tolerance: 0.001,
    },
  };
}

function genL3Transformacion(rng: Rng, tag: string): BaseExercise {
  const presets = [
    { name: 'rotación 90°', T: [[0, -1], [1, 0]] },
    { name: 'reflexión eje X', T: [[1, 0], [0, -1]] },
    { name: 'cizallamiento', T: [[1, 2], [0, 1]] },
    { name: 'escalado', T: [[2, 0], [0, -1]] },
  ] as const;
  const preset = pickOne(rng, presets);
  const v = [randInt(rng, -4, 4), randInt(rng, -4, 4)];
  const r0 = preset.T[0][0] * v[0] + preset.T[0][1] * v[1];
  const r1 = preset.T[1][0] * v[0] + preset.T[1][1] * v[1];

  return {
    id: `param_l3_transformaciones_lineales_2d_${tag}`,
    level: 3,
    subtopicId: 'transformaciones_lineales_2d',
    difficulty: 'agile',
    type: 'vector_matrix_fill',
    title: `Transformación 2D (${preset.name})`,
    statementLatex: `\\text{Calcula } Tv \\text{ para } T=\\begin{bmatrix}${preset.T[0][0]}&${preset.T[0][1]}\\\\${preset.T[1][0]}&${preset.T[1][1]}\\end{bmatrix},\\ v=\\begin{bmatrix}${v[0]}\\\\${v[1]}\\end{bmatrix}`,
    aiContext:
      'Cada capa lineal transforma geométricamente el espacio de entrada mediante rotaciones, escalados y cizallamientos.',
    hintsLatex: ['Multiplica cada fila de T por el vector columna v.'],
    solutionStepsLatex: [
      `(Tv)_1 = (${preset.T[0][0]})(${v[0]}) + (${preset.T[0][1]})(${v[1]}) = ${r0}`,
      `(Tv)_2 = (${preset.T[1][0]})(${v[0]}) + (${preset.T[1][1]})(${v[1]}) = ${r1}`,
    ],
    estimatedMinutes: 2,
    payload: {
      kind: 'vector_matrix_fill',
      rows: 2,
      cols: 1,
      mode: 'full_grid',
      expectedGrid: [[String(r0)], [String(r1)]],
    },
  };
}

const GENERATORS: Record<string, (rng: Rng, tag: string) => BaseExercise> = {
  signos_jerarquia: genL0Signos,
  fracciones_algebraicas: genL0Fracciones,
  exponentes_raices: genL0Exponentes,
  factorizacion_despejes: genL0Despejes,
  sistemas_lineales_2x2: genL1Sistemas,
  funciones_composicion: genL1Composicion,
  sumatorias_productorias: genL1Sumatorias,
  logaritmos_exponenciales: genL1Logaritmos,
  operaciones_vectoriales: genL2Operaciones,
  producto_punto_angulo: genL2ProductoPunto,
  normas_distancias: genL2Norma,
  proyecciones_similitud_coseno: genL2Coseno,
  operaciones_matriciales: genL3Operaciones,
  multiplicacion_shapes: genL3Multiplicacion,
  transpuesta_simetria: genL3Transpuesta,
  transformaciones_lineales_2d: genL3Transformacion,
};

export interface GenerateParametricOptions {
  level: number;
  subtopicId?: string;
  seed?: number;
}

export function generateParametricExercise(options: GenerateParametricOptions): BaseExercise {
  const level = Math.max(0, Math.min(3, Math.trunc(options.level)));
  const rng = createRng(options.seed);
  const subtopics = PARAMETRIC_SUBTOPICS_BY_LEVEL[level] ?? PARAMETRIC_SUBTOPICS_BY_LEVEL[0];
  const chosenSubtopic =
    options.subtopicId && GENERATORS[options.subtopicId]
      ? options.subtopicId
      : pickOne(rng, subtopics);

  const generator = GENERATORS[chosenSubtopic];
  return generator(rng, makeTag(rng, options.seed));
}
