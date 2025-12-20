#!/bin/bash
# Quick disk cleanup script for EC2

echo "🔍 Checking disk space..."
df -h

echo ""
echo "🧹 Cleaning Docker..."

# Stop all containers
docker-compose -f docker-compose.free-prod.yml down

# Remove unused Docker resources
docker system prune -af --volumes

# Remove build cache
docker builder prune -af

echo ""
echo "🧹 Cleaning pnpm cache (if exists)..."
rm -rf ~/.local/share/pnpm/store

echo ""
echo "🧹 Cleaning system logs..."
sudo journalctl --vacuum-time=1d

echo ""
echo "🧹 Cleaning package cache..."
sudo yum clean all 2>/dev/null || sudo apt clean 2>/dev/null

echo ""
echo "✅ Cleanup complete!"
echo ""
echo "📊 Disk space after cleanup:"
df -h

echo ""
echo "💾 Docker disk usage:"
docker system df

