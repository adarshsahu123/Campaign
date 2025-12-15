#!/usr/bin/env ts-node
/**
 * Automation Testing Script
 * 
 * Usage:
 *   pnpm ts-node scripts/test-automation.ts <automationId> <contactId> [workspaceId]
 * 
 * Example:
 *   pnpm ts-node scripts/test-automation.ts abc123 def456
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../apps/api/.env') });

const API_URL = process.env.API_URL || 'http://localhost:4000/api/v1';
const JWT_TOKEN = process.env.TEST_JWT_TOKEN || '';

interface TestConfig {
  automationId: string;
  contactId: string;
  workspaceId?: string;
  context?: Record<string, any>;
}

async function testAutomation(config: TestConfig) {
  const { automationId, contactId, workspaceId, context = {} } = config;

  if (!JWT_TOKEN) {
    console.error('❌ JWT_TOKEN not set. Set TEST_JWT_TOKEN in .env or pass as environment variable.');
    process.exit(1);
  }

  console.log('🧪 Testing Automation Flow');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`Automation ID: ${automationId}`);
  console.log(`Contact ID: ${contactId}`);
  console.log(`Workspace ID: ${workspaceId || 'from automation'}`);
  console.log('');

  try {
    // Step 1: Get automation details
    console.log('📋 Step 1: Fetching automation details...');
    const automationUrl = workspaceId
      ? `${API_URL}/automations/${automationId}?workspaceId=${workspaceId}`
      : `${API_URL}/automations/${automationId}`;
    
    const automationResponse = await fetch(automationUrl, {
      headers: {
        Authorization: `Bearer ${JWT_TOKEN}`,
      },
    });

    if (!automationResponse.ok) {
      const error = await automationResponse.text();
      throw new Error(`Failed to fetch automation: ${error}`);
    }

    const automation = await automationResponse.json();
    console.log(`✅ Automation found: ${automation.name}`);
    console.log(`   Status: ${automation.status}`);
    console.log(`   Trigger: ${automation.triggerType}`);
    console.log('');

    if (automation.status !== 'ACTIVE') {
      console.log('⚠️  Warning: Automation is not ACTIVE. It may not trigger.');
      console.log('   Publish the automation first or trigger will be skipped.');
      console.log('');
    }

    // Step 2: Get contact details
    console.log('👤 Step 2: Fetching contact details...');
    const contactUrl = workspaceId
      ? `${API_URL}/contacts/${contactId}?workspaceId=${workspaceId}`
      : `${API_URL}/contacts/${contactId}`;
    
    const contactResponse = await fetch(contactUrl, {
      headers: {
        Authorization: `Bearer ${JWT_TOKEN}`,
      },
    });

    if (!contactResponse.ok) {
      const error = await contactResponse.text();
      throw new Error(`Failed to fetch contact: ${error}`);
    }

    const contact = await contactResponse.json();
    console.log(`✅ Contact found: ${contact.firstName} ${contact.lastName} (${contact.email})`);
    console.log('');

    // Step 3: Trigger automation
    console.log('🚀 Step 3: Triggering automation...');
    const triggerResponse = await fetch(`${API_URL}/automations/${automationId}/trigger`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${JWT_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contactId,
        context: {
          event: 'manual.test',
          testMode: true,
          ...context,
        },
      }),
    });

    if (!triggerResponse.ok) {
      const error = await triggerResponse.text();
      throw new Error(`Failed to trigger automation: ${error}`);
    }

    const run = await triggerResponse.json();
    console.log(`✅ Automation triggered successfully!`);
    console.log(`   Run ID: ${run.id}`);
    console.log(`   Status: ${run.status}`);
    console.log('');

    // Step 4: Wait and check status
    console.log('⏳ Step 4: Waiting for processing (3 seconds)...');
    await new Promise((resolve) => setTimeout(resolve, 3000));

    // Step 5: Check run status
    console.log('📊 Step 5: Checking run status...');
    const statusResponse = await fetch(automationUrl, {
      headers: {
        Authorization: `Bearer ${JWT_TOKEN}`,
      },
    });

    const automationWithRuns = await statusResponse.json();
    const latestRun = automationWithRuns.runs?.[0];

    if (latestRun) {
      console.log(`✅ Latest run found:`);
      console.log(`   Run ID: ${latestRun.id}`);
      console.log(`   Status: ${latestRun.status}`);
      console.log(`   Current Node: ${latestRun.currentNodeId || 'N/A'}`);
      console.log(`   Started: ${new Date(latestRun.startedAt).toLocaleString()}`);
      if (latestRun.completedAt) {
        console.log(`   Completed: ${new Date(latestRun.completedAt).toLocaleString()}`);
      }
      console.log('');
    } else {
      console.log('⚠️  No runs found yet. Automation may still be processing.');
      console.log('');
    }

    // Summary
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('✅ Test completed!');
    console.log('');
    console.log('Next steps:');
    console.log('1. Check automation runs in the UI');
    console.log('2. Verify actions were executed (emails sent, tags added, etc.)');
    console.log('3. Check logs for any errors');
    console.log('4. Monitor BullMQ queue for processing status');
    console.log('');

  } catch (error: any) {
    console.error('❌ Error:', error.message);
    console.error('');
    console.error('Troubleshooting:');
    console.error('1. Verify JWT_TOKEN is valid');
    console.error('2. Check automation and contact IDs are correct');
    console.error('3. Ensure automation is ACTIVE (published)');
    console.error('4. Verify workspace ID matches');
    console.error('5. Check API server is running');
    process.exit(1);
  }
}

// Parse command line arguments
const args = process.argv.slice(2);

if (args.length < 2) {
  console.error('Usage: pnpm ts-node scripts/test-automation.ts <automationId> <contactId> [workspaceId]');
  console.error('');
  console.error('Example:');
  console.error('  pnpm ts-node scripts/test-automation.ts abc123 def456');
  console.error('  pnpm ts-node scripts/test-automation.ts abc123 def456 workspace-123');
  process.exit(1);
}

const [automationId, contactId, workspaceId] = args;

testAutomation({
  automationId,
  contactId,
  workspaceId,
}).catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
