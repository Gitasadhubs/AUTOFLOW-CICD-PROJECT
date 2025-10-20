import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { Login } from './components/Login';
import { Sidebar } from './components/Sidebar';
import { User, Repository, Deployment, DeploymentStatus, TechStack, DeploymentPlatform, Project } from './types';
import { GithubIcon, VercelIcon, FirebaseIcon, ReactIcon, NodeIcon, VueIcon, CheckCircleIcon, XCircleIcon, ClockIcon, PlusIcon, CodeBracketIcon, CommandLineIcon, XMarkIcon } from './components/icons';

type View = 'dashboard' | 'my-repos' | 'workflows' | 'deployments' | 'logs' | 'profile' | 'setup' | 'project';

const BACKEND_URL = 'http://localhost:5000';

const SplashScreen: React.FC = () => (
    <div className="min-h-screen flex items-center justify-center bg-slate-900">
        <div className="text-4xl font-bold text-white animate-pulse">AutoFlow</div>
    </div>
);

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<View>('dashboard');
  const [selectedRepo, setSelectedRepo] = useState<Repository | Project | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [repos, setRepos] = useState<Repository[]>([]);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(true);
  const [isFetchingRepos, setIsFetchingRepos] = useState<boolean>(false);
  const [repoError, setRepoError] = useState<string | null>(null);

  const pat = useMemo(() => {
    if (typeof window !== 'undefined') {
        return localStorage.getItem('autoflow_pat');
    }
    return null;
  }, [isAuthenticated]);

  const authenticate = useCallback(async (token: string): Promise<boolean> => {
    try {
        const response = await fetch('https://api.github.com/user', {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Accept': 'application/vnd.github.v3+json',
            }
        });

        if (response.ok) {
            const data = await response.json();
            setUser({ name: data.login, avatarUrl: data.avatar_url });
            setIsAuthenticated(true);
            localStorage.setItem('autoflow_pat', token);
            return true;
        } else {
            localStorage.removeItem('autoflow_pat');
            return false;
        }
    } catch (error) {
        console.error("Authentication request failed:", error);
        return false;
    }
  }, []);

  const fetchRepos = useCallback(async () => {
    const token = localStorage.getItem('autoflow_pat');
    if (!token || !isAuthenticated) return;

    setIsFetchingRepos(true);
    setRepoError(null);
    try {
        const response = await fetch('https://api.github.com/user/repos?sort=updated&per_page=100', {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Accept': 'application/vnd.github.v3+json',
            }
        });

        if (response.ok) {
            const data = await response.json();
            const fetchedRepos: Repository[] = data.map((repo: any) => ({
                id: repo.id,
                name: repo.name,
                owner: repo.owner.login,
                description: repo.description || 'No description provided.',
                language: repo.language || 'N/A',
                lastUpdated: new Date(repo.updated_at).toLocaleDateString(),
                isConfigured: false,
            }));
            setRepos(fetchedRepos);
        } else {
            setRepoError('Failed to fetch repositories. Your token might have expired or lacks the required permissions.');
        }
    } catch (error) {
        console.error("Repository fetch failed:", error);
        setRepoError('An error occurred while fetching your repositories. Please check your network connection.');
    } finally {
        setIsFetchingRepos(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
      const storedToken = localStorage.getItem('autoflow_pat');
      if (storedToken) {
          authenticate(storedToken).finally(() => setIsAuthenticating(false));
      } else {
          setIsAuthenticating(false);
      }
  }, [authenticate]);
  
  useEffect(() => {
      if (isAuthenticated) {
          fetchRepos();
      }
  }, [isAuthenticated, fetchRepos]);

    const simulateDeployment = useCallback((projectId: number, deploymentId: string, platform: DeploymentPlatform) => {
        const updateDeploymentState = (updater: (d: Deployment) => Partial<Deployment>) => {
            setProjects(currentProjects =>
                currentProjects.map(p => {
                    if (p.id === projectId) {
                        return {
                            ...p,
                            deployments: p.deployments.map(d =>
                                d.id === deploymentId ? { ...d, ...updater(d) } : d
                            ),
                        };
                    }
                    return p;
                })
            );
        };

        // 1. Queued -> In Progress
        setTimeout(() => {
            updateDeploymentState(d => ({
                status: DeploymentStatus.InProgress,
                logs: `${d.logs}\n[INFO] Worker assigned. Starting build process...\n[CMD] npm ci\n[INFO] Installing dependencies... This may take a few minutes.`
            }));
        }, 2000);

        // 2. In Progress (Installing deps) -> In Progress (Building)
        setTimeout(() => {
            updateDeploymentState(d => ({
                logs: `${d.logs}\n[SUCCESS] Dependencies installed successfully.\n[CMD] npm run build\n[INFO] Building production assets...`
            }));
        }, 6000);

        // 3. In Progress (Building) -> In Progress (Deploying)
        setTimeout(() => {
            const deployCommand = platform === DeploymentPlatform.Vercel ? 'vercel deploy --prod' : 'firebase deploy --only hosting';
            updateDeploymentState(d => ({
                logs: `${d.logs}\n[SUCCESS] Project built successfully.\n[INFO] Preparing deployment to ${platform}...\n[CMD] ${deployCommand}`
            }));
        }, 11000);

        // 4. In Progress (Deploying) -> Success / Failed
        setTimeout(() => {
            const isSuccess = Math.random() > 0.2; // 80% success rate
            const finalStatus = isSuccess ? DeploymentStatus.Success : DeploymentStatus.Failed;
            const finalLogMessage = isSuccess
                ? `\n[SUCCESS] Deployment complete! Your project is now live.`
                : `\n[ERROR] Deployment script failed with exit code 1.`;
            
            updateDeploymentState(d => ({
                status: finalStatus,
                logs: `${d.logs}${finalLogMessage}\n[INFO] Cleaning up build environment.`,
                duration: d.startTime ? `${((Date.now() - d.startTime) / 1000).toFixed(2)}s` : '...',
            }));
        }, 15000);

    }, []);

    useEffect(() => {
        projects.forEach(project => {
            project.deployments.forEach(deployment => {
                // Find the initial, un-simulated deployment triggered by CI
                if (deployment.status === DeploymentStatus.Queued && deployment.startTime && deployment.commitHash !== 'manual') {
                    simulateDeployment(project.id, deployment.id, project.deploymentPlatform);
                }
            });
        });
    }, [projects, simulateDeployment]);

  const handleLogin = useCallback(async (token: string) => {
    return await authenticate(token);
  }, [authenticate]);

  const handleLogout = useCallback(() => {
    setIsAuthenticated(false);
    setUser(null);
    setRepos([]);
    setProjects([]);
    localStorage.removeItem('autoflow_pat');
    localStorage.removeItem('autoflow_vercel_token');
    localStorage.removeItem('autoflow_firebase_token');
    setView('dashboard');
    setSelectedRepo(null);
  }, []);

  const handleSetupProject = useCallback((repo: Repository) => {
    setSelectedRepo(repo);
    setView('setup');
  }, []);

  const handleProjectConfigured = useCallback((newProject: Omit<Project, 'deployments'>) => {
    const fullProject: Project = {
        ...newProject,
        isConfigured: true,
        deployments: [
            { id: `dpl_${Date.now()}`, status: DeploymentStatus.Queued, commitHash: 'a1b2c3d', commitMessage: 'chore: initial deployment setup', branch: 'main', timestamp: new Date().toLocaleString(), duration: '...', logs: '[INFO] CI deployment triggered by workflow creation.\n[INFO] Build environment configured.\n[INFO] Awaiting worker to start the job...\n[CMD] git clone ...\n[INFO] Build queued.', startTime: Date.now() }
        ],
    };

    setProjects(prev => [...prev, fullProject]);
    setRepos(prev => prev.map(r => r.id === newProject.id ? { ...r, isConfigured: true } : r));

    setSelectedRepo(fullProject);
    setView('project');
  }, []);
  
  const handleViewProject = useCallback((repo: Repository | Project) => {
    const project = projects.find(p => p.id === repo.id);
    if(project) {
        setSelectedRepo(project);
        setView('project');
    }
  }, [projects]);

  const handleManualDeploy = useCallback(async (project: Project) => {
      const platformToken = project.deploymentPlatform === DeploymentPlatform.Vercel
        ? localStorage.getItem('autoflow_vercel_token')
        : localStorage.getItem('autoflow_firebase_token');

      if (!platformToken || platformToken.trim() === '') {
          alert(`Please set your ${project.deploymentPlatform} token in your Profile first.`);
          setView('profile');
          return;
      }
      
      if (project.deploymentPlatform === DeploymentPlatform.Vercel && !project.vercelProjectId) {
           alert(`Error: Vercel Project ID is missing for this project. Please re-configure it.`);
           return;
      }

      const endpoint = project.deploymentPlatform === DeploymentPlatform.Vercel ? 'vercel' : 'firebase';
      const userConfirmed = confirm(`Are you sure you want to deploy ${project.name} to ${project.deploymentPlatform}?`);
      
      if (!userConfirmed) return;

      try {
          const response = await fetch(`${BACKEND_URL}/api/deploy/${endpoint}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                  repo: `https://github.com/${project.owner}/${project.name}`,
                  projectName: project.name,
                  platformToken,
                  vercelProjectId: project.vercelProjectId, // Pass the specific project ID
              }),
          });
          
          const data = await response.json();
          if (!response.ok) {
              throw new Error(data.error || `Deployment trigger failed with status ${response.status}.`);
          }
          
          alert(`Deployment triggered successfully for ${project.name}! URL: ${data.url}`);

          const newDeployment: Deployment = {
              id: `dpl_${Date.now()}`,
              status: DeploymentStatus.Success,
              commitHash: 'manual',
              commitMessage: `Manual deploy triggered. URL: ${data.url}`,
              branch: project.deployments[0]?.branch || 'main',
              timestamp: new Date().toLocaleString(),
              duration: 'N/A',
          };

          setProjects(currentProjects =>
              currentProjects.map(p => {
                  if (p.id === project.id) {
                      return { ...p, deployments: [newDeployment, ...p.deployments] };
                  }
                  return p;
              })
          );

      } catch (error) {
          console.error("Manual deploy error:", error);
          alert(`Error: ${error.message}`);
      }
  }, []);

  if (isAuthenticating) {
    return <SplashScreen />;
  }

  if (!isAuthenticated || !user) {
    return <Login onLogin={handleLogin} />;
  }

  const renderView = () => {
    switch (view) {
      case 'setup':
        return <SetupPipeline repo={selectedRepo as Repository} onConfigured={handleProjectConfigured} token={pat} />;
      case 'project':
        // Ensure the selectedRepo state is kept in sync with the projects list
        const currentProjectData = projects.find(p => p.id === (selectedRepo as Project)?.id) || selectedRepo;
        return <ProjectView project={currentProjectData as Project} />;
       case 'my-repos':
        return <MyReposView 
                    repos={repos} 
                    projects={projects} 
                    onSetup={handleSetupProject}
                    onViewProject={handleViewProject}
                    isFetchingRepos={isFetchingRepos}
                    repoError={repoError}
                />;
      case 'deployments':
        return <DeploymentsView projects={projects} onManualDeploy={handleManualDeploy} />;
      case 'workflows':
          return <WorkflowsView projects={projects} />;
      case 'logs':
          return <LogsView projects={projects} onViewProject={handleViewProject} />;
      case 'profile':
          return <ProfileView user={user} onLogout={handleLogout} />;
      case 'dashboard':
      default:
        return <Dashboard 
                    repos={repos} 
                    projects={projects} 
                    onSetup={handleSetupProject}
                    onViewProject={handleViewProject}
                    isFetchingRepos={isFetchingRepos}
                    repoError={repoError}
                />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 flex">
      <Sidebar user={user} onLogout={handleLogout} setView={setView} currentView={view} />
      <main className="flex-1 p-6 md:p-10 overflow-y-auto">
        {renderView()}
      </main>
    </div>
  );
};

