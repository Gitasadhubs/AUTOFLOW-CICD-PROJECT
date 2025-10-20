const express = require('express');
const { triggerVercelDeployment } = require('../services/vercelService');
const { triggerFirebaseDeployment } = require('../services/firebaseService');

const router = express.Router();

/**
 * @route   POST /api/deploy/vercel
 * @desc    Triggers a new deployment on Vercel
 * @access  Public (token-based)
 */
router.post('/vercel', async (req, res) => {
    const { repo, projectName, platformToken, vercelProjectId } = req.body; 
    
    if (!repo || !projectName || !platformToken || !vercelProjectId) {
        return res.status(400).json({ message: 'Missing required fields for Vercel deployment.' });
    }

    try {
        const gitRepoPath = repo.replace('https://github.com/', ''); // "user/autoflow-demo"
        const result = await triggerVercelDeployment(platformToken, projectName, gitRepoPath, vercelProjectId);
        res.status(200).json({ status: 'success', url: `https://vercel.com/${result.id}` }); // Return the deployment inspector URL

    } catch (error) {
        const errorMessage = error.response?.data?.error?.message || 'Failed to trigger Vercel deployment.';
        console.error('Vercel Deployment Error:', errorMessage);
        res.status(500).json({ status: 'failed', error: errorMessage });
    }
});

/**
 * @route   POST /api/deploy/firebase
 * @desc    Triggers a new deployment on Firebase Hosting
 * @access  Public (token-based)
 */
router.post('/firebase', async (req, res) => {
     const { projectName, platformToken } = req.body;

    if (!projectName || !platformToken) {
        return res.status(400).json({ message: 'Missing required fields for Firebase deployment.' });
    }

    try {
        const result = await triggerFirebaseDeployment(platformToken, projectName);
        res.status(200).json({ status: 'success', url: result.siteUrl });
    } catch (error) {
        const errorMessage = error.message || 'Failed to trigger Firebase deployment.';
        console.error('Firebase Deployment Error:', errorMessage);
        res.status(500).json({ status: 'failed', error: errorMessage });
    }
});


module.exports = router;