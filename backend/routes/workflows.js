const express = require('express');
const { createWorkflowFile } = require('../services/githubService');
const { generateWorkflowYaml } = require('../templates/workflows');

const router = express.Router();

/**
 * @route   POST /api/workflows/generate
 * @desc    Generates and commits a GitHub Actions workflow file to a repo
 * @access  Public (token-based)
 */
router.post('/generate', async (req, res) => {
    const { repoOwner, repoName, branch, stack, token, platform, firebaseProjectId } = req.body;

    if (!repoOwner || !repoName || !branch || !stack || !token || !platform) {
        return res.status(400).json({ message: 'Missing required fields.' });
    }

    try {
        const yamlContent = generateWorkflowYaml(stack, branch, platform, firebaseProjectId);
        const filePath = '.github/workflows/auto-deploy.yml';
        const commitMessage = 'AutoFlow: Added CI/CD Workflow';

        const result = await createWorkflowFile({
            owner: repoOwner,
            repo: repoName,
            path: filePath,
            token,
            content: yamlContent,
            message: commitMessage,
            branch
        });

        if (result?.content?.path) {
            res.status(201).json({ message: 'Workflow created successfully', file: result.content.path });
        } else {
            console.error("Unexpected response structure from GitHub API:", result);
            res.status(500).json({ message: 'Received an unexpected response from GitHub after creating the file.' });
        }

    } catch (error) {
        if (error.response) {
            const data = error.response.data;
            // Sanitize the status code to ensure it's a valid number.
            // A non-numeric status (e.g., from a proxy error) can crash the Express server.
            let status = parseInt(error.response.status, 10);
            if (isNaN(status) || status < 100 || status > 599) {
                status = 500;
            }

            if (status === 401) {
                return res.status(401).json({ message: 'Authentication failed. Please check your GitHub token.' });
            }
            if (status === 404) {
                return res.status(404).json({ message: 'Repository not found. Please ensure the repository exists and your token has access.' });
            }
            if (status === 409) { // Conflict error from our service for existing file
                return res.status(409).json({ message: 'A workflow file already exists at .github/workflows/auto-deploy.yml.' });
            }
            if (status === 422) { // Unprocessable Entity, common for branch issues
                 const detailedMessage = data?.message || 'The request could not be processed.';
                 return res.status(422).json({ message: `GitHub API Error: ${detailedMessage}. This can happen if the 'main' branch does not exist yet.` });
            }
            
            const errorMessage = data?.message || 'An unexpected error occurred with the GitHub API.';
            return res.status(status).json({ message: errorMessage });
        }
        
        console.error('Workflow generation error:', error.message, error.stack);
        res.status(500).json({ message: 'Internal Server Error. The server encountered an unhandled exception. Please check the server logs.' });
    }
});

module.exports = router;