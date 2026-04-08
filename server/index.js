import express from 'express';
import cors from 'cors';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import linksRouter from './routes/links.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Trust proxy for correct IP detection behind reverse proxies
app.set('trust proxy', 1);

// API routes
app.use('/api/links', linksRouter);

// In production, serve the built React client
const clientDist = join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));
app.get('*', (req, res) => {
  res.sendFile(join(clientDist, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`TesLottery server running on http://localhost:${PORT}`);
});
