# Tech News · Java, Linux y Ciberseguridad

PWA personal de noticias con estética iOS. Sin cuentas, sin anuncios y sin analíticas.
Una GitHub Action descarga los RSS cada 30 minutos y publica la web en GitHub Pages.

```
noticias-tech/
├── feeds.json                       ← fuentes (añade o quita aquí)
├── package.json
├── scripts/fetch-feeds.mjs          ← descarga, normaliza, deduplica y marca noticias
├── scripts/translate.mjs            ← traducción al español (opcional, API de Claude)
├── .github/workflows/update-news.yml← cron cada 30 min + despliegue a Pages
└── public/                          ← la web que se publica
    ├── index.html  styles.css  app.js
    ├── sw.js                        ← offline (app shell + último news.json)
    ├── manifest.webmanifest
    ├── icons/                       ← icon.svg, PNG 180/192/512 y maskable
    └── news.json                    ← generado (no se versiona)
```

## Cómo funciona

1. **`scripts/fetch-feeds.mjs`** (Node 20) lee `feeds.json` y descarga los feeds en paralelo, con timeout y un reintento.
2. Entiende RSS 2.0, RSS 1.0/RDF y Atom. Convierte el HTML a **texto plano**, así que la web nunca inserta HTML de terceros.
3. Quita duplicados por URL normalizada (sin `utm_*`, `www` ni la barra final) y por título.
4. Marca las noticias:
   - `alert`: noticias de seguridad que mencionan *CVE-XXXX-XXXX*, *zero-day/0-day*, *exploit* o *critical*. Si hay CVE, guarda sus identificadores.
   - `release`: lanzamientos de JDK (Java NN disponible, *The Arrival of Java NN*…), Spring (`Spring Boot x.y.z available`, solo versiones GA) y kernel de Linux (versiones *mainline* de kernel.org o titulares del tipo *Linux 6.x released*).
5. Si una noticia no trae foto en el feed, busca la imagen de portada en su web (`og:image`, la misma que se ve al compartir el enlace) y la reutiliza en las siguientes ejecuciones.
6. Mezcla las noticias nuevas con el `news.json` ya publicado y guarda **14 días** de histórico (como máximo 600 noticias).
7. Si falla una fuente, las demás siguen funcionando. Las fuentes caídas se muestran al pie de la app.

## Desplegar en GitHub Pages

1. Crea un repositorio en GitHub (puede ser privado si tu plan permite Pages privadas; si no, público) y sube esta carpeta:
   ```bash
   cd noticias-tech
   git init && git add . && git commit -m "Tech News"
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/<repo>.git
   git push -u origin main
   ```
2. En el repositorio, ve a **Settings → Pages → Build and deployment → Source** y elige **GitHub Actions**.
3. Ve a **Actions → "Actualizar noticias y publicar" → Run workflow** para lanzar la primera ejecución.
4. Cuando termine, la web estará en `https://<tu-usuario>.github.io/<repo>/`.

Después se actualiza sola cada 30 minutos y también con cada `push` a `main`.

> **Nota:** GitHub desactiva los workflows programados si el repositorio pasa **60 días sin actividad**. Si ocurre, verás un aviso en la pestaña *Actions*: pulsa *Enable workflow* o haz cualquier commit. Además, los cron de GitHub pueden retrasarse unos minutos en horas de mucha carga.

## Noticias en español

Por defecto la app usa **solo fuentes en español** (40 en `feeds.json`):

- **Java y programación:** Arquitectura Java, Blog Bitix, Paradigma Digital, Jarroba, Oscar Blancarte, Disco Duro de Roer y Genbeta Desarrollo.
- **Linux:** MuyLinux, Linux Adictos, DesdeLinux, Ubunlog, SoloLinux, La mirada del replicante, atareao, Xataka Linux y Genbeta Linux.
- **Ciberseguridad:** Una al Día (Hispasec), INCIBE-CERT, WeLiveSecurity, Segu-Info, El lado del mal, Hackplayers, Security Art Work, MuySeguridad, Kaspersky, RedesZone, DragonJAR, Ciberseguridad.blog, el blog de INCIBE-CERT, Xataka Ciberseguridad y Genbeta Seguridad.
- **Periódicos y medios generales:** El País, El Confidencial, ABC, 20minutos, Xataka, Genbeta, Hipertextual, MuyComputer y Menéame.

