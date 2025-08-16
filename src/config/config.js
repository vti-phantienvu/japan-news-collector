/**
 * Configuration Management System
 * 
 * Centralized configuration with validation and environment-based settings
 */

const Joi = require('joi');

// Configuration schema for validation
const configSchema = Joi.object({
    server: Joi.object({
        port: Joi.number().port().default(3000),
        nodeEnv: Joi.string().valid('development', 'production', 'test').default('production')
    }).required(),

    apis: Joi.object({
        coinGecko: Joi.object({
            enabled: Joi.boolean().default(true),
            requestsPerMinute: Joi.number().default(50)
        }),
        
        yahooFinance: Joi.object({
            enabled: Joi.boolean().default(true),
            requestsPerMinute: Joi.number().default(100)
        }),
        
        binance: Joi.object({
            enabled: Joi.boolean().default(true),
            requestsPerMinute: Joi.number().default(100)
        }),
        
        finhub: Joi.object({
            enabled: Joi.boolean().default(true),
            requestsPerMinute: Joi.number().default(60)
        }),
        
        marketstack: Joi.object({
            enabled: Joi.boolean().default(true),
            requestsPerMinute: Joi.number().default(100)
        })
    }).required(),

    email: Joi.object({
        host: Joi.string().allow('').default(''),
        port: Joi.number().port().default(587),
        secure: Joi.boolean().default(false),
        user: Joi.string().email().allow('').default(''),
        pass: Joi.string().allow('').default(''),
        from: Joi.string().allow('').default(''),
        to: Joi.string().allow('').default(''),
        maxSizeMB: Joi.number().default(10)
    }),

    googleChat: Joi.object({
        enabled: Joi.boolean().default(true),
        webhookUrl: Joi.string().uri().allow('').default(''),
        rateLimitPerMinute: Joi.number().default(50)
    }),

    redis: Joi.object({
        host: Joi.string().allow('').default('localhost'),
        port: Joi.number().port().default(6379),
        password: Joi.string().allow('').default(''),
        db: Joi.number().default(0)
    }).required(),

    collection: Joi.object({
        mode: Joi.string().valid('financial', 'trends').default('trends'),
        intervalMinutes: Joi.number().min(1).max(1440).default(720), // 12 hours (9am, 9pm)
        scheduleHours: Joi.array().items(Joi.number().min(0).max(23)).default([9, 21]), // 9am and 9pm
        maxRetries: Joi.number().default(3),
        requestTimeoutMs: Joi.number().default(30000),
        rateLimitDelayMs: Joi.number().default(1000)
    }).required(),

    alerts: Joi.object({
        stockThresholdPercent: Joi.number().default(5.0),
        cryptoThresholdPercent: Joi.number().default(10.0),
        volumeSpikeThreshold: Joi.number().default(2.0)
    }).required(),

    sources: Joi.object({
        enableTrends: Joi.boolean().default(true),
        enableReddit: Joi.boolean().default(true),
        enableHackerNews: Joi.boolean().default(true),
        enableGitHub: Joi.boolean().default(true),
        enableNews: Joi.boolean().default(true)
    }).required(),

    trends: Joi.object({
        topicsToTrack: Joi.number().default(5),
        aiKeywords: Joi.array().items(Joi.string()).default([
            'artificial intelligence', 'machine learning', 'ChatGPT', 'OpenAI', 'LLM'
        ]),
        techKeywords: Joi.array().items(Joi.string()).default([
            'programming', 'javascript', 'python', 'react', 'node.js'
        ])
    }).required(),

    reports: Joi.object({
        timezone: Joi.string().default('America/New_York'),
        includeCharts: Joi.boolean().default(true),
        chartDaysHistory: Joi.number().default(7)
    }).required(),

    healthCheck: Joi.object({
        intervalMinutes: Joi.number().default(5),
        maxFailedChecks: Joi.number().default(3)
    }).required(),

    logging: Joi.object({
        level: Joi.string().valid('error', 'warn', 'info', 'debug').default('info')
    }).required()
});

// Parse environment variables
function parseEnvArray(envVar, defaultValue = []) {
    if (!envVar) return defaultValue;
    return envVar.split(',').map(item => item.trim()).filter(item => item.length > 0);
}

function parseEnvBoolean(envVar, defaultValue = false) {
    if (!envVar) return defaultValue;
    return envVar.toLowerCase() === 'true';
}

function parseEnvNumber(envVar, defaultValue = 0) {
    if (!envVar) return defaultValue;
    const parsed = parseFloat(envVar);
    return isNaN(parsed) ? defaultValue : parsed;
}

