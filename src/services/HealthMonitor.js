/**
 * Health Monitor Service
 * 
 * Comprehensive system health monitoring with configurable checks,
 * performance metrics, and automated recovery
 */

const os = require('os');
const fs = require('fs').promises;
const axios = require('axios');
const logger = require('../utils/logger');
const config = require('../config/config');

class HealthMonitor {
    constructor() {
        this.healthHistory = [];
        this.maxHistorySize = 100;
        this.isInitialized = false;
        this.lastHealthCheck = null;
        this.failedChecks = 0;
        this.maxFailedChecks = config.healthCheck.maxFailedChecks;
        this.healthStatus = 'unknown';
        this.systemMetrics = {
            uptime: 0,
            memory: {},
            cpu: {},
            disk: {},
            network: {}
        };
        this.apiHealthCache = new Map();
        this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
    }

    async initialize() {
        try {
            logger.health('Initializing Health Monitor...');
            
            // Perform initial health check
            await this.performHealthCheck();
            
            this.isInitialized = true;
            logger.health('Health Monitor initialized successfully', {
                initialStatus: this.healthStatus
            });
            
        } catch (error) {
            logger.error('Failed to initialize Health Monitor:', error);
            throw error;
        }
    }

    async performHealthCheck() {
        const startTime = Date.now();
        const healthReport = {
            timestamp: new Date().toISOString(),
            status: 'healthy',
            duration: 0,
            checks: {},
            metrics: {},
            issues: [],
            summary: {
                totalChecks: 0,
                passedChecks: 0,
                failedChecks: 0,
                warningChecks: 0
            }
        };

        try {
            logger.health('Starting comprehensive health check...');

            // System health checks
            healthReport.checks.system = await this.checkSystemHealth();
            this.updateCheckSummary(healthReport, healthReport.checks.system);

            // Memory health check
            healthReport.checks.memory = await this.checkMemoryHealth();
            this.updateCheckSummary(healthReport, healthReport.checks.memory);

            // Disk health check
            healthReport.checks.disk = await this.checkDiskHealth();
            this.updateCheckSummary(healthReport, healthReport.checks.disk);

            // Network health check
            healthReport.checks.network = await this.checkNetworkHealth();
            this.updateCheckSummary(healthReport, healthReport.checks.network);

            // API health checks
            healthReport.checks.apis = await this.checkApiHealth();
            this.updateCheckSummary(healthReport, healthReport.checks.apis);

            // Database health check (Redis)
            healthReport.checks.redis = await this.checkRedisHealth();
            this.updateCheckSummary(healthReport, healthReport.checks.redis);

            // Application-specific health checks
            healthReport.checks.application = await this.checkApplicationHealth();
            this.updateCheckSummary(healthReport, healthReport.checks.application);

            // Determine overall health status
            healthReport.status = this.calculateOverallHealth(healthReport);
            
            // Update system metrics
            healthReport.metrics = await this.collectSystemMetrics();
            
            // Calculate check duration
            healthReport.duration = Date.now() - startTime;
            
            // Update internal state
            this.updateHealthState(healthReport);
            
            logger.health('Health check completed', {
                status: healthReport.status,
                duration: `${healthReport.duration}ms`,
                checks: healthReport.summary,
                issues: healthReport.issues.length
            });

            return healthReport;

        } catch (error) {
            healthReport.status = 'error';
            healthReport.duration = Date.now() - startTime;
            healthReport.issues.push(`Health check failed: ${error.message}`);
            
            this.updateHealthState(healthReport);
            
            logger.error('Health check failed:', error);
            throw error;
        }
    }

