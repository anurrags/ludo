import { useEffect, useState } from 'react';
import { useGameStore } from '../store/useGameStore';
import { getGridCoords } from './ludoGridUtils';

interface LudoBoardProps {
    game: any;
    userId?: string;
    isRolling?: boolean;
}

const LudoBoard = ({ game, userId, isRolling }: LudoBoardProps) => {
    const { movePiece } = useGameStore();
    
    // --- Animation State ---
    const [visualPositions, setVisualPositions] = useState<{ [key: string]: number }>({});
    
    const isMyTurn = (() => {
        if(!game || !userId) return false;
        const playerIndex = game.players.findIndex((p: any) => p.userId._id === userId || p.userId === userId);
        return game.currentTurn === playerIndex && game.status === 'playing';
    })();

    // Initialize or Sync Visual Positions with Animation
    useEffect(() => {
        if (!game) return;

        const newTargets: { [key: string]: number } = {};
        
        game.players.forEach((p: any) => {
            p.pieces.forEach((piece: any) => {
                const key = `${p.color}-${piece.id}`;
                 // If piece is in base, use -1. If home, 56 (Final Center).
                newTargets[key] = piece.status === 'base' ? -1 : (piece.status === 'home' ? 56 : piece.position);
                
                // Initialize if missing from state
                setVisualPositions(prev => {
                    if (prev[key] === undefined) {
                        return { ...prev, [key]: newTargets[key] };
                    }
                    return prev;
                });
            });
        });

        // Check for moves and animate
        Object.keys(newTargets).forEach(key => {
            setVisualPositions(prev => {
                const currentVis = prev[key];
                const target = newTargets[key];
                
                if (currentVis !== undefined && currentVis !== target) {
                    // Start of new animation sequence?
                    if (target === -1) {
                         // Killed -> Instant update (or we could animate back to base later)
                         return { ...prev, [key]: target };
                    } else if (target > currentVis && currentVis !== -1) {
                        // Forward move -> Animate step by step
                        const steps = target - currentVis;
                        
                        // Schedule state updates for each step
                        for (let i = 1; i <= steps; i++) {
                            setTimeout(() => {
                                 setVisualPositions(lastState => ({ ...lastState, [key]: currentVis + i }));
                            }, i * 200); // 200ms per step
                        }
                        // Return current state for now, updates will happen via timeouts
                        return prev;
                    } else {
                         // Teleport / Init / Backward jumps / Spawn from base
                         return { ...prev, [key]: target };
                    }
                }
                return prev;
            });
        });
        
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [game]); 

    const getPieceStyle = (piece: any, color: string) => {
        const key = `${color}-${piece.id}`;
        // Use visual position if available, fallback to actual
        let pos = visualPositions[key];
        if (pos === undefined) {
             pos = piece.status === 'base' ? -1 : (piece.status === 'home' ? 56 : piece.position);
        }
        
        let gridPos = { r: 0, c: 0 };
        
        // Handle Base Positions
        if (pos === -1) {
             const baseOffsets: any = {
                red: { r: 9, c: 0 },
                blue: { r: 0, c: 0 },
                green: { r: 0, c: 9 },
                yellow: { r: 9, c: 9 }
            };
            const base = baseOffsets[color];
            
            const idx = parseInt(piece.id) - 1; // 0 to 3
            
            // Adjusted offsets for Absolute Positioning to center in 2x2 Quadrants
            // 2x2 quadrant starts at offset 1. Spans 1,2. Center is 2.
            // Piece width 1. Center of piece at 2 requires Left = 1.5.
            const rowOffset = idx < 2 ? 1.5 : 3.5;
            const colOffset = idx % 2 === 0 ? 1.5 : 3.5;
            
            gridPos = { r: base.r + rowOffset, c: base.c + colOffset };

        } else if (pos >= 56) {
            // Home Center
            gridPos = { r: 7, c: 7 }; 
        } else {
            // Path
            gridPos = getGridCoords(color, pos);
        }
        
        // Absolute Positioning Logic (15x15 grid)
        return {
            position: 'absolute' as 'absolute',
            left: `calc(${gridPos.c} * 100% / 15)`,
            top: `calc(${gridPos.r} * 100% / 15)`,
            width: `calc(100% / 15)`,
            height: `calc(100% / 15)`,
        };
    };

    const renderPiece = (piece: any, color: string) => {
        // Determine if this piece can be moved by the current player
        const canMove = isMyTurn && piece.color === getMyColor() && game.diceValue > 0 && piece.status !== 'home' 
            && (piece.status === 'base' || piece.position + game.diceValue <= 56) && !isRolling;
        
        const isMovable = canMove; // Alias for clarity in styling
        
        const baseColorClass = {
            red: 'bg-red-500',
            blue: 'bg-blue-500',
            green: 'bg-green-500',
            yellow: 'bg-yellow-400'
        }[color];
        
        const ringColor = {
             red: 'ring-red-300',
            blue: 'ring-blue-300',
            green: 'ring-green-300',
            yellow: 'ring-yellow-200'
        }[color];

        const isBasePiece = piece.status === 'base';
        const isHomePiece = piece.status === 'home';
        
        // --- Auto-Move Interaction Suppression ---
        // Calculate total valid moves for me
        const myPlayer = game.players.find((p: any) => p.color === getMyColor());
        let validMoveCount = 0;
        if(myPlayer && game.diceValue > 0) {
            validMoveCount = myPlayer.pieces.filter((p: any) => {
                if(p.status === 'home') return false;
                if(p.status === 'base' && game.diceValue !== 6) return false;
                // Note: We don't check complex blocking here, assuming simplistic validation matches server 99%
                return true;
            }).length;
        }

        // Logic to restrict base pieces unless 6
        const isMoveValid = canMove && (!isBasePiece || game.diceValue === 6);
        
        // If there's only 1 valid move (auto-move), don't show interaction hints
        const showInteraction = isMoveValid && validMoveCount > 1;

        return (
            <div 
                key={`${color}-${piece.id}`}
                className="flex items-center justify-center z-20 pointer-events-none"
                style={{
                    ...getPieceStyle(piece, color),
                    transition: 'all 0.2s linear' 
                }}
            >
                <div 
                    onClick={() => {
                        if(isMoveValid) movePiece(game._id, userId!, piece.id);
                    }}
                    className={`
                        w-[70%] aspect-square rounded-full border-2 border-white ring-1 ring-black/20
                        transform transition-all duration-300 flex items-center justify-center pointer-events-auto
                        ${baseColorClass}
                        ${showInteraction ? `cursor-pointer hover:scale-125 hover:-translate-y-2 ring-4 ${ringColor} animate-bounce` : (isMoveValid ? 'cursor-default ring-2 ring-white/50' : (isHomePiece ? 'opacity-50 scale-75' : 'opacity-90'))}
                    `}
                    style={{ transform: `rotate(-${rotation}deg)` }}
                >
                    {/* Visual indicator for finished pieces */}
                    {isHomePiece && <span className="text-white text-[10px] font-bold">✓</span>}
                </div>
            </div>
        );
    };

    const getMyColor = () => {
        const p = game.players.find((p: any) => p.userId._id === userId || p.userId === userId);
        return p ? p.color : '';
    }

    // Calculate Board Rotation
    const getBoardRotation = () => {
        const myColor = getMyColor();
        switch (myColor) {
            case 'yellow': return 90;
            case 'green': return 180;
            case 'blue': return 270;
            default: return 0; // Red or Spectator
        }
    };

    const rotation = getBoardRotation();

    // New renderBoardCells logic
    const renderBoardCells = () => {
        const cells = [];
        for(let r=0; r<15; r++) {
            for(let c=0; c<15; c++) {
                let cellContent = null;
                let bgClass = "bg-white border-blue-100/30"; // Default path
                
                // --- BASES ---
                const isBase = (
                    (r < 6 && c < 6) || // Top Left (Blue)
                    (r < 6 && c > 8) || // Top Right (Green)
                    (r > 8 && c < 6) || // Bottom Left (Red)
                    (r > 8 && c > 8)    // Bottom Right (Yellow)
                );
                
                if (isBase) {
                    if (r < 6 && c < 6) bgClass = "bg-blue-600";
                    else if (r < 6 && c > 8) bgClass = "bg-green-600";
                    else if (r > 8 && c < 6) bgClass = "bg-red-600";
                    else if (r > 8 && c > 8) bgClass = "bg-yellow-400";
                    
                    // Render white box inside base
                    // Skip rendering individual cells for white box; we use renderBases overlay
                    const isWhiteBox = (
                        (r >= 1 && r <= 4 && c >= 1 && c <= 4) ||
                        (r >= 1 && r <= 4 && c >= 10 && c <= 13) ||
                        (r >= 10 && r <= 13 && c >= 1 && c <= 4) ||
                        (r >= 10 && r <= 13 && c >= 10 && c <= 13)
                    );
                    
                    if(isWhiteBox) {
                        continue;
                    } 
                }
                
                // --- PATHS ---
                if (!isBase) {
                    bgClass = "bg-white border-[1px] border-slate-300 relative";
                    
                    // Colored Home Paths
                    // Green Path (Top, c=7, r=1-5)
                    if (c === 7 && r >= 1 && r <= 5) bgClass = "bg-green-200 border-[1px] border-slate-300 relative";
                    // Red Path (Bottom, c=7, r=9-13)
                    if (c === 7 && r >= 9 && r <= 13) bgClass = "bg-red-200 border-[1px] border-slate-300 relative";
                    // Blue Path (Left, r=7, c=1-5)
                    if (r === 7 && c >= 1 && c <= 5) bgClass = "bg-blue-200 border-[1px] border-slate-300 relative";
                    // Yellow Path (Right, r=7, c=9-13)
                    if (r === 7 && c >= 9 && c <= 13) bgClass = "bg-yellow-100 border-[1px] border-slate-300 relative";
                    
                    // Start Spots (Safe) with Stars
                    const isSafeSpot = (
                        (r === 13 && c === 6) || // Red Start
                        (r === 6 && c === 1) ||  // Blue Start
                        (r === 1 && c === 8) ||  // Green Start
                        (r === 8 && c === 13)    // Yellow Start
                    );
                    
                     if (isSafeSpot) {
                         if(r===13 && c===6) bgClass = "bg-red-600";
                         if(r===6 && c===1) bgClass = "bg-blue-600";
                         if(r===1 && c===8) bgClass = "bg-green-600";
                         if(r===8 && c===13) bgClass = "bg-yellow-400";
                         
                         cellContent = (
                             <span className="text-white text-xl">★</span>
                         );
                     }
                     
                     // Other Globe/Star spots (Safe but generic)
                     const isGlobeSpot = (
                         (r === 2 && c === 6) ||
                         (r === 6 && c === 12) ||
                         (r === 12 && c === 8) ||
                         (r === 8 && c === 2)
                     );
                     if (isGlobeSpot) {
                         bgClass = "bg-black border-[1px] border-slate-300 relative";
                         cellContent = <span className="text-white text-xl">★</span>;
                     }
                }
                
                // --- CENTER HOME ---
                const isCenter = (r >= 6 && r <= 8 && c >= 6 && c <= 8);
                if (isCenter) {
                    bgClass = "bg-white border-none"; // Placeholder
                }

                cells.push(
                     <div 
                        key={`${r}-${c}`} 
                        className={`w-full h-full flex items-center justify-center ${bgClass}`}
                        style={{ gridRowStart: r + 1, gridColumnStart: c + 1}}
                    >
                        {cellContent}
                    </div>
                );
            }
        }
        return cells;
    };
    
    // Unified Base Overlays to prevent clipping
    const renderBases = () => {
        const bases = [
            { color: 'blue', rowStart: 2, colStart: 2, borderColor: 'border-blue-200', bgRing: 'bg-blue-100/50' },
            { color: 'green', rowStart: 2, colStart: 11, borderColor: 'border-green-200', bgRing: 'bg-green-100/50' },
            { color: 'red', rowStart: 11, colStart: 2, borderColor: 'border-red-200', bgRing: 'bg-red-100/50' },
            { color: 'yellow', rowStart: 11, colStart: 11, borderColor: 'border-yellow-200', bgRing: 'bg-yellow-100/50' }
        ];

        return bases.map((base) => (
            <div
                key={base.color}
                className="bg-white relative grid grid-cols-2 grid-rows-2"
                style={{
                    gridRowStart: base.rowStart,
                    gridRowEnd: base.rowStart + 4,
                    gridColumnStart: base.colStart,
                    gridColumnEnd: base.colStart + 4,
                }}
            >
                {/* 4 Quadrants per base */}
                {[0, 1, 2, 3].map(i => (
                    <div key={i} className="flex items-center justify-center border border-slate-100/20">
                         {/* Circle centered in quadrant */}
                         <div className={`w-[80%] aspect-square rounded-full border-4 ${base.borderColor} ${base.bgRing}`}></div>
                    </div>
                ))}
            </div>
        ));
    };

    // Center Triangles Overlay
    const renderCenter = () => {
        // We use absolute positioning or a div spanning the center 3x3
        return (
            <div 
                className="relative w-full h-full" 
                style={{ gridRow: '7 / 10', gridColumn: '7 / 10' }} // Rows 7,8,9 (1-based: 7,8,9 is 7/10 range)
            >
                {/* Using borders to make triangles */}
                <div className="absolute inset-0 bg-white"></div>
                {/* Green Triangle (Top) */}
                <div 
                    className="absolute top-0 left-0 w-full h-1/2 bg-green-600" 
                    style={{ clipPath: 'polygon(50% 100%, 0 0, 100% 0)' }}
                ></div>
                 {/* Red Triangle (Bottom) */}
                 <div 
                    className="absolute bottom-0 left-0 w-full h-1/2 bg-red-600" 
                    style={{ clipPath: 'polygon(50% 0, 0 100%, 100% 100%)' }}
                ></div>
                {/* Blue Triangle (Left) */}
                <div 
                    className="absolute top-0 left-0 h-full w-1/2 bg-blue-600" 
                    style={{ clipPath: 'polygon(100% 50%, 0 0, 0 100%)' }}
                ></div>
                 {/* Yellow Triangle (Right) */}
                 <div 
                    className="absolute top-0 right-0 h-full w-1/2 bg-yellow-400" 
                    style={{ clipPath: 'polygon(0% 50%, 100% 0, 100% 100%)' }}
                ></div>
            </div>
        );
    };

    return (
        <div className="relative mx-auto mt-4 select-none">
            {/* The Main Grid */}
             <div 
                className="bg-slate-800 rounded-lg shadow-2xl overflow-hidden relative"
                style={{ 
                    display: 'grid',
                    gridTemplateColumns: 'repeat(15, 1fr)',
                    gridTemplateRows: 'repeat(15, 1fr)',
                    width: 'min(90vw, 600px)', 
                    height: 'min(90vw, 600px)',
                    border: '12px solid #1e293b', // slate-800
                    transform: `rotate(${rotation}deg)`,
                    transition: 'transform 1s ease-in-out'
                }}
            >
                {/* Base Overlays First (Background Layer) */}
                {renderBases()}

                {renderBoardCells()}
                
                {/* Center Home Overlay */}
                {renderCenter()}
                
                {/* Pieces Layer */}
                {game.players.map((p: any) => 
                     p.pieces.map((piece: any) => renderPiece(piece, p.color))
                )}
                
                 {/* Waiting Lobby Overlay */}
                 {game.status === 'waiting' && (
                     <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center z-50 text-white animate-fade-in">
                          <div style={{ transform: `rotate(-${rotation}deg)` }} className="flex flex-col items-center">
                              <div className="text-3xl font-bold mb-4">Waiting for players...</div>
                              <div className="flex gap-2">
                                  {game.players.map((p: any) => (
                                      <div key={p.color} className={`w-4 h-4 rounded-full bg-${p.color}-500 border border-white`}></div>
                                  ))}
                                  {[...Array(4 - game.players.length)].map((_, i) => (
                                      <div key={i} className="w-4 h-4 rounded-full bg-gray-500 border border-white/30"></div>
                                  ))}
                              </div>
                              <p className="mt-4 text-sm text-gray-300">Game starting in 10s or when full...</p>
                          </div>
                     </div>
                 )}
            </div>
        </div>
    );
};

export default LudoBoard;