Las fuentes con `"category": "auto"` (periódicos, medios generales y blogs que mezclan temas) pasan por un filtro de palabras clave. Solo se guardan las noticias que tratan de Java, Linux o ciberseguridad, y cada una va a su pestaña. El resto se descarta.

Las fuentes en inglés (Inside Java, Phoronix, The Hacker News…) siguen en `feeds.json`, pero **solo se usan si activas la traducción**. La excepción es kernel.org (`"always": true`), del que solo se muestran las versiones principales del kernel.

### Traducción automática (opcional)

Si quieres añadir también las fuentes en inglés traducidas al español, puedes activar la traducción con la API de Claude. Se traducen el título, el resumen y los primeros párrafos, y en la vista de lectura se indica que es una traducción y se muestra el título original.

1. Crea una clave de API en <https://console.anthropic.com> (la API se paga por uso).
2. En el repositorio, ve a **Settings → Secrets and variables → Actions → New repository secret**, con el nombre `ANTHROPIC_API_KEY` y la clave como valor.
3. Lanza el workflow. Las noticias ya traducidas se guardan y no se vuelven a traducir.

**Coste aproximado** (estimación con unas 120 noticias nuevas en inglés al día; depende del volumen real):

| Modelo (variable `TRANSLATE_MODEL`) | Coste aproximado |
|---|---|
| `claude-opus-5-5` (por defecto, máxima calidad) | unos 2–3 $ al día (~75 $/mes) |
| `claude-haiku-5-5` (rápido y barato) | unos 2 $ al mes |

Para cambiar el modelo, crea una **variable** (no un secreto) llamada `TRANSLATE_MODEL` en **Settings → Secrets and variables → Actions → Variables**. `TRANSLATE_MAX_PER_RUN` (120 por defecto) limita cuántas noticias se traducen en cada ejecución. Las que no entren se traducen en la siguiente.

### IA: prompts, skills y guías

La pestaña **IA** reúne material para aprender a usar la inteligencia artificial:

- **Guías fijas**, arriba del todo: la guía de prompts en español (promptingguide.ai), Learn Prompting y las guías oficiales de Anthropic. Las de Anthropic son: cómo escribir prompts para Claude, el tutorial interactivo, Agent Skills, el repositorio de skills, Claude Code, Cookbooks, Claude Academy y el blog de ingeniería. La lista se cambia en `GUIDES`, en `public/app.js`.
- **En español:** Xataka IA y Genbeta IA (solo guías, prompts y trucos, gracias a `"onlyLearn": true`), los vídeos de Dot CSV y Aprende Machine Learning.
- **En inglés:** novedades de Claude Code, Simon Willison, One Useful Thing (Ethan Mollick), DEV (prompt engineering y Claude) y el blog de Hugging Face.
- **Reddit** (si está activado): r/PromptEngineering, r/ClaudeAI, r/ClaudeCode y r/ChatGPTPromptGenius.

### Para aprender

Cada noticia lleva su tiempo de lectura y, si es un tutorial, una guía o una explicación, la marca **Para aprender**. El filtro *Aprender* muestra solo esas. Se detectan por el título (tutorial, guía, cómo…, qué es, paso a paso, deep dive, explained…). Además, las fuentes con `"learn": true` en `feeds.json` cuentan siempre como para aprender. Son blogs que casi solo publican tutoriales, como Arquitectura Java, Jarroba o Bitix.

### Reddit (opcional)

Reddit bloquea las lecturas anónimas desde los servidores de GitHub, así que se usa su **API oficial**, que es gratis para uso personal. Para activarla:

1. Con tu cuenta de Reddit, entra en https://www.reddit.com/prefs/apps y pulsa **create another app…**.
2. Ponle un nombre (`noticiastech`), elige **script** y en *redirect uri* pon `http://localhost:8080`. Pulsa **create app**.
3. Copia el **client ID** (el texto debajo de "personal use script") y el **secret**.
4. En GitHub: **Settings → Secrets and variables → Actions**.
   - En **Secrets**, crea `REDDIT_CLIENT_ID` y `REDDIT_CLIENT_SECRET`.
   - Si quieres, en **Variables** crea `REDDIT_USERNAME` con tu usuario de Reddit. Reddit pide identificar quién usa la API.