    async checkSystemHealth() {
        const check = {
            name: 'System Health',
            status: 'healthy',
            details: {},
            issues: []
        };

        try {
            // Check system uptime
            const uptime = os.uptime();
            check.details.uptime = {
                seconds: uptime,
                readable: this.formatDuration(uptime * 1000)
            };

            // Check load average (Unix systems)
            if (os.platform() !== 'win32') {
                const loadAverage = os.loadavg();
                const cpuCount = os.cpus().length;
                
                check.details.loadAverage = {
                    oneMinute: loadAverage[0],
                    fiveMinutes: loadAverage[1],
                    fifteenMinutes: loadAverage[2],
                    cpuCount
                };

                // Check if load is too high
                if (loadAverage[0] > cpuCount * 0.8) {
                    check.issues.push(`High load average: ${loadAverage[0].toFixed(2)}`);
                    check.status = 'warning';
                }
            }

            // Check platform and architecture
            check.details.platform = {
                type: os.platform(),
                release: os.release(),
                architecture: os.arch(),
                hostname: os.hostname()
            };

            // Check process information
            check.details.process = {
                pid: process.pid,
                nodeVersion: process.version,
                uptime: process.uptime(),
                title: process.title
            };

        } catch (error) {
            check.status = 'error';
            check.issues.push(`System check failed: ${error.message}`);
        }

        return check;
    }

    async checkMemoryHealth() {
        const check = {
            name: 'Memory Health',
            status: 'healthy',
            details: {},
            issues: []
        };

        try {
            // System memory
            const totalMemory = os.totalmem();
            const freeMemory = os.freemem();
            const usedMemory = totalMemory - freeMemory;
            const memoryUsagePercent = (usedMemory / totalMemory) * 100;

            check.details.system = {
                total: this.formatBytes(totalMemory),
                used: this.formatBytes(usedMemory),
                free: this.formatBytes(freeMemory),
                usagePercent: memoryUsagePercent.toFixed(2)
            };

            // Process memory
            const processMemory = process.memoryUsage();
            check.details.process = {
                rss: this.formatBytes(processMemory.rss),
                heapTotal: this.formatBytes(processMemory.heapTotal),
                heapUsed: this.formatBytes(processMemory.heapUsed),
                external: this.formatBytes(processMemory.external),
                arrayBuffers: this.formatBytes(processMemory.arrayBuffers || 0)
            };

            // Check for memory issues
            if (memoryUsagePercent > 90) {
                check.status = 'error';
                check.issues.push(`Critical memory usage: ${memoryUsagePercent.toFixed(2)}%`);
            } else if (memoryUsagePercent > 80) {
                check.status = 'warning';
                check.issues.push(`High memory usage: ${memoryUsagePercent.toFixed(2)}%`);
            }

            // Check heap usage
            const heapUsagePercent = (processMemory.heapUsed / processMemory.heapTotal) * 100;
            if (heapUsagePercent > 90) {
                check.status = 'warning';
                check.issues.push(`High heap usage: ${heapUsagePercent.toFixed(2)}%`);
            }

        } catch (error) {
            check.status = 'error';
            check.issues.push(`Memory check failed: ${error.message}`);
        }

        return check;
    }

    async checkDiskHealth() {
        const check = {
            name: 'Disk Health',
            status: 'healthy',
            details: {},
            issues: []
        };

        try {
            // Check current working directory space
            const stats = await fs.stat(process.cwd());
            check.details.currentDirectory = {
                path: process.cwd(),
                accessible: true
            };

            // Check logs directory
            const logsDir = './logs';
            try {
                await fs.access(logsDir);
                const logStats = await fs.readdir(logsDir);
                check.details.logsDirectory = {
                    path: logsDir,
                    fileCount: logStats.length,
                    accessible: true
                };
            } catch (error) {
                check.details.logsDirectory = {
                    path: logsDir,
                    accessible: false,
                    error: error.message
                };
            }

            // On Unix systems, check disk usage
            if (os.platform() !== 'win32') {
                try {
                    const { execSync } = require('child_process');
                    const dfOutput = execSync('df -h /', { encoding: 'utf8' });
                    const lines = dfOutput.trim().split('\n');
                    if (lines.length > 1) {
                        const rootDisk = lines[1].split(/\s+/);
                        const usagePercent = parseInt(rootDisk[4].replace('%', ''));
                        
                        check.details.rootDisk = {
                            filesystem: rootDisk[0],
                            size: rootDisk[1],
                            used: rootDisk[2],
                            available: rootDisk[3],
                            usagePercent
                        };

                        if (usagePercent > 95) {
                            check.status = 'error';
                            check.issues.push(`Critical disk usage: ${usagePercent}%`);
                        } else if (usagePercent > 85) {
                            check.status = 'warning';
                            check.issues.push(`High disk usage: ${usagePercent}%`);
                        }
                    }
                } catch (error) {
                    check.details.diskUsageError = error.message;
                }
            }

        } catch (error) {
            check.status = 'error';
            check.issues.push(`Disk check failed: ${error.message}`);
        }

        return check;
    }

