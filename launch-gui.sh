#!/bin/bash
echo "Starting Recipe Scraper GUI..."
echo "The application will be available at http://localhost:3002"
echo "Opening browser..."
node server.js &
sleep 3
open http://localhost:3002
wait
