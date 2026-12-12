const fs = require('fs');
const path = require('path');

const DIRS_TO_CHECK = [
  path.join(__dirname, '../services/api-gateway'),
  path.join(__dirname, '../apps/buyer-storefront/app'),
  path.join(__dirname, '../apps/vendor-dashboard/src'),
  path.join(__dirname, '../apps/admin-console/src'),
  path.join(__dirname, '../apps/courier-web-view/src')
].filter(fs.existsSync);

const ALLOWED_PATTERNS = [
  'node_modules',
  '.next',
  'dist',
  'tests',
  'seed.js'
];

// Centralized runtime configuration modules are the ONLY source files allowed
// to contain development localhost URLs. Everything else must resolve URLs
// from environment variables or the incoming request.
const ALLOWED_CONFIG_FILES = [
  '../services/api-gateway/config/appUrls.js',
  '../apps/buyer-storefront/app/config/runtime.js',
  '../apps/vendor-dashboard/src/config/runtime.js',
  '../apps/admin-console/src/config/runtime.js',
  '../apps/courier-web-view/src/config/runtime.js'
].map((file) => path.resolve(__dirname, file));

const isAllowedConfigFile = (fullPath) => ALLOWED_CONFIG_FILES.includes(path.resolve(fullPath));

let hasErrors = false;

function scanDirectory(dirPath) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      scanDirectory(fullPath);
    } else if (entry.isFile() && ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'].some((ext) => entry.name.endsWith(ext))) {
      const isAllowed = ALLOWED_PATTERNS.some(pattern => fullPath.includes(pattern));
      if (isAllowed || isAllowedConfigFile(fullPath)) continue;

      const content = fs.readFileSync(fullPath, 'utf8');
      const lines = content.split('\n');

      lines.forEach((line, index) => {
        const trimmed = line.trim();

        if (line.includes('http://localhost') || line.includes('http://127.0.0.1')) {
          console.error(`❌ HARDCODED LOCALHOST FOUND: ${fullPath}:${index + 1}`);
          console.error(`   Line: ${trimmed}`);
          hasErrors = true;
        }
      });
    }
  }
}

console.log('🔍 Auditing source files for hardcoded localhost URLs...');
DIRS_TO_CHECK.forEach(dir => scanDirectory(dir));

if (hasErrors) {
  console.error('\n💥 Build Check Failed: Hardcoded localhost URLs must be removed or moved into an allowed config module.');
  process.exit(1);
} else {
  console.log('✅ Audit Passed: No illegal hardcoded localhost URLs found in production source files.');
}
