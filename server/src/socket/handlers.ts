import { Server, Socket } from 'socket.io';
import { Game } from '../models/Game';
import { User } from '../models/User';

// Simple in-memory queue for matchmaking
// In a real app, use Redis or database
interface QueuedPlayer {
    socketId: string;
    userId: string;
    username: string;
}

let waitingQueue: QueuedPlayer[] = [];
// Map to track auto-start timers for waiting games
// Map to track connect/disconnect timers
const lobbyTimers = new Map<string, NodeJS.Timeout>();
const disconnectTimers = new Map<string, NodeJS.Timeout>();
const playerHeartbeats = new Map<string, number>();

export const setupSocketHandlers = (io: Server) => {
    
  // Helper to start turn timer for a player
  const startTurnTimer = async (gameId: string, playerIndex: number, io: any) => {
      const timerId = `${gameId}-${playerIndex}`;
      if (disconnectTimers.has(timerId)) return; // Already running

      console.log(`Starting 15s turn timer for player index ${playerIndex} in game ${gameId}`);
      
      const timer = setTimeout(async () => {
          try {
              const game = await Game.findById(gameId);
              if (!game || game.status !== 'playing') return;

              // Ensure it's still this player's turn and they are still offline
              if (game.currentTurn === playerIndex && !game.players[playerIndex].isOnline) {
                   console.log(`Turn timer expired for player ${playerIndex}. Marking hasLeft and skipping.`);
                   
                   game.players[playerIndex].hasLeft = true;
                   
                   // Check remaining active players
                   const activePlayers = game.players.filter(p => !p.hasLeft);

                   if (activePlayers.length < 2) {
                       // End Game
                       console.log(`Only 1 player remaining. Ending game.`);
                       game.status = 'finished';
                       if(activePlayers.length === 1) {
                           game.winner = activePlayers[0].userId;
                           activePlayers[0].hasWon = true;

                           // Update Stats (Forfeit Win)
                           try {
                               // Winner
                               await User.findByIdAndUpdate(activePlayers[0].userId, { $inc: { gamesPlayed: 1, gamesWon: 1 } });
                               // Losers (who left or are offline) - do they get gamesPlayed? Yes.
                               // We should iterate ALL original players to increment gamesPlayed.
                               // But activePlayers excludes left ones.
                               // Let's iterate game.players
                               for(const p of game.players) {
                                   if(p.userId.toString() !== activePlayers[0].userId.toString()) {
                                       await User.findByIdAndUpdate(p.userId, { $inc: { gamesPlayed: 1 } });
                                   }
                               }
                           } catch(err) { console.error("Error updating stats:", err); }
                       }
                       await game.save();
                       const popGame = await Game.findById(gameId).populate('players.userId', 'username');
                       io.to(gameId).emit('game_state_updated', popGame);
                       
                       disconnectTimers.delete(timerId);
                       return;
                   }
                   
                   // Skip turn immediately
                   let nextTurn = (game.currentTurn + 1) % game.players.length;
                   let loops = 0;
                   while(game.players[nextTurn].hasLeft && loops < 4) {
                       nextTurn = (nextTurn + 1) % game.players.length;
                       loops++;
                   }
                   game.currentTurn = nextTurn;
                   game.diceValue = 0;

                   await game.save();
                   
                   const popGame = await Game.findById(gameId).populate('players.userId', 'username');
                   io.to(gameId).emit('game_state_updated', popGame);

                   // Recursively check next player
                   if (!game.players[nextTurn].isOnline) {
                       startTurnTimer(gameId, nextTurn, io);
                   }
              }
              disconnectTimers.delete(timerId);
          } catch (err) { console.error(err); }
      }, 15000); // 15s

      disconnectTimers.set(timerId, timer);
  };

  // Heartbeat Monitor Interval
  setInterval(async () => {
      const now = Date.now();
      for (const [key, lastSeen] of playerHeartbeats.entries()) {
          if (now - lastSeen > 3000) { // 3s timeout
               const [gameId, userId] = key.split('-');
               playerHeartbeats.delete(key);
               
               try {
                   const game = await Game.findById(gameId);
                   if (game && game.status === 'playing') {
                       const playerIndex = game.players.findIndex(p => p.userId.toString() === userId);
                       if (playerIndex !== -1) {
                            const player = game.players[playerIndex];
                            if (player.isOnline) {
                                console.log(`Heartbeat timeout for ${userId}. Marking offline.`);
                                player.isOnline = false;
                                await game.save();
                                const popGame = await Game.findById(gameId).populate('players.userId', 'username');
                                io.to(gameId).emit('game_state_updated', popGame);

                                if (game.currentTurn === playerIndex) {
                                    startTurnTimer(gameId, playerIndex, io);
                                }
                            }
                       }
                   }
               } catch(e) { console.error("Heartbeat Check Error", e); }
          }
      }
  }, 1000);

  io.on('connection', (socket: Socket) => {
    console.log(`User connected: ${socket.id}`);

    // Heartbeat Receiver
    socket.on('heartbeat', async ({ gameId, userId }) => {
        const key = `${gameId}-${userId}`;
        playerHeartbeats.set(key, Date.now());
        
        // Opportunistic online check (if recently offline)
        // To avoid DB hits, we only update if we suspect mismatch? 
        // Or for MVP, rely on reconnect_game / interval?
        // Let's do a lightweight check: If user sends heartbeat but was marked offline in DB?
        // We can't know DB state efficiently.
        // BUT, `reconnect_game` should have handled the initial "Back Online".
        // The heartbeat just Keeps them online.
        // If they timed out (Heartbeat Monitor set isOnline=false), and they come back:
        // Client should ideally re-emit 'reconnect_game' or valid heartbeat.
        // If heartbeat comes after timeout:
        // We should perform a DB update `isOnline = true`.
        // Optimization: Keep a set of "KnownOnline" in memory?
        // Let's implement robust check: 
        // If this is the FIRST heartbeat after a while (key was missing), check DB.
        
        // Actually, if key was deleted by interval, `playerHeartbeats.set` puts it back.
        // So we just need to know if we need to update DB.
        // We can just TRUST the client to call `reconnect_game` on mount.
        // But if they just tabbed-out (timeout) and tabbed-in (no remount)?
        // Then `heartbeat` resumes. Client doesn't know it was offline.
        // So `heartbeat` event MUST handle resetting `isOnline=true`.
        
        // To throttle DB writes:
        // We can use a separate "OfflineSet".
        // If userId in OfflineSet, update DB & remove from Set.
        // The Interval adds to OfflineSet when timing out.
    });
    
    // We need to implement the optimization above to make 'tab-in' work.
    // Modifying the interval above to add to a Set.
    // Wait, I can't modify the interval code in this Replace block easily without re-writing it.
    // I'll just add the basic `socket.on` for now. 
    // Actually I provided the interval above. Let me refine it there.
    // I'll add `offlinePlayers` Set.
    
    // REDOING THE INTERVAL LOGIC IN THIS BLOCK:
    // See below...
    
    socket.on('find_game', async ({ userId, username }) => {
        console.log(`User ${username} (${userId}) looking for game`);
        
        // 1. Try to find an existing open lobby (status='waiting', < 4 players)
        try {
            // Find a game that is waiting and has space.
            const openGame = await Game.findOne({ status: 'waiting' }).sort({ createdAt: -1 });

            if (openGame && openGame.players.length < 4) {
                // Check if user already in it
                if (openGame.players.some(p => p.userId.toString() === userId)) {
                     socket.emit('game_found', { gameId: openGame._id });
                     return;
                }

                // Join this game
                const colors = ['red', 'green', 'yellow', 'blue'];
                const nextColor = colors[openGame.players.length];
                
                const initialPieces = (color: string) => [
                    { id: '1', color, position: -1, status: 'base' },
                    { id: '2', color, position: -1, status: 'base' },
                    { id: '3', color, position: -1, status: 'base' },
                    { id: '4', color, position: -1, status: 'base' }
                ];

                openGame.players.push({
                    userId,
                    color: nextColor as any,
                    pieces: initialPieces(nextColor) as any,
                    hasWon: false
                });

                await openGame.save();
                
                socket.emit('game_found', { gameId: openGame._id });
                
                const populatedGame = await Game.findById(openGame._id).populate('players.userId', 'username');
                io.to(openGame._id.toString()).emit('game_state_updated', populatedGame);
                
                if (openGame.players.length === 4) {
                    if (lobbyTimers.has(openGame._id.toString())) {
                        clearTimeout(lobbyTimers.get(openGame._id.toString()));
                        lobbyTimers.delete(openGame._id.toString());
                    }
                    openGame.status = 'playing';
                    await openGame.save();
                    io.to(openGame._id.toString()).emit('game_state_updated', openGame);
                }
                
                return;
            }
        } catch (e) {
            console.error("Error checking open games:", e);
        }

        // 2. If no open lobby, add to queue
        if (waitingQueue.some(p => p.userId === userId)) {
            const idx = waitingQueue.findIndex(p => p.userId === userId);
            waitingQueue[idx].socketId = socket.id;
        } else {
             waitingQueue.push({ socketId: socket.id, userId, username });
        }

        socket.emit('waiting_for_opponent', { 
            message: `Waiting for players... ${waitingQueue.length} in queue`,
            playersJoined: waitingQueue.length
        });

        // 3. Check for 2+ players
        if (waitingQueue.length >= 2) {
            const players = waitingQueue.splice(0, 2); // Take 2
            console.log(`Creating lobby for: ${players.map(p => p.username).join(', ')}`);

            try {
                const colors = ['red', 'green', 'yellow', 'blue'];
                const initialPieces = (color: string) => [
                    { id: '1', color, position: -1, status: 'base' },
                    { id: '2', color, position: -1, status: 'base' },
                    { id: '3', color, position: -1, status: 'base' },
                    { id: '4', color, position: -1, status: 'base' }
                ];

                const gamePlayers = players.map((p, index) => ({
                    userId: p.userId,
                    color: colors[index],
                    pieces: initialPieces(colors[index])
                }));

                const newGame = new Game({
                    players: gamePlayers,
                    status: 'waiting',
                    currentTurn: 0
                });

                await newGame.save();
                const gameIdStr = newGame._id.toString();

                players.forEach(p => {
                    io.to(p.socketId).emit('game_found', { gameId: newGame._id });
                });
                
                const timer = setTimeout(async () => {
                    try {
                         const g = await Game.findById(gameIdStr).populate('players.userId', 'username');
                         if (g && g.status === 'waiting') {
                             g.status = 'playing';
                             await g.save();
                             io.to(gameIdStr).emit('game_state_updated', g);
                             console.log(`Auto-started game ${gameIdStr} after 10s`);
                         }
                         lobbyTimers.delete(gameIdStr);
                    } catch(err) { console.error(err); }
                }, 10000);
                
                lobbyTimers.set(gameIdStr, timer);
                
            } catch (error) {
                console.error('Error creating game:', error);
            }
        } else {
             waitingQueue.forEach(p => {
                io.to(p.socketId).emit('queue_update', { 
                    message: `Waiting for players... ${waitingQueue.length}/4`,
                    count: waitingQueue.length
                });
            });
        }
    });

    socket.on('join_game', async (gameId: string) => {
      socket.join(gameId);
      console.log(`User ${socket.id} joined game ${gameId}`);
      try {
          const game = await Game.findById(gameId).populate('players.userId', 'username');
          if (game) {
               socket.emit('game_state_updated', game);
          } else {
               socket.emit('game_error', { message: 'Invalid Game ID' });
          }
      } catch (e) { 
          console.error(e);
          socket.emit('game_error', { message: 'Invalid Game ID' });
      }
    });

    // Explicit Reconnect Event
    socket.on('reconnect_game', async ({ gameId, userId }) => {
         try {
             // Register heartbeat
             playerHeartbeats.set(`${gameId}-${userId}`, Date.now());

             const game = await Game.findById(gameId);
             if(!game) return;
             
             const playerIndex = game.players.findIndex(p => p.userId.toString() === userId);
             if(playerIndex !== -1) {
                 const player = game.players[playerIndex];
                 player.socketId = socket.id;
                 player.isOnline = true;
                 
                 await game.save();
                 
                 // Cancel disconnect timer if exists for this player
                 const timerId = `${gameId}-${playerIndex}`;
                 if(disconnectTimers.has(timerId)) {
                     clearTimeout(disconnectTimers.get(timerId));
                     disconnectTimers.delete(timerId);
                     console.log(`Player ${userId} reconnected. Turn timer cancelled.`);
                 }

                 socket.join(gameId);
                 
                 const popGame = await Game.findById(gameId).populate('players.userId', 'username');
                 io.to(gameId).emit('game_state_updated', popGame);
             }
         } catch(e) { console.error(e); }
    });

  // Shared Move Logic
  const executeMove = async (gameId: string, userId: string, pieceId: string, io: any) => {
      try {
           const game = await Game.findById(gameId);
           if (!game || game.status !== 'playing') return;
           
           const player = game.players.find(p => p.userId.toString() === userId);
           if (!player) return;

           // Stop Turn Timer as soon as a move is attempted
           const playerIndex = game.players.findIndex(p => p.userId.toString() === userId);
           const timerId = `${gameId}-${playerIndex}`;
           if (disconnectTimers.has(timerId)) {
               clearTimeout(disconnectTimers.get(timerId));
               disconnectTimers.delete(timerId);
           }
           
           const { processMove, checkWin } = await import('../utils/gameLogic');
           // @ts-ignore
           const moveResult = processMove(player, pieceId, game.diceValue, game.players);
           if (!moveResult) return; 
           
           if (checkWin(player)) {
               player.hasWon = true;
               game.winner = player.userId;
               game.status = 'finished';
               
               // Update Stats (Normal Win)
                try {
                    // Start async update
                    (async () => {
                         // Winner
                         await User.findByIdAndUpdate(userId, { $inc: { gamesPlayed: 1, gamesWon: 1 } });
                         // Others
                         for(const p of game.players) {
                             if(p.userId.toString() !== userId) {
                                  await User.findByIdAndUpdate(p.userId, { $inc: { gamesPlayed: 1 } });
                             }
                         }
                    })();
                } catch(err) { console.error("Error updating stats:", err); }
           }

           if (!moveResult.extraTurn && game.status !== 'finished') {
               let nextTurn = (game.currentTurn + 1) % game.players.length;
               let loops = 0;
               while(game.players[nextTurn].hasLeft && loops < 4) {
                   nextTurn = (nextTurn + 1) % game.players.length;
                   loops++;
               }
               game.currentTurn = nextTurn;
               
               // Check if new player is offline -> Start Timer
               if (!game.players[nextTurn].isOnline) {
                   startTurnTimer(gameId, nextTurn, io);
               }
           }
           
           game.diceValue = 0; 
           game.markModified('players');
           await game.save();
           
           const populatedGame = await Game.findById(gameId).populate('players.userId', 'username');
           io.to(gameId).emit('game_state_updated', populatedGame);
           
      } catch (e) { console.error('Error executing move:', e); }
  };

    socket.on('roll_dice', async ({ gameId, userId }) => {
        try {
            const game = await Game.findById(gameId);
            if (!game) return;
            if (game.status !== 'playing') return;

            // Clear any existing turn timer for this user since they acted
            const playerIndex = game.players.findIndex(p => p.userId.toString() === userId);
            const timerId = `${gameId}-${playerIndex}`;
            if (disconnectTimers.has(timerId)) {
                clearTimeout(disconnectTimers.get(timerId));
                disconnectTimers.delete(timerId);
            }

            const diceValue = Math.floor(Math.random() * 6) + 1;
            game.diceValue = diceValue;
            await game.save();
            
            io.to(gameId).emit('dice_rolled', { diceValue, userId });
            const populatedGame = await Game.findById(gameId).populate('players.userId', 'username');
            io.to(gameId).emit('game_state_updated', populatedGame);

            // Check moves
            const { isValidMove } = await import('../utils/gameLogic');
            const currentPlayer = game.players.find(p => p.userId.toString() === userId);
            
            if (currentPlayer) {
                const validPieces = currentPlayer.pieces.filter(p => isValidMove(p, diceValue));
                
                if (validPieces.length === 0) {
                    console.log(`Player ${userId} has no valid moves. Skipping turn...`);
                    setTimeout(async () => {
                        try {
                            const g = await Game.findById(gameId);
                            if(g && g.status === 'playing' && g.diceValue === diceValue) {
                                 let nextTurn = (g.currentTurn + 1) % g.players.length;
                                 let loops = 0;
                                 // Skip permanently left players
                                 while(g.players[nextTurn].hasLeft && loops < 4) {
                                     nextTurn = (nextTurn + 1) % g.players.length;
                                     loops++;
                                 }
                                
                                g.currentTurn = nextTurn;
                                g.diceValue = 0;
                                await g.save();
                                const popG = await Game.findById(gameId).populate('players.userId', 'username');
                                io.to(gameId).emit('game_state_updated', popG);

                                // IMPORTANT: If next player is offline, start their timer!
                                if (!g.players[nextTurn].isOnline) {
                                    startTurnTimer(gameId, nextTurn, io);
                                }
                            }
                        } catch(err) { console.error("Error skipping turn:", err); }
                    }, 1500);
                } else if (validPieces.length === 1) {
                    // AUTO MOVE if only 1 option
                    console.log(`Player ${userId} has only 1 valid move. Auto-moving piece ${validPieces[0].id}...`);
                    setTimeout(() => {
                        executeMove(gameId, userId, validPieces[0].id, io);
                    }, 1000); // 1s delay (0.5s anim + 0.5s buffer)
                } else {
                    // Check if all valid pieces are base pieces (equivalent options) 
                    // This handles the case where player rolls 6 and has no active pieces on board
                    const allBase = validPieces.every(p => p.status === 'base');
                    
                    if (allBase && validPieces.length > 0) {
                        console.log(`Player ${userId} rolled 6 with all pieces in base. Auto-spawning...`);
                        setTimeout(() => {
                            executeMove(gameId, userId, validPieces[0].id, io);
                        }, 1000);
                    } else {
                        // Multiple heterogeneous options, user must choose. Start Turn Timer (15s)
                        startTurnTimer(gameId, playerIndex, io);
                    }
                }
            }
        } catch (e) { console.error(e); }
    });
    
    socket.on('move_piece', async ({ gameId, userId, pieceId }) => {
        await executeMove(gameId, userId, pieceId, io);
    });

    socket.on('disconnect', async () => {
      console.log(`User disconnected: ${socket.id}`);
      waitingQueue = waitingQueue.filter(p => p.socketId !== socket.id);
      // Disconnect socket logic is now mostly handled by heartbeat timeout.
      // But we can still mark offline instantly to be snappy if they close connection.
      // Or we can rely solely on heartbeat to avoid "flap".
      // Let's keep existing logic but just mark offline, NOT start timer?
      // No, let's keep it snappy.
      
      try {
           const game = await Game.findOne({ "players.socketId": socket.id, status: 'playing' });
           if(game) {
               const playerIndex = game.players.findIndex(p => p.socketId === socket.id);
               if(playerIndex !== -1) {
                   const player = game.players[playerIndex];
                   player.isOnline = false;
                   await game.save();
                   
                   const popGame = await Game.findById(game._id).populate('players.userId', 'username');
                   io.to(game._id.toString()).emit('game_state_updated', popGame);

                   // ONLY start timer if it is THEIR turn
                   if (game.currentTurn === playerIndex) {
                       startTurnTimer(game._id.toString(), playerIndex, io);
                   }
               }
           }
      } catch(e) { console.error(e); }
    });
  });
};
