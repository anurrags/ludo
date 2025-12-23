import { useEffect, useState, useRef, useLayoutEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useGameStore } from '../store/useGameStore';
import { useAuthStore } from '../store/useAuthStore';
import LudoBoard from '../components/LudoBoard';
import Dice from '../components/Dice';

const GameRoom = () => {
    const { id: gameId } = useParams();
    const { user } = useAuthStore();
    const { connectSocket, socket, joinGame, reconnectGame, currentGame, diceValue, rollDice, error } = useGameStore();

    const [isRolling, setIsRolling] = useState(false);
    const [showVictoryModal, setShowVictoryModal] = useState(false);
    const rollStartTime = useRef(0);
    const prevDiceValue = useRef<number | null>(0);

    useEffect(() => {
        connectSocket();
        
        if(socket && gameId && user) {
            joinGame(gameId);
            // Attempt to restore session
            reconnectGame(gameId, user._id);
        }
    }, [gameId, user, joinGame, reconnectGame, connectSocket, socket]);

    // Handle Victory Modal Display with Delay
    useEffect(() => {
        if (currentGame?.status === 'finished') {
            const timer = setTimeout(() => {
                setShowVictoryModal(true);
            }, 2000); // 2 seconds delay for final animation
            return () => clearTimeout(timer);
        } else {
            setShowVictoryModal(false);
        }
    }, [currentGame?.status]);

    // Heartbeat Emitter
    useEffect(() => {
        if (!socket || !gameId || !user) return;

        const interval = setInterval(() => {
            socket.emit('heartbeat', { gameId, userId: user._id });
        }, 1000);

        return () => clearInterval(interval);
    }, [socket, gameId, user]);

    // Reset rolling state when dice value changes
    useEffect(() => {
        if (diceValue && diceValue > 0 && isRolling) {
            const now = Date.now();
            const elapsed = now - rollStartTime.current;
            const minDuration = 500; // 0.5 second minimum

            if (elapsed < minDuration) {
                const remaining = minDuration - elapsed;
                setTimeout(() => {
                     setIsRolling(false);
                }, remaining);
            } else {
                setIsRolling(false);
            }
        }
    }, [diceValue, isRolling]);
    
    // Trigger animation for opponent moves or when value arrives without manual trigger
    useLayoutEffect(() => {
        // If diceValue changed from 0/null to >0 AND we are not already rolling
        // This handles the opponent's view where they receive the value instantly
        const currentVal = diceValue || 0;
        const prevVal = prevDiceValue.current || 0;
        
        if (prevVal === 0 && currentVal > 0 && !isRolling) {
            setIsRolling(true);
            rollStartTime.current = Date.now();
        }
        
        prevDiceValue.current = currentVal;
    }, [diceValue, isRolling]);
    
    // Error / Invalid Game Screen
    if (error) {
        return (
             <div className="flex flex-col items-center justify-center min-h-screen bg-slate-100 p-4">
                <div className="bg-white p-8 rounded-2xl shadow-xl text-center max-w-md w-full">
                    <div className="text-6xl mb-4 text-red-500">⚠️</div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-2">Game Not Found</h2>
                    <p className="text-gray-600 mb-6">{error}</p>
                    <button
                        onClick={() => window.location.href = '/'} 
                        className="w-full bg-gray-800 text-white py-3 rounded-xl font-semibold hover:bg-gray-900 transition-colors"
                    >
                        Go back to Home
                    </button>
                </div>
            </div>
        );
    }

    if (!currentGame || !user) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-slate-100">
                <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-indigo-600 mb-4"></div>
                <h2 className="text-xl text-gray-700 font-semibold">Loading Game Arena...</h2>
            </div>
        );
    }
    
    // REMOVED early return for finished game to allow board rendering behind overlay


    // Identify my player color
    const myPlayer = currentGame.players.find((p: any) => p.userId._id === user._id || p.userId === user._id);
    const myColor = myPlayer?.color;
    
    // Check if I have been removed
    if (myPlayer?.hasLeft) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-slate-100 p-4">
                <div className="bg-white p-8 rounded-2xl shadow-2xl text-center max-w-md w-full">
                    <div className="text-6xl mb-4">🚫</div>
                    <h2 className="text-2xl font-bold text-red-600 mb-2">Disconnected</h2>
                    <p className="text-gray-600 mb-6">
                        You were removed from the match because you were disconnected for too long during your turn.
                    </p>
                    <button
                        onClick={() => window.location.href = '/'} 
                        className="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
                    >
                        Go back to Home
                    </button>
                    {/* Note: using window.location to ensure full socket cleanup/reset vs navigate */}
                </div>
            </div>
        );
    }
    
    // Turn Logic
    const isMyTurn = (() => {
        const playerIndex = currentGame.players.findIndex((p: any) => p.userId._id === user._id || p.userId === user._id);
        return currentGame.currentTurn === playerIndex && currentGame.status === 'playing';
    })();
    
    const handleRollDice = () => {
        if(isMyTurn && currentGame.diceValue === 0 && !isRolling) {
           rollStartTime.current = Date.now();
           setIsRolling(true);
           rollDice(currentGame._id, user._id);
           
           // Fallback reset if server fails
           setTimeout(() => setIsRolling(false), 5000);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
             {/* Left Panel: Game Info & Chat Placeholders */}
             <div className="p-4 md:w-1/4 bg-white border-r border-gray-200 hidden md:flex flex-col">
                 <h1 className="text-xl font-bold mb-6 text-gray-800">Ludo Match</h1>
                 
                 <div className="space-y-4">
                     {currentGame.players.map((p: any, idx: number) => (
                         <div key={idx} className={`p-3 rounded-lg flex items-center justify-between border transition-all ${currentGame.currentTurn === idx ? 'bg-indigo-50 border-indigo-500 shadow-md' : 'bg-gray-50 border-gray-200'} ${p.hasLeft ? 'opacity-50 grayscale' : ''}`}>
                              <div className="flex items-center gap-3">
                                  {/* Online Status Dot */}
                                  <div className={`w-3 h-3 rounded-full border border-white shadow-sm ${p.hasLeft ? 'bg-gray-400' : (p.isOnline ? 'bg-green-500 animate-pulse' : 'bg-red-500')}`} title={p.hasLeft ? 'Left Game' : (p.isOnline ? 'Online' : 'Disconnected')}></div>
                                  
                                  <div className={`w-3 h-3 rounded-full ${p.color === 'red' ? 'bg-red-500' : p.color === 'blue' ? 'bg-blue-500' : p.color === 'green' ? 'bg-green-500' : 'bg-yellow-400'}`}></div>
                                  <span className="font-semibold text-gray-700">
                                      {p.userId.username || 'Player'} {p.userId._id === user._id ? '(You)' : ''}
                                  </span>
                              </div>
                              {currentGame.currentTurn === idx && !p.hasLeft && <span className="text-xs text-indigo-600 font-bold animate-pulse">Thinking...</span>}
                              {p.hasLeft && <span className="text-xs text-red-500 font-bold">Left</span>}
                              {!p.isOnline && !p.hasLeft && <span className="text-xs text-orange-500 font-bold">...</span>}
                         </div>
                     ))}
                 </div>
                 
                 <div className="mt-auto">
                     <p className="text-sm text-gray-400 text-center">Room Code: <span className="font-mono">{gameId?.slice(-6)}</span></p>
                 </div>
             </div>

             {/* Right/Center: Board Area */}
             <div className="flex-1 flex flex-col items-center justify-center p-4 relative bg-slate-100">
                 
                 {/* Top Status Bar (Mobile) */}
                 <div className="md:hidden w-full mb-4 bg-white p-3 rounded shadow flex justify-between items-center">
                    <div className="flex items-center gap-2">
                         <span className="font-bold text-gray-700">Vs {currentGame.players.find((p:any) => p.userId._id !== user._id)?.userId.username || 'Opponent'}</span>
                         {/* Mobile Status Dot (Opponent) */}
                         {(() => {
                             const opp = currentGame.players.find((p:any) => p.userId._id !== user._id);
                             if(opp) return <div className={`w-2 h-2 rounded-full ${opp.hasLeft ? 'bg-gray-400' : (opp.isOnline ? 'bg-green-500' : 'bg-red-500')}`}></div>
                         })()}
                    </div>
                    <span className="text-xs bg-indigo-100 text-indigo-800 px-2 py-1 rounded-full">Turn: {currentGame.players[currentGame.currentTurn]?.color}</span>
                 </div>

                 <LudoBoard game={currentGame} userId={user._id} isRolling={isRolling} />
                 
                 {/* Controls / Dice Area */}
                 <div className="mt-8 flex flex-col items-center space-y-4">
                     
                     <div className={`text-center transition-all ${isMyTurn ? 'opacity-100 scale-105' : 'opacity-70 scale-95'}`}>
                         <h3 className={`text-xl font-bold mb-2 ${isMyTurn ? 'text-indigo-600' : 'text-gray-400'}`}>
                             {currentGame.status === 'waiting' 
                                 ? "Waiting for players to join..." 
                                 : currentGame.status === 'finished'
                                     ? `Game Over! Winner: ${currentGame.winner === user._id ? 'You' : 'Opponent'}`
                                     : isMyTurn 
                                         ? "It's Your Turn!" 
                                         : `Waiting for ${currentGame.players[currentGame.currentTurn].userId.username}...`
                             }
                         </h3>
                         
                         <div className="relative">
                            <Dice 
                                value={diceValue && diceValue > 0 ? diceValue : 1}
                                rolling={isRolling}
                                onClick={handleRollDice}
                                disabled={!isMyTurn || (diceValue !== null && diceValue > 0) || isRolling}
                            />
                            {isMyTurn && (!diceValue || diceValue === 0) && !isRolling && (
                                <span className="absolute -top-2 -right-2 flex h-3 w-3">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                                  <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500"></span>
                                </span>
                            )}
                         </div>
                         
                         {isMyTurn && currentGame.diceValue > 0 && !isRolling && (
                            (() => {
                                // Simple client-side check to match backend
                                const myPieces = currentGame.players[currentGame.currentTurn].pieces;
                                const hasMoves = myPieces.some((p: any) => 
                                    (p.status === 'base' && currentGame.diceValue === 6) ||
                                    (p.status !== 'base' && p.status !== 'home') // Simplified check, assumes if on board it can move unless blocked/end game, but good enough for UI prompt
                                );

                                if (hasMoves) {
                                    return (
                                        <p className="mt-2 text-sm text-indigo-600 font-medium animate-bounce">
                                            Select a piece to move!
                                        </p>
                                    );
                                } 
                            })()
                         )}
                     </div>
                 </div>
             </div>

             {/* Finished Game Overlay */}
             {showVictoryModal && currentGame.status === 'finished' && (() => {
                 const winner = currentGame.players.find((p: any) => p.userId._id === currentGame.winner || p.userId === currentGame.winner);
                 const isMeWinner = winner?.userId._id === user._id || winner?.userId === user._id;

                 return (
                     <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
                        <div className="bg-white p-8 rounded-2xl shadow-2xl text-center max-w-md w-full relative overflow-hidden transform transition-all scale-100">
                            {isMeWinner && <div className="absolute inset-0 bg-yellow-100 opacity-20 pointer-events-none"></div>}
                            <div className={`text-8xl mb-4 ${isMeWinner ? 'animate-bounce' : ''}`}>{isMeWinner ? '🏆' : '🏳️'}</div>
                            <h2 className={`text-4xl font-extrabold mb-2 ${isMeWinner ? 'text-yellow-600' : 'text-gray-700'}`}>
                                {isMeWinner ? 'VICTORY!' : 'Match Over'}
                            </h2>
                            <p className="text-xl text-gray-600 mb-8 font-medium">
                                {isMeWinner ? 'You won the match!' : `Winner: ${winner?.userId.username || 'Opponent'}`}
                            </p>
                            
                            <button
                                onClick={() => window.location.href = '/'} 
                                className={`w-full py-4 rounded-xl font-bold text-white shadow-lg transform transition hover:scale-105 active:scale-95 ${isMeWinner ? 'bg-gradient-to-r from-yellow-500 to-orange-500 shadow-yellow-200' : 'bg-gray-800 hover:bg-gray-900'}`}
                            >
                                Return to Home
                            </button>
                        </div>
                    </div>
                 );
             })()}
        </div>
    );
};

export default GameRoom;
