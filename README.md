# MacroLog PWA

App móvil progresiva (PWA) desplegable en **GitHub Pages** para registrar comidas y macros, sincronizando todos tus datos en archivos **CSV optimizados para análisis con IA** dentro de un **repositorio privado de GitHub**.

## Características principales

- **Mobile-first & instalable (PWA)**: funciona offline con caché local, barra de navegación ergonómica e instalable en iOS Safari ("Añadir a pantalla de inicio") y Android Chrome.
- **Sincronización directa a tu repo privado de GitHub**: sin backend propio. Usa la API REST de GitHub con un *Fine-grained Personal Access Token* limitado exclusivamente a ese repo privado.
- **Arquitectura CSV optimizada para consumo mínimo de tokens en IA**:
  - `data/daily.csv`: totales diarios pre-agregados (`date,kcal,p,c,f,n`). Ideal para analizar meses o años completos con **~10x menos tokens**.
  - `data/YYYY-MM.csv`: registro detallado particionado por mes (`id,date,time,meal,name,qty,kcal,p,c,f`). La IA solo lee el mes que necesitas inspeccionar.
  - `data/goals.csv`: histórico de objetivos diarios por fecha de entrada en vigor (`from,kcal,p,c,f`), sin repetir columnas en cada comida.
  - `data/foods.csv`: catálogo de alimentos favoritos reutilizables (`id,name,unit,ref,kcal,p,c,f,barcode`).
  - `data/recipes.csv`: comidas compuestas / recetas con nombre propio formadas por múltiples alimentos (`id,name,servings,kcal,p,c,f,items`), registrables en 1 toque como una sola fila o desglosadas por ingredientes.
  - `README.md`: esquema ultra-compacto creado automáticamente al inicializar tu repo de datos.
- **Registro rápido**:
  - Entrada manual con cálculo automático de kcal (`4P + 4C + 9G`).
  - Biblioteca de alimentos favoritos con ajuste instantáneo de gramos/unidades.
  - Escáner de código de barras con cámara trasera + búsqueda por texto en **Open Food Facts**.
  - Copiar comidas del día anterior o de cualquier fecha/toma y duplicar registros en 1 toque.
- **Progreso y tendencias**: gráficos de 7/14/30 días, adherencia al objetivo, racha y distribución media de macros.

---

## Despliegue en GitHub Pages

1. Sube este proyecto a tu repositorio de la app (por ejemplo `macrolog-app`) en la rama `main`.
2. En GitHub, abre **Settings → Pages** y en **Build and deployment → Source** selecciona **GitHub Actions**.
3. El workflow [.github/workflows/deploy.yml](.github/workflows/deploy.yml) compilará automáticamente la PWA con la ruta base del repositorio y la publicará en `https://<tu-usuario>.github.io/<nombre-repo>/`.

---

## Configurar tu repositorio privado de datos

1. Crea un repositorio **privado** aparte en GitHub (por ejemplo `macrolog-data`), inicializado con README.
2. Genera un **Fine-grained Personal Access Token** en GitHub:
   - **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**
   - **Repository access**: *Only select repositories* → selecciona únicamente `macrolog-data`.
   - **Repository permissions**: **Contents → Read and write**.
3. Abre la app en tu móvil, ve a la pestaña **Ajustes**, introduce tu usuario, nombre del repo privado y el token, y pulsa **Guardar, probar e inicializar repo**.

> El token se almacena únicamente en el `localStorage` de tu dispositivo y solo se envía a `https://api.github.com`.

---

## Desarrollo local

```bash
npm install
npm run dev
```

Tests y build de producción:

```bash
npm test
npm run build
```
