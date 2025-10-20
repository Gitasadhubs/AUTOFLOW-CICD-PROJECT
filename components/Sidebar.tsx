import React, { useState, createContext, useContext, ReactNode } from 'react';
import { User } from '../types';
import {
    ChevronLeftIcon,
    LayoutDashboardIcon,
    GithubIcon,
    CogIcon,
    RocketIcon,
    CommandLineIcon,
    UserCircleIcon
} from './icons';

type View = 'dashboard' | 'my-repos' | 'workflows' | 'deployments' | 'logs' | 'profile' | 'setup' | 'project';

// biome-ignore lint/suspicious/noExplicitAny: <explanation>
const SidebarContext = createContext<{ expanded: boolean }>({ expanded: true });

type SidebarItemProps = {
    icon: ReactNode;
    text: string;
    active?: boolean;
    onClick?: () => void;
}

const SidebarItem: React.FC<SidebarItemProps> = ({ icon, text, active, onClick }) => {
  const { expanded } = useContext(SidebarContext);

  return (
    <li
      onClick={onClick}
      className={`
        relative flex items-center py-2.5 px-3 my-1
        font-medium rounded-md cursor-pointer
        transition-colors group
        ${active ? "bg-gradient-to-tr from-blue-600 to-blue-500 text-white" : "hover:bg-slate-700 text-slate-300"}
    `}
    >
      {icon}
      <span className={`overflow-hidden transition-all ${expanded ? "w-40 ml-3" : "w-0"}`}>
        {text}
      </span>
      
      {!expanded && (
        <div className={`
          absolute left-full rounded-md px-2 py-1 ml-6 z-10
          bg-blue-800 text-white text-sm
          invisible opacity-20 -translate-x-3 transition-all
          group-hover:visible group-hover:opacity-100 group-hover:translate-x-0
      `}>
          {text}
        </div>
      )}
    </li>
  );
}

export const Sidebar: React.FC<{
    user: User, 
    onLogout: () => void, 
    setView: (view: View) => void,
    currentView: View
}> = ({ user, onLogout, setView, currentView }) => {
    const [expanded, setExpanded] = useState(true);

    return (
        <aside className={`h-screen sticky top-0 ${expanded ? "w-64" : "w-20"} bg-slate-800 border-r border-slate-700 flex flex-col transition-all duration-300 ease-in-out`}>
            <div className="p-4 pb-2 flex justify-between items-center">
                <div className={`flex items-center gap-2 overflow-hidden transition-all ${expanded ? "w-40" : "w-0"}`}>
                   <span className="text-2xl font-black text-white">⚡</span>
                   <span className="font-bold text-xl text-white whitespace-nowrap">AutoFlow</span>
                </div>
                <button onClick={() => setExpanded(curr => !curr)} className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600">
                    <ChevronLeftIcon className={`transition-transform duration-300 ${!expanded && "rotate-180"}`} />
                </button>
            </div>

            <SidebarContext.Provider value={{ expanded }}>
                <ul className="flex-1 px-3 mt-4">
                    <SidebarItem icon={<LayoutDashboardIcon className="w-6 h-6"/>} text="Dashboard" active={currentView === 'dashboard'} onClick={() => setView('dashboard')} />
                    <SidebarItem icon={<GithubIcon className="w-6 h-6"/>} text="My Repos" active={currentView === 'my-repos'} onClick={() => setView('my-repos')} />
                    <SidebarItem icon={<CogIcon className="w-6 h-6"/>} text="Workflows" active={currentView === 'workflows'} onClick={() => setView('workflows')} />
                    <SidebarItem icon={<RocketIcon className="w-6 h-6"/>} text="Deployments" active={currentView === 'deployments'} onClick={() => setView('deployments')}/>
                    <SidebarItem icon={<CommandLineIcon className="w-6 h-6"/>} text="Logs" active={currentView === 'logs'} onClick={() => setView('logs')} />
                    <SidebarItem icon={<UserCircleIcon className="w-6 h-6"/>} text="Profile" active={currentView === 'profile'} onClick={() => setView('profile')}/>
                </ul>
            </SidebarContext.Provider>
            
            <div className="border-t border-slate-700 p-3">
                 <div className="flex items-center gap-3 p-2 rounded-lg bg-slate-700/50">
                    <img src={user.avatarUrl} alt={user.name} className="w-10 h-10 rounded-full" />
                    <div className={`flex-1 overflow-hidden transition-all ${expanded ? "" : "w-0"}`}>
                        <p className="font-semibold text-white whitespace-nowrap">{user.name}</p>
                        <button onClick={onLogout} className="text-xs text-red-500 hover:underline">Log Out</button>
                    </div>
                </div>
            </div>
        </aside>
    );
};