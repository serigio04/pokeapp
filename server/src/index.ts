import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import typesRoutes from './routes/types.routes.js';
import guidesRoutes from './routes/guides.routes.js';
import pokedexRoutes from './routes/pokedex.routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:4321'
}));
app.use(express.json());

// Endpoint de prueba para validar conexión
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', message: 'Poké-API Backend funcionando' });
});

app.use('/api/types', typesRoutes);
app.use('/api/guides', guidesRoutes);
app.use('/api/pokedex', pokedexRoutes);

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});