# Ludo - Real-time Multiplayer Game

A real-time multiplayer Ludo game built with a modern web stack. This project features a React-based frontend and a Node.js/Express backend, utilizing Socket.io for real-time game state synchronization.

## 🚀 Features

- **Real-time Gameplay**: Play Ludo against opponents in real-time.
- **Multiplayer Support**: Syncs game state across connected clients instantly.
- **User Authentication**: Secure login and registration using JWT.
- **Modern UI**: built with React and styled for a responsive experience.
- **E2E Testing**: Comprehensive end-to-end tests using Playwright.

## 🛠 Tech Stack

### Client
- **Framework**: React 19 (Vite)
- **Language**: TypeScript
- **State Management**: Zustand
- **Routing**: React Router v7
- **Real-time**: Socket.io-client
- **Testing**: Vitest + React Testing Library

### Server
- **Runtime**: Node.js
- **Framework**: Express
- **Language**: TypeScript
- **Database**: MongoDB (via Mongoose)
- **Authentication**: JWT & BCrypt
- **Real-time**: Socket.io
- **Testing**: Jest + Supertest

## 📦 Prerequisites

Before you begin, ensure you have the following installed:
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [MongoDB](https://www.mongodb.com/) (Local or Atlas instance)

## 🏁 Getting Started

### 1. Clone the repository
```bash
git clone <repository_url>
cd Ludo
```

### 2. Backend Setup
Navigate to the server directory, install dependencies, and start the server.

```bash
cd server
npm install
```

**Environment Variables:**
Create a `.env` file in the `server` directory with the following variables:
```env
PORT=3000
MONGO_URI=mongodb://localhost:27017/ludo
JWT_SECRET=your_jwt_secret_key
CLIENT_URL=http://localhost:5173
```

Start the development server:
```bash
npm run dev
```
The server will start on `http://localhost:3000` (or your defined PORT).

### 3. Frontend Setup
Open a new terminal, navigate to the client directory, install dependencies, and start the application.

```bash
cd client
npm install
npm run dev
```
The client will allow you to access the game at `http://localhost:5173`.

## 🧪 Testing

### Unit & Integration Tests
- **Client**: `cd client && npm test`
- **Server**: `cd server && npm test`

### End-to-End (E2E) Tests
This project uses Playwright for E2E testing.
```bash
# Install Playwright browsers (first time only)
npx playwright install

# Run E2E tests
npx playwright test
```

## 📂 Project Structure

```
Ludo/
├── client/              # React Frontend
│   ├── src/             # Source code
│   └── vite.config.ts   # Vite configuration
├── server/              # Express Backend
│   ├── src/             # Source code (API & Socket logic)
│   └── tests/           # Backend tests
├── tests/               # E2E Tests (Playwright)
└── playwright.config.ts # Playwright configuration
```

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