// Build configuration from environment variables
const rawConfig = {
    server: {
        port: parseEnvNumber(process.env.PORT, 3000),
        nodeEnv: process.env.NODE_ENV || 'production'
    },

    apis: {
        coinGecko: {
            enabled: parseEnvBoolean(process.env.COINGECKO_ENABLED, true),
            requestsPerMinute: parseEnvNumber(process.env.COINGECKO_RATE_LIMIT, 50)
        },
        
        yahooFinance: {
            enabled: parseEnvBoolean(process.env.YAHOO_FINANCE_ENABLED, true),
            requestsPerMinute: parseEnvNumber(process.env.YAHOO_FINANCE_RATE_LIMIT, 100)
        },
        
        binance: {
            enabled: parseEnvBoolean(process.env.BINANCE_ENABLED, true),
            requestsPerMinute: parseEnvNumber(process.env.BINANCE_RATE_LIMIT, 100)
        },
        
        finhub: {
            enabled: parseEnvBoolean(process.env.FINHUB_ENABLED, true),
            requestsPerMinute: parseEnvNumber(process.env.FINHUB_RATE_LIMIT, 60)
        },
        
        marketstack: {
            enabled: parseEnvBoolean(process.env.MARKETSTACK_ENABLED, true),
            requestsPerMinute: parseEnvNumber(process.env.MARKETSTACK_RATE_LIMIT, 100)
        }
    },

    email: {
        host: process.env.EMAIL_HOST || '',
        port: parseEnvNumber(process.env.EMAIL_PORT, 587),
        secure: parseEnvBoolean(process.env.EMAIL_SECURE, false),
        user: process.env.EMAIL_USER || '',
        pass: process.env.EMAIL_PASS || '',
        from: process.env.EMAIL_FROM || '',
        to: process.env.EMAIL_TO || '',
        maxSizeMB: parseEnvNumber(process.env.MAX_EMAIL_SIZE_MB, 10)
    },

    googleChat: {
        enabled: parseEnvBoolean(process.env.GOOGLE_CHAT_ENABLED, true),
        webhookUrl: process.env.GOOGLE_CHAT_WEBHOOK_URL || '',
        rateLimitPerMinute: parseEnvNumber(process.env.GOOGLE_CHAT_RATE_LIMIT, 50)
    },

    redis: {
        host: process.env.REDIS_HOST === '' ? '' : (process.env.REDIS_HOST || 'localhost'),
        port: parseEnvNumber(process.env.REDIS_PORT, 6379),
        password: process.env.REDIS_PASSWORD || '',
        db: parseEnvNumber(process.env.REDIS_DB, 0)
    },

    collection: {
        mode: process.env.COLLECTION_MODE || 'trends',
        intervalMinutes: parseEnvNumber(process.env.COLLECTION_INTERVAL_MINUTES, 720), // 12 hours
        scheduleHours: process.env.SCHEDULE_HOURS ? 
            process.env.SCHEDULE_HOURS.split(',').map(h => parseInt(h.trim())) : 
            [9, 21], // 9am and 9pm
        maxRetries: parseEnvNumber(process.env.MAX_RETRIES, 3),
        requestTimeoutMs: parseEnvNumber(process.env.REQUEST_TIMEOUT_MS, 30000),
        rateLimitDelayMs: parseEnvNumber(process.env.RATE_LIMIT_DELAY_MS, 1000)
    },

    alerts: {
        stockThresholdPercent: parseEnvNumber(process.env.STOCK_ALERT_THRESHOLD_PERCENT, 5.0),
        cryptoThresholdPercent: parseEnvNumber(process.env.CRYPTO_ALERT_THRESHOLD_PERCENT, 10.0),
        volumeSpikeThreshold: parseEnvNumber(process.env.VOLUME_SPIKE_THRESHOLD, 2.0)
    },

    sources: {
        enableTrends: parseEnvBoolean(process.env.ENABLE_TRENDS, true),
        enableReddit: parseEnvBoolean(process.env.ENABLE_REDDIT, true),
        enableHackerNews: parseEnvBoolean(process.env.ENABLE_HACKERNEWS, true),
        enableGitHub: parseEnvBoolean(process.env.ENABLE_GITHUB, true),
        enableNews: parseEnvBoolean(process.env.ENABLE_NEWS, true)
    },

    trends: {
        topicsToTrack: parseEnvNumber(process.env.TOPICS_TO_TRACK, 5),
        aiKeywords: parseEnvArray(process.env.AI_KEYWORDS, [
            'artificial intelligence', 'machine learning', 'ChatGPT', 'OpenAI', 'LLM'
        ]),
        techKeywords: parseEnvArray(process.env.TECH_KEYWORDS, [
            'programming', 'javascript', 'python', 'react', 'node.js'
        ])
    },

    reports: {
        timezone: process.env.REPORT_TIMEZONE || 'America/New_York',
        includeCharts: parseEnvBoolean(process.env.INCLUDE_CHARTS, true),
        chartDaysHistory: parseEnvNumber(process.env.CHART_DAYS_HISTORY, 7)
    },

    healthCheck: {
        intervalMinutes: parseEnvNumber(process.env.HEALTH_CHECK_INTERVAL_MINUTES, 5),
        maxFailedChecks: parseEnvNumber(process.env.MAX_FAILED_HEALTH_CHECKS, 3)
    },

    logging: {
        level: process.env.LOG_LEVEL || 'info'
    }
};

// Validate configuration
const { error, value: config } = configSchema.validate(rawConfig, {
    abortEarly: false,
    allowUnknown: false
});

if (error) {
    console.error('Configuration validation failed:');
    error.details.forEach(detail => {
        console.error(`- ${detail.path.join('.')}: ${detail.message}`);
    });
    process.exit(1);
}

// Log which free APIs are being used
console.log('Using free APIs without API keys:');
if (config.sources.enableStocks) {
    console.log('- Yahoo Finance (free tier)');
    console.log('- Finhub (demo token)');
    console.log('- Marketstack (demo data)');
}
if (config.sources.enableCrypto) {
    console.log('- CoinGecko (free tier)');
    console.log('- Binance (public API)');
}
console.log('Note: Free APIs may have rate limits and limited data.');

// Validate notification configuration
if (config.googleChat.enabled && !config.googleChat.webhookUrl) {
    console.warn('Warning: Google Chat enabled but webhook URL not configured.');
    console.warn('Google Chat notifications will be disabled. Set GOOGLE_CHAT_WEBHOOK_URL to enable.');
} else if (config.googleChat.enabled && config.googleChat.webhookUrl) {
    console.log('✅ Google Chat notifications enabled');
}

// Legacy email validation
if (config.email.user && config.email.pass) {
    console.log('📧 Email configuration found (legacy support)');
} else {
    console.log('📧 Email configuration not provided (using Google Chat instead)');
}

module.exports = config;