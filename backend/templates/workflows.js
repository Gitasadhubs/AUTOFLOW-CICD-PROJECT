const generateWorkflowYaml = (stack, branch, platform, firebaseProjectId = 'YOUR_FIREBASE_PROJECT_ID') => {
    const buildSteps = {
        'React': `
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: Install Dependencies
        run: npm ci
      - name: Build Project
        run: npm run build`,
        'Vue': `
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: Install Dependencies
        run: npm ci
      - name: Build Project
        run: npm run build`,
        'Node.js': `
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: Install Dependencies
        run: npm ci`,
        'Static HTML': `      # No build steps needed for a static site`,
    };

    const deploySteps = {
        'Vercel': `
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v25
        with:
          # Create these secrets in your repository's settings
          vercel-token: \${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: \${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: \${{ secrets.VERCEL_PROJECT_ID }}`,
        'Firebase': `
      - name: Deploy to Firebase Hosting
        uses: FirebaseExtended/action-hosting-deploy@v0
        with:
          repoToken: \${{ secrets.GITHUB_TOKEN }}
          # Create this secret in your repository's settings
          firebaseServiceAccount: \${{ secrets.FIREBASE_SERVICE_ACCOUNT }}
          # This ID is now configured via the AutoFlow UI
          projectId: ${firebaseProjectId}
          channelId: live`,
    };

    const buildStepContent = buildSteps[stack] || `# Build steps for ${stack} not configured.`;
    const deployStepContent = deploySteps[platform] || `# Deployment steps for ${platform} not configured.`;

    return \`name: AutoFlow Deployment for \${stack}

on:
  push:
    branches:
      - \${branch}

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Repository
        uses: actions/checkout@v4
\${buildStepContent}
\${deployStepContent}
\`.trim();
};

module.exports = { generateWorkflowYaml };