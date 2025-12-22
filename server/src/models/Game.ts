import mongoose from 'mongoose';

export interface IPiece {
  id: string; // e.g., 'R1', 'R2' .. 'B4'
  color: 'red' | 'blue' | 'green' | 'yellow';
  position: number; // -1 for base, 0-51 for main path, 52-57 for home stretch, 99 for home
  status: 'base' | 'active' | 'home';
}

export interface IPlayer {
  userId: mongoose.Types.ObjectId;
  color: 'red' | 'blue' | 'green' | 'yellow';
  pieces: IPiece[];
  hasWon: boolean;
}

const PieceSchema = new mongoose.Schema({
  id: { type: String, required: true },
  color: { type: String, enum: ['red', 'blue', 'green', 'yellow'], required: true },
  position: { type: Number, default: -1 }, // -1 is base
  status: { type: String, enum: ['base', 'active', 'home'], default: 'base' }
});

const PlayerSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  color: { type: String, enum: ['red', 'blue', 'green', 'yellow'], required: true },
  pieces: [PieceSchema],
  hasWon: { type: Boolean, default: false },
  isOnline: { type: Boolean, default: true },
  socketId: { type: String }, // For tracking active socket
  hasLeft: { type: Boolean, default: false } // Triggered after grace period
});

const GameSchema = new mongoose.Schema({
  players: [PlayerSchema],
  status: { type: String, enum: ['waiting', 'playing', 'finished'], default: 'waiting' },
  currentTurn: { type: Number, default: 0 }, // Index in players array
  diceValue: { type: Number, default: 0 },
  winner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

export const Game = mongoose.model('Game', GameSchema);
