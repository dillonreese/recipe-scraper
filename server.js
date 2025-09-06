const express = require('express');
const path = require('path');
const fs = require('fs-extra');
const RecipeScraper = require('./scraper');

// Dynamic import for ES module (imported locally in the function that uses it)

let app;
let server;
let PORT = 3002;

// Store active scraping processes and their clients
const scrapingProcesses = new Map();
const clients = new Map();

// Function to broadcast messages to all connected clients
function broadcastToClients(message) {
    clients.forEach((client, clientId) => {
        try {
            client.write(`data: ${JSON.stringify(message)}\n\n`);
        } catch (error) {
            console.error('Error sending message to client:', clientId);
            clients.delete(clientId);
        }
    });
}

// Initialize the Express app
function initApp() {
    app = express();
    
    // Middleware
    app.use(express.json());
    app.use(express.static('public'));
    
    // Serve the main page
    app.get('/', (req, res) => {
        res.sendFile(path.join(__dirname, 'public', 'index.html'));
    });
    
    // Server-Sent Events endpoint for real-time updates
    app.get('/api/scrape/events', (req, res) => {
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*'
        });
    
        // Generate a unique client ID
        const clientId = Date.now().toString();
        clients.set(clientId, res);
    
        // Send initial connection message
        res.write(`data: ${JSON.stringify({ type: 'connected', message: 'Connected to server' })}\n\n`);
    
        // Remove client on disconnect
        req.on('close', () => {
            clients.delete(clientId);
        });
    });
    
    // API endpoint to get current configuration
    app.get('/api/config', async (req, res) => {
        try {
            const config = await fs.readJson(path.join(__dirname, 'config.json'));
            res.json(config);
        } catch (error) {
            res.status(500).json({ error: 'Failed to read configuration' });
        }
    });
    
    // API endpoint to update configuration
    app.post('/api/config', async (req, res) => {
        try {
            const newConfig = req.body;
            await fs.writeJson(path.join(__dirname, 'config.json'), newConfig, { spaces: 2 });
            res.json({ success: true, message: 'Configuration updated successfully' });
        } catch (error) {
            res.status(500).json({ error: 'Failed to update configuration' });
        }
    });
    
    // API endpoint to start scraping
    app.post('/api/scrape/start', async (req, res) => {
        try {
            // Check if permission was confirmed
            const { permissionConfirmed } = req.body;
            if (!permissionConfirmed) {
                return res.status(400).json({ error: 'Permission confirmation is required. Please confirm that you have the right to scrape the target website.' });
            }
            
            // Load current configuration
            const config = await fs.readJson(path.join(__dirname, 'config.json'));
            
            // Generate a unique process ID
            const processId = Date.now().toString();
            
            // Create scraper instance
            const scraper = new RecipeScraper(config);
            
            // Set up event listeners for progress updates
            scraper.on('start', (data) => {
                broadcastToClients({ type: 'start', data });
            });
            
            scraper.on('discovered', (data) => {
                broadcastToClients({ type: 'discovered', data });
            });
            
            scraper.on('progress', (data) => {
                broadcastToClients({ type: 'progress', data });
            });
            
            scraper.on('skip', (data) => {
                broadcastToClients({ type: 'skip', data });
            });
            
            scraper.on('save', (data) => {
                broadcastToClients({ type: 'save', data });
            });
            
            scraper.on('error', (data) => {
                broadcastToClients({ type: 'error', data });
            });
            
            scraper.on('complete', (data) => {
                broadcastToClients({ type: 'complete', data });
                scrapingProcesses.delete(processId);
            });
            
            // Store the process
            scrapingProcesses.set(processId, scraper);
            
            // Start scraping in background
            scraper.scrape().catch(error => {
                console.error('Scraping error:', error);
                broadcastToClients({ type: 'error', data: { message: 'Scraping error: ' + error.message } });
            });
            
            res.json({ success: true, message: 'Scraping started', processId });
        } catch (error) {
            console.error('Failed to start scraping:', error);
            res.status(500).json({ error: 'Failed to start scraping: ' + error.message });
        }
    });
    
    // API endpoint to open the output directory
    app.post('/api/open-output-directory', async (req, res) => {
        try {
            // Load current configuration
            const config = await fs.readJson(path.join(__dirname, 'config.json'));
            
            // Get the output directory path
            const outputDir = config.outputDir ? path.join(__dirname, config.outputDir) : path.join(__dirname, 'recipes');
            
            // Ensure the directory exists
            await fs.ensureDir(outputDir);
            
            // Import open module and open the directory in the file explorer
            const openModule = await import('open');
            await openModule.default(outputDir);
            
            res.json({ success: true, message: 'Output directory opened successfully' });
        } catch (error) {
            console.error('Failed to open output directory:', error);
            res.status(500).json({ error: 'Failed to open output directory: ' + error.message });
        }
    });
}

// Start the server
function startServer() {
    // Initialize the app if it hasn't been already
    if (!app) {
        initApp();
    }
    
    // Try to find an available port starting from PORT
    return new Promise((resolve, reject) => {
        function attempt(port) {
            server = app.listen(port, () => {
                console.log(`Recipe Scraper GUI running at http://localhost:${port}`);
                PORT = port;
                resolve(port);
            });
            
            server.on('error', (error) => {
                if (error.code === 'EADDRINUSE') {
                    console.log(`Port ${port} is in use, trying ${port + 1}`);
                    attempt(port + 1);
                } else {
                    reject(error);
                }
            });
        }
        
        attempt(PORT);
    });
}

// Stop the server
function stopServer() {
    if (server) {
        // Close all active scraping processes
        scrapingProcesses.forEach((scraper, processId) => {
            // Cancel the scraping process if possible
            console.log(`Stopping scraping process ${processId}`);
        });
        
        // Close all SSE connections
        clients.forEach((client, clientId) => {
            try {
                client.end();
            } catch (error) {
                console.error('Error closing client connection:', clientId);
            }
        });
        
        // Clear the maps
        scrapingProcesses.clear();
        clients.clear();
        
        // Close the server
        server.close(() => {
            console.log('Server closed');
        });
        
        // Reset server reference
        server = null;
    }
}

// For standalone use (when not in Electron)
if (require.main === module) {
    startServer().catch(console.error);
}

module.exports = {
    startServer,
    stopServer
};
