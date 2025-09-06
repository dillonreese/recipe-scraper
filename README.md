# Recipe Scraper

A simple Node.js application to scrape recipes from your website and save them as markdown files.

## Features

- Scrapes recipe posts from a WordPress.com site
- Converts recipes to markdown format
- Saves each recipe as a separate markdown file
- Preserves images and formatting
- Configurable selectors for different site structures
- Automatic duplicate detection (won't download the same recipe twice)
- Content change detection (updates recipes if content has changed)

---

> ⚠️ **IMPORTANT: Read This Before Using the Scraper** ⚠️
>
> This tool is intended for educational purposes and for scraping content from websites you own or have explicit permission to scrape.  Unauthorized scraping of websites may violate, but not limited to:
> 
> - Copyright laws
> - Website Terms of Service
> - Computer Fraud and Abuse Act (CFAA)
> - Data protection regulations (GDPR, CCPA, etc.)
> 
> ### Before You Scrape
> 
> 1. **Only scrape websites you own** - This is the safest approach
> 2. **Get explicit permission** - If scraping someone else's website, obtain written permission first
> 3. **Check the website's Terms of Service** - Many sites explicitly prohibit scraping
> 4. **Respect robots.txt** - Check the site's robots.txt file for scraping guidelines
> 5. **Use appropriate delays** - Don't overload servers with rapid requests
> 6. **Consider copyright** - Recipes and other content may be copyrighted
> 
> 
> By using this tool, you agree that you will only scrape websites you have the right to scrape and that you understand the legal and > ethical implications of web scraping.
> 
> **The creators of this tool are not responsible for any legal issues that may arise from misuse of this software.**

## Installation

Requies Node.js (version 12 or higher)

### Option 1: Desktop Application (Recommended for most users)
1. Download the appropriate installer for your operating system from the links above
2. Run the installer and follow the setup instructions
3. Launch the application from your Applications folder (macOS) or Start menu (Windows)

Download and install the version that matches your operating system to get started.

#### macOS
- [Download for Apple Silicon (Apple Silicon)](dist/Recipe%20Scraper-1.0.0-arm64.dmg) (.dmg)
- [Download for Apple Silicon (Apple Silicon)](dist/Recipe%20Scraper-1.0.0-arm64-mac.zip) (.zip)

#### Windows
- [Download for Windows (64-bit)](dist/Recipe%20Scraper%20Setup%201.0.0.exe) (.exe)
- [Download for Windows (64-bit)](dist/Recipe%20Scraper-1.0.0-win.zip) (.zip)


### Option 2: Command Line Interface
1. Clone or download this repository
2. Install the required dependencies:

```bash
npm install
```

## Usage

### Desktop Application 
1. If you've installed the desktop application, simply launch it from your Applications folder (macOS) or Start menu (Windows)
2. Configure your website URL and other settings
3. Click "Start Scraping" to begin the process
4. Monitor progress in real-time in the application window
5. The application will automatically close all background processes when you close the window

### Command Line Interface
1. Update the `config.json` file with your WordPress site URL
2. Run the scraper:

```bash
npm start
```

or

```bash
node scraper.js
```

3. The recipes will be saved as markdown files in the `recipes` directory

#### Graphical User Interface (Web)
1. Start the GUI server:

```bash
npm run gui
```

2. Open your web browser and navigate to http://localhost:3002
3. Configure your WordPress site URL and other settings
4. Click "Start Scraping" to begin the process
5. Monitor progress in real-time through the web interface



### Building Desktop Installers
To create distributable installers for macOS and Windows:

```bash
npm run electron-build
```

The built installers will be available in the `dist` directory.

### Running the Desktop Application from Source
If you prefer to run the desktop application directly from the source code:

```bash
npm run electron
```

## How It Works

1. The scraper starts by visiting your site's main page
2. It discovers recipe URLs by looking for links that match the configured selectors
3. For each recipe URL found, it:
   - Checks if the recipe has already been downloaded
   - If it's a duplicate with the same content, skips it
   - If it's new or has changed content, fetches the page
   - Extracts the title, content, and images
   - Converts the content to markdown format
   - Saves the recipe as a markdown file

## License

This project is licensed under the MIT License.
