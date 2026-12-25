# VectorDaily

Aplicación nativa de Android (uso personal) construida con **React Native + Expo (TypeScript)**, **Expo Router**, **NativeWind**, **expo-sqlite** y **zod**, diseñada para practicar álgebra aplicada a Inteligencia Artificial desde el **Nivel 0** hasta el **Nivel 7** — **sin necesidad de instalar Android Studio**.

Especificación completa: [blueprint_tecnico_antigravity.md](./blueprint_tecnico_antigravity.md).

## Estructura del Monorepo

```text
Vector Daily/
├── blueprint_tecnico_antigravity.md   # Especificación técnica y plan por fases
├── vectordaily-content/               # Contenido sincronizable desde GitHub
│   ├── manifest.json                  # Versionado del contenido
│   ├── curriculum.json                # Niveles 0..7 y sub-temas (Opción C)
│   ├── schemas/content.schema.ts      # Esquemas Zod estrictos (8 formatos)
│   ├── problems/                      # Banco curado por nivel (Nivel 0 y 1 semilla)
│   ├── exams/                         # Exámenes de Ascenso y de Salto
│   ├── notes/                         # Apuntes Markdown + LaTeX
│   ├── scripts/validate_content.ts    # Validador CLI
│   └── tests/                         # Pruebas unitarias (Vitest)
└── vectordaily-app/                   # App Android (Expo + TypeScript)
    ├── app/                           # Expo Router (Hoy, Ruta, Repaso, Perfil, /solve, /notes/[level])
    ├── src/
    │   ├── types/content.ts           # Contratos TypeScript + Zod
    │   ├── db/                        # Esquema SQLite, seed offline y repositorios
    │   ├── progression/               # Motor puro A + C + B
    │   ├── sync/                      # Sincronización offline-first desde GitHub
    │   ├── components/math/           # <MathView /> con KaTeX embebido offline
    │   └── assets/seed/               # Copia local inicial (Niveles 0 y 1)
    ├── tests/                         # Pruebas unitarias de progresión y sync (Vitest)
    ├── app.json
    └── eas.json                       # Perfil preview para generar APK en la nube
```

## Validación y Pruebas

### Contenido (`vectordaily-content`)
```powershell
cd vectordaily-content
npm install
npm run validate
npm test
npm run typecheck
```

### App (`vectordaily-app`)
```powershell
cd vectordaily-app
npm install
npm test
npm run typecheck
```

## Probar en Android sin Android Studio

1. **Desarrollo diario con Expo Go:**
   ```powershell
   cd vectordaily-app
   npx expo start
   ```
   Escanea el código QR desde la app **Expo Go** en tu teléfono Android.

2. **Compilar `.apk` instalable en la nube con EAS Build:**
   ```powershell
   cd vectordaily-app
   npx eas-cli build -p android --profile preview
   ```
   Los servidores de Expo compilarán el proyecto y te entregarán un enlace/QR para instalar el `.apk` directamente en tu dispositivo.

3. **Actualizar problemas sin recompilar el APK:**
   La app sincroniza automáticamente desde `https://raw.githubusercontent.com/Limond-20/Vector-Daily/main/vectordaily-content/manifest.json`, valida con `zod` y actualiza SQLite de forma *offline-first*.
