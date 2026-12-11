/**
 * Zoho CRM v8.0 Self Client Setup & Field Inspector
 *
 * Generates a permanent OAuth 2.0 Refresh Token from a Zoho Self Client grant code
 * and lists mandatory + custom field API names for your target Zoho CRM module.
 *
 * Usage:
 *   node scripts/zoho-setup.js --client-id="1000.XXX" --client-secret="YYY" --code="1000.ZZZ" [--module=Leads] [--dc=in|com|eu|cn|au] [--write-env]
 */

const fs = require('fs');
const path = require('path');

const DC_DOMAINS = {
  in: { accounts: 'https://accounts.zoho.in', api: 'https://zohoapis.in' },
  com: { accounts: 'https://accounts.zoho.com', api: 'https://zohoapis.com' },
  eu: { accounts: 'https://accounts.zoho.eu', api: 'https://zohoapis.eu' },
  cn: { accounts: 'https://accounts.zoho.com.cn', api: 'https://zohoapis.com.cn' },
  au: { accounts: 'https://accounts.zoho.com.au', api: 'https://zohoapis.com.au' },
};

function parseArgs(argv) {
  const args = {};
  argv.forEach(arg => {
    if (arg === '--write-env') {
      args.writeEnv = true;
    } else if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      if (eq !== -1) {
        args[arg.slice(2, eq)] = arg.slice(eq + 1);
      }
    }
  });
  return args;
}

function parseJsonSafe(rawText) {
  try {
    return JSON.parse(rawText);
  } catch {
    return { _rawText: rawText.slice(0, 500) };
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const dcKey = (args.dc || 'in').toLowerCase();
  const dcConfig = DC_DOMAINS[dcKey];
  if (!dcConfig) {
    console.error(`Unsupported --dc="${args.dc}". Use one of: ${Object.keys(DC_DOMAINS).join(', ')}`);
    process.exit(1);
  }

  const moduleName = args.module || 'Leads';
  const accountsDomain = dcConfig.accounts;
  const apiDomain = dcConfig.api;

  const clientId = args['client-id'];
  const clientSecret = args['client-secret'];
  const code = args.code;

  if (!clientId || !clientSecret || !code) {
    console.error(
      'Usage: node scripts/zoho-setup.js --client-id="1000.XXX" --client-secret="YYY" --code="1000.ZZZ" [--module=Leads] [--dc=in] [--write-env]'
    );
    process.exit(1);
  }

  console.log(`\n1. Exchanging Self Client grant token at ${accountsDomain}/oauth/v2/token ...`);
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    client_secret: clientSecret,
    code,
  });

  const tokenRes = await fetch(`${accountsDomain}/oauth/v2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const tokenRaw = await tokenRes.text();
  const tokenData = parseJsonSafe(tokenRaw);
  if (!tokenRes.ok || !tokenData.refresh_token) {
    console.error(`Token exchange failed (HTTP ${tokenRes.status}):`, JSON.stringify(tokenData, null, 2));
    process.exit(1);
  }

  console.log('\nRefresh token generated successfully!');
  console.log('\nAdd these Environment Variables in Vercel (Project Settings -> Environment Variables):');
  console.log(`ZOHO_CLIENT_ID=${clientId}`);
  console.log(`ZOHO_CLIENT_SECRET=${clientSecret}`);
  console.log(`ZOHO_REFRESH_TOKEN=${tokenData.refresh_token}`);
  console.log(`ZOHO_ACCOUNTS_DOMAIN=${accountsDomain}`);
  console.log(`ZOHO_API_DOMAIN=${apiDomain}`);

  if (args.writeEnv) {
    const envPath = path.join(__dirname, '..', '.env');
    const envContent = [
      `ZOHO_CLIENT_ID=${clientId}`,
      `ZOHO_CLIENT_SECRET=${clientSecret}`,
      `ZOHO_REFRESH_TOKEN=${tokenData.refresh_token}`,
      `ZOHO_ACCOUNTS_DOMAIN=${accountsDomain}`,
      `ZOHO_API_DOMAIN=${apiDomain}`,
      '',
    ].join('\n');
    fs.writeFileSync(envPath, envContent, 'utf8');
    console.log('\nSaved locally to .env (git-ignored).');
  }

  if (tokenData.access_token) {
    console.log(`\n2. Inspecting ${moduleName} module fields via Zoho CRM v8.0 ...`);
    const fieldsRes = await fetch(
      `${apiDomain}/crm/v8/settings/fields?module=${encodeURIComponent(moduleName)}`,
      {
        headers: { Authorization: `Zoho-oauthtoken ${tokenData.access_token}` },
      }
    );
    const fieldsRaw = await fieldsRes.text();
    const fieldsJson = parseJsonSafe(fieldsRaw);
    if (fieldsRes.ok && Array.isArray(fieldsJson.fields)) {
      const mandatory = fieldsJson.fields.filter(f => f.system_mandatory || f.required);
      const custom = fieldsJson.fields.filter(f => f.custom_field);
      console.log(`\nMandatory ${moduleName} Fields:`);
      mandatory.forEach(f =>
        console.log(`  - ${f.api_name} (${f.field_label}, ${f.data_type})`)
      );
      console.log(`\nCustom ${moduleName} Fields (${custom.length} found):`);
      custom.slice(0, 30).forEach(f =>
        console.log(
          `  - ${f.api_name} (${f.field_label}, ${f.data_type}${f.required ? ', REQUIRED' : ''})`
        )
      );
    } else {
      console.log(
        `Could not read fields metadata (HTTP ${fieldsRes.status}; ensure ZohoCRM.settings.fields.READ scope is granted):`,
        fieldsJson.message || fieldsJson._rawText || fieldsRes.status
      );
    }
  }
}

main().catch(err => {
  console.error('Setup error:', err);
  process.exit(1);
});