// --- VIEWS / COMPONENTS ---

const ProfileView: React.FC<{ user: User; onLogout: () => void }> = ({ user, onLogout }) => {
    const [vercelToken, setVercelToken] = useState('');
    const [firebaseToken, setFirebaseToken] = useState('');
    const [saveStatus, setSaveStatus] = useState<'idle' | 'success'>('idle');

    useEffect(() => {
        setVercelToken(localStorage.getItem('autoflow_vercel_token') || '');
        setFirebaseToken(localStorage.getItem('autoflow_firebase_token') || '');
    }, []);

    const handleSaveTokens = () => {
        localStorage.setItem('autoflow_vercel_token', vercelToken);
        localStorage.setItem('autoflow_firebase_token', firebaseToken);
        setSaveStatus('success');
        setTimeout(() => setSaveStatus('idle'), 2000);
    };

    return (
        <div>
            <h1 className="text-4xl font-bold text-white mb-8">Profile & Settings</h1>
            <div className="max-w-2xl space-y-8">
                <div className="bg-slate-800 border border-slate-700 p-6 rounded-lg flex items-center gap-6">
                    <img src={user.avatarUrl} alt={user.name} className="w-24 h-24 rounded-full border-4 border-slate-700"/>
                    <div>
                        <h2 className="text-3xl font-bold">{user.name}</h2>
                        <p className="text-slate-400">GitHub User</p>
                    </div>
                </div>

                <div className="bg-slate-800 border border-slate-700 p-6 rounded-lg">
                    <h3 className="text-xl font-semibold mb-2">Platform API Tokens</h3>
                    <p className="text-slate-400 mb-6">These tokens are required for manual deployments and are stored securely in your browser's local storage.</p>
                    
                    <div className="space-y-4">
                        <div>
                            <label htmlFor="vercelToken" className="block text-sm font-medium text-slate-300 mb-1">Vercel Token</label>
                            <input 
                                id="vercelToken"
                                type="password" 
                                value={vercelToken}
                                onChange={e => setVercelToken(e.target.value)}
                                placeholder="Enter your Vercel API token"
                                className="w-full bg-slate-900 text-white border border-slate-600 rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                        <div>
                            <label htmlFor="firebaseToken" className="block text-sm font-medium text-slate-300 mb-1">Firebase Token</label>
                            <input 
                                id="firebaseToken"
                                type="password" 
                                value={firebaseToken}
                                onChange={e => setFirebaseToken(e.target.value)}
                                placeholder="Enter your Firebase CI token"
                                className="w-full bg-slate-900 text-white border border-slate-600 rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                    </div>
                    <div className="mt-6 flex items-center gap-4">
                        <button onClick={handleSaveTokens} className="bg-blue-600 text-white font-semibold py-2 px-4 rounded-md hover:bg-blue-700 transition-colors">
                            Save Tokens
                        </button>
                        {saveStatus === 'success' && <p className="text-emerald-400 text-sm">Tokens saved successfully!</p>}
                    </div>
                </div>

                <div className="bg-slate-800 border border-slate-700 p-6 rounded-lg">
                    <h3 className="text-xl font-semibold mb-4">GitHub Access</h3>
                    <p className="text-slate-400 mb-4">Your GitHub Personal Access Token is used for fetching repositories and creating workflow files. To update it, you must log out and sign in again.</p>
                    <button onClick={onLogout} className="bg-yellow-400 text-slate-900 font-semibold py-2 px-4 rounded-md hover:bg-yellow-500 transition-colors whitespace-nowrap">
                        Sign In With New Token
                    </button>
                </div>

                <div className="bg-slate-800 border border-red-500/30 p-6 rounded-lg">
                    <h3 className="text-xl font-semibold text-red-500 mb-2">Danger Zone</h3>
                    <p className="text-slate-400 mb-4">Logging out will clear your current session and all tokens from this browser.</p>
                    <button onClick={onLogout} className="bg-red-500 text-white font-semibold py-2 px-4 rounded-md hover:bg-red-600 transition-colors">
                        Log Out
                    </button>
                </div>
            </div>
        </div>
    );
};


