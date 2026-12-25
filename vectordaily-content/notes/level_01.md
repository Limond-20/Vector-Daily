# Nivel 1 — Ecuaciones, Funciones y Sumatorias

> **Conexión con IA:** Una red neuronal es una composición de funciones, su error promedio usa sumatorias $\sum$ y su función de pérdida en clasificación (*cross-entropy*) usa logaritmos y exponenciales.

---

## 1. Sistemas lineales 2×2 (`sistemas_lineales_2x2`)

Un sistema de dos ecuaciones con dos incógnitas representa dos rectas en el plano:
$$\begin{cases} a_1 x + b_1 y = c_1 \\ a_2 x + b_2 y = c_2 \end{cases}$$

Puedes resolverlo por:
* **Eliminación:** sumar/restar múltiplos de las ecuaciones para cancelar una variable.
* **Sustitución:** despejar una variable en una ecuación y reemplazarla en la otra.

---

## 2. Funciones y composición (`funciones_composicion`)

Componer $f$ con $g$ significa aplicar $g$ primero y luego $f$ al resultado:
$$(f \circ g)(x) = f(g(x))$$

En Deep Learning, cada capa aplica una transformación afín seguida de una función de activación no lineal:
$$\hat{y} = f_2(f_1(x))$$

---

## 3. Sumatorias y productorias (`sumatorias_productorias`)

Linealidad de la sumatoria:
$$\sum_{i=1}^{n} (a x_i + b) = a\sum_{i=1}^{n} x_i + nb$$

Aplicación directa — **Error Cuadrático Medio (MSE):**
$$\text{MSE} = \frac{1}{n}\sum_{i=1}^{n}(y_i - \hat{y}_i)^2$$

En **NumPy**, `x.sum(axis=1)` colapsa el eje de columnas y deja una suma por cada fila.

---

## 4. Logaritmos y exponenciales (`logaritmos_exponenciales`)

* $e^a \cdot e^b = e^{a+b}$
* $\ln(e^x) = x$ y $e^{\ln(x)} = x$
* $\ln(a \cdot b) = \ln(a) + \ln(b)$
* $\ln\left(\prod_{i=1}^{n} p_i\right) = \sum_{i=1}^{n} \ln(p_i)$

> **Error clásico:** $\ln(a + b) \neq \ln(a) + \ln(b)$. Los logaritmos convierten **productos** en sumas, nunca sumas en sumas.
