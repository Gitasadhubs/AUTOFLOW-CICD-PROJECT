const axios = require('axios');

const GITHUB_API_URL = 'https://api.github.com';

const githubApi = (token) => axios.create({
    baseURL: GITHUB_API_URL,
    headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github.v3+json',
    },
});

/**
 * Checks if a file exists in a repository.
 * @returns {Promise<string|null>} The SHA of the file if it exists, otherwise null.
 */
const getFileSha = async ({ owner, repo, path, token }) => {
    try {
        const response = await githubApi(token).get(`/repos/${owner}/${repo}/contents/${path}`);
        
        // Explicitly check for a successful response and the expected data structure.
        // This prevents errors if the API returns a directory listing (an array) or other
        // unexpected successful responses that don't represent a single file.
        if (response && response.data && typeof response.data.sha === 'string') {
            return response.data.sha;
        }
        
        // If the structure is not what we expect for a file, treat it as if the file doesn't exist.
        return null;
    } catch (error) {
        if (error.response && error.response.status === 404) {
            return null; // File does not exist
        }
        throw error; // Re-throw other errors to be handled by the router's catch block
    }
};

/**
 * Creates or updates a file in a GitHub repository.
 * If the file exists, it will throw a conflict error.
 */
const createWorkflowFile = async ({ owner, repo, path, token, content, message, branch }) => {
    const fileExists = await getFileSha({ owner, repo, path, token });

    if (fileExists) {
        const error = new Error('File already exists');
        error.response = { status: 409 };
        throw error;
    }
    
    const encodedContent = Buffer.from(content).toString('base64');

    const response = await githubApi(token).put(`/repos/${owner}/${repo}/contents/${path}`, {
        message,
        content: encodedContent,
        branch,
    });

    // Guard against unexpected API responses to prevent server crashes.
    if (!response || !response.data) {
      console.error('GitHub API returned an invalid response for file creation:', response);
      throw new Error('Invalid response from GitHub API during file creation.');
    }

    return response.data;
};

module.exports = { createWorkflowFile };