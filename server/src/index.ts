import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import typesRoutes from './routes/types.routes.js';
import guidesRoutes from './routes/guides.routes.js';
import pokedexRoutes from './routes/pokedex.routes.js';
import { warmUpPokedexCache } from './services/pokedex.services.js';

const app = express();

const ALLOWED_ORIGINS = (process.env.CORS_ORIGIN || 'http://localhost:4321')
  .split(',')
  .map((o) => o.trim());

app.use(
  cors({
    origin: ALLOWED_ORIGINS,
  })
);
app.use(express.json());

// Caché en el CDN de Vercel para peticiones GET
app.use((req, res, next) => {
  if (req.method === 'GET') {
    res.setHeader(
      'Cache-Control',
      'public, s-maxage=86400, stale-while-revalidate=43200'
    );
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', message: 'Poké-API Backend funcionando' });
});

app.use('/api/types', typesRoutes);
app.use('/api/guides', guidesRoutes);
app.use('/api/pokedex', pokedexRoutes);

if (!process.env.VERCEL) {
  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
    warmUpPokedexCache();
  });
}

export default app;