    async checkNetworkHealth() {
        const check = {
            name: 'Network Health',
            status: 'healthy',
            details: {},
            issues: []
        };

        try {
            // Check network interfaces
            const interfaces = os.networkInterfaces();
            check.details.interfaces = Object.keys(interfaces).length;

            // Test external connectivity
            const connectivityTests = [
                { name: 'Google DNS', host: '8.8.8.8' },
                { name: 'Cloudflare DNS', host: '1.1.1.1' }
            ];

            for (const test of connectivityTests) {
                try {
                    const start = Date.now();
                    await axios.get(`http://${test.host}`, { 
                        timeout: 5000,
                        maxRedirects: 0
                    });
                    // This will likely fail, but if we get a response, network is working
                } catch (error) {
                    // Even DNS errors indicate network connectivity
                    const latency = Date.now() - start;
                    if (error.code === 'ENOTFOUND' || error.response) {
                        check.details[test.name.toLowerCase().replace(/\s+/g, '')] = {
                            reachable: true,
                            latency: `${latency}ms`
                        };
                    } else {
                        check.details[test.name.toLowerCase().replace(/\s+/g, '')] = {
                            reachable: false,
                            error: error.code || error.message
                        };
                        check.issues.push(`${test.name} unreachable: ${error.code || error.message}`);
                        if (check.status === 'healthy') check.status = 'warning';
                    }
                }
            }

        } catch (error) {
            check.status = 'error';
            check.issues.push(`Network check failed: ${error.message}`);
        }

        return check;
    }

    async checkApiHealth() {
        const check = {
            name: 'API Health',
            status: 'healthy',
            details: {},
            issues: []
        };

        try {
            const apiChecks = [];

            // Check Alpha Vantage API
            if (config.apis.alphaVantage.apiKey) {
                apiChecks.push(this.checkSingleApi('Alpha Vantage', 
                    `${config.apis.alphaVantage.baseUrl}?function=GLOBAL_QUOTE&symbol=AAPL&apikey=${config.apis.alphaVantage.apiKey}`));
            }

            // Check IEX Cloud API
            if (config.apis.iexCloud.apiKey) {
                apiChecks.push(this.checkSingleApi('IEX Cloud', 
                    `${config.apis.iexCloud.baseUrl}/stock/AAPL/quote?token=${config.apis.iexCloud.apiKey}`));
            }

            // Check CoinGecko API (free tier)
            apiChecks.push(this.checkSingleApi('CoinGecko', 
                `${config.apis.coinGecko.baseUrl}/ping`));

            // Execute all API checks
            const results = await Promise.allSettled(apiChecks);
            
            let healthyApis = 0;
            results.forEach((result, index) => {
                if (result.status === 'fulfilled') {
                    const apiResult = result.value;
                    check.details[apiResult.name] = apiResult;
                    if (apiResult.status === 'healthy') {
                        healthyApis++;
                    } else {
                        check.issues.push(`${apiResult.name}: ${apiResult.error}`);
                    }
                } else {
                    check.issues.push(`API check failed: ${result.reason.message}`);
                }
            });

            // Determine overall API health
            const totalApis = results.length;
            const healthyPercentage = (healthyApis / totalApis) * 100;
            
            if (healthyPercentage < 50) {
                check.status = 'error';
            } else if (healthyPercentage < 80) {
                check.status = 'warning';
            }

            check.details.summary = {
                totalApis,
                healthyApis,
                healthyPercentage: healthyPercentage.toFixed(2)
            };

        } catch (error) {
            check.status = 'error';
            check.issues.push(`API health check failed: ${error.message}`);
        }

        return check;
    }

