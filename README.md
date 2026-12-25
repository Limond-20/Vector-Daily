# VectorDaily

Aplicación nativa de Android (y compatible con Web) construida con **React Native + Expo SDK 58 (TypeScript)**, **Expo Router**, **NativeWind**, **expo-sqlite**, **react-native-svg**, **expo-notifications** y **zod**, para practicar álgebra aplicada a Inteligencia Artificial desde el **Nivel 0** hasta el **Nivel 7** — **sin necesidad de instalar Android Studio**.

Especificación técnica completa: [blueprint_tecnico_antigravity.md](./blueprint_tecnico_antigravity.md).

## Estado del Proyecto (Fases 0–4 completadas)

- **Fase 0 (`vectordaily-content/`):** Currículo Niveles 0..7 (4 sub-temas por nivel), `manifest.json`, esquemas `zod` estrictos para los 8 formatos, banco semilla y exámenes para Nivel 0 y 1, apuntes Markdown + LaTeX y validador CLI.
- **Fase 1 (`vectordaily-app/`):** Esqueleto Expo Router oscuro (4 pestañas: *Hoy*, *Ruta*, *Repaso*, *Perfil*), SQLite *offline-first* (9 tablas), bundle **KaTeX 100% offline** (JS + CSS + `woff2` en base64) y sincronización desde GitHub (`Limond-20/Vector-Daily`).
- **Fase 2:** Evaluador matemático seguro (sin `eval`), generador paramétrico Ágil infinito (Niveles 0–3, 16 sub-temas), teclado matemático personalizado, racha diaria con congeladores y formatos 1–4 (`numeric_expression`, `vector_matrix_fill`, `notebook_self_eval`, `multi_step`).
- **Fase 3:** Formatos avanzados 5–8 (`find_the_error`, `order_steps`, `visual_conceptual` con plano SVG `react-native-svg`, `code_bridge` con bloques resaltados NumPy/PyTorch) y visor **Markdown + KaTeX offline**.
- **Fase 4:** Flujo completo de **Examen de Ascenso (A+C)** (3 preguntas sin pistas, ≥ 80%, +100 XP, insignia y congelador) y **Examen de Salto (Opción B)** (4 preguntas, ≥ 90%, cooldown 24 h / 2 ejercicios sin penalizar racha), regreso libre en **Ruta**, recordatorio diario local (`expo-notifications`), respaldo/restauración JSON y configuración lista para `.apk` en **EAS Build**.

## Validación y Pruebas

```powershell
# Contenido
cd vectordaily-content
npm run validate
npm test
npm run typecheck

# App
cd ..\vectordaily-app
npm test
npm run typecheck
```

## Probar en Android o Web sin Android Studio

### 1. Desarrollo diario (Expo Go / Web)
```powershell
cd vectordaily-app
npx expo start -c
```
- **Android:** escanea el código QR desde la app **Expo Go**.
- **PC Web:** abre `http://localhost:8081`.

### 2. Compilar el archivo `.apk` instalable en la nube (EAS Build)
No necesitas Android Studio. Desde `vectordaily-app/`:

```powershell
npx eas-cli login
npx eas-cli init
npx eas-cli build -p android --profile preview
```

Al terminar, Expo te entregará un enlace/QR para descargar e instalar el `.apk` directamente en tu celular Android.

### 3. Actualizar problemas y apuntes sin recompilar el APK
Sube los cambios validados dentro de `vectordaily-content/` a la rama `main` de GitHub (incrementando `version` en `manifest.json`). La app descargará, validará con `zod` y aplicará la actualización automáticamente en SQLite.
