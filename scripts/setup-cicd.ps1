# Quick setup script for GitHub Actions CI/CD (Windows)

Write-Host "🚀 GitHub Actions CI/CD Setup" -ForegroundColor Green
Write-Host "===============================" -ForegroundColor Green
Write-Host ""

# Step 1: Check for SSH key
Write-Host "📝 Step 1: Generate SSH Key" -ForegroundColor Cyan
$sshKeyPath = "$env:USERPROFILE\.ssh\github-deploy"

if (Test-Path $sshKeyPath) {
    Write-Host "⚠️  SSH key already exists at $sshKeyPath" -ForegroundColor Yellow
    $overwrite = Read-Host "Overwrite? (y/N)"
    if ($overwrite -ne "y") {
        Write-Host "Using existing key..." -ForegroundColor Yellow
    } else {
        ssh-keygen -t ed25519 -f $sshKeyPath -N '""'
        Write-Host "✅ New SSH key generated" -ForegroundColor Green
    }
} else {
    # Create .ssh directory if it doesn't exist
    $sshDir = "$env:USERPROFILE\.ssh"
    if (!(Test-Path $sshDir)) {
        New-Item -ItemType Directory -Path $sshDir | Out-Null
    }
    
    ssh-keygen -t ed25519 -f $sshKeyPath -N '""'
    Write-Host "✅ SSH key generated" -ForegroundColor Green
}

Write-Host ""
Write-Host "===============================" -ForegroundColor Green
Write-Host "📋 Step 2: Add Public Key to EC2" -ForegroundColor Cyan
Write-Host "===============================" -ForegroundColor Green
Write-Host ""
Write-Host "Copy this public key:" -ForegroundColor Yellow
Write-Host ""
Get-Content "$sshKeyPath.pub"
Write-Host ""
Write-Host "Then on your EC2 server, run:" -ForegroundColor Yellow
Write-Host '  echo "YOUR_PUBLIC_KEY" >> ~/.ssh/authorized_keys' -ForegroundColor White
Write-Host '  chmod 600 ~/.ssh/authorized_keys' -ForegroundColor White
Write-Host ""

# Copy public key to clipboard
Get-Content "$sshKeyPath.pub" | Set-Clipboard
Write-Host "✅ Public key copied to clipboard!" -ForegroundColor Green
Write-Host ""

Read-Host "Press Enter when done"

# Step 3: Test connection
Write-Host ""
Write-Host "===============================" -ForegroundColor Green
Write-Host "🧪 Step 3: Test SSH Connection" -ForegroundColor Cyan
Write-Host "===============================" -ForegroundColor Green
Write-Host ""

$EC2_HOST = Read-Host "Enter EC2 host (IP or domain)"
$EC2_USER = Read-Host "Enter EC2 user (e.g., ec2-user)"

Write-Host "Testing connection..." -ForegroundColor Yellow
try {
    $result = ssh -i $sshKeyPath -o StrictHostKeyChecking=no "$EC2_USER@$EC2_HOST" "echo 'Connection successful!'" 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ SSH connection works!" -ForegroundColor Green
    } else {
        Write-Host "❌ SSH connection failed. Check your public key setup." -ForegroundColor Red
        Write-Host "Error: $result" -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host "❌ SSH connection failed: $_" -ForegroundColor Red
    exit 1
}

# Step 4: Get project path
Write-Host ""
Write-Host "===============================" -ForegroundColor Green
Write-Host "📂 Step 4: Verify Project Path" -ForegroundColor Cyan
Write-Host "===============================" -ForegroundColor Green
Write-Host ""

$PROJECT_PATH = Read-Host "Enter project path on EC2 (e.g., /home/ec2-user/Campaign)"

Write-Host "Verifying path exists..." -ForegroundColor Yellow
try {
    $pathCheck = ssh -i $sshKeyPath "$EC2_USER@$EC2_HOST" "[ -d $PROJECT_PATH ] && echo 'exists'" 2>&1
    if ($pathCheck -match "exists") {
        Write-Host "✅ Project path exists" -ForegroundColor Green
    } else {
        Write-Host "⚠️  Path doesn't exist. Make sure you've cloned the repo on EC2." -ForegroundColor Yellow
    }
} catch {
    Write-Host "⚠️  Could not verify path" -ForegroundColor Yellow
}

# Step 5: Display GitHub secrets
Write-Host ""
Write-Host "===============================" -ForegroundColor Green
Write-Host "🔐 Step 5: Add GitHub Secrets" -ForegroundColor Cyan
Write-Host "===============================" -ForegroundColor Green
Write-Host ""
Write-Host "Go to: GitHub Repository → Settings → Secrets and variables → Actions" -ForegroundColor Yellow
Write-Host ""
Write-Host "Add these secrets:" -ForegroundColor White
Write-Host ""

Write-Host "1. EC2_SSH_KEY" -ForegroundColor Cyan
Write-Host "   Value: Copying private key to clipboard..." -ForegroundColor White
Get-Content $sshKeyPath | Set-Clipboard
Write-Host "   ✅ Private key copied to clipboard! Paste it as the secret value." -ForegroundColor Green
Write-Host ""

Write-Host "2. EC2_HOST" -ForegroundColor Cyan
Write-Host "   Value: $EC2_HOST" -ForegroundColor White
Write-Host ""

Write-Host "3. EC2_USER" -ForegroundColor Cyan
Write-Host "   Value: $EC2_USER" -ForegroundColor White
Write-Host ""

Write-Host "4. PROJECT_PATH" -ForegroundColor Cyan
Write-Host "   Value: $PROJECT_PATH" -ForegroundColor White
Write-Host ""

Write-Host "===============================" -ForegroundColor Green
Write-Host "✅ Setup Complete!" -ForegroundColor Green
Write-Host "===============================" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Add the secrets to GitHub (private key is in your clipboard)" -ForegroundColor White
Write-Host "2. Commit and push the workflow files:" -ForegroundColor White
Write-Host "   git add .github/workflows/" -ForegroundColor Gray
Write-Host "   git commit -m 'Add CI/CD workflows'" -ForegroundColor Gray
Write-Host "   git push origin main" -ForegroundColor Gray
Write-Host ""
Write-Host "3. Watch your deployment in GitHub Actions!" -ForegroundColor White
Write-Host ""

# Create a summary file
$summaryFile = "cicd-setup-summary.txt"
@"
GitHub Actions CI/CD Setup Summary
===================================

GitHub Secrets to Add:
----------------------
1. EC2_SSH_KEY: (Private key - already copied to clipboard)
2. EC2_HOST: $EC2_HOST
3. EC2_USER: $EC2_USER
4. PROJECT_PATH: $PROJECT_PATH

SSH Key Locations:
------------------
Private key: $sshKeyPath
Public key: $sshKeyPath.pub

Next Steps:
-----------
1. Go to GitHub: https://github.com/YOUR_USERNAME/YOUR_REPO/settings/secrets/actions
2. Add the 4 secrets listed above
3. Commit and push workflow files
4. Push to main branch to trigger deployment

"@ | Out-File -FilePath $summaryFile -Encoding UTF8

Write-Host "📄 Summary saved to: $summaryFile" -ForegroundColor Cyan