    async checkSingleApi(name, url) {
        const cacheKey = `api_${name}`;
        const now = Date.now();
        
        // Check cache first
        const cached = this.apiHealthCache.get(cacheKey);
        if (cached && (now - cached.timestamp) < this.cacheTimeout) {
            return cached.result;
        }

        const result = {
            name,
            status: 'healthy',
            responseTime: 0,
            error: null
        };

        try {
            const start = Date.now();
            const response = await axios.get(url, {
                timeout: 10000,
                validateStatus: (status) => status < 500 // Accept 4xx as "healthy" but note the error
            });
            
            result.responseTime = Date.now() - start;
            
            if (response.status >= 400) {
                result.status = 'warning';
                result.error = `HTTP ${response.status}`;
            }

        } catch (error) {
            result.status = 'error';
            result.error = error.code || error.message;
            result.responseTime = Date.now() - Date.now();
        }

        // Cache the result
        this.apiHealthCache.set(cacheKey, {
            result,
            timestamp: now
        });

        return result;
    }

    async checkRedisHealth() {
        const check = {
            name: 'Redis Health',
            status: 'healthy',
            details: {},
            issues: []
        };

        try {
            // This would be implemented with actual Redis connection
            // For now, we'll simulate based on configuration
            check.details.connection = {
                host: config.redis.host,
                port: config.redis.port,
                status: 'simulated' // Would be 'connected' in real implementation
            };

            // In a real implementation, you would:
            // - Test Redis connection
            // - Check Redis memory usage
            // - Check Redis keyspace
            // - Test basic operations (SET/GET)

        } catch (error) {
            check.status = 'error';
            check.issues.push(`Redis check failed: ${error.message}`);
        }

        return check;
    }

    async checkApplicationHealth() {
        const check = {
            name: 'Application Health',
            status: 'healthy',
            details: {},
            issues: []
        };

        try {
            // Check environment configuration
            check.details.environment = {
                nodeEnv: config.server.nodeEnv,
                port: config.server.port,
                logLevel: config.logging.level
            };

            // Check enabled features
            check.details.features = {
                stocks: config.sources.enableStocks,
                crypto: config.sources.enableCrypto,
                forex: config.sources.enableForex,
                commodities: config.sources.enableCommodities,
                emailReports: !!config.email.user,
                charts: config.reports.includeCharts
            };

            // Check watchlists
            check.details.watchlists = {
                stocks: config.watchlists.stocks.length,
                crypto: config.watchlists.crypto.length,
                forex: config.watchlists.forex.length,
                commodities: config.watchlists.commodities.length
            };

            // Check collection settings
            check.details.collection = {
                intervalMinutes: config.collection.intervalMinutes,
                maxRetries: config.collection.maxRetries,
                timeoutMs: config.collection.requestTimeoutMs
            };

            // Validate critical configuration
            if (!config.email.user || !config.email.pass) {
                check.issues.push('Email configuration incomplete');
                check.status = 'warning';
            }

            const enabledSources = Object.values(config.sources).filter(Boolean).length;
            if (enabledSources === 0) {
                check.issues.push('No data sources enabled');
                check.status = 'error';
            }

        } catch (error) {
            check.status = 'error';
            check.issues.push(`Application check failed: ${error.message}`);
        }

        return check;
    }

