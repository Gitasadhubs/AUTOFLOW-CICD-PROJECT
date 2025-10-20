
export interface User {
  name: string;
  avatarUrl: string;
}

export interface Repository {
  id: number;
  name: string;
  owner: string;
  description: string;
  language: string;
  lastUpdated: string;
  isConfigured: boolean;
}

export enum DeploymentStatus {
  Success = 'Success',
  Failed = 'Failed',
  InProgress = 'In Progress',
  Queued = 'Queued',
}

export interface Deployment {
  id: string;
  status: DeploymentStatus;
  commitHash: string;
  commitMessage: string;
  branch: string;
  timestamp: string;
  duration: string;
  logs?: string;
  startTime?: number;
}

export enum TechStack {
    React = 'React',
    Vue = 'Vue',
    Node = 'Node.js',
    Static = 'Static HTML'
}

export enum DeploymentPlatform {
    Vercel = 'Vercel',
    Firebase = 'Firebase'
}

export interface Project extends Repository {
    techStack: TechStack;
    deploymentPlatform: DeploymentPlatform;
    deployments: Deployment[];
    vercelProjectId?: string;
    firebaseProjectId?: string;
}