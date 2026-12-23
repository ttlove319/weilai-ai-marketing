#!/bin/bash

# Security Check Script
# Usage: ./scripts/security-check.sh

echo "🔍 Starting Security Check..."

# 1. Check for .env file
if [ ! -f .env ]; then
  echo "❌ Error: .env file missing!"
else
  echo "✅ .env file present."
fi

# 2. Check for node_modules
if [ ! -d node_modules ]; then
  echo "⚠️  Warning: node_modules missing. Please run 'npm install'."
else
  echo "✅ node_modules present."
fi

# 3. Check for high-risk permissions
echo "🔍 Checking for unsafe file permissions..."
find . -type f -perm 777 -not -path "./node_modules/*" -exec ls -l {} \;
echo "✅ Permission check complete."

# 4. Check for sensitive keywords in codebase (basic grep)
echo "🔍 Scanning for potential hardcoded secrets..."
# Search for assignments of apiKey, secret, token to string literals
grep -rE "(apiKey|secret|token)\s*=\s*['\"][a-zA-Z0-9_-]+['\"]" . --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.git --exclude-dir=linshi --exclude=package-lock.json
echo "✅ Secret scan complete (Review output above)."

# 5. Linting
echo "🔍 Running Lint..."
npm run lint
if [ $? -eq 0 ]; then
    echo "✅ Lint passed."
else
    echo "❌ Lint failed."
fi

echo "🏁 Security check finished."
