import React, { useState } from 'react';
import { GithubIcon } from './icons';

interface LoginProps {
  onLogin: (token: string) => Promise<boolean>;
}

export const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [token, setToken] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) {
      setError("Please enter a token.");
      return;
    }
    setIsLoading(true);
    setError(null);
    const success = await onLogin(token);
    if (!success) {
      setError("Invalid token or network error. Please check your token and try again.");
      setIsLoading(false);
    }
    // On success, the parent component will handle the view change.
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900 p-4">
      <div className="w-full max-w-md text-center">
        <div className="mb-8">
          <h1 className="text-5xl md:text-6xl font-black text-white leading-tight">
            AutoFlow
          </h1>
          <p className="text-lg text-slate-400 mt-4">
            Effortless CI/CD for student developers. Go from code to deployment in minutes.
          </p>
        </div>
        
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 shadow-2xl">
          <div className="flex justify-center items-center mb-4">
            <GithubIcon className="w-8 h-8 mr-3 text-white" />
            <h2 className="text-2xl font-bold text-white">Sign in with GitHub</h2>
          </div>
          <p className="text-slate-400 mb-6">
            Please enter your Personal Access Token to continue.
          </p>
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="ghp_..."
                className="w-full bg-slate-900 text-white border border-slate-600 rounded-lg py-3 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-label="GitHub Personal Access Token"
              />
            </div>
            {error && <p className="text-red-500 text-sm mb-4">{error}</p>}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-3 bg-blue-600 text-white font-semibold py-3 px-4 rounded-lg hover:bg-blue-700 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500 disabled:bg-blue-800 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Verifying...' : 'Sign In'}
            </button>
          </form>
          <p className="text-xs text-slate-500 mt-6">
            Your token is stored locally and used only to communicate with the GitHub API. 
            <a href="https://github.com/settings/tokens/new?scopes=repo,workflow" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline ml-1">
              Create a new token here.
            </a>
          </p>
        </div>
        
      </div>
    </div>
  );
};