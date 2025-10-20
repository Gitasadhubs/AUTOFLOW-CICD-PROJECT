const axios = require('axios');

const VERCEL_API_URL = 'https://api.vercel.com';

const vercelApi = (token) => axios.create({
    baseURL: VERCEL_API_URL,
    headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
    },
});

/**
 * Triggers a new deployment on Vercel for a specific project.
 * @param {string} token - The Vercel API token.
 * @param {string} projectName - The name of the Vercel project (for metadata).
 * @param {string} gitRepoPath - The Git repository path (e.g., "user/repo-name").
 * @param {string} projectId - The unique ID of the Vercel project.
 * @returns {Promise<object>} The deployment details from Vercel.
 */
const triggerVercelDeployment = async (token, projectName, gitRepoPath, projectId) => {
    const { data } = await vercelApi(token).post('/v13/deployments', {
        name: projectName,
        projectId: projectId, // Use the specific project ID for reliability
        gitSource: {
            type: 'github',
            repo: gitRepoPath,
            ref: 'main' // Explicitly target the main branch
        },
        target: 'production' // Trigger a production deployment
    });
    return data;
};

module.exports = { triggerVercelDeployment };