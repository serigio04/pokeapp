# PokéGuía

Plataforma web rápida y responsiva para entrenadores Pokémon. Combina una **Pokédex interactiva multirregión**, **guías dinámicas por juego** y una **calculadora de tipos moderna (18 tipos)** en una arquitectura desacoplada con renderizado en servidor (SSR) y caché en CDN.

**Demo en producción:** [https://pokeapp-one-mu.vercel.app/](https://pokeapp-one-mu.vercel.app/)

---

## Características principales

* **Pokédex multirregión (Kanto, Johto, Hoenn y Sinnoh):** carga bajo demanda por región (#1 al #493), búsqueda por nombre o número, filtrado por tipo y fichas detalladas con estadísticas base, habilidades, línea evolutiva y ubicaciones en juegos.
* **Tabla de Tipos moderna (18 tipos):** cálculo defensivo para 1 o 2 tipos con multiplicadores (`x4`, `x2`, `x1`, `x0.5`, `x0.25`, `x0`) y recomendaciones rápidas de ataque.
* **Guías dinámicas por juego:** rutas temáticas (`/guias/[id]`) adaptadas visualmente a cada entrega (como *Rojo Fuego*), listas para escalar a nuevos títulos desde datos JSON.
* **Alto rendimiento:** caché en memoria en local y cabeceras `Cache-Control` (`s-maxage` + `stale-while-revalidate`) para aprovechar el CDN de Vercel y reducir llamadas a APIs externas.

---

## Stack tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend (`client/`)** | Astro (SSR con `@astrojs/vercel`), TypeScript, Tailwind CSS |
| **Backend (`server/`)** | Node.js, Express, TypeScript, CORS, Serverless Functions |
| **Datos externos** | [PokéAPI v2](https://pokeapi.co/) |
| **Infraestructura** | Vercel (monorepo desplegado como dos proyectos independientes) |

---

## Estructura del proyecto

```text
.
├── client/                     # Frontend en Astro (SSR)
│   ├── src/
│   │   ├── layouts/            # Layout base, navegación y footer
│   │   ├── pages/
│   │   │   ├── index.astro     # Página principal
│   │   │   ├── tipos.astro     # Calculadora de tabla de tipos
│   │   │   ├── pokedex/        # Listado por región y ficha dinámica [id].astro
│   │   │   └── guias/          # Índice de guías y vista temática [id].astro
│   │   └── services/
│   │       └── api.ts          # Cliente HTTP hacia el backend
│   └── astro.config.mjs        # Configuración SSR + adaptador de Vercel
│
└── server/                     # Backend en Express (Serverless en Vercel)
    ├── api/
    │   └── index.ts            # Punto de entrada Serverless para Vercel
    ├── src/
    │   ├── data/               # Datos locales (types.json, guías)
    │   ├── routes/             # Endpoints REST (/pokedex, /types, /guides)
    │   ├── services/           # Lógica de negocio, caché y consumo de PokéAPI
    │   └── index.ts            # App Express, CORS y cabeceras de caché
    └── vercel.json             # Rewrites para enrutar todo a /api
```

---

## Endpoints principales del Backend

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Verifica el estado del servidor. |
| `GET` | `/api/pokedex?region=kanto` | Lista los Pokémon de una región (`kanto`, `johto`, `hoenn`, `sinnoh`). Soporta `search` y `type`. |
| `GET` | `/api/pokedex/:id` | Devuelve la ficha completa de un Pokémon (stats, tipos, evoluciones, matchup y ubicaciones). |
| `GET` | `/api/types` | Retorna el catálogo de tipos (18 tipos modernos por defecto). |
| `GET` | `/api/types/matchup?types=fire,flying` | Calcula debilidades, resistencias e inmunidades para 1 o 2 tipos. |
| `GET` | `/api/guides` | Lista las guías disponibles. |
| `GET` | `/api/guides/:id` | Devuelve el contenido y tema visual de una guía específica. |

---

## Instalación y ejecución local

### Requisitos previos
* Node.js 18 o superior
* npm

### 1. Clonar el repositorio
```bash
git clone https://github.com/serigio04/pokeapp
cd pokeapp
```

### 2. Configurar y levantar el Backend (`server/`)
```bash
cd server
npm install
```

Crea un archivo `server/.env`:
```env
PORT=3000
POKEAPI_BASE_URL=https://pokeapi.co/api/v2
CORS_ORIGIN=http://localhost:4321
```

Inicia el servidor en modo desarrollo:
```bash
npm run dev
```

### 3. Configurar y levantar el Frontend (`client/`)
En otra terminal:
```bash
cd client
npm install
```

Crea un archivo `client/.env`:
```env
PUBLIC_API_URL=http://localhost:3000/api
```

Inicia Astro en modo desarrollo:
```bash
npm run dev
```

La aplicación estará disponible en `http://localhost:4321`.

---

## Despliegue en Vercel

El repositorio está estructurado para desplegarse en Vercel como **dos proyectos independientes** desde el mismo repo:

1. **Backend (`Root Directory: server`):** configurar `POKEAPI_BASE_URL` y `CORS_ORIGIN` (con la URL del frontend en producción).
2. **Frontend (`Root Directory: client`):** configurar `PUBLIC_API_URL` apuntando a `https://<tu-backend>.vercel.app/api`.

---

## Créditos y aviso legal

* **Datos y sprites:** obtenidos a través de [PokéAPI](https://pokeapi.co/), un proyecto gratuito y de código abierto mantenido por la comunidad.
* **Aviso legal:** Pokémon y todos los nombres, personajes e imágenes relacionados son marcas registradas de **Nintendo**, **Game Freak** y **The Pokémon Company**. Este es un proyecto personal y educativo sin fines de lucro, sin afiliación oficial con dichas empresas.

---
## Autor
**Sergio Gomar** - [serigio04](https://github.com/serigio04)

**Linkedin** - [Sergio Gomar](https://www.linkedin.com/in/sergio-gomar/)