// Test script to verify the scraper works correctly
const RecipeScraper = require('./scraper');
const fs = require('fs-extra');
const path = require('path');

// Test configuration
const testConfig = {
    siteUrl: 'https://example.com', // This is just a placeholder for testing
    outputDir: './test-recipes'
};

async function runTest() {
    console.log('Running scraper test...');
    
    // Create a mock scraper instance with test config
    const scraper = new RecipeScraper(testConfig);
    
    // Initialize the scraper (creates directory)
    await scraper.init();
    
    // Test recipe data
    const testRecipe = {
        title: 'Test Recipe',
        content: '<h2>Ingredients</h2><ul><li>1 cup flour</li><li>2 eggs</li></ul><h2>Instructions</h2><ol><li>Mix ingredients</li><li>Bake at 350°F</li></ol>',
        images: [
            { src: 'https://example.com/image.jpg', alt: 'Test recipe image' }
        ],
        url: 'https://example.com/recipe/test-recipe'
    };
    
    // Test converting recipe to markdown
    const markdown = scraper.recipeToMarkdown(testRecipe);
    console.log('Generated markdown:');
    console.log(markdown);
    
    // Test saving recipe
    const filepath = await scraper.saveRecipe(testRecipe);
    console.log(`Recipe saved to: ${filepath}`);
    
    // Test duplicate detection
    console.log('Testing duplicate detection...');
    const isDuplicate = scraper.isRecipeDownloaded(testRecipe);
    console.log(`Is recipe duplicate: ${isDuplicate}`);
    
    // Record the recipe as downloaded
    scraper.recordDownloadedRecipe(testRecipe, filepath);
    
    // Check again if it's a duplicate
    const isDuplicateAfterRecord = scraper.isRecipeDownloaded(testRecipe);
    console.log(`Is recipe duplicate after recording: ${isDuplicateAfterRecord}`);
    
    // Test with modified content
    const modifiedRecipe = {
        ...testRecipe,
        content: '<h2>Ingredients</h2><ul><li>1 cup flour</li><li>2 eggs</li><li>1 tsp sugar</li></ul><h2>Instructions</h2><ol><li>Mix ingredients</li><li>Bake at 350°F</li></ol>'
    };
    
    const isModifiedDuplicate = scraper.isRecipeDownloaded(modifiedRecipe);
    console.log(`Is modified recipe duplicate: ${isModifiedDuplicate}`);
    
    // Verify file was created
    const fileExists = await fs.pathExists(filepath);
    console.log(`File exists: ${fileExists}`);
    
    if (fileExists) {
        const content = await fs.readFile(filepath, 'utf8');
        console.log('File content:');
        console.log(content);
    }
    
    // Test saving metadata
    await scraper.saveMetadata();
    console.log('Metadata saved');
    
    // Clean up test directory
    await fs.remove(path.join(__dirname, 'test-recipes'));
    console.log('Test completed and cleaned up.');
}

runTest().catch(console.error);
