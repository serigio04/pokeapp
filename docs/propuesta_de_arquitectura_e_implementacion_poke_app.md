# 📋 Propuesta de Arquitectura e Implementación: Poké-App de Consulta

## 1. Resumen Ejecutivo
Este documento detalla la propuesta técnica para el desarrollo de una aplicación web tipo *landing page* enfocada en la consulta rápida de información de Pokémon (Pokédex, Guías de Juegos y Tabla de Tipos). La aplicación está diseñada bajo un enfoque **Mobile-First**, sin manejo de sesiones de usuario, priorizando la velocidad de carga, el bajo consumo de datos y una experiencia fluida tanto en dispositivos móviles como en escritorio.

### Stack Tecnológico Seleccionado
* **Framework Full-Stack:** [Astro](https://astro.build/) (Arquitectura de Islas, SSG/SSR).
* **Lenguaje:** TypeScript (tipado estricto para modelos de datos y respuestas de API).
* **Estilizado:** Tailwind CSS (diseño responsivo y temas dinámicos por tipo de Pokémon).
* **Fuentes de Datos:** 
  * **Externa:** [PokeAPI](https://pokeapi.co/) (datos base de Pokémon, evoluciones y sprites).
  * **Interna:** Archivos JSON estáticos / Content Collections de Astro (guías de juegos, gimnasios, rutas y tips).
* **Despliegue y Hosting:** Vercel o Netlify (CDN Global + Funciones Serverless para endpoints).

---

## 2. Alcance y Requerimientos

### Requerimientos Funcionales (RF)
1. **Módulo Pokédex:**
   * Búsqueda por nombre o número nacional.
   * Visualización de ficha técnica (tipos, estadísticas base, habilidades, sprites).
   * Árbol/línea evolutiva con condiciones de evolución (nivel, objeto, amistad, etc.).
2. **Módulo Guía de Juegos:**
   * Selector de título/generación (ej. Rojo/Azul, Esmeralda, Escarlata/Púrpura).
   * Orden recomendado de gimnasios, líderes, niveles y equipos.
   * Localizador de Pokémon por rutas y sección de consejos/secretos.
3. **Módulo Tabla de Tipos:**
   * Calculadora interactiva de fortalezas, debilidades e inmunidades (1 o 2 tipos).
   * Recomendaciones de contraataque.

### Requerimientos No Funcionales (RNF)
* **Responsividad:** Adaptación nativa a pantallas móviles (`320px+`) y monitores de escritorio (`1024px+`).
* **Rendimiento:** Tiempo de carga inicial menor a 1.5s en redes 4G (cero JavaScript innecesario en el cliente).
* **Mantenibilidad:** Separación clara entre la capa de datos, servicios de backend y componentes de interfaz.

---

## 3. Arquitectura del Sistema

Al utilizar **Astro**, el frontend y el backend conviven en el mismo repositorio. Se emplea una **arquitectura híbrida**: las páginas cuyo contenido no cambia (Guías y Tabla de Tipos) se pre-renderizan como HTML estático (*SSG*), mientras que las consultas dinámicas o masivas (Pokédex) pueden aprovechar renderizado bajo demanda con caché o endpoints internos.

```mermaid
graph TD
    subgraph Cliente ["Dispositivos (Móvil / PC)"]
        UI[Interfaz Web - HTML + Tailwind + Islas JS]
    end

    subgraph Infraestructura ["Hosting / CDN (Vercel o Netlify)"]
        CDN[Edge Network / Caché]
        
        subgraph AstroApp ["Aplicación Astro (Full-Stack)"]
            Pages[Páginas .astro - SSG / SSR]
            API[API Routes / Endpoints - src/pages/api/]
            
            subgraph BackendLogic ["Capa de Lógica y Datos"]
                Services[Servicios - src/services/]
                LocalDB[(Archivos JSON Locales - src/data/)]
            end
        end
    end

    subgraph Externo ["Servicios Externos"]
        PokeAPI[(PokeAPI v2)]
    end

    UI <-->|HTTPS| CDN
    CDN <--> Pages
    UI <-->|Fetch JSON| API
    Pages --> Services
    API --> Services
    Services <-->|HTTP GET| PokeAPI
    Services <-->|Lectura Directa| LocalDB
```

---

## 4. Estructura del Proyecto

La siguiente estructura de carpetas separa las responsabilidades del backend (datos, servicios, endpoints) de las del frontend (componentes, layouts, páginas):

```text
poke-app/
├── public/                     # Activos estáticos (favicons, íconos de tipos SVG)
├── src/
│   ├── components/             # Componentes de interfaz reutilizables
│   │   ├── common/             # Navbar, Footer, SearchBar, TypeBadge
│   │   ├── pokedex/            # PokemonCard, StatsChart, EvolutionChain
│   │   ├── guides/             # GymCard, RouteAccordion, TipBox
│   │   └── types/              # TypeCalculator (Isla interactiva)
│   │
│   ├── data/                   # [BACKEND] Base de datos estática (JSON)
│   │   ├── games/
│   │   │   ├── kanto-red-blue.json
│   │   │   └── hoenn-emerald.json
│   │   └── type-chart.json     # Matriz de efectividades (x2, x0.5, x0)
│   │
│   ├── layouts/                # Plantillas base (MainLayout.astro)
│   │
│   ├── pages/                  # Rutas de la aplicación
│   │   ├── index.astro         # Landing principal y accesos rápidos
│   │   ├── pokedex/
│   │   │   ├── index.astro     # Listado y buscador
│   │   │   └── [id].astro      # Ficha detallada del Pokémon
│   │   ├── guias/
│   │   │   ├── index.astro     # Selector de juegos
│   │   │   └── [slug].astro    # Guía detallada del juego seleccionado
│   │   ├── tabla-tipos.astro   # Calculadora interactiva
│   │   └── api/                # [BACKEND] Endpoints internos (REST)
│   │       ├── pokemon.json.ts # Buscador/proxy limpio hacia PokeAPI
│   │       └── guides/[slug].json.ts
│   │
│   ├── services/               # [BACKEND] Capa de acceso y transformación de datos
│   │   ├── pokeApiService.ts   # Peticiones a PokeAPI y mapeo a DTOs
│   │   └── guideService.ts     # Lectura y filtrado de JSONs locales
│   │
│   └── types/                  # Interfaces de TypeScript (Pokemon, Guide, TypeEffectiveness)
│       └── index.ts
│
├── astro.config.mjs            # Configuración de Astro y adaptador (Vercel/Netlify)
├── tailwind.config.mjs         # Configuración de colores por tipo de Pokémon
└── package.json
```

---

## 5. Diseño Detallado del Backend

### 5.1. Capa de Servicios (`src/services/`)
La **PokeAPI** devuelve objetos JSON muy pesados con decenas de propiedades que la app no necesita. La capa de servicios actúa como un **adaptador (DTO)** que:
1. Realiza las peticiones HTTP necesarias (por ejemplo, combinar `/pokemon/{id}`, `/pokemon-species/{id}` y `/evolution-chain/{id}`).
2. Filtra y normaliza los datos en un objeto ligero y tipado.
3. Maneja errores (ej. Pokémon no encontrado o caída temporal de la API externa).

### 5.2. Flujo de Datos (Diagrama de Secuencia)
Así es como interactúan el cliente, el backend de Astro y las fuentes de datos al consultar un Pokémon o una guía:

```mermaid
sequenceDiagram
    actor Usuario
    participant Frontend as Interfaz (Móvil/PC)
    participant AstroAPI as Astro (Pages / API Routes)
    participant Service as Capa de Servicios
    participant LocalJSON as JSON Local (Guías)
    participant PokeAPI as PokeAPI Externa

    %% Flujo 1: Consulta a Pokédex
    rect rgb(240, 248, 255)
        Note over Usuario, PokeAPI: Flujo 1: Consulta de Ficha de Pokémon
        Usuario->>Frontend: Busca "Pikachu"
        Frontend->>AstroAPI: GET /pokedex/pikachu
        AstroAPI->>Service: getPokemonDetail("pikachu")
        Service->>PokeAPI: GET /pokemon/pikachu & /evolution-chain
        PokeAPI-->>Service: JSON completo (crudo)
        Service-->>AstroAPI: Objeto PokemonDTO (limpio y ligero)
        AstroAPI-->>Frontend: HTML renderizado + caché
        Frontend-->>Usuario: Muestra ficha y evoluciones
    end

    %% Flujo 2: Consulta a Guía de Juego
    rect rgb(245, 255, 240)
        Note over Usuario, LocalJSON: Flujo 2: Consulta de Guía de Juego (SSG)
        Usuario->>Frontend: Selecciona "Pokémon Rojo/Azul"
        Frontend->>AstroAPI: GET /guias/kanto-red-blue
        AstroAPI->>Service: getGameGuide("kanto-red-blue")
        Service->>LocalJSON: Lee kanto-red-blue.json
        LocalJSON-->>Service: Datos de gimnasios, rutas y tips
        Service-->>AstroAPI: Objeto GuideDTO
        AstroAPI-->>Frontend: HTML estático instantáneo
        Frontend-->>Usuario: Muestra guía interactiva
    end
```

### 5.3. Modelo de Datos Locales
Para la sección de **Guías de Juegos** y **Tabla de Tipos**, el modelo relacional lógico que reflejarán los archivos JSON es el siguiente:

```mermaid
erDiagram
    JUEGO ||--o{ GIMNASIO : contiene
    JUEGO ||--o{ RUTA : incluye
    JUEGO ||--o{ TIP : tiene
    GIMNASIO ||--|{ POKEMON_EQUIPO : usa
    RUTA ||--|{ ENCUENTRO : registra

    JUEGO {
        string slug PK
        string titulo
        string region
        int generacion
    }
    GIMNASIO {
        int orden
        string lider
        string medalla
        string tipo_principal
        string ciudad
    }
    POKEMON_EQUIPO {
        int pokemon_id
        string nombre
        int nivel
    }
    RUTA {
        string nombre
        string descripcion
    }
    ENCUENTRO {
        int pokemon_id
        string metodo
        string probabilidad
    }
    TIP {
        string titulo
        string categoria
        string contenido
    }
```

#### Ejemplo de estructura JSON (`src/data/games/kanto-red-blue.json`)
```json
{
  "slug": "kanto-red-blue",
  "titulo": "Pokémon Rojo y Azul",
  "region": "Kanto",
  "generacion": 1,
  "gimnasios": [
    {
      "orden": 1,
      "lider": "Brock",
      "ciudad": "Ciudad Plateada",
      "medalla": "Medalla Roca",
      "tipo_principal": "rock",
      "equipo": [
        { "pokemon_id": 74, "nombre": "Geodude", "nivel": 12 },
        { "pokemon_id": 95, "nombre": "Onix", "nivel": 14 }
      ],
      "tip": "Usa ataques de tipo Agua o Planta. Si elegiste a Charmander, atrapa un Mankey en la Ruta 22."
    }
  ],
  "rutas_destacadas": [
    {
      "nombre": "Bosque Verde",
      "encuentros": [
        { "pokemon_id": 25, "nombre": "Pikachu", "probabilidad": "5%", "metodo": "Hierba alta" }
      ]
    }
  ]
}
```

---

## 6. Estrategia de Renderizado y Optimización

| Módulo | Estrategia | Justificación |
| :--- | :--- | :--- |
| **Home / Landing** | **SSG** (Estático) | Carga instantánea y máximo puntaje en SEO. |
| **Tabla de Tipos** | **SSG + Isla JS** | El HTML es estático; solo el selector de tipos carga un pequeño script en el cliente para calcular multiplicadores al instante sin peticiones de red. |
| **Guías de Juegos** | **SSG** (Estático) | Los datos provienen de JSON locales. Se compilan una vez y se sirven desde el CDN. |
| **Pokédex (Detalle)** | **SSR con Caché (ISR)** | Al existir más de 1,000 Pokémon, generarlos todos en *build time* sería lento. Se renderizan bajo demanda la primera vez y se cachean en el CDN (`Cache-Control: s-maxage=86400`). |

---

## 7. Plan de Implementación (Roadmap)

### Fase 1: Configuración y Arquitectura Base
* Inicializar proyecto con Astro + TypeScript + Tailwind CSS.
* Configurar paleta de colores oficial para los 18 tipos de Pokémon en `tailwind.config.mjs`.
* Crear el `MainLayout.astro` con navegación responsiva (barra superior en PC, menú inferior o hamburguesa en móvil).

### Fase 2: Módulo de Tabla de Tipos (Quick Win)
* Crear `src/data/type-chart.json` con la matriz completa de efectividades.
* Desarrollar el componente interactivo de calculadora de tipos (fortalezas, debilidades y recomendaciones).

### Fase 3: Módulo de Guías de Juegos
* Definir las interfaces TypeScript para las guías.
* Redactar el primer archivo JSON piloto (ej. Kanto - Rojo/Azul).
* Implementar `guideService.ts` y las páginas dinámicas `/guias/[slug]`.

### Fase 4: Módulo Pokédex e Integración con PokeAPI
* Implementar `pokeApiService.ts` con manejo de errores y transformación de datos (incluyendo la lógica recursiva para aplanar la cadena evolutiva).
* Crear el endpoint interno `/api/pokemon.json.ts` para búsquedas rápidas.
* Diseñar la vista de detalle `/pokedex/[id]` con gráficos de estadísticas base y sprites optimizados.

### Fase 5: Pruebas, Optimización y Despliegue
* Auditar rendimiento y accesibilidad con Lighthouse (objetivo > 95 en móvil).
* Configurar encabezados de caché y desplegar en Vercel o Netlify.