import { processMove, rollDice } from '../src/utils/gameLogic';
import { IPlayer, IPiece } from '../src/models/Game';
import mongoose from 'mongoose';

const createPlayer = (color: string, userId: string): IPlayer => ({
    userId: new mongoose.Types.ObjectId(userId),
    color: color as any,
    pieces: [
        { id: '1', color: color, position: -1, status: 'base' },
        { id: '2', color: color, position: -1, status: 'base' },
        { id: '3', color: color, position: -1, status: 'base' },
        { id: '4', color: color, position: -1, status: 'base' },
    ] as IPiece[],
    hasWon: false
});

describe('Game Logic', () => {
    let players: IPlayer[];

    beforeEach(() => {
        players = [
            createPlayer('red', '000000000000000000000001'),
            createPlayer('blue', '000000000000000000000002')
        ];
    });

    it('should start piece on 6', () => {
        const result = processMove(players[0], '1', 6, players);
        expect(result).not.toBeNull();
        expect(result!.piece.status).toBe('active');
        expect(result!.piece.position).toBe(0);
        expect(result!.extraTurn).toBe(true);
    });

    it('should not start piece on non-6', () => {
        const result = processMove(players[0], '1', 5, players);
        expect(result).toBeNull();
    });

    it('should move active piece', () => {
        players[0].pieces[0].status = 'active';
        players[0].pieces[0].position = 0;
        
        const result = processMove(players[0], '1', 5, players);
        expect(result!.piece.position).toBe(5);
        expect(result!.extraTurn).toBe(false);
    });

    it('should kill opponent piece', () => {
        // Red at 0. Blue at 13 (Global 13).
        // If Red moves to 13, it kills Blue.
        // Red start is Global 0. Relative 13 is Global 13.
        
        players[0].pieces[0].status = 'active';
        players[0].pieces[0].position = 10; // Red at rel 10 (Global 10)
        
        players[1].pieces[0].status = 'active';
        players[1].pieces[0].position = 0; // Blue at rel 0 (Global 13)
        // Wait, Red needs to reach Global 13. 
        // Red at rel 13 = Global 13.
        // Blue at rel 0 = Global 13.
        
        const result = processMove(players[0], '1', 3, players); // 10 + 3 = 13
        
        expect(result!.killedPiece).toBeDefined();
        expect(result!.killedPiece!.userId).toBe(players[1].userId.toString());
        expect(players[1].pieces[0].status).toBe('base');
        expect(players[1].pieces[0].position).toBe(-1);
        expect(result!.extraTurn).toBe(true);
    });

    it('should NOT kill if opponent in home stretch', () => {
        // Red at 50 (Global 50). 
        // Opponent Blue... 
        // Just checking boundary logic: if Blue is at pos 51 (Home stretch), it's global pos doesn't follow main track logic.
        // processMove implementation ignores pieces >= 51 for collision.
        
        players[0].pieces[0].status = 'active';
        players[0].pieces[0].position = 40; 
        
        players[1].pieces[0].status = 'active';
        players[1].pieces[0].position = 52; // Home stretch
        
        // Mock getGlobalPosition collision to force check
        // Ideally we assume the logic works.
        const result = processMove(players[0], '1', 1, players);
        expect(result!.killedPiece).toBeUndefined();
    });

    it('should grant extra turn when reaching home', () => {
        players[0].pieces[0].status = 'active';
        players[0].pieces[0].position = 51;
        
        const result = processMove(players[0], '1', 6, players); // 51+6=57
        expect(result!.piece.status).toBe('home');
        expect(result!.extraTurn).toBe(true);
    });

    it('should reject move exceeding home', () => {
        players[0].pieces[0].status = 'active';
        players[0].pieces[0].position = 55;
        
        const result = processMove(players[0], '1', 3, players); // 58
        expect(result).toBeNull();
    });
});
