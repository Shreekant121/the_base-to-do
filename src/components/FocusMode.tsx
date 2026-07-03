import { useState, useEffect } from 'react';
import { useStore, type Task } from '../store/useStore';
import { Play, Pause, Check, X, ChevronDown, Home, ChevronLeft, Plus, List as ListIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface FocusTask extends Task {
  subtasks?: Array<{ id: string; title: string }>;
}

export default function FocusMode() {
  const { tasks, setTasks, setCurrentView, accessToken, sessionDuration } = useStore();
  const activeTask = tasks[0] as FocusTask | undefined; 

  const [timeLeft, setTimeLeft] = useState(0);
  const [sessionTimeLeft, setSessionTimeLeft] = useState(sessionDuration);
  const [isRunning, setIsRunning] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  
  const [completedSubtasks, setCompletedSubtasks] = useState<string[]>([]);
  const [showSubtasks, setShowSubtasks] = useState(false); 
  
  // Omnipresent Capture State
// Omnipresent Capture State
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureTitle, setCaptureTitle] = useState('');
  const [captureListId, setCaptureListId] = useState('focus');
  const [availableLists, setAvailableLists] = useState<{id: string; title: string}[]>([]);
  const [isCaptureDropdownOpen, setIsCaptureDropdownOpen] = useState(false);

  const openCapture = async () => {
    setIsCapturing(true);
    try {
      const res = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const data = await res.json();
      setAvailableLists(data.items || []);
    } catch (e) { console.error(e); }
  };

  const handleCaptureTask = async () => {
    if (!captureTitle.trim()) return;
    const targetListId = captureListId === 'focus' ? (availableLists[0]?.id || '@default') : captureListId;
    try {
      const response = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${targetListId}/tasks`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: captureTitle })
      });
      const data = await response.json();
      if (captureListId === 'focus') {
        setTasks([...tasks, { ...data, listName: 'Captured on the fly', listId: targetListId }]);
      }
      setCaptureTitle('');
      setIsCapturing(false);
    } catch (error) {
      console.error('Error capturing task', error);
    }
  };

  const toggleSubtask = (subId: string) => {
    setCompletedSubtasks(prev => 
      prev.includes(subId) ? prev.filter(id => id !== subId) : [...prev, subId]
    );
  };

  useEffect(() => {
    if (activeTask) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTimeLeft(activeTask.allocatedTime || 0);
    }
  }, [activeTask]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isRunning) {
      interval = setInterval(() => {
        setTimeLeft((prev) => Math.max(0, prev - 1));
        setSessionTimeLeft((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    
    if (h > 0) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleDone = async () => {
    if (!activeTask || isSyncing) return;
    setIsSyncing(true);
    setIsRunning(false);

    try {
      await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${activeTask.listId}/tasks/${activeTask.id}`, {
        method: 'PATCH',
        headers: { 
          Authorization: `Bearer ${accessToken}`, 
          'Content-Type': 'application/json' 
        },
        body: JSON.stringify({ status: 'completed' })
      });

      setTasks(tasks.slice(1));
    } catch (error) {
      console.error('Failed to complete task:', error);
      setIsRunning(true);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSkip = () => {
    setIsRunning(false);
    setTasks(tasks.slice(1));
  };

  if (!activeTask) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-8">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center max-w-xl p-16 text-center liquid-glass rounded-3xl"
        >
          <div className="flex items-center justify-center w-20 h-20 mb-6 rounded-full bg-white/10">
            <Check className="w-10 h-10 text-white" />
          </div>
          <h2 className="mb-4 text-4xl font-bold tracking-tight">Queue Cleared</h2>
          <p className="mb-10 text-gray-400">You have completed all tasks in your focus session.</p>
          <button 
            onClick={() => setCurrentView('selection')}
            className="px-8 py-4 font-bold text-black bg-white rounded-full hover:bg-gray-200 transition-standard"
          >
            RETURN TO SELECTION
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen p-8 overflow-hidden">
      
      <div className="absolute z-50 flex gap-4 top-10 left-10">
        <button 
          onClick={() => setCurrentView('deadlines')}
          className="flex items-center justify-center w-12 h-12 text-gray-400 border rounded-full border-white/10 bg-white/5 hover:bg-white/10 hover:text-white transition-standard backdrop-blur-md"
          title="Back to Deadlines"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button 
          onClick={() => setCurrentView('home')}
          className="flex items-center justify-center w-12 h-12 text-gray-400 border rounded-full border-white/10 bg-white/5 hover:bg-white/10 hover:text-white transition-standard backdrop-blur-md"
          title="Abort and Return Home"
        >
          <Home className="w-5 h-5" />
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div 
          key={activeTask.id} 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="liquid-glass rounded-[40px] p-8 md:p-10 w-full max-w-3xl max-h-[85vh] flex flex-col items-center justify-center text-center"
        >
          <div className="flex flex-col items-center mb-6 md:mb-8 shrink-0">
            <span className="text-gray-500 text-[10px] font-bold tracking-[0.3em] uppercase mb-2">
              Global Work Session
            </span>
            <span className="bg-white/5 border border-white/10 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] text-sm font-mono tracking-widest px-6 py-2 rounded-full">
              {formatTime(sessionTimeLeft)} REMAINING
            </span>
          </div>

          <h2 className="mb-6 text-3xl font-medium leading-tight tracking-tight text-white md:text-5xl md:mb-8 line-clamp-2 shrink-0">
            {activeTask.title}
          </h2>

          {activeTask.subtasks && activeTask.subtasks.length > 0 && (
            <div className="flex flex-col items-center w-full max-w-md mx-auto mb-8 shrink-0">
              <button
                onClick={() => setShowSubtasks(!showSubtasks)}
                className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white px-5 py-2 rounded-full text-xs font-bold tracking-widest transition-standard border border-white/10 mb-2 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
              >
                {activeTask.subtasks.length} SUBTASKS
                <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${showSubtasks ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {showSubtasks && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="w-full overflow-hidden"
                  >
                    <div className="bg-black/20 p-5 rounded-2xl border border-white/5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)] flex flex-col gap-3 max-h-[30vh] overflow-y-auto custom-scrollbar mt-2">
                      {activeTask.subtasks.map((sub) => {
                        const isDone = completedSubtasks.includes(sub.id);
                        return (
                          <button
                            key={sub.id}
                            onClick={() => toggleSubtask(sub.id)}
                            className={`flex items-center gap-3 text-left transition-all duration-300 group ${isDone ? 'opacity-50' : 'opacity-100'}`}
                          >
                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-standard ${isDone ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400' : 'border-white/30 group-hover:border-white/70'}`}>
                              {isDone && <Check className="w-3 h-3" />}
                            </div>
                            <span className={`text-sm md:text-base font-medium transition-all ${isDone ? 'text-gray-500 line-through' : 'text-gray-300'}`}>
                              {sub.title}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <div className="flex flex-col items-center w-full mb-8 md:mb-10 shrink-0">
            <div className="text-[80px] md:text-[110px] font-bold tracking-tighter leading-none mb-6 tabular-nums drop-shadow-2xl">
              {formatTime(timeLeft)}
            </div>
            
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setTimeLeft(prev => prev + 300)}
                className="bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white px-5 py-2 rounded-full text-sm font-bold tracking-widest transition-standard shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
              >
                +5m
              </button>
              <button 
                onClick={() => setTimeLeft(prev => prev + 900)}
                className="bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white px-5 py-2 rounded-full text-sm font-bold tracking-widest transition-standard shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
              >
                +15m
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button 
              onClick={handleSkip}
              className="w-16 h-16 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/80 hover:text-white transition-standard shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]"
              title="Skip Task"
            >
              <X className="w-6 h-6" />
            </button>

            <button 
              onClick={() => setIsRunning(!isRunning)}
              className="px-10 h-16 rounded-full border border-red-500/20 bg-red-500/10 hover:bg-red-500/20 flex items-center justify-center gap-3 text-red-50 transition-standard font-medium tracking-widest shadow-[inset_0_1px_1px_rgba(255,255,255,0.15)]"
            >
              {isRunning ? (
                <>
                  <Pause className="w-5 h-5 fill-current" />
                  PAUSE
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" />
                  RESUME
                </>
              )}
            </button>

            <button 
              onClick={handleDone}
              disabled={isSyncing}
              className="px-10 h-16 rounded-full border border-emerald-500/20 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-50 flex items-center justify-center gap-3 text-emerald-50 transition-standard font-medium tracking-widest shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)] backdrop-blur-md"
            >
              {isSyncing ? (
                <span className="animate-pulse">SYNCING...</span>
              ) : (
                <>
                  <Check className="w-5 h-5" />
                  DONE
                </>
              )}
            </button>
            
          </div>
        </motion.div>
      </AnimatePresence>

      <button
        onClick={openCapture}
        className="fixed bottom-8 right-8 w-14 h-14 rounded-full liquid-glass bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center hover:bg-emerald-500/30 hover:scale-110 transition-all duration-300 shadow-[0_8px_32px_rgba(16,185,129,0.3),inset_0_1px_1px_rgba(255,255,255,0.4)] z-40"
      >
        <Plus className="w-6 h-6" />
      </button>

      <AnimatePresence>
        {isCapturing && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="liquid-glass rounded-3xl p-8 w-full max-w-lg border border-white/20 shadow-2xl relative bg-[#0a0a0a]/85 backdrop-blur-3xl"
            >
              <button 
                onClick={() => setIsCapturing(false)}
                className="absolute p-2 text-gray-400 rounded-full top-6 right-6 hover:text-white transition-standard bg-white/5 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
              
              <h3 className="mb-6 text-2xl font-bold tracking-tight text-white">Capture Idea</h3>
              
              <input
                autoFocus
                type="text"
                value={captureTitle}
                onChange={(e) => setCaptureTitle(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleCaptureTask(); }}
                placeholder="What's on your mind?"
                className="w-full px-5 py-4 mb-6 text-lg text-white placeholder-gray-500 border shadow-inner outline-none bg-black/40 border-white/10 rounded-xl focus:border-emerald-500/50 transition-standard"
              />

              <div className="relative flex items-center gap-3 mb-8">
                <ListIcon className="w-5 h-5 text-gray-500 shrink-0" />
                
                <div className="relative w-full">
                  <button
                    type="button"
                    onClick={() => setIsCaptureDropdownOpen(!isCaptureDropdownOpen)}
                    className="flex items-center justify-between w-full px-5 py-4 text-sm text-gray-200 border shadow-inner outline-none cursor-pointer rounded-xl bg-black/40 border-white/10 hover:bg-white/10 transition-standard"
                  >
                    <span className="truncate">
                      {captureListId === 'focus' 
                        ? '⚡ Add to Current Focus Session' 
                        : availableLists.find(l => l.id === captureListId)?.title || 'Select List'}
                    </span>
                    <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform duration-300 ${isCaptureDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  <AnimatePresence>
                    {isCaptureDropdownOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="absolute left-0 right-0 top-full mt-2 bg-[#0a0a0a]/95 backdrop-blur-3xl rounded-2xl overflow-hidden shadow-[0_20px_40px_rgba(0,0,0,0.8)] border border-white/10 z-[60] flex flex-col max-h-[200px] overflow-y-auto custom-scrollbar"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setCaptureListId('focus');
                            setIsCaptureDropdownOpen(false);
                          }}
                          className={`w-full text-left px-5 py-3.5 text-sm transition-standard border-b border-white/5 ${captureListId === 'focus' ? 'bg-white/15 text-white font-bold' : 'text-gray-300 hover:bg-white/10 hover:text-white'}`}
                        >
                          ⚡ Add to Current Focus Session
                        </button>
                        
                        {availableLists.length > 0 && (
                          <div className="px-5 py-2 text-[10px] font-bold tracking-widest text-gray-500 uppercase bg-black/40">
                            Send to Backlog List
                          </div>
                        )}
                        
                        {availableLists.map(l => (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => {
                              setCaptureListId(l.id);
                              setIsCaptureDropdownOpen(false);
                            }}
                            className={`w-full text-left px-5 py-3.5 text-sm transition-standard border-b border-white/5 last:border-0 ${captureListId === l.id ? 'bg-white/15 text-white font-bold' : 'text-gray-300 hover:bg-white/10 hover:text-white'}`}
                          >
                            {l.title}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <button 
                onClick={handleCaptureTask}
                className="w-full liquid-glass bg-white text-black hover:bg-gray-200 font-bold py-4 rounded-xl transition-standard shadow-[0_8px_16px_rgba(255,255,255,0.1)]"
              >
                SAVE TASK
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
        
    </div>
  );
}