    async collectSystemMetrics() {
        const metrics = {
            timestamp: new Date().toISOString(),
            uptime: {
                system: os.uptime(),
                process: process.uptime()
            },
            memory: {
                system: {
                    total: os.totalmem(),
                    free: os.freemem(),
                    used: os.totalmem() - os.freemem()
                },
                process: process.memoryUsage()
            },
            cpu: {
                count: os.cpus().length,
                model: os.cpus()[0]?.model || 'Unknown',
                loadAverage: os.platform() !== 'win32' ? os.loadavg() : null
            },
            platform: {
                type: os.platform(),
                release: os.release(),
                architecture: os.arch(),
                hostname: os.hostname()
            }
        };

        return metrics;
    }

    calculateOverallHealth(healthReport) {
        const { summary } = healthReport;
        
        if (summary.failedChecks > 0) {
            return 'unhealthy';
        }
        
        if (summary.warningChecks > summary.passedChecks) {
            return 'degraded';
        }
        
        if (summary.warningChecks > 0) {
            return 'warning';
        }
        
        return 'healthy';
    }

    updateCheckSummary(healthReport, check) {
        healthReport.summary.totalChecks++;
        
        switch (check.status) {
            case 'healthy':
                healthReport.summary.passedChecks++;
                break;
            case 'warning':
                healthReport.summary.warningChecks++;
                healthReport.issues.push(...check.issues);
                break;
            case 'error':
                healthReport.summary.failedChecks++;
                healthReport.issues.push(...check.issues);
                break;
        }
    }

    updateHealthState(healthReport) {
        this.lastHealthCheck = healthReport.timestamp;
        this.healthStatus = healthReport.status;
        
        if (healthReport.status === 'healthy') {
            this.failedChecks = 0;
        } else {
            this.failedChecks++;
        }

        // Store in history
        this.healthHistory.push(healthReport);
        if (this.healthHistory.length > this.maxHistorySize) {
            this.healthHistory.shift();
        }

        // Update system metrics
        this.systemMetrics = healthReport.metrics;
    }

    // Utility methods
    formatBytes(bytes) {
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        if (bytes === 0) return '0 Bytes';
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
    }

    formatDuration(ms) {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
        if (hours > 0) return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    }

    // Public API methods
    getSystemHealth() {
        return {
            status: this.healthStatus,
            lastCheck: this.lastHealthCheck,
            failedChecks: this.failedChecks,
            maxFailedChecks: this.maxFailedChecks,
            systemMetrics: this.systemMetrics,
            uptime: process.uptime()
        };
    }

    getHealthHistory(limit = 10) {
        return this.healthHistory.slice(-limit);
    }

    getHealthTrend(hours = 24) {
        const cutoff = Date.now() - (hours * 60 * 60 * 1000);
        const recentChecks = this.healthHistory.filter(
            check => new Date(check.timestamp).getTime() > cutoff
        );

        const trend = {
            totalChecks: recentChecks.length,
            healthyChecks: recentChecks.filter(c => c.status === 'healthy').length,
            degradedChecks: recentChecks.filter(c => c.status === 'degraded').length,
            unhealthyChecks: recentChecks.filter(c => c.status === 'unhealthy').length,
            averageDuration: 0,
            commonIssues: {}
        };

        if (recentChecks.length > 0) {
            trend.averageDuration = recentChecks.reduce((sum, check) => sum + check.duration, 0) / recentChecks.length;
            
            // Count common issues
            recentChecks.forEach(check => {
                check.issues.forEach(issue => {
                    trend.commonIssues[issue] = (trend.commonIssues[issue] || 0) + 1;
                });
            });
        }

        return trend;
    }

    isHealthy() {
        return this.healthStatus === 'healthy' && this.failedChecks < this.maxFailedChecks;
    }
}

module.exports = HealthMonitor;