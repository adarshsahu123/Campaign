#!/bin/bash
# Quick setup script for PostgreSQL migration

echo "🚀 Setting up PostgreSQL + TimescaleDB..."

# Create .env file for database package
echo 'DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=public"' > packages/database/.env
echo "✅ Created packages/database/.env"

# Create .env file for API
cat > apps/api/.env << 'EOF'
DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=public"
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
JWT_SECRET=viziqo-dev-secret-change-in-production
JWT_REFRESH_SECRET=viziqo-dev-refresh-secret-change-in-production
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
NODE_ENV=development
PORT=4000
API_URL=http://localhost:4000
WEB_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3000
THROTTLE_TTL=60
THROTTLE_LIMIT=100
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-aws-key
AWS_SECRET_ACCESS_KEY=your-aws-secret
SES_FROM_EMAIL=noreply@yourdomain.com
SES_FROM_NAME=VIZIQO
EOF
echo "✅ Created apps/api/.env"

echo "✅ Environment setup complete!"
echo ""
echo "Next steps:"
echo "1. Run: pnpm db:generate"
echo "2. Run: pnpm db:migrate"
echo "3. Run: pnpm dev"

