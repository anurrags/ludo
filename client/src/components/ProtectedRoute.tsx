import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { useEffect } from 'react';

const ProtectedRoute = () => {
    const { isAuthenticated, checkAuth, isLoading } = useAuthStore();
    
    useEffect(() => {
        checkAuth();
    }, []);

    if (isLoading) return <div>Loading...</div>;

    return isAuthenticated ? <Outlet /> : <Navigate to="/login" />;
};

export default ProtectedRoute;
