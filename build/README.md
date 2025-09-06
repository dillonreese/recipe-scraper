# Build Assets

This directory contains assets needed for building the application.

## Icon Files

To replace the default Electron icon with a custom icon for your application:

1. Create a custom icon in `.icns` format for macOS (typically 1024x1024 pixels)
2. Name the file `icon.icns`
3. Place the file in this directory

The build process will automatically use this icon for the macOS application bundle.

For other platforms:
- Windows: Create a `.ico` file and reference it in package.json
- Linux: Create multiple sizes of `.png` files and reference them in package.json
