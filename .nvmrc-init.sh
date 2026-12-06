#!/bin/bash
# Initialize NVM and load the project's Node.js version
# This script ensures nvm is loaded and uses the .nvmrc version

export NVM_DIR=~/.nvm

# Load nvm
if [ -s "$NVM_DIR/nvm.sh" ]; then
  . "$NVM_DIR/nvm.sh"
elif command -v brew &> /dev/null; then
  source $(brew --prefix nvm)/nvm.sh
else
  echo "Error: NVM not found. Please install NVM first."
  exit 1
fi

# Use the Node version specified in .nvmrc
nvm use

echo "✓ NVM initialized"
echo "✓ Node: $(node --version)"
echo "✓ npm: $(npm --version)"
