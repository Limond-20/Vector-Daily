# Nivel 0 — Cimientos Algebraicos

> **Conexión con IA:** Toda fórmula de pérdida, tasa de aprendizaje y actualización de gradientes se apoya en estas cuatro reglas base. Un solo signo perdido hace que una red diverja en lugar de converger.

---

## 1. Signos y jerarquía (`signos_jerarquia`)

Orden estricto de evaluación (PEMDAS):
1. Paréntesis y corchetes anidados de adentro hacia afuera.
2. Exponentes y raíces.
3. Multiplicaciones y divisiones (de izquierda a derecha).
4. Sumas y restas.

Cuidado clásico:
$$-3^2 = -(3^2) = -9 \qquad \text{vs.} \qquad (-3)^2 = +9$$

Al distribuir un signo negativo frente a un paréntesis:
$$w - \alpha(2w - 4) = w - 2\alpha w + 4\alpha$$

---

## 2. Fracciones algebraicas (`fracciones_algebraicas`)

* **Suma/resta:** $\frac{a}{b} \pm \frac{c}{d} = \frac{ad \pm bc}{bd}$
* **Multiplicación:** $\frac{a}{b} \cdot \frac{c}{d} = \frac{ac}{bd}$
* **División:** $\frac{a}{b} \div \frac{c}{d} = \frac{a}{b} \cdot \frac{d}{c}$

Nunca canceles términos sumados: $\frac{x + 2}{2} \neq x$.

---

## 3. Exponentes y raíces (`exponentes_raices`)

* $a^m \cdot a^n = a^{m+n}$
* $\frac{a^m}{a^n} = a^{m-n}$
* $(a^m)^n = a^{mn}$
* $a^{-n} = \frac{1}{a^n}$ y $a^{m/n} = \sqrt[n]{a^m}$

> **Advertencia de norma L2:** $\sqrt{a^2 + b^2} \neq a + b$ en general (con $a=3, b=4$, $\sqrt{25}=5 \neq 7$).

---

## 4. Factorización y despejes (`factorizacion_despejes`)

Identidades clave:
* Factor común: $ab + ac = a(b + c)$
* Diferencia de cuadrados: $x^2 - y^2 = (x - y)(x + y)$
* Cuadrado perfecto: $(x \pm y)^2 = x^2 \pm 2xy + y^2$

Ejemplo aplicado (normalización *z-score*):
$$z = \frac{x - \mu}{\sigma} \implies x = \mu + z\sigma$$