Sin esos secretos, los subreddits se ignoran y el resto sigue funcionando. Se leen los hilos más votados del día (de la semana en los subreddits en español), con un mínimo de votos por subreddit (`minScore`). Los subreddits en inglés se muestran aunque no actives la traducción, con la etiqueta **EN**.

## Instalar en el iPhone

1. Abre la URL en **Safari** (en iOS 16.4 o superior también funciona desde otros navegadores).
2. Pulsa **Compartir** (el cuadrado con la flecha) → **Añadir a pantalla de inicio** → **Añadir**.
3. Ábrela desde el icono: se ejecuta a pantalla completa, sin barras de Safari, y funciona sin conexión con las últimas noticias descargadas.

## Uso

| Gesto / control | Acción |
|---|---|
| Pestañas inferiores | Hoy (todas las categorías), Java, Linux, Ciberseguridad, IA |
| Marcador (arriba) | Guardados (vuelve a tocarlo para regresar) |
| Tocar la pestaña activa | Volver arriba |
| Deslizar hacia abajo | Actualizar |
| Buscar | Filtra por título, resumen, fuente o CVE (ignora tildes) |
| Control segmentado | Todas / Aprender (tutoriales, guías y explicaciones) / Foros (hilos de Reddit) / No leídas |
| Icono de filtro (arriba) | Filtrar por una fuente concreta (abre el selector nativo de iOS) |
| ✓✓ (arriba a la derecha) | Marcar como leídas todas las noticias visibles |
| Marcador (dentro de la noticia) | Guardar o quitar de Guardados |
| Tocar una tarjeta | Vista de lectura (la marca como leída) |
| Deslizar desde el borde izquierdo | Volver (como en iOS) |

Los datos de leídas y guardados se guardan en `localStorage`, solo en tu dispositivo. Las noticias guardadas se conservan completas aunque desaparezcan del feed.

## Añadir o quitar fuentes

Edita `feeds.json`:

```json
{ "id": "mi-fuente", "name": "Mi Fuente", "category": "linux", "url": "https://ejemplo.com/feed.xml", "maxItems": 20 }
```

- `category`: `java`, `linux`, `security` o `auto` (clasifica cada noticia por palabras clave y descarta las que no encajan).
- `lang`: `es` para fuentes en español. Las demás solo se usan con la traducción activada, salvo con `"always": true`.
- `maxItems` (opcional, por defecto 25): número de noticias por ejecución.
- `"enabled": false` desactiva la fuente sin borrarla.
- En `settings` puedes cambiar `keepDays`, `maxItemsTotal` y `timeoutMs`.

Haz `git push` y en unos minutos estará publicado.

## Probar en local

```bash
npm install
npm run fetch        # genera public/news.json
npm run serve        # http://localhost:5173
```

Para depurar con otra configuración: `FEEDS_CONFIG=otro.json NEWS_OUTPUT=/tmp/news.json node scripts/fetch-feeds.mjs`.

## Detalles técnicos

- **Sin frameworks ni compilación:** HTML, CSS y JavaScript sin dependencias (unos 60 KB sin comprimir). Las dependencias (`fast-xml-parser` y `@anthropic-ai/sdk`) solo se usan en la Action.
- **Seguridad:** CSP estricta (`script-src 'self'`). Todo el contenido se inserta con `textContent`, solo se aceptan enlaces `http(s)` e imágenes `https`, y se usa `referrerpolicy="no-referrer"`.
- **Service worker:** sirve la interfaz con *stale-while-revalidate*, `news.json` con *network-first* (y, sin conexión, la última copia con el aviso «Sin conexión»), y guarda un máximo de 80 imágenes en caché.
- **Estética iOS:** fuente del sistema (SF Pro), título grande que se encoge al hacer scroll, barras de vidrio (`backdrop-filter: blur(20px) saturate(180%)`), listas agrupadas como en Ajustes, control segmentado y spinner como los de iOS, un solo color de acento, colores del sistema en claro y oscuro (fondo #000 y tarjetas #1C1C1E), animaciones tipo *spring*, respuesta al pulsar con `scale(0.97)`, `safe-area-inset`, objetivos táctiles de 44 px y `prefers-reduced-motion`.
- **Iconos:** [Lucide](https://lucide.dev) (licencia ISC), integrados en `app.js`.
