import { useEffect, useState } from 'react';
import { useStore } from './store/useStore';
import { auth } from './src/lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';

// Import your views
import Home from './components/Home';
import TaskSelection from './components/TaskSelection';
import SetDeadlines from './components/SetDeadlines';
import FocusMode from './components/FocusMode';

export default function App() {
  const { 
    currentView, 
    setFirebaseUser, 
    isAuthenticated, 
    setAuthenticated, 
    accessToken, 
    setAccessToken
  } = useStore();
  
  const [isInitializing, setIsInitializing] = useState(true);

  // 1. The App-Level Observer
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setFirebaseUser(user);
        if (!accessToken) {
          try {
            const res = await fetch('/api/refresh-token');
            const data = await res.json();
            if (data.accessToken) {
              setAccessToken(data.accessToken);
              setAuthenticated(true);
            }
          } catch {
            console.error("Failed backend token sync");
          }
        } else {
          setAuthenticated(true);
        }
      } else {
        setFirebaseUser(null);
        setAuthenticated(false);
      }
      setIsInitializing(false);
    });

    return () => unsubscribe();
  }, [accessToken, setAccessToken, setAuthenticated, setFirebaseUser]);

  // 2. The Silent Background Refresher & Wake-Up Detector
  useEffect(() => {
    if (!isAuthenticated) return;

    const fetchFreshToken = async () => {
      try {
        const res = await fetch('/api/refresh-token');
        const data = await res.json();
        if (data.accessToken) {
          setAccessToken(data.accessToken);
        }
      } catch {
        console.error("Background token refresh failed");
      }
    };

    // A. 50-minute loop
    const refreshTimer = setInterval(fetchFreshToken, 3000000);

    // B. Wake-Up Detector (with 3-second delay for Wi-Fi reconnect)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setTimeout(fetchFreshToken, 3000); 
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', fetchFreshToken);

    return () => {
      clearInterval(refreshTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', fetchFreshToken);
    };
  }, [isAuthenticated, setAccessToken]);
  
  // 3. The Boot Screen
  if (isInitializing) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#050505]">
        <div className="flex flex-col items-center gap-6">
          <div className="w-12 h-12 border-t-2 border-emerald-500 rounded-full animate-spin shadow-[0_0_15px_rgba(16,185,129,0.5)]"></div>
          <span className="text-emerald-500 font-bold tracking-[0.3em] text-sm animate-pulse">
            INITIALIZING CORE...
          </span>
        </div>
      </div>
    );
  }

  // 4. The Router
  switch (currentView) {
    case 'home':
      return <Home />;
    case 'selection':
      return <TaskSelection />;
    case 'deadlines':
      return <SetDeadlines />;
    case 'focus':
      return <FocusMode />;
    default:
      return <Home />;
  }
}