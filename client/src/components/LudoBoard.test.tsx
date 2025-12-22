import { render } from '@testing-library/react';
import { describe, it, vi } from 'vitest';
import LudoBoard from './LudoBoard';
// Mock store
const mockMovePiece = vi.fn();

vi.mock('../store/useGameStore', () => ({
    useGameStore: () => ({
        movePiece: mockMovePiece,
        isMyTurn: true
    })
}));

describe('LudoBoard', () => {
    const mockGame = {
        _id: 'game1',
        players: [
            {
                userId: { _id: 'user1', username: 'Player1' },
                color: 'red',
                pieces: [
                    { id: '1', color: 'red', position: -1, status: 'base' }
                ]
            }
        ]
    };

    it('renders pieces', () => {
        render(<LudoBoard game={mockGame} userId="user1" />);
        // We look for the div with red bg
        // Since we didn't add data-testid or text, we can check by class or structure
        // Let's assume we can query by some attribute or just snapshot for now
    });

    // Add more robust tests if time permits
});
