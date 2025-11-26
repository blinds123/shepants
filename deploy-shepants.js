#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('Starting Netlify deployment for shepants...\n');

// Get Netlify auth token
let authToken;
try {
  const netlifyConfig = path.join(process.env.HOME, '.netlify', 'config.json');
  if (fs.existsSync(netlifyConfig)) {
    const config = JSON.parse(fs.readFileSync(netlifyConfig, 'utf8'));
    authToken = config.users?.[0]?.auth?.token || config.userId;
    console.log('Found Netlify authentication token\n');
  }
} catch (error) {
  console.error('Could not read Netlify config:', error.message);
  process.exit(1);
}

if (!authToken) {
  console.error('No Netlify auth token found. Please run: netlify login');
  process.exit(1);
}

const siteName = 'shepants';
const siteDir = process.cwd();

console.log(`Site name: ${siteName}`);
console.log(`Deploy directory: ${siteDir}\n`);

try {
  console.log('Creating new Netlify site...');

  const createSiteCmd = `curl -s -X POST "https://api.netlify.com/api/v1/sites" \
    -H "Authorization: Bearer ${authToken}" \
    -H "Content-Type: application/json" \
    -d '{"name": "${siteName}"}'`;

  const siteResponse = execSync(createSiteCmd, { encoding: 'utf8' });
  const siteData = JSON.parse(siteResponse);

  if (siteData.id) {
    console.log(`Site created successfully!`);
    console.log(`Site ID: ${siteData.id}`);
    console.log(`URL: ${siteData.url}\n`);

    // Link site to directory
    const netlifyDir = path.join(siteDir, '.netlify');
    if (!fs.existsSync(netlifyDir)) {
      fs.mkdirSync(netlifyDir, { recursive: true });
    }

    const stateFile = path.join(netlifyDir, 'state.json');
    fs.writeFileSync(stateFile, JSON.stringify({ siteId: siteData.id }, null, 2));
    console.log('Site linked to directory\n');

    // Deploy to production
    console.log('Deploying to production...\n');
    execSync(`netlify deploy --prod --dir=.`, {
      encoding: 'utf8',
      stdio: 'inherit',
      cwd: siteDir
    });

    console.log(`\nDeployment successful!`);
    console.log(`Site is live at: ${siteData.url}`);

  } else if (siteData.code === 422) {
    console.log('Site name already exists, linking existing site...\n');

    const getSiteCmd = `curl -s "https://api.netlify.com/api/v1/sites?name=${siteName}" \
      -H "Authorization: Bearer ${authToken}"`;

    const sitesResponse = execSync(getSiteCmd, { encoding: 'utf8' });
    const sites = JSON.parse(sitesResponse);

    if (sites && sites.length > 0) {
      const existingSite = sites[0];
      console.log(`Found existing site: ${existingSite.url}`);
      console.log(`Site ID: ${existingSite.id}\n`);

      const netlifyDir = path.join(siteDir, '.netlify');
      if (!fs.existsSync(netlifyDir)) {
        fs.mkdirSync(netlifyDir, { recursive: true });
      }

      const stateFile = path.join(netlifyDir, 'state.json');
      fs.writeFileSync(stateFile, JSON.stringify({ siteId: existingSite.id }, null, 2));
      console.log('Site linked to directory\n');

      console.log('Deploying to production...\n');
      execSync(`netlify deploy --prod --dir=.`, {
        encoding: 'utf8',
        stdio: 'inherit',
        cwd: siteDir
      });

      console.log(`\nDeployment successful!`);
      console.log(`Site is live at: ${existingSite.url}`);
    }
  } else {
    console.error('Failed to create site:', siteData);
    process.exit(1);
  }

} catch (error) {
  console.error('Deployment failed:', error.message);
  if (error.stdout) console.log('Output:', error.stdout.toString());
  if (error.stderr) console.error('Error:', error.stderr.toString());
  process.exit(1);
}
