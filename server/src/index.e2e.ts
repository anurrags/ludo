import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { app } from './app';
import { setupSocketHandlers } from './socket/handlers';
import dotenv from 'dotenv';
import cors from 'cors';

dotenv.config();

const startServer = async () => {
    // 1. Start In-Memory Mongo
    const mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    console.log(`E2E Mongo started at ${uri}`);

    // 2. Connect Mongoose
    await mongoose.connect(uri);
    console.log('Connected to E2E MongoDB');

    // 3. Start HTTP/Socket Server
    const httpServer = createServer(app);
    const io = new Server(httpServer, {
        cors: {
            origin: "http://localhost:5173", // Allow frontend
            methods: ["GET", "POST"]
        }
    });

    setupSocketHandlers(io);

    const PORT = process.env.PORT || 5000;
    httpServer.listen(PORT, () => {
        console.log(`E2E Server running on port ${PORT}`);
    });
};

startServer().catch(err => console.error(err));
