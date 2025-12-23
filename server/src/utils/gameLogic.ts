import { IPlayer, IPiece } from '../models/Game';

export const rollDice = (): number => {
  return Math.floor(Math.random() * 6) + 1;
};

// Simplified path: 0-50 (Main track), 51-56 (Home stretch), 57 (Home)
// Total 57 steps from start (0) to home (57).
// Base is -1.

export const isValidMove = (piece: IPiece, diceValue: number): boolean => {
  if (piece.status === 'base') {
    return diceValue === 6;
  }
  if (piece.status === 'home') {
    return false;
  }
  
  // Exact roll required to finish
  if (piece.position + diceValue > 56) {
    return false;
  }
  
  return true;
};

export const hasValidMoves = (player: IPlayer, diceValue: number): boolean => {
    return player.pieces.some(piece => isValidMove(piece, diceValue));
};

interface MoveResult {
    piece: IPiece;
    killedPiece?: { userId: string; pieceId: string };
    extraTurn: boolean;
}

// We need the whole game state to check for kills
export const processMove = (
    player: IPlayer, 
    pieceId: string, 
    diceValue: number, 
    allPlayers: IPlayer[]
): MoveResult | null => {
    const piece = player.pieces.find(p => p.id === pieceId);
    if (!piece) return null;

    if (!isValidMove(piece, diceValue)) return null;

    let extraTurn = false;
    let killedPieceInfo = undefined;

    // Execute Move
    if (piece.status === 'base') { // Must be 6
        piece.status = 'active';
        piece.position = 0;
        extraTurn = true; // Rolling 6 gives extra turn
    } else {
        piece.position += diceValue;
        if (piece.position === 56) {
            piece.status = 'home';
            extraTurn = true; // Reaching home gives extra turn
        }
    }

    // Check for Kill
    // Only possible if piece is active and not in home stretch/base
    // Safe zones usually: 0, 8, 13, 21, 26, 34, 39, 47 (Global indices)
    // We are using relative positions (0-57). We need to map relative to global to check collisions.
    // Simplifying assumption:
    // If we want real multiplayer collisions, we MUST map to a global board index (0-51).
    // Player 1 (Red) starts at global 0.
    // Player 2 (Blue) starts at global 13.
    // Player 3 (Green) starts at global 26.
    // Player 4 (Yellow) starts at global 39.
    
    // safe positions: 0, 8 (Globe), etc. Let's ignore safe zones for MVP complexity unless requested.
    
    if (piece.status === 'active' && piece.position < 51) { 
        const globalPos = getGlobalPosition(player.color, piece.position);
        
        // Define Safe Zones (Global Indices)
        // 0, 8, 13, 21, 26, 34, 39, 47
        // (Start points and Star points)
        const safeZones = [0, 8, 13, 21, 26, 34, 39, 47];
        const isSafe = safeZones.includes(globalPos);

        for (const otherPlayer of allPlayers) {
            if (otherPlayer.userId.toString() === player.userId.toString()) continue;

            for (const otherPiece of otherPlayer.pieces) {
                if (otherPiece.status !== 'active') continue;
                if (otherPiece.position >= 51) continue; // In their home stretch

                const otherGlobal = getGlobalPosition(otherPlayer.color, otherPiece.position);
                
                if (globalPos === otherGlobal) {
                    if (isSafe) {
                         // Safe! No kill.
                         console.log("Collision on safe spot:", globalPos);
                    } else {
                        // KILL!
                        otherPiece.status = 'base';
                        otherPiece.position = -1;
                        killedPieceInfo = { 
                            userId: otherPlayer.userId.toString(), 
                            pieceId: otherPiece.id 
                        };
                        extraTurn = true; // Killing gives extra turn
                    }
                }
            }
        }
    }
    
    if (diceValue === 6) extraTurn = true;

    return { piece, killedPiece: killedPieceInfo, extraTurn };
}

const getGlobalPosition = (color: string, relativePos: number): number => {
    let offset = 0;
    // Standard Ludo Board: Red -> Blue -> Green -> Yellow (Clockwise)
    // Red Stars at 0
    // Blue Starts at 13
    // Green Starts at 26
    // Yellow Starts at 39
    switch(color) {
        case 'red': offset = 0; break;
        case 'blue': offset = 13; break; 
        case 'green': offset = 26; break; 
        case 'yellow': offset = 39; break;
    }
    return (offset + relativePos) % 52;
}

export const checkWin = (player: IPlayer): boolean => {
    return player.pieces.every(p => p.status === 'home');
}
