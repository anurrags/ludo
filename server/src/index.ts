import dotenv from 'dotenv';
dotenv.config();

import { app } from './app';
import { createServer } from 'http';
import { Server } from 'socket.io';
import mongoose from 'mongoose';

const PORT = process.env.PORT || 5000;
const httpServer = createServer(app);
import { setupSocketHandlers } from './socket/handlers';

const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
    credentials: true
  }
});

setupSocketHandlers(io);

// Connect to MongoDB
const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ludo-game';

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('Connected to MongoDB');
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
  });

httpServer.listen(PORT as number, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});

export { io };
