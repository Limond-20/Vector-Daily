export const SEED_NOTES: Record<number, string> = {
  0: `# Nivel 0 — Cimientos Algebraicos

> **Conexión con IA:** Toda fórmula de pérdida, tasa de aprendizaje y actualización de gradientes se apoya en estas cuatro reglas base. Un solo signo perdido hace que una red diverja en lugar de converger.

---

## 1. Signos y jerarquía (\`signos_jerarquia\`)

Orden estricto de evaluación (PEMDAS):
1. Paréntesis y corchetes anidados de adentro hacia afuera.
2. Exponentes y raíces.
3. Multiplicaciones y divisiones (de izquierda a derecha).
4. Sumas y restas.

Cuidado clásico:
$$-3^2 = -(3^2) = -9 \\qquad \\text{vs.} \\qquad (-3)^2 = +9$$

Al distribuir un signo negativo frente a un paréntesis:
$$w - \\alpha(2w - 4) = w - 2\\alpha w + 4\\alpha$$

---

## 2. Fracciones algebraicas (\`fracciones_algebraicas\`)

* **Suma/resta:** $\\frac{a}{b} \\pm \\frac{c}{d} = \\frac{ad \\pm bc}{bd}$
* **Multiplicación:** $\\frac{a}{b} \\cdot \\frac{c}{d} = \\frac{ac}{bd}$
* **División:** $\\frac{a}{b} \\div \\frac{c}{d} = \\frac{a}{b} \\cdot \\frac{d}{c}$

Nunca canceles términos sumados: $\\frac{x + 2}{2} \\neq x$.

---

## 3. Exponentes y raíces (\`exponentes_raices\`)

* $a^m \\cdot a^n = a^{m+n}$
* $\\frac{a^m}{a^n} = a^{m-n}$
* $(a^m)^n = a^{mn}$
* $a^{-n} = \\frac{1}{a^n}$ y $a^{m/n} = \\sqrt[n]{a^m}$

> **Advertencia de norma L2:** $\\sqrt{a^2 + b^2} \\neq a + b$ en general (con $a=3, b=4$, $\\sqrt{25}=5 \\neq 7$).

---

## 4. Factorización y despejes (\`factorizacion_despejes\`)

Identidades clave:
* Factor común: $ab + ac = a(b + c)$
* Diferencia de cuadrados: $x^2 - y^2 = (x - y)(x + y)$
* Cuadrado perfecto: $(x \\pm y)^2 = x^2 \\pm 2xy + y^2$

Ejemplo aplicado (normalización *z-score*):
$$z = \\frac{x - \\mu}{\\sigma} \\implies x = \\mu + z\\sigma$$
`,
  1: `# Nivel 1 — Ecuaciones, Funciones y Sumatorias

> **Conexión con IA:** Una red neuronal es una composición de funciones, su error promedio usa sumatorias $\\sum$ y su función de pérdida en clasificación (*cross-entropy*) usa logaritmos y exponenciales.

---

## 1. Sistemas lineales 2×2 (\`sistemas_lineales_2x2\`)

Un sistema de dos ecuaciones con dos incógnitas representa dos rectas en el plano:
$$\\begin{cases} a_1 x + b_1 y = c_1 \\\\ a_2 x + b_2 y = c_2 \\end{cases}$$

Puedes resolverlo por:
* **Eliminación:** sumar/restar múltiplos de las ecuaciones para cancelar una variable.
* **Sustitución:** despejar una variable en una ecuación y reemplazarla en la otra.

---

## 2. Funciones y composición (\`funciones_composicion\`)

Componer $f$ con $g$ significa aplicar $g$ primero y luego $f$ al resultado:
$$(f \\circ g)(x) = f(g(x))$$

En Deep Learning, cada capa aplica una transformación afín seguida de una función de activación no lineal:
$$\\hat{y} = f_2(f_1(x))$$

---

## 3. Sumatorias y productorias (\`sumatorias_productorias\`)

Linealidad de la sumatoria:
$$\\sum_{i=1}^{n} (a x_i + b) = a\\sum_{i=1}^{n} x_i + nb$$

Aplicación directa — **Error Cuadrático Medio (MSE):**
$$\\text{MSE} = \\frac{1}{n}\\sum_{i=1}^{n}(y_i - \\hat{y}_i)^2$$

En **NumPy**, \`x.sum(axis=1)\` colapsa el eje de columnas y deja una suma por cada fila.

---

## 4. Logaritmos y exponenciales (\`logaritmos_exponenciales\`)

* $e^a \\cdot e^b = e^{a+b}$
* $\\ln(e^x) = x$ y $e^{\\ln(x)} = x$
* $\\ln(a \\cdot b) = \\ln(a) + \\ln(b)$
* $\\ln\\left(\\prod_{i=1}^{n} p_i\\right) = \\sum_{i=1}^{n} \\ln(p_i)$

> **Error clásico:** $\\ln(a + b) \\neq \\ln(a) + \\ln(b)$. Los logaritmos convierten **productos** en sumas, nunca sumas en sumas.
`,
};
