import { useGoogleLogin } from '@react-oauth/google';
import { useStore } from '../store/useStore';
import { LogIn } from 'lucide-react';

export default function Login() {
  const setAuthenticated = useStore((state) => state.setAuthenticated);
  const setAccessToken = useStore((state) => state.setAccessToken);
  const setCurrentView = useStore((state) => state.setCurrentView);

  // We use useGoogleLogin for a custom UI instead of the default Google button
  const login = useGoogleLogin({
    onSuccess: (tokenResponse) => {
      console.log('Google Auth Success');
      setAccessToken(tokenResponse.access_token);
      setAuthenticated(true);
      setCurrentView('home');
    },
    onError: () => console.error('Google Auth Failed'),
    scope: 'https://www.googleapis.com/auth/tasks',
  });

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4">
      <div className="liquid-glass rounded-3xl p-12 flex flex-col items-center max-w-md w-full text-center">
        <h1 className="text-4xl font-bold tracking-tight mb-3">Liquid Glass</h1>
        <p className="text-gray-400 mb-10 font-medium">Strict focus. One task at a time.</p>
        
        <button
          onClick={() => login()}
          className="flex items-center gap-3 bg-white text-black px-8 py-4 rounded-xl font-bold hover:bg-gray-200 transition-standard w-full justify-center shadow-lg"
        >
          <LogIn className="w-5 h-5" />
          Connect Google Tasks
        </button>
      </div>
    </div>
  );
}