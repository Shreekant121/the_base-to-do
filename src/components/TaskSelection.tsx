import { useState, useEffect } from 'react';
import { useStore, type Task } from '../store/useStore';
import { LogOut, Plus, X, ArrowRight, CheckCircle2, Circle, CornerDownRight, Home, RefreshCw, Search, List as ListIcon, Filter, ChevronDown, Edit2, PlusCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface GoogleTask extends Task {
  subtasks?: GoogleTask[];
  [key: string]: unknown;
}

type GoogleTaskList = {
  id: string;
  title: string;
};

export default function TaskSelection() {
  const { 
    setAuthenticated, 
    accessToken, 
    setAccessToken, 
    tasks: selectedTasks, 
    setTasks: setSelectedTasks,
    setCurrentView
  } = useStore();

  const [availableTasks, setAvailableTasks] = useState<GoogleTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  
  const [lists, setLists] = useState<GoogleTaskList[]>([]);
  const [activeFilterId, setActiveFilterId] = useState<string>('all');
  
  const [showSearch, setShowSearch] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [newTaskListId, setNewTaskListId] = useState<string>('');
  const [addingSubtaskTo, setAddingSubtaskTo] = useState<string | null>(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [expandedTaskIds, setExpandedTaskIds] = useState<Set<string>>(new Set());
  
  // Phase 2: Edit & New List State
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTaskTitle, setEditTaskTitle] = useState('');
  const [isAddingList, setIsAddingList] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [syncTrigger, setSyncTrigger] = useState(0);

  const handleEditTask = async (taskId: string, listId: string) => {
    if (!editTaskTitle.trim()) {
      setEditingTaskId(null);
      return;
    }
    setIsLoading(true);
    try {
      await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editTaskTitle })
      });
      
      // Update local state for both Left and Right Columns instantly
      setAvailableTasks(prev => prev.map(t => t.id === taskId ? { ...t, title: editTaskTitle } : t));
      setSelectedTasks(selectedTasks.map(t => t.id === taskId ? { ...t, title: editTaskTitle } : t));
      
      setEditingTaskId(null);
      setEditTaskTitle('');
    } catch (error) {
      console.error('Error editing task', error);
    }
    setIsLoading(false);
  };

  const handleAddList = async () => {
    if (!newListTitle.trim()) return;
    setIsLoading(true);
    try {
      const response = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newListTitle })
      });
      const data = await response.json();
      setLists([...lists, data]);
      setActiveFilterId(data.id);
      setNewListTitle('');
      setIsAddingList(false);
    } catch (error) {
      console.error('Error adding list', error);
    }
    setIsLoading(false);
  };

  const toggleExpand = (e: React.MouseEvent, taskId: string) => {
    e.stopPropagation();
    setExpandedTaskIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(taskId)) newSet.delete(taskId);
      else newSet.add(taskId);
      return newSet;
    });
  };

  useEffect(() => {
    const fetchTasks = async () => {
      try {
        const listsResponse = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        const listsData = await listsResponse.json();
        const fetchedLists = listsData.items || [];
        setLists(fetchedLists);
        
        if (fetchedLists.length > 0 && !newTaskListId) {
          setNewTaskListId(fetchedLists[0].id);
        }

        const taskPromises = fetchedLists.map(async (list: GoogleTaskList) => {
          const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${list.id}/tasks?showHidden=true`, {
            headers: { Authorization: `Bearer ${accessToken}` }
          });
          const data = await res.json();
          return (data.items || []).map((t: GoogleTask) => ({ ...t, status: t.status ?? 'needsAction', listName: list.title, listId: list.id }));
        });

        const allTasksArrays = await Promise.all(taskPromises);
        const allTasks = allTasksArrays.flat();

        const parentTasks = allTasks.filter(t => !t.parent);
        const childTasks = allTasks.filter(t => t.parent);
        
        const structuredTasks = parentTasks.map(parent => ({
          ...parent,
          subtasks: childTasks.filter(child => child.parent === parent.id)
        }));

        const selectedIds = new Set(selectedTasks.map(t => t.id));
        setAvailableTasks(structuredTasks.filter(t => !selectedIds.has(t.id) && t.status !== 'completed'));
        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching tasks', error);
        setIsLoading(false);
      }
    };
    fetchTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, syncTrigger]); 

  const handleAddTask = async () => {
    if (!newTaskTitle.trim() || !newTaskListId) return;
    setIsLoading(true);
    try {
      const response = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${newTaskListId}/tasks`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ title: newTaskTitle })
      });
      const data = await response.json();
      const listName = lists.find(l => l.id === newTaskListId)?.title || '';
      
      setAvailableTasks([{ ...data, listName, listId: newTaskListId, subtasks: [] }, ...availableTasks]);
      setNewTaskTitle('');
      setIsAdding(false);
      setIsDropdownOpen(false);
    } catch (error) {
      console.error('Error adding task', error);
    }
    setIsLoading(false);
  };

  const handleAddSubtask = async (parentId: string, listId: string) => {
    if (!newSubtaskTitle.trim() || !listId) return;
    setIsLoading(true);
    try {
      const response = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks?parent=${parentId}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ title: newSubtaskTitle })
      });
      const data = await response.json();

      setAvailableTasks(prevTasks => prevTasks.map(task => {
        if (task.id === parentId) {
          return { ...task, subtasks: [...(task.subtasks || []), data] };
        }
        return task;
      }));
      
      setNewSubtaskTitle('');
      setAddingSubtaskTo(null);
    } catch (error) {
      console.error('Error adding subtask', error);
    }
    setIsLoading(false);
  };

  const handleSelectTask = (task: GoogleTask) => {
    // Prevent duplicate selections
    if (selectedTasks.some(t => t.id === task.id)) return;
    
    const selectedTask: Task = {
      ...task,
      status: (task.status ?? 'needsAction') as 'needsAction' | 'completed',
      listName: task.listName ?? '',
      listId: task.listId ?? '',
    };

    setSelectedTasks([...selectedTasks, selectedTask]);
    setAvailableTasks(availableTasks.filter((t) => t.id !== task.id));
  };

  const handleRemoveTask = (taskId: string) => {
    const taskToRemove = selectedTasks.find((t) => t.id === taskId);
    if (taskToRemove) {
      const restoredTask = {
        ...taskToRemove,
        subtasks: taskToRemove.subtasks || [],
      } as GoogleTask;

      setAvailableTasks([restoredTask, ...availableTasks]);
      setSelectedTasks(selectedTasks.filter((t) => t.id !== taskId));
    }
  };

  const displayTasks = availableTasks.filter((task) => {
    const matchesSearch = task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (task.subtasks?.some((st: GoogleTask) => st.title.toLowerCase().includes(searchQuery.toLowerCase())) ?? false);
    const matchesList = activeFilterId === 'all' || task.listId === activeFilterId;
    return matchesSearch && matchesList;
  });

  return (
    <div className="min-h-screen flex flex-col pt-8 px-4 md:px-12 pb-12 w-full max-w-[1600px] mx-auto">
      
      <header className="flex items-center justify-between mb-12 shrink-0">
        <div className="flex items-center gap-6">
          <button 
            onClick={() => setCurrentView('home')}
            className="flex items-center justify-center w-12 h-12 border rounded-full liquid-glass hover:bg-white/10 transition-standard border-white/5 shrink-0"
          >
            <Home className="w-5 h-5 text-gray-400" />
          </button>
          <div className="flex items-center gap-4">
            <img src="/Logo.png" alt="Mutineer OS Logo" className="w-12 h-12 drop-shadow-[0_0_15px_rgba(255,255,255,0.15)] shrink-0 object-contain" />
            <div>
              <h1 className="mb-1 text-3xl font-bold tracking-tight text-white md:text-4xl">Task Selection</h1>
              <p className="font-medium text-gray-400">Curate your focus queue for today.</p>
            </div>
          </div>
        </div>
        <button 
          onClick={() => {
            setAccessToken(null);
            setAuthenticated(false);
            setCurrentView('home');
          }}
          className="flex items-center gap-2 text-gray-400 hover:text-white transition-standard text-sm font-medium bg-white/5 hover:bg-white/10 px-5 py-2.5 rounded-full border border-white/5"
        >
          <LogOut className="w-4 h-4" /> Disconnect
        </button>
      </header>

      <div className="grid w-full grid-cols-1 gap-8 mb-8 lg:grid-cols-2">
        
        {/* Left Column: Available Tasks */}
        <div className="liquid-glass rounded-[40px] p-6 md:p-8 flex flex-col h-[70vh] lg:h-[75vh] min-h-[500px] overflow-hidden border border-white/5 shadow-2xl">
          
          <div className="flex flex-col justify-between gap-4 mb-6 xl:flex-row xl:items-center shrink-0">
            <h3 className="flex items-center gap-3 text-2xl font-bold text-white">
              Available Tasks
            </h3>
            
            <div className="flex flex-wrap items-center gap-2">
              <button 
                onClick={() => setShowSearch(!showSearch)}
                className={`p-2 rounded-full transition-standard border shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] ${showSearch ? 'bg-white/20 border-white/30 text-white' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white hover:bg-white/10'}`}
                title="Search Tasks"
              >
                <Search className="w-4 h-4" />
              </button>
              <button 
                onClick={() => setShowFilters(!showFilters)}
                className={`p-2 rounded-full transition-standard border shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] ${showFilters ? 'bg-white/20 border-white/30 text-white' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white hover:bg-white/10'}`}
                title="Filter Lists"
              >
                <Filter className="w-4 h-4" />
              </button>
              <button 
                onClick={() => {
                  setIsLoading(true);
                  setSyncTrigger(prev => prev + 1);
                }}
                className="bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white p-2 rounded-full transition-standard border border-white/10 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
                title="Sync with Google Tasks"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
              <button 
                onClick={() => setIsAdding(!isAdding)}
                className="bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-full text-xs font-bold tracking-widest transition-standard border border-white/10 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] flex items-center gap-2"
              >
                <Plus className="w-3 h-3" /> ADD TASK
              </button>
              <span className="liquid-glass bg-white/5 backdrop-blur-xl text-white px-5 py-2.5 rounded-full text-xs font-bold tracking-widest border border-white/20 shadow-[inset_0_1px_2px_rgba(255,255,255,0.3)] hidden md:inline-block">
                {displayTasks.length} TOTAL
              </span>
            </div>
          </div>

          <AnimatePresence>
            {showSearch && (
              <motion.div
                initial={{ height: 0, opacity: 0, marginBottom: 0 }}
                animate={{ height: 'auto', opacity: 1, marginBottom: 16 }}
                exit={{ height: 0, opacity: 0, marginBottom: 0 }}
                className="overflow-hidden shrink-0"
              >
                <div className="relative w-full">
                  <Search className="absolute w-5 h-5 text-gray-400 -translate-y-1/2 left-4 top-1/2" />
                  <input 
                    type="text" 
                    placeholder="Search tasks or subtasks..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-black/20 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white placeholder-gray-500 outline-none focus:border-white/30 transition-standard shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)]"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0, marginBottom: 0 }}
                animate={{ height: 'auto', opacity: 1, marginBottom: 16 }}
                exit={{ height: 0, opacity: 0, marginBottom: 0 }}
                className="overflow-hidden shrink-0"
              >
                <div className="flex items-center gap-2 overflow-x-auto pb-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                  <button 
                    onClick={() => setActiveFilterId('all')}
                    className={`whitespace-nowrap px-5 py-2 rounded-full text-sm font-medium transition-standard border ${activeFilterId === 'all' ? 'bg-white/20 border-white/30 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]' : 'bg-black/20 border-white/5 text-gray-400 hover:text-white hover:bg-white/10'}`}
                  >
                    All Lists
                  </button>
                  {lists.map(list => (
                    <button 
                      key={list.id}
                      onClick={() => setActiveFilterId(list.id)}
                      className={`whitespace-nowrap px-5 py-2 rounded-full text-sm font-medium transition-standard border ${activeFilterId === list.id ? 'bg-white/20 border-white/30 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]' : 'bg-black/20 border-white/5 text-gray-400 hover:text-white hover:bg-white/10'}`}
                    >
                      {list.title}
                    </button>
                  ))}
                  {isAddingList ? (
                    <div className="flex items-center gap-2 bg-black/40 border border-white/20 rounded-full px-4 py-1.5 shadow-inner shrink-0 ml-2">
                      <input
                        autoFocus
                        type="text"
                        value={newListTitle}
                        onChange={(e) => setNewListTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddList();
                          if (e.key === 'Escape') setIsAddingList(false);
                        }}
                        onBlur={() => { if (!newListTitle.trim()) setIsAddingList(false); }}
                        placeholder="List name..."
                        className="w-24 text-sm text-white bg-transparent outline-none"
                      />
                    </div>
                  ) : (
                    <button 
                      onClick={() => setIsAddingList(true)}
                      className="whitespace-nowrap flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold tracking-widest text-emerald-400 border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 transition-standard ml-2 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
                    >
                      <PlusCircle className="w-4 h-4" /> NEW LIST
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative z-0 flex-1 min-h-0 pr-2 space-y-3 overflow-y-auto custom-scrollbar">
            {isLoading ? (
              <div className="py-10 text-center text-gray-500 animate-pulse">Syncing Google Tasks...</div>
            ) : (
              <>
                {isAdding && (
                  <div 
                    className="p-5 border border-white/20 bg-white/5 rounded-2xl flex flex-col gap-3 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] mb-4 shrink-0 relative z-20"
                    tabIndex={-1}
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget)) {
                        if (!newTaskTitle.trim()) {
                          setIsAdding(false);
                          setIsDropdownOpen(false);
                        }
                      }
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <Circle className="w-5 h-5 text-gray-500 shrink-0" />
                      <input
                        autoFocus
                        type="text"
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddTask();
                        }}
                        placeholder="What needs to be done?"
                        className="w-full font-medium text-white placeholder-gray-500 bg-transparent outline-none"
                        style={{ boxShadow: 'none' }}
                      />
                    </div>
                    
                    <div className="relative flex items-center gap-2 pl-8">
                      <ListIcon className="w-4 h-4 text-gray-500 shrink-0" />
                      
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                          className="bg-black/40 border border-white/10 rounded-lg text-xs text-gray-300 py-1.5 px-3 flex items-center gap-2 hover:bg-white/10 transition-standard outline-none"
                        >
                          <span className="truncate max-w-[150px]">
                            {lists.find(l => l.id === newTaskListId)?.title || 'Select List'}
                          </span>
                          <ChevronDown className={`w-3 h-3 opacity-50 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                        </button>

                        <AnimatePresence>
                          {isDropdownOpen && (
                            <motion.div
                              initial={{ opacity: 0, y: -10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -10 }}
                              transition={{ duration: 0.2, ease: "easeOut" }}
                              className="absolute left-0 top-full mt-2 w-56 bg-[#0a0a0a]/85 backdrop-blur-3xl rounded-2xl overflow-hidden shadow-[0_20px_40px_rgba(0,0,0,0.8)] border border-white/10 z-50 flex flex-col max-h-[250px] overflow-y-auto custom-scrollbar"
                            >
                              {lists.map(l => (
                                <button
                                  key={l.id}
                                  type="button"
                                  onClick={() => {
                                    setNewTaskListId(l.id);
                                    setIsDropdownOpen(false);
                                  }}
                                  className={`w-full flex justify-center items-center text-center px-5 py-3.5 text-xs transition-standard border-b border-white/5 last:border-0 relative overflow-hidden group ${newTaskListId === l.id ? 'bg-white/15 text-white font-bold' : 'text-gray-300 hover:bg-white/10 hover:text-white'}`}
                                >
                                  <span className="relative z-10">{l.title}</span>
                                </button>
                              ))}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>
                )}

                <AnimatePresence>
                  {displayTasks.map((task) => (
                    <motion.div
                      key={task.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="w-full text-left p-5 rounded-2xl liquid-glass bg-black/20 hover:bg-white/10 backdrop-blur-xl border border-white/10 hover:border-white/30 transition-all duration-300 shadow-[0_8px_16px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.15)] group flex flex-col shrink-0"
                    >
                      <div className="flex items-start justify-between w-full gap-4">
                        <div 
                          onClick={() => {
                            if (editingTaskId !== task.id) handleSelectTask(task);
                          }}
                          className={`flex items-center flex-1 gap-4 py-1 text-left ${editingTaskId !== task.id ? 'cursor-pointer' : ''}`}
                        >
                          <Circle className="w-5 h-5 text-gray-500 transition-colors group-hover:text-white shrink-0" />
                          <div className="flex flex-col flex-1">
                            {editingTaskId === task.id ? (
                              <input
                                autoFocus
                                type="text"
                                value={editTaskTitle}
                                onChange={(e) => setEditTaskTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleEditTask(task.id, task.listId!);
                                  if (e.key === 'Escape') setEditingTaskId(null);
                                }}
                                onBlur={() => handleEditTask(task.id, task.listId!)}
                                onClick={(e) => e.stopPropagation()}
                                className="w-full px-3 py-1 text-white border rounded-lg shadow-inner outline-none bg-black/40 border-white/20"
                              />
                            ) : (
                              <span className="font-medium text-white">{task.title}</span>
                            )}
                            <span className="text-gray-400 text-[10px] tracking-widest uppercase mt-1">
                              {task.listName}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-standard shrink-0">
                          <button
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              setEditingTaskId(task.id); 
                              setEditTaskTitle(task.title); 
                            }}
                            className="flex items-center justify-center w-10 h-10 text-gray-400 border rounded-full bg-white/5 hover:bg-white/15 hover:text-white border-white/10 transition-standard"
                            title="Edit Task"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); setAddingSubtaskTo(task.id); setExpandedTaskIds(prev => new Set(prev).add(task.id)); }}
                            className="flex items-center justify-center w-10 h-10 text-gray-400 border rounded-full bg-white/5 hover:bg-white/15 hover:text-white border-white/10 transition-standard"
                            title="Add Subtask"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                          {task.subtasks && task.subtasks.length > 0 && (
                            <button
                              onClick={(e) => toggleExpand(e, task.id)}
                              className="flex items-center justify-center w-10 h-10 text-gray-400 border rounded-full bg-white/5 hover:bg-white/15 hover:text-white border-white/10 transition-standard"
                            >
                              <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${expandedTaskIds.has(task.id) ? 'rotate-180' : ''}`} />
                            </button>
                          )}
                        </div>
                      </div>

                      <AnimatePresence>
                        {addingSubtaskTo === task.id && (
                          <motion.div 
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="pr-2 mt-3 overflow-hidden pl-9"
                          >
                            <div className="flex items-center gap-2 px-4 py-3 border shadow-inner bg-black/40 border-white/10 rounded-xl">
                              <CornerDownRight className="w-4 h-4 text-gray-500 shrink-0" />
                              <input
                                autoFocus
                                type="text"
                                value={newSubtaskTitle}
                                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleAddSubtask(task.id, task.listId ?? '');
                                  if (e.key === 'Escape') { setAddingSubtaskTo(null); setNewSubtaskTitle(''); }
                                }}
                                onBlur={() => { if (!newSubtaskTitle.trim()) setAddingSubtaskTo(null); }}
                                placeholder="Add a subtask..."
                                className="w-full text-sm text-white placeholder-gray-500 bg-transparent outline-none"
                                style={{ boxShadow: 'none' }}
                              />
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <AnimatePresence>
                        {expandedTaskIds.has(task.id) && task.subtasks && task.subtasks.length > 0 && (
                          <motion.div 
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="flex flex-col gap-2 py-1 mt-3 ml-2 border-l pl-9 border-white/10">
                              {task.subtasks.map((sub: GoogleTask) => (
                                <div key={sub.id} className="flex items-center gap-3 text-sm text-gray-300">
                                  <CornerDownRight className="w-3 h-3 text-gray-500 shrink-0" />
                                  <span className="truncate">{sub.title}</span>
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  ))}
                  {displayTasks.length === 0 && !isAdding && (
                    <div className="py-10 font-medium text-center text-gray-500">No tasks found.</div>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>
        </div>

        {/* Right Column: Selected Tasks */}
        <div className="liquid-glass rounded-[40px] p-6 md:p-8 flex flex-col h-[70vh] lg:h-[75vh] min-h-[500px] overflow-hidden border border-white/5 shadow-2xl relative">
          
          <div className="relative z-10 flex items-center justify-between mb-6 shrink-0">
            <h3 className="text-2xl font-bold text-white">Selected for Today</h3>
            <span className="bg-white/10 text-white px-3 py-1 rounded-full text-xs font-bold tracking-widest border border-white/10 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]">
              {selectedTasks.length} TASKS
            </span>
          </div>

          <div className="relative z-0 flex-1 min-h-0 pb-40 pr-2 space-y-3 overflow-y-auto custom-scrollbar">
            <AnimatePresence>
              {selectedTasks.map((task, index) => (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: index * 0.05 }}
                  className="w-full text-left p-5 rounded-2xl liquid-glass bg-black/30 backdrop-blur-xl border border-white/10 shadow-[0_8px_16px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.15)] flex flex-col group shrink-0"
                >
                  <div className="flex items-start justify-between w-full gap-4">
                    <div className="flex items-center flex-1 gap-4 py-1 text-left">
                      {/* Fixed: Brought back your emerald green checkmark! */}
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      <div className="flex flex-col flex-1">
                        {editingTaskId === task.id ? (
                          <input
                            autoFocus
                            type="text"
                            value={editTaskTitle}
                            onChange={(e) => setEditTaskTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleEditTask(task.id, task.listId!);
                              if (e.key === 'Escape') setEditingTaskId(null);
                            }}
                            onBlur={() => handleEditTask(task.id, task.listId!)}
                            className="w-full px-3 py-1 text-white border rounded-lg shadow-inner outline-none bg-black/40 border-white/20"
                          />
                        ) : (
                          <span className="font-medium text-white">{task.title}</span>
                        )}
                        <span className="text-gray-400 text-[10px] tracking-widest uppercase mt-1">
                          {task.listName}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-standard shrink-0">
                      <button
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          setEditingTaskId(task.id); 
                          setEditTaskTitle(task.title); 
                        }}
                        className="flex items-center justify-center w-10 h-10 text-gray-400 border rounded-full bg-white/5 hover:bg-white/15 hover:text-white border-white/10 transition-standard"
                        title="Edit Task"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      {task.subtasks && task.subtasks.length > 0 && (
                        <button
                          onClick={(e) => toggleExpand(e, task.id)}
                          className="flex items-center justify-center w-10 h-10 text-gray-400 border rounded-full bg-white/5 hover:bg-white/15 hover:text-white border-white/10 transition-standard"
                        >
                          <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${expandedTaskIds.has(task.id) ? 'rotate-180' : ''}`} />
                        </button>
                      )}
                      {/* Fixed: Added back your Remove (X) button for the queue */}
                      <button 
                        onClick={() => handleRemoveTask(task.id)}
                        className="flex items-center justify-center w-10 h-10 text-gray-500 transition-colors border border-transparent rounded-full bg-white/5 hover:bg-white/15 hover:text-red-400 hover:border-red-400/30"
                        title="Remove from Queue"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <AnimatePresence>
                    {expandedTaskIds.has(task.id) && (task as GoogleTask).subtasks && (task as GoogleTask).subtasks!.length > 0 && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="flex flex-col gap-2 py-1 mt-3 ml-2 border-l pl-9 border-white/10">
                          {(task as GoogleTask).subtasks!.map((sub: GoogleTask) => (
                            <div key={sub.id} className="flex items-center gap-3 text-sm text-gray-300">
                              <CornerDownRight className="w-3 h-3 text-gray-500 shrink-0" />
                              <span className="truncate">{sub.title}</span>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))}
              {selectedTasks.length === 0 && (
                <div className="py-10 font-medium text-center text-gray-500">Queue is empty.</div>
              )}
            </AnimatePresence>
          </div>

          <div className="absolute bottom-0 left-0 right-0 z-20 flex justify-center p-6 pointer-events-none md:p-8">
            <button 
              onClick={() => setCurrentView('deadlines')}
              disabled={selectedTasks.length === 0}
              className="w-full pointer-events-auto bg-[#0a0a0a]/85 backdrop-blur-3xl hover:bg-[#151515]/95 disabled:opacity-30 disabled:cursor-not-allowed text-white px-8 py-5 rounded-3xl font-bold tracking-widest transition-standard flex items-center justify-center gap-4 border border-white/10 shadow-[0_20px_40px_rgba(0,0,0,0.8),inset_0_1px_1px_rgba(255,255,255,0.05)] group shrink-0"
            >
              <span className="text-center">NEXT: SET DEADLINES</span>
              <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-2" />
            </button>
          </div>
          
        </div>
      </div>
    </div>
  );
}