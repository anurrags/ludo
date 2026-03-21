import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import api from '../api/axios';

interface GameState {
  socket: Socket | null;
  currentGame: any | null;
  diceValue: number | null;
  isMyTurn: boolean;
  isSearching: boolean;
  matchmakingStatus: string;
  connectSocket: () => void;
  createGame: () => Promise<void>;
  joinGame: (gameId: string) => Promise<void>;
  findGame: (userId: string, username: string) => void;
  rollDice: (gameId: string, userId: string) => void;
  reconnectGame: (gameId: string, userId: string) => void;
  movePiece: (gameId: string, userId: string, pieceId: string) => void;
  leaveGame: () => void;
  cleanup: () => void;
  activeGameId: string | null;
  fetchActiveGame: () => Promise<void>;
  error: string | null;
}

export const useGameStore = create<GameState>((set, get) => ({
  socket: null,
  currentGame: null,
  diceValue: null,
  isMyTurn: false,
  isSearching: false,
  matchmakingStatus: '',
  activeGameId: null,
  error: null,

  connectSocket: () => {
    if (get().socket) return;
    // Use dynamic hostname for socket connection
    const SOCKET_URL = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:3000`;
    const newSocket = io(SOCKET_URL);
    set({ socket: newSocket });

    newSocket.on('connect', () => {
        console.log('Connected to socket');
        set({ error: null });
    });

    newSocket.on('game_error', ({ message }) => {
        console.error("Game Error:", message);
        set({ error: message });
    });

    newSocket.on('game_state_updated', (game) => {
        set({ currentGame: game, error: null, diceValue: game.diceValue });
    });

    newSocket.on('dice_rolled', ({ diceValue }) => {
        set({ diceValue });
    });
    
    newSocket.on('waiting_for_opponent', (data: any) => {
        set({ 
            isSearching: true,
            matchmakingStatus: data?.message || 'Waiting for opponent...'
        });
    });
    
    newSocket.on('queue_update', (data: any) => {
        set({ 
            matchmakingStatus: data?.message || 'Waiting for opponent...' 
        });
    });
    
    // game_found will be handled in component to navigate, but we can also store something here
    newSocket.on('game_found', ({ gameId }) => {
         set({ isSearching: false, matchmakingStatus: '' });
        // The component will listen to this too, or we can auto-join?
        // Let's just update searching state. 
        // We will call joinGame explicitely or let component navigate to /game/:id which calls joinGame on mount
    });
  },

  createGame: async () => {
      const res = await api.post('/games');
      const gameId = res.data._id;
      // Socket join
      const socket = get().socket;
      if(socket) socket.emit('join_game', gameId);
      set({ currentGame: res.data });
  },

  joinGame: async (gameId: string) => {
      // API call to verify/fetch initial state if needed
      // Or just join socket room relying on socket to send state
      // For robustness:
      try {
          // const res = await api.post('/games/join', { gameId });
          // set({ currentGame: res.data });
      } catch (e) { console.error(e) }

      const socket = get().socket;
      if(socket) socket.emit('join_game', gameId);
      
      // We rely on 'game_state_updated' to populate currentGame
  },
  
  findGame: (userId: string, username: string) => {
      const socket = get().socket;
      if(socket) {
          socket.emit('find_game', { userId, username });
          set({ isSearching: true });
      }
  },

  reconnectGame: (gameId: string, userId: string) => {
      get().socket?.emit('reconnect_game', { gameId, userId });
  },


  fetchActiveGame: async () => {
      try {
          const res = await api.get('/games/my/active');
          if (res.data.gameId) {
              set({ activeGameId: res.data.gameId });
          } else {
              set({ activeGameId: null });
          }
      } catch (e) { 
          console.error("Failed to fetch active game", e);
          set({ activeGameId: null });
      }
  },

  rollDice: (gameId, userId) => {
      get().socket?.emit('roll_dice', { gameId, userId });
  },

  movePiece: (gameId, userId, pieceId) => {
      get().socket?.emit('move_piece', { gameId, userId, pieceId });
  },
  
  leaveGame: () => {
      get().socket?.emit('leave_game'); // Optional
      set({ currentGame: null, diceValue: null });
  },
  
  cleanup: () => {
      get().socket?.disconnect();
      set({ socket: null });
  }
}));
