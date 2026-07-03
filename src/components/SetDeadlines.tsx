import { useState, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { ArrowRight, ChevronLeft, Home, ChevronUp, ChevronDown, Calculator, X, CornerDownRight, Plus, List as ListIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function SetDeadlines() {
  const { tasks, updateTask, setCurrentView, setTasks, sessionDuration, setSessionDuration, taskTimeMemory, setTaskTimeMemory, accessToken } = useStore();

  const [expandedTaskIds, setExpandedTaskIds] = useState<Set<string>>(new Set());
  const toggleExpand = (taskId: string) => {
    setExpandedTaskIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(taskId)) newSet.delete(taskId);
      else newSet.add(taskId);
      return newSet;
    });
  };
  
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

  useEffect(() => {
    let hasChanges = false;
    const restoredTasks = tasks.map(task => {
      if (!task.allocatedTime && taskTimeMemory[task.title]) {
        hasChanges = true;
        return { ...task, allocatedTime: taskTimeMemory[task.title] };
      }
      return task;
    });
    if (hasChanges) setTasks(restoredTasks);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [pertTaskIndex, setPertTaskIndex] = useState<number | null>(null);
  const [pertO, setPertO] = useState('');
  const [pertM, setPertM] = useState('');
  const [pertP, setPertP] = useState('');

  const o = parseFloat(pertO) || 0;
  const m = parseFloat(pertM) || 0;
  const p = parseFloat(pertP) || 0;
  const pertExpected = Math.round((o + 4 * m + p) / 6);
  const pertVariance = Math.round(Math.abs(p - o) / 6);

  const totalSeconds = tasks.reduce((acc, t) => acc + (t.allocatedTime || 0), 0);
  const totalTime = {
    h: Math.floor(totalSeconds / 3600),
    m: Math.floor((totalSeconds % 3600) / 60)
  };

  const moveTask = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === tasks.length - 1) return;
    const newTasks = [...tasks];
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    [newTasks[index], newTasks[swapIndex]] = [newTasks[swapIndex], newTasks[index]];
    setTasks(newTasks);
  };

  const allTasksHaveTime = tasks.every(t => (t.allocatedTime || 0) > 0);

  return (
    <div className="flex flex-col items-center h-screen p-8 overflow-hidden">
      
      <header className="flex items-center justify-between w-full max-w-4xl mt-4 mb-10 shrink-0">
        <div className="flex items-center gap-6">
          <button 
            onClick={() => setCurrentView('selection')}
            className="p-3 text-gray-500 rounded-full hover:text-white transition-standard bg-white/5 hover:bg-white/10 shrink-0"
            title="Back to Selection"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div>
            <div className="flex items-center gap-4 mb-2">
              <h2 className="text-4xl font-bold tracking-tight">Set Deadlines</h2>
              <span className="bg-white/10 border border-white/20 text-white px-4 py-1.5 rounded-full text-sm font-bold tracking-widest backdrop-blur-md shadow-xl">
                TOTAL: {totalTime.h}H {totalTime.m}M
              </span>
            </div>
            <p className="text-gray-400">Allocate specific timeframes for your selected tasks. Precision creates focus.</p>
          </div>
        </div>
        <button 
          onClick={() => setCurrentView('home')}
          className="p-3 text-gray-500 rounded-full hover:text-white transition-standard bg-white/5 hover:bg-white/10 shrink-0"
          title="Abort and Return Home"
        >
          <Home className="w-6 h-6" />
        </button>
      </header>

      <div className="flex-1 w-full max-w-4xl pb-40 pr-2 space-y-4 overflow-y-auto custom-scrollbar">
        {tasks.map((task, index) => {
          const taskSeconds = task.allocatedTime || 0;
          const h = Math.floor(taskSeconds / 3600);
          const m = Math.floor((taskSeconds % 3600) / 60);
          
          return (
            <motion.div 
              key={task.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              className="liquid-glass rounded-2xl p-6 flex flex-col group border border-white/10 hover:border-white/30 transition-all duration-300 shadow-[0_8px_16px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.15)] bg-black/20"
            >
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center flex-1 gap-6">
                  <div className="flex flex-col gap-1 pr-4 border-r opacity-0 group-hover:opacity-100 transition-standard border-white/10">
                    <button onClick={() => moveTask(index, 'up')} disabled={index === 0} className="p-1 text-gray-500 hover:text-white disabled:opacity-10 transition-standard">
                      <ChevronUp className="w-5 h-5" />
                    </button>
                    <button onClick={() => moveTask(index, 'down')} disabled={index === tasks.length - 1} className="p-1 text-gray-500 hover:text-white disabled:opacity-10 transition-standard">
                      <ChevronDown className="w-5 h-5" />
                    </button>
                  </div>
                  
                  <div className="flex flex-col text-left">
                    {task.listName && (
                      <span className="bg-white/10 text-white/70 text-[10px] tracking-widest uppercase px-3 py-1 rounded-full w-max mb-3 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]">
                        {task.listName}
                      </span>
                    )}
                    <span className="text-xl font-medium text-white">{task.title}</span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => setPertTaskIndex(index)}
                    className="p-3 rounded-full border border-white/10 bg-white/5 hover:bg-white/15 text-white/50 hover:text-white transition-standard shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
                    title="PERT Estimation"
                  >
                    <Calculator className="w-5 h-5" />
                  </button>

                  <div className="flex items-center px-4 py-2 border rounded-full shadow-inner bg-black/40 border-white/10">
                    <input 
                      type="number" 
                      placeholder="00"
                      value={task.allocatedTime ? h.toString().padStart(2, '0') : ''}
                      onChange={(e) => {
                        const newH = parseInt(e.target.value) || 0;
                        const newTotal = (newH * 3600) + (m * 60);
                        updateTask(task.id, { allocatedTime: newTotal });
                        setTaskTimeMemory(task.title, newTotal);
                      }}
                      className="w-8 font-bold text-center text-white bg-transparent rounded outline-none appearance-none hover:bg-white/10 transition-standard"
                    />
                    <span className="mx-1 text-gray-500">h</span>
                    <input 
                      type="number" 
                      placeholder="00"
                      value={task.allocatedTime ? m.toString().padStart(2, '0') : ''}
                      onChange={(e) => {
                        const newM = parseInt(e.target.value) || 0;
                        const newTotal = (h * 3600) + (newM * 60);
                        updateTask(task.id, { allocatedTime: newTotal });
                        setTaskTimeMemory(task.title, newTotal);
                      }}
                      className="w-8 font-bold text-center text-white bg-transparent rounded outline-none appearance-none hover:bg-white/10 transition-standard"
                    />
                    <span className="mx-1 text-gray-500">m</span>
                  </div>
                  
                  {task.subtasks && task.subtasks.length > 0 && (
                    <button
                      onClick={() => toggleExpand(task.id)}
                      className="w-10 h-10 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/15 text-gray-400 hover:text-white border border-white/10 transition-standard ml-2 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${expandedTaskIds.has(task.id) ? 'rotate-180' : ''}`} />
                    </button>
                  )}
                </div>
              </div>

              <AnimatePresence>
                {expandedTaskIds.has(task.id) && task.subtasks && task.subtasks.length > 0 && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="w-full mt-4 overflow-hidden"
                  >
                    <div className="flex flex-col gap-3 py-2 pl-8 pr-4 ml-4 border-l border-white/10">
                      {(task.subtasks ?? []).map((sub, subIndex: number) => {
                        const subH = Math.floor((sub.allocatedTime || 0) / 3600);
                        const subM = Math.floor(((sub.allocatedTime || 0) % 3600) / 60);

                        return (
                          <div key={sub.id} className="flex items-center justify-between group">
                            <div className="flex items-center gap-3">
                              <CornerDownRight className="w-4 h-4 text-gray-500 shrink-0" />
                              <span className="text-sm font-medium text-gray-300">{sub.title}</span>
                            </div>
                            <div className="flex items-center px-3 py-1 scale-90 border rounded-full shadow-inner opacity-50 bg-black/40 border-white/10 group-hover:opacity-100 transition-standard focus-within:opacity-100">
                              <input 
                                type="number" placeholder="00"
                                value={sub.allocatedTime ? subH.toString().padStart(2, '0') : ''}
                                onChange={(e) => {
                                  const newH = parseInt(e.target.value) || 0;
                                  const newTotal = (newH * 3600) + (subM * 60);
                                  const updatedSubtasks = [...(task.subtasks ?? [])];
                                  updatedSubtasks[subIndex] = { ...sub, allocatedTime: newTotal };
                                  
                                  const newParentTotal = updatedSubtasks.reduce((sum, s) => sum + (s.allocatedTime || 0), 0);
                                  
                                  updateTask(task.id, { 
                                    subtasks: updatedSubtasks,
                                    allocatedTime: newParentTotal
                                  });
                                  setTaskTimeMemory(task.title, newParentTotal);
                                }}
                                className="w-6 text-sm font-bold text-center text-white bg-transparent rounded outline-none appearance-none hover:bg-white/10 transition-standard"
                              />
                              <span className="mx-1 text-xs text-gray-500">h</span>
                              <input 
                                type="number" placeholder="00"
                                value={sub.allocatedTime ? subM.toString().padStart(2, '0') : ''}
                                onChange={(e) => {
                                  const newM = parseInt(e.target.value) || 0;
                                  const newTotal = (subH * 3600) + (newM * 60);
                                  const updatedSubtasks = [...(task.subtasks ?? [])];
                                  updatedSubtasks[subIndex] = { ...sub, allocatedTime: newTotal };
                                  
                                  const newParentTotal = updatedSubtasks.reduce((sum, s) => sum + (s.allocatedTime || 0), 0);
                                  
                                  updateTask(task.id, { 
                                    subtasks: updatedSubtasks,
                                    allocatedTime: newParentTotal 
                                  });
                                  setTaskTimeMemory(task.title, newParentTotal);
                                }}
                                className="w-6 text-sm font-bold text-center text-white bg-transparent rounded outline-none appearance-none hover:bg-white/10 transition-standard"
                              />
                              <span className="mx-1 text-xs text-gray-500">m</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="fixed w-full max-w-4xl px-8 bottom-8"
      >
        <div className="flex items-center justify-between p-4 border shadow-2xl liquid-glass rounded-3xl border-white/20">
          
          <div className="flex items-center gap-4 px-4">
            <span className="text-sm font-medium tracking-widest text-gray-400 uppercase">Work Session</span>
            <div className="flex items-center px-4 py-2 border rounded-full bg-black/40 border-white/10">
              <input 
                type="number" 
                value={Math.floor(sessionDuration / 3600).toString().padStart(2, '0')}
                onChange={(e) => setSessionDuration((parseInt(e.target.value) || 0) * 3600 + (sessionDuration % 3600))}
                className="w-8 font-bold text-center text-white bg-transparent rounded outline-none appearance-none hover:bg-white/10 transition-standard"
              />
              <span className="mx-1 text-gray-500">h</span>
              <input 
                type="number" 
                value={Math.floor((sessionDuration % 3600) / 60).toString().padStart(2, '0')}
                onChange={(e) => setSessionDuration(Math.floor(sessionDuration / 3600) * 3600 + (parseInt(e.target.value) || 0) * 60)}
                className="w-8 font-bold text-center text-white bg-transparent rounded outline-none appearance-none hover:bg-white/10 transition-standard"
              />
              <span className="mx-1 text-gray-500">m</span>
            </div>
          </div>

          <button 
            onClick={() => setCurrentView('focus')}
            disabled={!allTasksHaveTime}
            className="bg-white/20 hover:bg-white/30 disabled:opacity-30 disabled:cursor-not-allowed text-white px-8 py-4 rounded-2xl font-bold transition-standard flex items-center gap-3 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)]"
          >
            START PROTOCOL
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </motion.div>

      <AnimatePresence>
        {pertTaskIndex !== null && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="relative w-full max-w-md p-8 border shadow-2xl liquid-glass rounded-3xl border-white/20"
            >
              <button 
                onClick={() => { setPertTaskIndex(null); setPertO(''); setPertM(''); setPertP(''); }}
                className="absolute p-2 text-gray-400 rounded-full top-6 right-6 hover:text-white transition-standard bg-white/5 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="flex items-center gap-3 mb-6">
                <Calculator className="w-6 h-6 text-white/70" />
                <h3 className="text-2xl font-bold tracking-tight text-white">PERT Estimation</h3>
              </div>
              
              <p className="pb-4 mb-6 text-sm text-gray-400 border-b line-clamp-1 border-white/10">
                {tasks[pertTaskIndex]?.title}
              </p>

              <div className="mb-8 space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm text-gray-300">Optimistic (min)</label>
                  <input type="number" value={pertO} onChange={e => setPertO(e.target.value)} className="w-24 px-3 py-2 text-right text-white border rounded-lg outline-none bg-black/40 border-white/10 focus:border-white/30 transition-standard" placeholder="e.g. 15" />
                </div>
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-gray-300">Most Likely (min)</label>
                  <input type="number" value={pertM} onChange={e => setPertM(e.target.value)} className="w-24 px-3 py-2 text-right text-white border rounded-lg outline-none bg-black/40 border-white/10 focus:border-white/30 transition-standard" placeholder="e.g. 30" />
                </div>
                <div className="flex items-center justify-between">
                  <label className="text-sm text-gray-300">Pessimistic (min)</label>
                  <input type="number" value={pertP} onChange={e => setPertP(e.target.value)} className="w-24 px-3 py-2 text-right text-white border rounded-lg outline-none bg-black/40 border-white/10 focus:border-white/30 transition-standard" placeholder="e.g. 60" />
                </div>
              </div>

              <div className="bg-black/30 rounded-2xl p-4 flex justify-between items-center mb-8 border border-white/5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)]">
                <div className="flex flex-col">
                  <span className="mb-1 text-xs font-bold tracking-widest text-gray-500 uppercase">Expected Time</span>
                  <span className="text-3xl font-bold text-white tabular-nums">{pertExpected} <span className="text-sm font-normal text-gray-400">m</span></span>
                </div>
                <div className="flex flex-col text-right">
                  <span className="mb-1 text-xs font-bold tracking-widest text-gray-500 uppercase">Variance</span>
                  <span className="text-xl font-medium text-gray-400 tabular-nums">±{pertVariance} <span className="text-sm text-gray-500">m</span></span>
                </div>
              </div>

              <button 
                onClick={() => {
                  if (pertExpected > 0) {
                    const totalSeconds = pertExpected * 60;
                    updateTask(tasks[pertTaskIndex].id, { allocatedTime: totalSeconds });
                    setTaskTimeMemory(tasks[pertTaskIndex].title, totalSeconds);
                    setPertTaskIndex(null);
                    setPertO(''); setPertM(''); setPertP('');
                  }
                }}
                disabled={pertExpected <= 0}
                className="w-full py-4 font-bold text-black bg-white shadow-xl hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-standard"
              >
                APPLY ESTIMATION
              </button>
            </motion.div>
          </motion.div>
        )}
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
                    className="flex items-center justify-between w-full px-5 py-4 text-sm border shadow-inner cursor-pointer text-gray-200 outline-none rounded-xl bg-black/40 border-white/10 hover:bg-white/10 transition-standard"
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