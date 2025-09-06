// DOM Elements
const configForm = document.getElementById('config-form');
const siteUrlInput = document.getElementById('siteUrl');
const maxRecipesInput = document.getElementById('maxRecipes');
const delayInput = document.getElementById('delayBetweenRequests');
const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');
const statusMessages = document.getElementById('status-messages');
const resultsDiv = document.getElementById('results');
const outputDirSpan = document.getElementById('output-dir');
const openDirBtn = document.getElementById('open-dir-btn');

// Modal Elements
const consentModal = document.getElementById('consent-modal');
const consentCheckbox = document.getElementById('consent-checkbox');
const acceptConsentBtn = document.getElementById('accept-consent');
const declineConsentBtn = document.getElementById('decline-consent');

// State
let isScraping = false;

// Show consent modal on page load
document.addEventListener('DOMContentLoaded', function() {
    // Show the consent modal
    consentModal.style.display = 'flex';
    
    // Reset consent checkbox state on page load
    consentCheckbox.checked = false;
    acceptConsentBtn.disabled = true;
    
    // Load configuration
    loadConfig();
    
    // Initialize start button state
    updateStartButtonState();
    
    // Listen for scraping events from Electron
    if (window.electronAPI) {
        window.electronAPI.onScrapingEvent((event, data) => {
            handleServerEvent(data);
        });
    }
});

// Handle consent checkbox
consentCheckbox.addEventListener('change', function() {
    acceptConsentBtn.disabled = !this.checked;
    updateStartButtonState();
});

// Handle accept consent button
acceptConsentBtn.addEventListener('click', function() {
    if (consentCheckbox.checked) {
        // Hide the modal
        consentModal.style.display = 'none';
    }
});

// Handle decline consent button
declineConsentBtn.addEventListener('click', function() {
    // Show a message that the user cannot use the application
    document.body.innerHTML = `
        <div style="display: flex; justify-content: center; align-items: center; height: 100vh; background-color: #1a1a1a; color: #e0e0e0; font-family: Arial, sans-serif;">
            <div style="text-align: center; padding: 20px; border: 2px solid #cc7777; border-radius: 4px; background-color: #3a2a2a;">
                <h2>⚠️ Access Denied</h2>
                <p>You must accept the legal and ethical terms to use this application.</p>
                <p>Please refresh the page to try again.</p>
            </div>
        </div>
    `;
});

// Load configuration from Electron
async function loadConfig() {
    try {
        if (window.electronAPI) {
            const config = await window.electronAPI.getConfig();
            
            siteUrlInput.value = config.siteUrl || '';
            maxRecipesInput.value = config.maxRecipes || 100;
            delayInput.value = config.delayBetweenRequests || 1000;
            
            // Update output directory display
            outputDirSpan.textContent = config.outputDir || './recipes';
        }
    } catch (error) {
        addStatusMessage('Failed to load configuration', 'error');
    }
}

// Save configuration
configForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const config = {
        siteUrl: siteUrlInput.value,
        maxRecipes: parseInt(maxRecipesInput.value),
        delayBetweenRequests: parseInt(delayInput.value),
        outputDir: './recipes'
    };
    
    try {
        if (window.electronAPI) {
            const result = await window.electronAPI.updateConfig(config);
            
            if (result.success) {
                addStatusMessage('Configuration saved successfully', 'success');
            } else {
                addStatusMessage('Failed to save configuration: ' + result.error, 'error');
            }
        }
    } catch (error) {
        addStatusMessage('Failed to save configuration: ' + error.message, 'error');
    }
});

// Stop scraping
stopBtn.addEventListener('click', stopScraping);

function stopScraping() {
    if (!isScraping) return;
    
    addStatusMessage('Scraping stopped by user', 'info');
    resetScrapingState();
}

// Reset scraping state
function resetScrapingState() {
    isScraping = false;
    startBtn.disabled = false;
    stopBtn.disabled = true;
    updateProgress(0, 'Ready to start');
}

