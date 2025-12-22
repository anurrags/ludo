import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';

const app = express();

app.use(cors({
  origin: true, // Allow any origin
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true
}));
app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

import authRoutes from './routes/authRoutes';
import gameRoutes from './routes/gameRoutes';

app.use('/api/auth', authRoutes);
app.use('/api/games', gameRoutes);

export { app };
