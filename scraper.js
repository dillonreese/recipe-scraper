const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs-extra');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');
const EventEmitter = require('events');

class RecipeScraper extends EventEmitter {
    constructor(config) {
        super();
        this.config = config;
        // Use config.outputDir as-is if it's already an absolute path
        // Otherwise, join it with __dirname for relative paths
        this.recipesDir = config.outputDir ? 
            (path.isAbsolute(config.outputDir) ? config.outputDir : path.join(__dirname, config.outputDir)) : 
            path.join(__dirname, 'recipes');
        this.metadataFile = path.join(this.recipesDir, 'downloaded_recipes.json');
        this.downloadedRecipes = new Map();
        this.visitedUrls = new Set();
        this.recipeUrls = new Set();
    }

    // Load metadata about previously downloaded recipes
    async loadMetadata() {
        try {
            if (await fs.pathExists(this.metadataFile)) {
                const data = await fs.readJson(this.metadataFile);
                this.downloadedRecipes = new Map(Object.entries(data));
                console.log(`Loaded metadata for ${this.downloadedRecipes.size} previously downloaded recipes`);
            }
        } catch (error) {
            console.warn('Could not load recipe metadata:', error.message);
        }
    }

    // Save metadata about downloaded recipes
    async saveMetadata() {
        try {
            const data = Object.fromEntries(this.downloadedRecipes);
            await fs.writeJson(this.metadataFile, data, { spaces: 2 });
        } catch (error) {
            console.warn('Could not save recipe metadata:', error.message);
        }
    }

    // Initialize the scraper
    async init() {
        // Create recipes directory if it doesn't exist
        await fs.ensureDir(this.recipesDir);
        console.log(`Recipes will be saved to: ${this.recipesDir}`);
        
        // Load metadata about previously downloaded recipes
        await this.loadMetadata();
    }

    // Generate a hash for recipe content to detect changes
    generateContentHash(content) {
        return crypto.createHash('md5').update(content || '').digest('hex');
    }

    // Check if a recipe has already been downloaded
    isRecipeDownloaded(recipe) {
        const existing = this.downloadedRecipes.get(recipe.url);
        if (!existing) return false;
        
        // Check if the content has changed
        const currentHash = this.generateContentHash(recipe.content);
        return existing.hash === currentHash;
    }

    // Record that a recipe has been downloaded
    recordDownloadedRecipe(recipe, filepath) {
        const hash = this.generateContentHash(recipe.content);
        this.downloadedRecipes.set(recipe.url, {
            title: recipe.title,
            url: recipe.url,
            filepath: filepath,
            hash: hash,
            downloadedAt: new Date().toISOString()
        });
    }