// Handle server events
function handleServerEvent(event) {
    switch (event.type) {
        case 'connected':
            addStatusMessage(event.message, 'info');
            break;
        case 'start':
            addStatusMessage(event.data.message, 'info');
            break;
        case 'discovered':
            addStatusMessage(event.data.message, 'info');
            break;
        case 'progress':
            const percentage = Math.round((event.data.current / event.data.total) * 100);
            updateProgress(percentage, `Processing ${event.data.current} of ${event.data.total}: ${event.data.message}`);
            break;
        case 'skip':
            addStatusMessage(event.data.message, 'info');
            break;
        case 'save':
            addStatusMessage(event.data.message, 'success');
            break;
        case 'error':
            addStatusMessage(event.data.message, 'error');
            break;
        case 'complete':
            addStatusMessage(event.data.message, 'success');
            updateResults(event.data);
            resetScrapingState();
            break;
    }
}

// Update progress bar and text
function updateProgress(percentage, text) {
    progressFill.style.width = percentage + '%';
    progressText.textContent = text;
}

// Add status message
function addStatusMessage(message, type) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `status-message ${type}`;
    messageDiv.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    
    statusMessages.appendChild(messageDiv);
    statusMessages.scrollTop = statusMessages.scrollHeight;
}

// Update results display
function updateResults(data) {
    resultsDiv.innerHTML = `
        <p><strong>Scraping Results:</strong></p>
        <p>Saved Recipes: ${data.saved || 0}</p>
        <p>Skipped Duplicates: ${data.skipped || 0}</p>
        <p>Total Processed: ${data.total || 0}</p>
    `;
}

// Enable/disable start button based on URL input and consent checkbox
function updateStartButtonState() {
    // Enable start button only if:
    // 1. A valid URL is entered
    // 2. The consent checkbox is checked
    // 3. Scraping is not currently in progress
    const isUrlValid = siteUrlInput.value && siteUrlInput.validity.valid;
    const isConsentGiven = consentCheckbox.checked;
    
    startBtn.disabled = !(isUrlValid && isConsentGiven && !isScraping);
}

// Add event listeners to update start button state
siteUrlInput.addEventListener('input', () => {
    if (siteUrlInput.value && !siteUrlInput.value.startsWith('http://') && !siteUrlInput.value.startsWith('https://')) {
        siteUrlInput.value = 'https://' + siteUrlInput.value;
    }
    updateStartButtonState();
});

// Start scraping
startBtn.addEventListener('click', startScraping);

// Add validation to startScraping function
async function startScraping() {
    if (isScraping) return;
    
    // Check if permission is confirmed
    if (!consentCheckbox.checked) {
        addStatusMessage('Please confirm that you have permission to scrape the target website', 'error');
        return;
    }
    
    isScraping = true;
    startBtn.disabled = true;
    stopBtn.disabled = false;
    
    addStatusMessage('Starting scraping process...', 'info');
    updateProgress(0, 'Initializing...');
    
    try {
        if (window.electronAPI) {
            const result = await window.electronAPI.startScraping(true);
            
            if (result.success) {
                addStatusMessage('Scraping started successfully', 'success');
            } else {
                addStatusMessage('Failed to start scraping: ' + result.error, 'error');
                resetScrapingState();
            }
        }
    } catch (error) {
        addStatusMessage('Failed to start scraping: ' + error.message, 'error');
        resetScrapingState();
    }
}

// Open output directory
openDirBtn.addEventListener('click', openOutputDirectory);

async function openOutputDirectory() {
    try {
        if (window.electronAPI) {
            const result = await window.electronAPI.openOutputDirectory();
            
            if (result.success) {
                addStatusMessage('Output directory opened successfully', 'success');
            } else {
                addStatusMessage('Failed to open output directory: ' + result.error, 'error');
            }
        }
    } catch (error) {
        addStatusMessage('Failed to open output directory: ' + error.message, 'error');
    }
}
