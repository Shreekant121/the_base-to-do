import { useState } from 'react';
import { useStore } from '../store/useStore';
import { motion } from 'framer-motion';
import { Archive, Plus, LogOut, Power } from 'lucide-react';
import { signInWithGoogle } from '../src/lib/firebase';

export default function Home() {
  const { 
    setCurrentView, 
    tasks, 
    setTasks, 
    setAuthenticated, 
    setAccessToken, 
    isAuthenticated, 
    setFirebaseUser 
  } = useStore();
  
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // The Triage Engine: Ensures core system lists exist upon login
  const ensureCoreListsExist = async (token: string) => {
    const coreLists = ['⚡ Action Steps', '🧊 Backburner', '📚 Reference Materials'];
    try {
      const res = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      const existingTitles = (data.items || []).map((list: { title: string }) => list.title);

      for (const listName of coreLists) {
        if (!existingTitles.includes(listName)) {
          await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: listName })
          });
        }
      }
    } catch (error) {
      console.error("Failed to initialize triage lists:", error);
    }
  };

  // The Master Auth Flow
  const handleFirebaseLogin = async () => {
    setIsAuthenticating(true);
    try {
      const { user, token } = await signInWithGoogle();
      if (token) {
        setFirebaseUser(user);
        setAccessToken(token);
        setAuthenticated(true);
        await ensureCoreListsExist(token);
      }
    } catch (error) {
      console.error("Login completely failed:", error);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleLogout = () => {
    setAccessToken(null);
    setAuthenticated(false);
    setFirebaseUser(null);
  };

  const handleCreateNew = () => {
    setTasks([]); // Wipe the queue clean for a fresh start
    setCurrentView('selection');
  };

  const handlePreviousList = () => {
    // If tasks are saved in local storage, jump to Deadlines to review them.
    // If the memory is completely empty, route to Selection instead.
    if (tasks.length > 0) {
      setCurrentView('deadlines');
    } else {
      setCurrentView('selection');
    }
  };

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen p-8 overflow-hidden">
      
      {/* Discreet Logout (Only visible when logged in) */}
      {isAuthenticated && (
        <button 
          onClick={handleLogout}
          className="absolute flex items-center gap-2 p-3 text-gray-600 rounded-full top-10 right-10 hover:text-white transition-standard bg-white/0 hover:bg-white/5"
          title="Disconnect"
        >
          <LogOut className="w-5 h-5" />
        </button>
      )}

      {/* Main Title & Custom Logo */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center gap-6 mb-20 text-center"
      >
        <img 
          src="/logo.svg" 
          alt="Mutineer OS Logo" 
          className="w-24 h-24 drop-shadow-[0_0_25px_rgba(255,255,255,0.2)] object-contain"
          onError={(e) => {
            // Fallback just in case you haven't uploaded the logo to the public folder yet
            e.currentTarget.style.display = 'none';
          }}
        />
        <h1 className="text-5xl font-bold tracking-tight text-white md:text-6xl">
          Mutineer OS
        </h1>
      </motion.div>

      {!isAuthenticated ? (
        /* Unauthenticated Boot State */
        <motion.button 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          onClick={handleFirebaseLogin}
          disabled={isAuthenticating}
          className="liquid-glass rounded-full px-10 py-5 flex items-center gap-4 group hover:bg-white/10 transition-standard border border-white/10 hover:border-white/30 shadow-[0_8px_32px_rgba(255,255,255,0.1)] disabled:opacity-50"
        >
          <Power className={`w-6 h-6 text-emerald-400 ${isAuthenticating ? 'animate-pulse' : ''}`} />
          <span className="text-xl font-bold tracking-widest text-white">
            {isAuthenticating ? 'BOOTING SYSTEM...' : 'ENTER MUTINEER OS'}
          </span>
        </motion.button>
      ) : (
        /* Authenticated Interaction Cards */
        <div className="grid w-full max-w-4xl grid-cols-1 gap-8 md:grid-cols-2">
          
          {/* Select Previous List */}
          <motion.button 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            onClick={handlePreviousList}
            className="liquid-glass rounded-[40px] p-12 flex flex-col items-center text-center group hover:bg-white/[0.05] transition-standard h-[350px] justify-center border border-white/5 hover:border-white/20"
          >
            <div className="flex items-center justify-center w-20 h-20 mb-8 border rounded-full border-white/20 bg-white/5 group-hover:bg-white/10 transition-standard">
              <Archive className="w-8 h-8 text-white transition-transform duration-500 ease-out group-hover:scale-110" />
            </div>
            <h2 className="mb-3 text-xl font-medium text-white">Select Previous List</h2>
            <p className="max-w-[220px] text-sm text-gray-400">Access your saved task configurations.</p>
          </motion.button>

          {/* Create New Set */}
          <motion.button 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            onClick={handleCreateNew}
            className="liquid-glass rounded-[40px] p-12 flex flex-col items-center text-center group hover:bg-white/[0.05] transition-standard h-[350px] justify-center border border-white/5 hover:border-white/20"
          >
            <div className="flex items-center justify-center w-20 h-20 mb-8 border rounded-full border-white/20 bg-white/5 group-hover:bg-white/10 transition-standard">
              <Plus className="w-8 h-8 text-white transition-transform duration-500 ease-out group-hover:scale-110" />
            </div>
            <h2 className="mb-3 text-xl font-medium text-white">Create New Set</h2>
            <p className="max-w-[220px] text-sm text-gray-400">Initialize a fresh focus session.</p>
          </motion.button>

        </div>
      )}
    </div>
  );
}