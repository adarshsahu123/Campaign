# Quick setup script for PostgreSQL migration (Windows PowerShell)

Write-Host "🚀 Setting up PostgreSQL + TimescaleDB..." -ForegroundColor Green

# Create .env file for database package
$dbEnv = 'DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=public"'
New-Item -Path "packages/database/.env" -ItemType File -Value $dbEnv -Force | Out-Null
Write-Host "✅ Created packages/database/.env" -ForegroundColor Green

# Create .env file for API
$apiEnv = @'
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
'@

New-Item -Path "apps/api/.env" -ItemType File -Value $apiEnv -Force | Out-Null
Write-Host "✅ Created apps/api/.env" -ForegroundColor Green

Write-Host "`n✅ Environment setup complete!" -ForegroundColor Green
Write-Host "`nNext steps:" -ForegroundColor Yellow
Write-Host "1. Run: pnpm db:generate" -ForegroundColor Cyan
Write-Host "2. Run: pnpm db:migrate" -ForegroundColor Cyan
Write-Host "3. Run: pnpm dev" -ForegroundColor Cyan

