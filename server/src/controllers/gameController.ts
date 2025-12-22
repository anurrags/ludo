import { Request, Response } from 'express';
import { Game } from '../models/Game';
import { User } from '../models/User';

export const createGame = async (req: Request, res: Response): Promise<void> => {
  // @ts-ignore
  const userId = req.user._id;

  try {
    const defaultPieces = [
      { id: '1', color: 'red', position: -1, status: 'base' },
      { id: '2', color: 'red', position: -1, status: 'base' },
      { id: '3', color: 'red', position: -1, status: 'base' },
      { id: '4', color: 'red', position: -1, status: 'base' }
    ];

    const game = await Game.create({
      players: [{
        userId,
        color: 'red',
        pieces: defaultPieces
      }],
      status: 'waiting',
      currentTurn: 0
    });

    res.status(201).json(game);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

export const joinGame = async (req: Request, res: Response): Promise<void> => {
  // @ts-ignore
  const userId = req.user._id;
  const { gameId } = req.body;

  try {
    const game = await Game.findById(gameId);
    if (!game) {
      res.status(404).json({ message: 'Game not found' });
      return;
    }

    if (game.status !== 'waiting') {
      res.status(400).json({ message: 'Game already started or finished' });
      return;
    }

    if (game.players.length >= 4) {
      res.status(400).json({ message: 'Game is full' });
      return;
    }

    // Check if user already joined
    const alreadyJoined = game.players.some(p => p.userId.toString() === userId.toString());
    if (alreadyJoined) {
      res.status(400).json({ message: 'You already joined this game' });
      return;
    }

    // Color Order: Red -> Green -> Yellow -> Blue
    const colors = ['red', 'green', 'yellow', 'blue'];
    const assignedColor = colors[game.players.length];
    
    const defaultPieces = [
      { id: '1', color: assignedColor, position: -1, status: 'base' },
      { id: '2', color: assignedColor, position: -1, status: 'base' },
      { id: '3', color: assignedColor, position: -1, status: 'base' },
      { id: '4', color: assignedColor, position: -1, status: 'base' }
    ];

    game.players.push({
      userId,
      color: assignedColor as any,
      pieces: defaultPieces as any, // Type cast for simplicity
      hasWon: false
    });

    if (game.players.length === 4) {
        // optionally auto-start
        // game.status = 'playing';
    }

    await game.save();
    res.status(200).json(game);

  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

export const getGame = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  try {
    const game = await Game.findById(id).populate('players.userId', 'username');
    if (!game) {
      res.status(404).json({ message: 'Game not found' });
      return;
    }
    res.json(game);
  } catch (error) {
     res.status(500).json({ message: 'Server error', error });
  }
};

export const getMyActiveGame = async (req: Request, res: Response): Promise<void> => {
    // @ts-ignore
    const userId = req.user._id;
    try {
        // Find a game where user is a player, status is playing, and user hasn't left
        const game = await Game.findOne({
            status: 'playing',
            players: {
                $elemMatch: {
                    userId: userId,
                    hasLeft: false
                }
            }
        });
        
        if (game) {
            res.json({ gameId: game._id });
        } else {
            res.json({ gameId: null });
        }
    } catch (error) {
        res.status(500).json({ message: 'Server error', error });
    }
};