const WorkflowsView: React.FC<{ projects: Project[] }> = ({ projects }) => {
    const [viewingWorkflowFor, setViewingWorkflowFor] = useState<Project | null>(null);
    
    return (
        <div>
            <h1 className="text-4xl font-bold text-white mb-2">Workflows</h1>
            <p className="text-slate-400 mb-8">Review the GitHub Actions workflow files for your configured projects.</p>
            {projects.length === 0 ? (
                <div className="text-center py-10 px-6 bg-slate-800 border-2 border-dashed border-slate-700 rounded-lg">
                    <h3 className="text-xl font-semibold text-white">No Workflows Found</h3>
                    <p className="text-slate-400 mt-2">Configure a project from the Dashboard or "My Repos" to generate a workflow.</p>
                </div>
            ) : (
                <div className="bg-slate-800 border border-slate-700 rounded-lg">
                    <table className="w-full text-left">
                        <thead className="border-b border-slate-700">
                            <tr>
                                <th className="p-4">Project</th>
                                <th className="p-4">Tech Stack</th>
                                <th className="p-4">Deployment Target</th>
                                <th className="p-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {projects.map(p => (
                                <tr key={p.id} className="border-b border-slate-700 last:border-b-0">
                                    <td className="p-4 font-semibold">{p.owner}/{p.name}</td>
                                    <td className="p-4"><TechStackBadge stack={p.techStack} /></td>
                                    <td className="p-4"><DeploymentPlatformBadge platform={p.deploymentPlatform} /></td>
                                    <td className="p-4 text-right">
                                        <button onClick={() => setViewingWorkflowFor(p)} className="bg-blue-600 text-white font-semibold py-1 px-3 rounded-md hover:bg-blue-700 transition-colors">
                                            View Workflow
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
             {viewingWorkflowFor && (
                <YmlViewerModal project={viewingWorkflowFor} onClose={() => setViewingWorkflowFor(null)} />
            )}
        </div>
    );
};

const DeploymentsView: React.FC<{ projects: Project[], onManualDeploy: (project: Project) => void }> = ({ projects, onManualDeploy }) => {
    const [deployingId, setDeployingId] = useState<number | null>(null);

    const handleDeployClick = async (project: Project) => {
        setDeployingId(project.id);
        await onManualDeploy(project);
        setDeployingId(null);
    };

    return (
        <div>
            <h1 className="text-4xl font-bold text-white mb-2">Manual Deployments</h1>
            <p className="text-slate-400 mb-8">Trigger a new deployment for any of your configured projects.</p>
             {projects.length === 0 ? (
                <div className="text-center py-10 px-6 bg-slate-800 border-2 border-dashed border-slate-700 rounded-lg">
                    <h3 className="text-xl font-semibold text-white">No Projects to Deploy</h3>
                    <p className="text-slate-400 mt-2">You must configure a project before you can deploy it.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {projects.map(p => (
                        <div key={p.id} className="bg-slate-800 border border-slate-700 p-4 rounded-lg flex items-center gap-4">
                            <TechStackIcon stack={p.techStack} className="w-8 h-8"/>
                            <div className="flex-1">
                                <p className="font-semibold text-white">{p.owner}/{p.name}</p>
                                <p className="text-sm text-slate-400">Last deployed: {p.deployments[0]?.timestamp || 'Never'}</p>
                            </div>
                            <DeploymentPlatformIcon platform={p.deploymentPlatform} className="w-6 h-6"/>
                            <button 
                                onClick={() => handleDeployClick(p)} 
                                disabled={deployingId === p.id}
                                className="bg-emerald-500 text-white font-semibold py-2 px-4 rounded-md hover:bg-emerald-600 transition-colors w-32 text-center disabled:bg-emerald-800 disabled:cursor-wait"
                            >
                                {deployingId === p.id ? 'Triggering...' : 'Deploy Now'}
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};


const LogsView: React.FC<{
    projects: Project[];
    onViewProject: (project: Project) => void;
}> = ({ projects, onViewProject }) => {
    const [filter, setFilter] = useState<DeploymentStatus | 'All'>('All');

    const allDeployments = useMemo(() => projects
        .flatMap(p => p.deployments.map(d => ({ ...d, project: p })))
        .sort((a, b) => {
             // Handle potentially invalid date strings gracefully
            const dateA = new Date(a.timestamp);
            const dateB = new Date(b.timestamp);
            if (isNaN(dateA.getTime()) || isNaN(dateB.getTime())) return 0;
            return dateB.getTime() - dateA.getTime();
        }), [projects]);

    const filteredDeployments = useMemo(() => {
        if (filter === 'All') return allDeployments;
        return allDeployments.filter(d => d.status === filter);
    }, [allDeployments, filter]);

    const statusOptions: (DeploymentStatus | 'All')[] = ['All', DeploymentStatus.Success, DeploymentStatus.Failed, DeploymentStatus.InProgress];

    return (
        <div>
            <h1 className="text-4xl font-bold text-white mb-2">Deployment Logs</h1>
            <p className="text-slate-400 mb-8">A chronological history of all deployments across your projects.</p>
            
            <div className="mb-4 flex items-center gap-2">
                <span className="text-sm font-medium">Filter by status:</span>
                {statusOptions.map(status => (
                    <button key={status} onClick={() => setFilter(status)} className={`px-3 py-1 text-sm font-semibold rounded-full transition-colors ${filter === status ? 'bg-blue-600 text-white' : 'bg-slate-700 hover:bg-slate-600 text-slate-300'}`}>
                        {status}
                    </button>
                ))}
            </div>

            <div className="bg-slate-800 border border-slate-700 p-6 rounded-lg">
                <div className="space-y-3">
                    {filteredDeployments.length === 0 ? (
                         <div className="text-center py-10">
                            <h3 className="text-xl font-semibold text-white">No Deployments Found</h3>
                            <p className="text-slate-400 mt-2">{filter === 'All' ? 'Once you configure a project, its deployments will appear here.' : 'No deployments match the current filter.'}</p>
                        </div>
                    ) : (
                        filteredDeployments.map(dep => (
                            <div key={dep.id} className="bg-slate-900/50 p-4 rounded-lg flex items-center gap-4 border border-slate-700">
                                <StatusIcon status={dep.status} />
                                <div className="flex-1 overflow-hidden">
                                    <p className="font-semibold text-white truncate">{dep.commitMessage}</p>
                                    <p className="text-sm text-slate-400">
                                        <button onClick={() => onViewProject(dep.project)} className="font-semibold text-blue-400 hover:underline">{dep.project.owner}/{dep.project.name}</button>
                                        <span className="mx-2 text-slate-600">&middot;</span>
                                        <span className="font-mono text-blue-300">{dep.commitHash}</span> on <span className="font-semibold text-cyan-400">{dep.branch}</span>
                                    </p>
                                </div>
                                <div className="text-right text-sm text-slate-400">
                                    <p>{dep.timestamp}</p>
                                    <p>Duration: {dep.duration}</p>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};


const RepoSkeleton: React.FC = () => (
    <div className="bg-slate-800 border border-slate-700 p-4 rounded-lg flex items-center gap-4 animate-pulse">
        <div className="w-8 h-8 bg-slate-700 rounded-md"></div>
        <div className="flex-1 space-y-2">
            <div className="h-4 bg-slate-700 rounded w-3/4"></div>
            <div className="h-3 bg-slate-700 rounded w-1/2"></div>
        </div>
        <div className="h-6 bg-slate-700 rounded-full w-20"></div>
        <div className="h-10 bg-slate-700 rounded-md w-24"></div>
    </div>
);

const Dashboard: React.FC<{
    repos: Repository[];
    projects: Project[];
    onSetup: (repo: Repository) => void;
    onViewProject: (repo: Repository) => void;
    isFetchingRepos: boolean;
    repoError: string | null;
}> = ({ repos, projects, onSetup, onViewProject, isFetchingRepos, repoError }) => {
    const configuredRepoIds = new Set(projects.map(p => p.id));
    const unconfiguredRepos = repos.filter(r => !configuredRepoIds.has(r.id));
    
    return (
        <div>
            <h1 className="text-4xl font-bold text-white mb-2">Dashboard</h1>
            <p className="text-slate-400 mb-8">Welcome back! Here's an overview of your projects.</p>
            
            <section>
                <h2 className="text-2xl font-semibold text-white mb-4">Configured Projects</h2>
                {projects.length === 0 ? (
                    <div className="text-center py-10 px-6 bg-slate-800 border-2 border-dashed border-slate-700 rounded-lg">
                        <h3 className="text-xl font-semibold text-white">No Projects Yet</h3>
                        <p className="text-slate-400 mt-2">Get started by setting up a pipeline for one of your available repositories below.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {projects.map(proj => (
                            <div key={proj.id} className="bg-slate-800 border border-slate-700 p-5 rounded-lg flex flex-col hover:border-blue-500 transition-colors">
                                <div className="flex items-center gap-4 mb-3">
                                    <div className="p-2 bg-slate-700 rounded-md">
                                      <TechStackIcon stack={proj.techStack} className="w-6 h-6"/>
                                    </div>
                                    <h3 className="text-lg font-bold text-white flex-1">{proj.owner}/{proj.name}</h3>
                                </div>
                                <p className="text-slate-400 text-sm mb-4 flex-1">{proj.description}</p>
                                <div className="flex items-center justify-between text-xs text-slate-500 mb-4">
                                    <span>Last updated: {proj.lastUpdated}</span>
                                    <DeploymentPlatformIcon platform={proj.deploymentPlatform} className="w-5 h-5"/>
                                </div>
                                <button onClick={() => onViewProject(proj)} className="w-full bg-blue-600 text-white font-semibold py-2 rounded-md hover:bg-blue-700 transition-colors">
                                    View Project
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            <section className="mt-12">
                <h2 className="text-2xl font-semibold text-white mb-4">Available Repositories</h2>
                <div className="space-y-3">
                    {isFetchingRepos ? (
                        <>
                            <RepoSkeleton />
                            <RepoSkeleton />
                            <RepoSkeleton />
                        </>
                    ) : repoError ? (
                        <div className="text-center py-10 px-6 bg-red-500/20 border border-red-500/50 rounded-lg">
                             <h3 className="text-xl font-semibold text-white">Failed to load repositories</h3>
                             <p className="text-red-400 mt-2">{repoError}</p>
                        </div>
                    ) : unconfiguredRepos.length > 0 ? (
                        unconfiguredRepos.map(repo => (
                            <div key={repo.id} className="bg-slate-800 border border-slate-700 p-4 rounded-lg flex items-center gap-4 hover:border-slate-600 transition-colors">
                                <GithubIcon className="w-8 h-8 text-slate-500" />
                                <div className="flex-1">
                                    <p className="font-semibold text-white">{repo.owner}/{repo.name}</p>
                                    <p className="text-sm text-slate-400">{repo.description}</p>
                                 </div>
                                <span className="text-xs text-slate-400 bg-slate-700 px-2 py-1 rounded-full">{repo.language}</span>
                                <button onClick={() => onSetup(repo)} className="bg-emerald-500 text-white font-semibold py-2 px-4 rounded-md hover:bg-emerald-600 transition-colors flex items-center gap-2">
                                    <PlusIcon className="w-5 h-5" /> Setup
                                </button>
                            </div>
                        ))
                    ) : (
                         <div className="text-center py-10 px-6 bg-slate-800 border-2 border-dashed border-slate-700 rounded-lg">
                            <h3 className="text-xl font-semibold text-white">No Available Repositories</h3>
                            <p className="text-slate-400 mt-2">It looks like all your repositories have been configured, or you don't have any yet.</p>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
};

const MyReposView: React.FC<{
    repos: Repository[];
    projects: Project[];
    onSetup: (repo: Repository) => void;
    onViewProject: (repo: Repository) => void;
    isFetchingRepos: boolean;
    repoError: string | null;
}> = ({ repos, projects, onSetup, onViewProject, isFetchingRepos, repoError }) => {
    const [searchTerm, setSearchTerm] = useState('');

    const configuredRepoIds = new Set(projects.map(p => p.id));
    
    const filteredProjects = useMemo(() => 
        projects.filter(p => `${p.owner}/${p.name}`.toLowerCase().includes(searchTerm.toLowerCase())),
    [projects, searchTerm]);

    const filteredUnconfiguredRepos = useMemo(() => 
        repos.filter(r => !configuredRepoIds.has(r.id) && `${r.owner}/${r.name}`.toLowerCase().includes(searchTerm.toLowerCase())),
    [repos, configuredRepoIds, searchTerm]);

    const RepoRow: React.FC<{ repo: Repository | Project, isConfigured: boolean }> = ({ repo, isConfigured }) => (
        <div className="bg-slate-800 border border-slate-700 p-4 rounded-lg flex items-center gap-4 hover:border-slate-600 transition-colors">
            <GithubIcon className="w-8 h-8 text-slate-500 flex-shrink-0" />
            <div className="flex-1">
                <p className="font-semibold text-white">{repo.owner}/{repo.name}</p>
                <p className="text-sm text-slate-400">{repo.description}</p>
            </div>
            <span className="text-xs text-slate-400 bg-slate-700 px-2 py-1 rounded-full flex-shrink-0">{repo.language}</span>
            {isConfigured ? (
                <button onClick={() => onViewProject(repo)} className="bg-blue-600 text-white font-semibold py-2 px-4 rounded-md hover:bg-blue-700 transition-colors flex-shrink-0">
                    View Project
                </button>
            ) : (
                <button onClick={() => onSetup(repo)} className="bg-emerald-500 text-white font-semibold py-2 px-4 rounded-md hover:bg-emerald-600 transition-colors flex items-center gap-2 flex-shrink-0">
                    <PlusIcon className="w-5 h-5" /> Setup
                </button>
            )}
        </div>
    );

    return (
        <div>
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-4xl font-bold text-white mb-2">My Repositories</h1>
                    <p className="text-slate-400">Manage all your GitHub repositories from one place.</p>
                </div>
                 <input
                    type="text"
                    placeholder="Search repositories..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-lg py-2 px-4 w-full max-w-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
            </div>
            
            <section>
                <h2 className="text-2xl font-semibold text-white mb-4">Configured Projects ({filteredProjects.length})</h2>
                {filteredProjects.length > 0 ? (
                    <div className="space-y-3">
                        {filteredProjects.map(proj => <RepoRow key={proj.id} repo={proj} isConfigured={true} />)}
                    </div>
                ) : (
                    <p className="text-slate-500">{searchTerm ? 'No configured projects match your search.' : 'No projects have been configured yet.'}</p>
                )}
            </section>

            <section className="mt-12">
                <h2 className="text-2xl font-semibold text-white mb-4">Available to Configure ({filteredUnconfiguredRepos.length})</h2>
                <div className="space-y-3">
                    {isFetchingRepos ? (
                        [...Array(3)].map((_, i) => <RepoSkeleton key={i} />)
                    ) : repoError ? (
                        <div className="text-center py-10 px-6 bg-red-500/20 border border-red-500/50 rounded-lg">
                             <h3 className="text-xl font-semibold text-white">Failed to load repositories</h3>
                             <p className="text-red-400 mt-2">{repoError}</p>
                        </div>
                    ) : filteredUnconfiguredRepos.length > 0 ? (
                        filteredUnconfiguredRepos.map(repo => <RepoRow key={repo.id} repo={repo} isConfigured={false} />)
                    ) : (
                         <p className="text-slate-500">{searchTerm ? 'No available repositories match your search.' : 'All repositories have been configured.'}</p>
                    )}
                </div>
            </section>
        </div>
    );
};


const TechStackIcon: React.FC<{ stack: TechStack, className?: string }> = ({ stack, className }) => {
    switch(stack) {
        case TechStack.React: return <ReactIcon className={className} />;
        case TechStack.Node: return <NodeIcon className={className} />;
        case TechStack.Vue: return <VueIcon className={className} />;
        default: return <CodeBracketIcon className={className}/>;
    }
};

const TechStackBadge: React.FC<{ stack: TechStack }> = ({ stack }) => (
    <span className="flex items-center gap-2 text-sm">
        <TechStackIcon stack={stack} className="w-5 h-5" /> {stack}
    </span>
);

const DeploymentPlatformIcon: React.FC<{ platform: DeploymentPlatform, className?: string }> = ({ platform, className }) => {
    switch(platform) {
        case DeploymentPlatform.Vercel: return <VercelIcon className={className} />;
        case DeploymentPlatform.Firebase: return <FirebaseIcon className={className} />;
        default: return null;
    }
};

const DeploymentPlatformBadge: React.FC<{ platform: DeploymentPlatform }> = ({ platform }) => (
    <span className="flex items-center gap-2 text-sm">
        <DeploymentPlatformIcon platform={platform} className="w-5 h-5" /> {platform}
    </span>
);


const StatusIcon: React.FC<{ status: DeploymentStatus }> = ({ status }) => {
    switch (status) {
        case DeploymentStatus.Success:
            return <CheckCircleIcon className="w-6 h-6 text-emerald-500 flex-shrink-0" />;
        case DeploymentStatus.Failed:
            return <XCircleIcon className="w-6 h-6 text-red-500 flex-shrink-0" />;
        case DeploymentStatus.InProgress:
            return <ClockIcon className="w-6 h-6 text-yellow-400 animate-spin flex-shrink-0" />;
        case DeploymentStatus.Queued:
            return <ClockIcon className="w-6 h-6 text-slate-500 flex-shrink-0" />;
        default:
            return null;
    }
};


const generateWorkflowYml = (techStack: TechStack, platform: DeploymentPlatform, firebaseProjectId?: string): string => {
    const buildSteps = {
        [TechStack.React]: `
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: Install Dependencies
        run: npm ci
      - name: Build Project
        run: npm run build`,
        [TechStack.Vue]: `
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: Install Dependencies
        run: npm ci
      - name: Build Project
        run: npm run build`,
        [TechStack.Node]: `
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: Install Dependencies
        run: npm ci`,
        [TechStack.Static]: `      # No build steps needed for a static site`,
    };

    const deploySteps = {
        [DeploymentPlatform.Vercel]: `
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v25
        with:
          # Create these secrets in your repository's settings
          vercel-token: \${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: \${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: \${{ secrets.VERCEL_PROJECT_ID }}`,
        [DeploymentPlatform.Firebase]: `
      - name: Deploy to Firebase Hosting
        uses: FirebaseExtended/action-hosting-deploy@v0
        with:
          repoToken: \${{ secrets.GITHUB_TOKEN }}
          # Create this secret in your repository's settings
          firebaseServiceAccount: \${{ secrets.FIREBASE_SERVICE_ACCOUNT }}
          # This ID is now configured via the AutoFlow UI
          projectId: ${firebaseProjectId || 'YOUR_FIREBASE_PROJECT_ID'}
          channelId: live`,
    };

    return `name: AutoFlow Deployment for ${techStack}

on:
  push:
    branches:
      - main

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Repository
        uses: actions/checkout@v4
${buildSteps[techStack]}
${deploySteps[platform]}
`.trim();
};


const SetupPipeline: React.FC<{ repo: Repository, onConfigured: (project: Omit<Project, 'deployments'>) => void, token: string | null }> = ({ repo, onConfigured, token }) => {
    const [techStack, setTechStack] = useState<TechStack | null>(null);
    const [platform, setPlatform] = useState<DeploymentPlatform | null>(null);
    const [vercelProjectId, setVercelProjectId] = useState<string>('');
    const [firebaseProjectId, setFirebaseProjectId] = useState<string>('');
    const [generatedYml, setGeneratedYml] = useState<string>('');
    const [isCreating, setIsCreating] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (techStack && platform) {
            const yml = generateWorkflowYml(techStack, platform, firebaseProjectId);
            setGeneratedYml(yml);
        }
    }, [techStack, platform, firebaseProjectId]);

    const handleDeploy = async () => {
        if (!techStack || !platform || isCreating || !token) return;
        
        if (platform === DeploymentPlatform.Vercel && !vercelProjectId.trim()) {
            setError("Vercel Project ID is required for Vercel deployments.");
            return;
        }
        if (platform === DeploymentPlatform.Firebase && !firebaseProjectId.trim()) {
            setError("Firebase Project ID is required for Firebase deployments.");
            return;
        }

        setIsCreating(true);
        setError(null);
        try {
            const response = await fetch(`${BACKEND_URL}/api/workflows/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    repoOwner: repo.owner,
                    repoName: repo.name,
                    branch: 'main', // Assuming 'main' branch
                    stack: techStack,
                    platform: platform,
                    token: token,
                    firebaseProjectId: firebaseProjectId, // Send Firebase ID to backend
                }),
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message || `Failed to create workflow. Status: ${response.status}`);
            }

            onConfigured({
                ...repo,
                techStack,
                deploymentPlatform: platform,
                ...(platform === DeploymentPlatform.Vercel && { vercelProjectId }),
                ...(platform === DeploymentPlatform.Firebase && { firebaseProjectId }),
            });
        } catch (err) {
            console.error("Workflow creation failed:", err);
            let errorMessage = 'An unknown error occurred. Please check the console for more details.';
            if (err instanceof TypeError && err.message === 'Failed to fetch') {
                errorMessage = 'Could not connect to the backend server. Please make sure it is running on http://localhost:5000 and try again.';
            } else if (err.message) {
                errorMessage = err.message;
            }
            setError(errorMessage);
            setIsCreating(false);
        }
    };
    
    return (
        <div>
            <h1 className="text-4xl font-bold text-white mb-2">Setup Pipeline</h1>
            <p className="text-slate-400 mb-8">Configure CI/CD for <span className="font-semibold text-blue-400">{repo.owner}/{repo.name}</span></p>
            
            <div className="max-w-4xl mx-auto space-y-8">
                <div>
                    <h3 className="text-xl font-semibold mb-3">1. Select your Tech Stack</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {(Object.values(TechStack)).map(ts => (
                            <button key={ts} onClick={() => setTechStack(ts)} className={`p-6 rounded-lg border-2 flex flex-col items-center gap-3 transition-all ${techStack === ts ? 'bg-blue-600 border-blue-400' : 'bg-slate-800 border-slate-700 hover:border-blue-500'}`}>
                                <TechStackIcon stack={ts} className="w-12 h-12" />
                                <span className="font-semibold">{ts}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {techStack && (
                    <div>
                        <h3 className="text-xl font-semibold mb-3">2. Choose Deployment Platform</h3>
                        <div className="grid grid-cols-2 gap-4">
                            {(Object.values(DeploymentPlatform)).map(dp => (
                                <button key={dp} onClick={() => setPlatform(dp)} className={`p-6 rounded-lg border-2 flex flex-col items-center gap-3 transition-all ${platform === dp ? 'bg-blue-600 border-blue-400' : 'bg-slate-800 border-slate-700 hover:border-blue-500'}`}>
                                    <DeploymentPlatformIcon platform={dp} className="w-12 h-12" />
                                    <span className="font-semibold">{dp}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
                
                {platform === DeploymentPlatform.Vercel && (
                    <div className="animate-fade-in">
                        <h3 className="text-xl font-semibold mb-3">3. Vercel Configuration</h3>
                         <div>
                            <label htmlFor="vercelId" className="block text-sm font-medium text-slate-300 mb-1">Vercel Project ID</label>
                            <input 
                                id="vercelId"
                                type="text" 
                                value={vercelProjectId}
                                onChange={e => setVercelProjectId(e.target.value)}
                                placeholder="prj_..."
                                className="w-full bg-slate-900 text-white border border-slate-600 rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <p className="text-xs text-slate-500 mt-2">
                                Find this in your Vercel project settings under "General". It's required for manual deployments.
                            </p>
                        </div>
                    </div>
                )}

                {platform === DeploymentPlatform.Firebase && (
                    <div className="animate-fade-in">
                        <h3 className="text-xl font-semibold mb-3">3. Firebase Configuration</h3>
                         <div>
                            <label htmlFor="firebaseId" className="block text-sm font-medium text-slate-300 mb-1">Firebase Project ID</label>
                            <input 
                                id="firebaseId"
                                type="text" 
                                value={firebaseProjectId}
                                onChange={e => setFirebaseProjectId(e.target.value)}
                                placeholder="your-project-id"
                                className="w-full bg-slate-900 text-white border border-slate-600 rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <p className="text-xs text-slate-500 mt-2">
                                Find this in your Firebase project settings. It's required for the deployment workflow.
                            </p>
                        </div>
                    </div>
                )}

                {generatedYml && (
                    <div className="animate-fade-in">
                        <h3 className="text-xl font-semibold mb-3">4. Review and Deploy</h3>
                        <p className="text-sm text-slate-400 mb-3">
                            This workflow file will be added to your repository at <code className="bg-slate-700 text-blue-300 px-1 rounded-sm">.github/workflows/auto-deploy.yml</code>.
                        </p>
                        <div className="bg-slate-900 rounded-lg p-4 font-mono text-sm overflow-x-auto border border-slate-700">
                            <pre><code>{generatedYml}</code></pre>
                        </div>

                        {error && <p className="text-red-400 bg-red-500/10 border border-red-500/30 rounded-md p-3 mt-4 text-sm">{error}</p>}

                        <button 
                            onClick={handleDeploy} 
                            disabled={isCreating}
                            className="mt-6 w-full bg-emerald-500 text-white font-bold py-3 rounded-lg hover:bg-emerald-600 transition-colors text-lg disabled:bg-emerald-800 disabled:cursor-wait flex items-center justify-center gap-3"
                        >
                            {isCreating ? (
                                <>
                                    <ClockIcon className="w-6 h-6 animate-spin" />
                                    Creating Pipeline...
                                </>
                            ) : (
                                'Create Pipeline & Deploy'
                            )}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

const YmlViewerModal: React.FC<{ project: Project; onClose: () => void }> = ({ project, onClose }) => {
    const ymlContent = generateWorkflowYml(project.techStack, project.deploymentPlatform, project.firebaseProjectId);
    return (
         <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in"
            onClick={onClose}
            role="dialog" aria-modal="true" aria-labelledby="yml-viewer-title"
        >
            <div className="bg-slate-900 w-full max-w-3xl h-[85vh] rounded-lg border border-slate-700 flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <header className="flex items-center justify-between p-4 border-b border-slate-800 flex-shrink-0">
                    <h2 id="yml-viewer-title" className="text-lg font-semibold text-white flex items-center gap-2">
                        <CodeBracketIcon className="w-6 h-6"/>
                        Workflow: <span className="font-mono text-blue-400">auto-deploy.yml</span>
                    </h2>
                    <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors" aria-label="Close YML viewer">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </header>
                 <main className="flex-1 p-4 overflow-y-auto">
                    <pre className="text-sm font-mono whitespace-pre-wrap text-slate-300">
                        <code>{ymlContent}</code>
                    </pre>
                </main>
            </div>
        </div>
    );
};

const LogViewerModal: React.FC<{ deployment: Deployment, onClose: () => void }> = ({ deployment, onClose }) => {
    const logContainerRef = React.useRef<HTMLDivElement>(null);
    useEffect(() => {
        const handleEsc = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleEsc);
        return () => {
            window.removeEventListener('keydown', handleEsc);
        };
    }, [onClose]);

    // biome-ignore lint/correctness/useExhaustiveDependencies: We only want this to run when logs change.
    useEffect(() => {
        if (logContainerRef.current) {
            logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
        }
    }, [deployment.logs]);


    const formatLogs = (logs: string) => {
      return logs.split('\n').map((line, index) => {
        let color = 'text-slate-300';
        if (line.startsWith('[SUCCESS]')) color = 'text-emerald-400';
        else if (line.startsWith('[ERROR]')) color = 'text-red-400';
        else if (line.startsWith('[WARN]')) color = 'text-yellow-400';
        else if (line.startsWith('[INFO]')) color = 'text-cyan-400';
        else if (line.startsWith('[CMD]')) color = 'text-blue-400';
        
        return <p key={index} className={color} style={{ margin: 0, lineHeight: '1.5rem' }}>{line}</p>;
      });
    };

    return (
        <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="log-viewer-title"
        >
            <div
                className="bg-slate-900 w-full max-w-5xl h-[85vh] rounded-lg border border-slate-700 flex flex-col shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                <header className="flex items-center justify-between p-4 border-b border-slate-800 flex-shrink-0">
                    <h2 id="log-viewer-title" className="text-lg font-semibold text-white flex items-center gap-2">
                        <CommandLineIcon className="w-6 h-6"/>
                        Deployment Logs: <span className="font-mono text-blue-400">{deployment.commitHash}</span>
                    </h2>
                    <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors" aria-label="Close log viewer">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </header>
                <main ref={logContainerRef} className="flex-1 p-4 overflow-y-auto bg-slate-950/50 rounded-b-lg">
                    <pre className="text-sm font-mono whitespace-pre-wrap">
                        <code>{deployment.logs ? formatLogs(deployment.logs) : 'No logs available for this deployment.'}</code>
                    </pre>
                </main>
            </div>
        </div>
    );
};

const ProjectView: React.FC<{ project: Project }> = ({ project }) => {
    const [viewingLogsFor, setViewingLogsFor] = useState<Deployment | null>(null);
    
    return (
        <div>
            <div className="flex items-center gap-4 mb-2">
                <TechStackIcon stack={project.techStack} className="w-10 h-10" />
                <div>
                    <h1 className="text-4xl font-bold text-white">{project.owner}/{project.name}</h1>
                    <a href={`https://github.com/${project.owner}/${project.name}`} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">
                        https://github.com/{project.owner}/{project.name}
                    </a>
                </div>
            </div>
            <p className="text-slate-400 mb-8">{project.description}</p>
            
            <div className="bg-slate-800 border border-slate-700 p-6 rounded-lg">
                <h2 className="text-2xl font-semibold text-white mb-4">Deployment History</h2>
                <div className="space-y-3">
                    {project.deployments.map(dep => (
                        <div key={dep.id} className="bg-slate-900/50 p-4 rounded-lg flex items-center gap-4 border border-slate-700 hover:border-slate-600 transition-colors">
                            <StatusIcon status={dep.status} />
                            <div className="flex-1 overflow-hidden">
                                <p className="font-semibold text-white truncate">{dep.commitMessage}</p>

                                <p className="text-sm text-slate-400">
                                    <span className="font-mono text-blue-300">{dep.commitHash}</span> on <span className="font-semibold text-cyan-400">{dep.branch}</span>
                                </p>
                            </div>
                            <div className="text-right text-sm text-slate-400">
                                <p>{dep.timestamp}</p>
                                <p>Duration: {dep.duration}</p>
                            </div>
                            <button onClick={() => setViewingLogsFor(dep)} className="p-2 rounded-md hover:bg-slate-700 text-slate-400 hover:text-white transition-colors" aria-label={`View logs for commit ${dep.commitHash}`}>
                                <CommandLineIcon className="w-6 h-6"/>
                            </button>
                        </div>
                    ))}
                </div>
            </div>
            
            {viewingLogsFor && (
                <LogViewerModal deployment={viewingLogsFor} onClose={() => setViewingLogsFor(null)} />
            )}
        </div>
    );
};

export default App;