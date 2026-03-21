import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { useGameStore } from '../store/useGameStore';
import { useNavigate } from 'react-router-dom';

const Dashboard = () => {
    const { user, logout } = useAuthStore();
    const { connectSocket, findGame, isSearching, matchmakingStatus, socket, activeGameId, fetchActiveGame } = useGameStore();
    const navigate = useNavigate();
    const [isConnected, setIsConnected] = useState(false);

    useEffect(() => {
        connectSocket();
        
        if (user) {
            fetchActiveGame();
        }
        
        if (socket) {
            setIsConnected(socket.connected);
            
            const onConnect = () => setIsConnected(true);
            const onDisconnect = () => setIsConnected(false);
            const handleGameFound = ({ gameId }: { gameId: string }) => {
                navigate(`/game/${gameId}`);
            };
            
            socket.on('connect', onConnect);
            socket.on('disconnect', onDisconnect);
            socket.on('game_found', handleGameFound);
            
            return () => {
                socket.off('connect', onConnect);
                socket.off('disconnect', onDisconnect);
                socket.off('game_found', handleGameFound);
            };
        }
    }, [connectSocket, socket, navigate, user, fetchActiveGame]);

    const handleFindGame = () => {
        if (user) {
            findGame(user._id, user.username);
        }
    };
    
    const handleResumeGame = () => {
        if (activeGameId) {
            navigate(`/game/${activeGameId}`);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <header className="bg-white shadow">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
                    <div className="flex items-center gap-4">
                        <h1 className="text-2xl font-bold text-gray-900">Ludo Master</h1>
                        <span className={`px-2 py-1 text-xs rounded-full ${isConnected ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                            {isConnected ? 'Online' : 'Offline'}
                        </span>
                    </div>
                    <div className="flex items-center space-x-4">
                        <span className="text-gray-700">Welcome, {user?.username}</span>
                        <button 
                            onClick={logout}
                            className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 transition-colors"
                        >
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="bg-white rounded-lg shadow-xl overflow-hidden min-h-[400px] flex flex-col items-center justify-center p-8 text-center">
                    
                    {isSearching ? (
                        <div className="space-y-6">
                            <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-indigo-600 mx-auto"></div>
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900">Looking for opponent...</h2>
                                <p className="text-gray-500 mt-2">{matchmakingStatus || "Please wait while we match you with another player."}</p>
                                <p className="text-xs text-gray-400 mt-4">Open another tab to play against yourself</p>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-8 max-w-md w-full">
                            <div>
                                <h2 className="text-3xl font-extrabold text-gray-900">Ready to Play?</h2>
                                <p className="mt-4 text-lg text-gray-500">
                                    Join the arena and challenge players from around the world in real-time Ludo matches.
                                </p>
                            </div>
                            
                            {activeGameId && (
                                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-4 animate-fade-in">
                                    <h3 className="text-lg font-bold text-orange-800 mb-2">You have an ongoing match!</h3>
                                    <button
                                        onClick={handleResumeGame}
                                        className="w-full flex items-center justify-center px-8 py-3 text-lg font-medium rounded-full text-white bg-orange-600 hover:bg-orange-700 shadow-lg hover:shadow-xl transition-all duration-200"
                                    >
                                        Resume Match
                                    </button>
                                </div>
                            )}

                            <button
                                onClick={handleFindGame}
                                disabled={!isConnected}
                                className="w-full flex items-center justify-center px-8 py-4 border border-transparent text-xl font-medium rounded-full text-white bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <svg className="w-6 h-6 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                Find New Game
                            </button>
                            
                            <div className="grid grid-cols-2 gap-4 mt-8">
                                <div className="bg-indigo-50 p-4 rounded-lg">
                                    <span className="block text-2xl font-bold text-indigo-600">{user?.gamesWon || 0}</span>
                                    <span className="text-sm text-gray-600">Games Won</span>
                                </div>
                                <div className="bg-purple-50 p-4 rounded-lg">
                                    <span className="block text-2xl font-bold text-purple-600">{user?.gamesPlayed || 0}</span>
                                    <span className="text-sm text-gray-600">Total Played</span>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
};

export default Dashboard;
