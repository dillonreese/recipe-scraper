// Example usage of the Recipe Scraper
// This is how you would use the scraper with your own WordPress site

const RecipeScraper = require('./scraper');

// Example configuration for a real WordPress site
// Replace 'your-wordpress-site.com' with your actual site URL
const config = {
  siteUrl: 'https://your-wordpress-site.com',
  outputDir: './recipes',
  delayBetweenRequests: 1000,
  maxRecipes: 100,
  selectors: {
    recipeLinks: "a[href*='/recipe/'], a[href*='/recipes/']",
    title: "h1.entry-title, h1.title, h1.post-title",
    content: ".entry-content, .post-content, .recipe-content",
    images: "img"
  }
};

async function scrapeRecipes() {
  console.log('Starting recipe scraping...');
  
  try {
    const scraper = new RecipeScraper(config);
    await scraper.scrape();
    console.log('Recipe scraping completed!');
  } catch (error) {
    console.error('Error during scraping:', error.message);
  }
}

// Run the scraper if this file is executed directly
if (require.main === module) {
  scrapeRecipes();
}

module.exports = scrapeRecipes;