    // Fetch and parse a webpage
    async fetchPage(url) {
        try {
            console.log(`Fetching: ${url}`);
            const response = await axios.get(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
                }
            });
            return cheerio.load(response.data);
        } catch (error) {
            console.error(`Error fetching ${url}:`, error.message);
            return null;
        }
    }

    // Discover recipe URLs from the main site
    async discoverRecipeUrls(siteUrl) {
        console.log(`Discovering recipes on: ${siteUrl}`);
        const $ = await this.fetchPage(siteUrl);
        
        if (!$) return [];

        // Look for links to posts (common WordPress URL structure)
        const urlObj = new URL(siteUrl);
        const baseUrl = `${urlObj.protocol}//${urlObj.host}`;
        
        $('a').each((i, element) => {
            const href = $(element).attr('href');
            if (href) {
                try {
                    // Handle relative URLs
                    const fullUrl = new URL(href, baseUrl).href;
                    
                    // Check if this looks like a recipe post
                    // This is a simple heuristic - you may need to adjust based on your site structure
                    if (fullUrl.includes('/recipe/') || 
                        fullUrl.includes('/recipes/') ||
                        (fullUrl.startsWith(baseUrl) && fullUrl.split('/').length >= 5)) {
                        this.recipeUrls.add(fullUrl);
                    }
                } catch (e) {
                    // Invalid URL, skip
                }
            }
        });

        // Also check pagination links to find more recipes
        // Note: This is a simplified approach. In a real implementation, you might want to
        // handle pagination differently to avoid recursive calls in a loop
        $('.nav-links a, .pagination a, a[rel="next"], a[rel="prev"]').each((i, element) => {
            const href = $(element).attr('href');
            if (href) {
                try {
                    const fullUrl = new URL(href, baseUrl).href;
                    if (fullUrl.startsWith(baseUrl) && !this.visitedUrls.has(fullUrl)) {
                        this.visitedUrls.add(fullUrl);
                        // For now, we'll just add the pagination URLs to our list
                        // In a more sophisticated implementation, you might want to process them differently
                    }
                } catch (e) {
                    // Invalid URL, skip
                }
            }
        });

        console.log(`Found ${this.recipeUrls.size} potential recipe URLs`);
        return Array.from(this.recipeUrls);
    }

    // Extract recipe data from a post page
    async extractRecipeData(url) {
        const $ = await this.fetchPage(url);
        if (!$) return null;

        // This is a generic extraction - you'll likely need to customize based on your site structure
        const title = $('h1.entry-title, h1.title, h1.post-title').first().text().trim() || 
                     $('title').first().text().trim() || 
                     'Untitled Recipe';

        // Try to find recipe content
        let content = '';
        const contentSelectors = [
            '.entry-content',
            '.post-content',
            '.recipe-content',
            '.hrecipe',
            '.content'
        ];

        for (const selector of contentSelectors) {
            const element = $(selector).first();
            if (element.length) {
                content = element.html();
                break;
            }
        }

        // If we still don't have content, try getting all paragraphs
        if (!content) {
            content = $('p').map((i, el) => $(el).html()).get().join('\n\n');
        }

        // Extract images
        const images = [];
        $('img').each((i, element) => {
            const src = $(element).attr('src');
            const alt = $(element).attr('alt') || '';
            if (src) {
                images.push({ src, alt });
            }
        });

        return {
            title,
            content,
            images,
            url
        };
    }

    // Convert recipe data to markdown
    recipeToMarkdown(recipe) {
        let markdown = `# ${recipe.title}\n\n`;
        
        if (recipe.images && recipe.images.length > 0) {
            markdown += `![${recipe.images[0].alt}](${recipe.images[0].src})\n\n`;
        }
        
        // Convert HTML to markdown-like format
        let content = recipe.content || '';
        
        // Basic HTML to markdown conversion
        content = content.replace(/<h[2-6][^>]*>(.*?)<\/h[2-6]>/gi, '## $1\n\n');
        content = content.replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**');
        content = content.replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**');
        content = content.replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*');
        content = content.replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*');
        content = content.replace(/<ul[^>]*>(.*?)<\/ul>/gi, (match, p1) => {
            return p1.replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n');
        });
        content = content.replace(/<ol[^>]*>(.*?)<\/ol>/gi, (match, p1) => {
            return p1.replace(/<li[^>]*>(.*?)<\/li>/gi, (liMatch, liContent, offset) => {
                const index = (p1.substring(0, offset).match(/<li/gi) || []).length + 1;
                return `${index}. ${liContent}\n`;
            });
        });
        content = content.replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n');
        content = content.replace(/<br\s*\/?>/gi, '\n');
        content = content.replace(/<[^>]+>/g, ''); // Remove any remaining HTML tags
        
        markdown += content;
        
        markdown += `\n\n---\nSource: [${recipe.url}](${recipe.url})`;
        
        return markdown;
    }

    // Save recipe to markdown file
    async saveRecipe(recipe) {
        try {
            const markdown = this.recipeToMarkdown(recipe);
            // Create a filename from the title
            const filename = recipe.title
                .replace(/[^a-z0-9]/gi, '_')
                .toLowerCase()
                .substring(0, 50) + '.md';
            
            const filepath = path.join(this.recipesDir, filename);
            await fs.writeFile(filepath, markdown);
            console.log(`Saved recipe: ${filename}`);
            return filepath;
        } catch (error) {
            console.error(`Error saving recipe ${recipe.title}:`, error.message);
            return null;
        }
    }

    // Main scraping function
    async scrape() {
        await this.init();
        
        this.emit('start', { message: 'Starting recipe scraping...' });
        
        // Discover recipe URLs
        const recipeUrls = await this.discoverRecipeUrls(this.config.siteUrl);
        
        if (recipeUrls.length === 0) {
            this.emit('error', { message: 'No recipes found. You may need to adjust the URL discovery logic for your specific site.' });
            return;
        }
        
        // Limit the number of recipes to process based on config
        const maxRecipes = this.config.maxRecipes || recipeUrls.length;
        const recipesToProcess = recipeUrls.slice(0, maxRecipes);
        
        this.emit('discovered', { 
            count: recipesToProcess.length, 
            totalFound: recipeUrls.length,
            message: `Found ${recipeUrls.length} recipes. Will process ${recipesToProcess.length} recipes (limited by maxRecipes setting). Starting extraction...` 
        });
        
        // Extract and save each recipe
        let savedCount = 0;
        let skippedCount = 0;
        for (let i = 0; i < recipesToProcess.length; i++) {
            const url = recipesToProcess[i];
            try {
                this.emit('progress', { 
                    current: i + 1, 
                    total: recipesToProcess.length, 
                    url: url,
                    message: `Processing recipe ${i + 1} of ${recipesToProcess.length}`
                });
                
                const recipe = await this.extractRecipeData(url);
                if (recipe) {
                    // Check if recipe has already been downloaded
                    if (this.isRecipeDownloaded(recipe)) {
                        this.emit('skip', { 
                            title: recipe.title, 
                            url: url,
                            message: `Skipping duplicate recipe: ${recipe.title}`
                        });
                        skippedCount++;
                        continue;
                    }
                    
                    const filepath = await this.saveRecipe(recipe);
                    if (filepath) {
                        // Record that this recipe has been downloaded
                        this.recordDownloadedRecipe(recipe, filepath);
                        this.emit('save', { 
                            title: recipe.title, 
                            filepath: filepath,
                            message: `Saved recipe: ${recipe.title}`
                        });
                        savedCount++;
                        
                        // Check if we've reached the maximum number of recipes to save
                        if (this.config.maxRecipes && (savedCount + skippedCount) >= this.config.maxRecipes) {
                            this.emit('info', { 
                                message: `Reached maximum recipes limit (${this.config.maxRecipes}). Stopping scraping.` 
                            });
                            break;
                        }
                    }
                }
            } catch (error) {
                this.emit('error', { 
                    url: url,
                    error: error.message,
                    message: `Error processing recipe at ${url}: ${error.message}`
                });
            }
        }
        
        // Save metadata about downloaded recipes
        await this.saveMetadata();
        
        this.emit('complete', { 
            saved: savedCount, 
            skipped: skippedCount, 
            total: recipesToProcess.length,
            message: `Scraping complete! Saved ${savedCount} recipes, skipped ${skippedCount} duplicates to ${this.recipesDir}`
        });
    }
}

// Load configuration
const config = require('./config.json');

// Run the scraper
async function run() {
    const scraper = new RecipeScraper(config);
    await scraper.scrape();
}

if (require.main === module) {
    run().catch(console.error);
}

module.exports = RecipeScraper;
