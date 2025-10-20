const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');

// Load environment variables
dotenv.config();

// Import routes
const workflowRoutes = require('./routes/workflows');
const deployRoutes = require('./routes/deploy');

const app = express();

// Middleware
app.use(cors()); // Enable Cross-Origin Resource Sharing
app.use(express.json()); // To parse JSON bodies

// Mount routes
app.use('/api/workflows', workflowRoutes);
app.use('/api/deploy', deployRoutes);

// Simple root route for health check
app.get('/', (req, res) => {
    res.json({ message: 'AutoFlow Backend is running!' });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server is listening on port ${PORT}`);
});
