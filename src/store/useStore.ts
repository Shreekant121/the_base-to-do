import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Subtask {
  id: string;
  title: string;
  allocatedTime?: number;
  status?: 'needsAction' | 'completed';
}

export interface Task {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  allocatedTime?: number; // Total seconds allocated for the timer
  listId?: string;
  listName?: string;
  parent?: string;
  subtasks?: Subtask[];
}

interface AppState {
  // Navigation State
  currentView: 'home' | 'selection' | 'deadlines' | 'focus';
  setCurrentView: (view: 'home' | 'selection' | 'deadlines' | 'focus') => void;

  // Session State (New)
  sessionDuration: number;
  setSessionDuration: (seconds: number) => void;

  // Task Time Memory (New)
  taskTimeMemory: Record<string, number>;
  setTaskTimeMemory: (title: string, seconds: number) => void;

  // Auth State
  isAuthenticated: boolean;
  setAuthenticated: (status: boolean) => void;
  accessToken: string | null;
  setAccessToken: (token: string | null) => void;
  
  // NEW: Firebase User State
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  firebaseUser: any | null; 
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  setFirebaseUser: (user: any | null) => void;
  
  // Task State
  tasks: Task[];
  setTasks: (tasks: Task[]) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  
  // Focus State
  currentTaskIndex: number;
  setCurrentTaskIndex: (index: number) => void;
  timeLeft: number;
  setTimeLeft: (time: number) => void;
  isTimerRunning: boolean;
  setIsTimerRunning: (isRunning: boolean) => void;
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      currentView: 'home',
      setCurrentView: (view) => set({ currentView: view }),

      sessionDuration: 14400, // Default: 4 hours in seconds
      setSessionDuration: (seconds) => set({ sessionDuration: seconds }),

      taskTimeMemory: {},
      setTaskTimeMemory: (title, seconds) => set((state) => ({
        taskTimeMemory: { ...state.taskTimeMemory, [title]: seconds }
      })),

      isAuthenticated: false,
      setAuthenticated: (status) => set({ isAuthenticated: status }),
      accessToken: null,
      setAccessToken: (token) => set({ accessToken: token }),
      
      // NEW: Firebase User State initialization
      firebaseUser: null,
      setFirebaseUser: (user) => set({ firebaseUser: user }),
      
      tasks: [],
      setTasks: (tasks) => set({ tasks }),
      updateTask: (id, updates) => 
        set((state) => ({
          tasks: state.tasks.map((task) => 
            task.id === id ? { ...task, ...updates } : task
          ),
        })),
        
      currentTaskIndex: 0,
      setCurrentTaskIndex: (index) => set({ currentTaskIndex: index }),
      timeLeft: 0,
      setTimeLeft: (time) => set({ timeLeft: time }),
      isTimerRunning: false,
      setIsTimerRunning: (isRunning) => set({ isTimerRunning: isRunning }),
    }),
    {
      name: 'liquid-glass-storage', // This is the key used in localStorage
    }
  )
);