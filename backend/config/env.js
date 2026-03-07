// Validate required env vars at startup
const required = ['MONGO_URI', 'JWT_SECRET'];

function validateEnv() {
    const missing = required.filter(key => !process.env[key]?.trim());
    if (missing.length && process.env.NODE_ENV === 'production') {
        console.error('Missing required env vars:', missing.join(', '));
        process.exit(1);
    }
    if (missing.length) {
        console.warn('Warning: Missing env vars (optional in dev):', missing.join(', '));
    }
}

module.exports = { validateEnv };
