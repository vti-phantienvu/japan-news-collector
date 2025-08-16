/**
 * Alert Service
 * 
 * Intelligent alerting system with customizable thresholds, alert aggregation,
 * and notification management
 */

const logger = require('../utils/logger');
const config = require('../config/config');

class AlertService {
    constructor() {
        this.alertHistory = new Map(); // In-memory storage for recent alerts
        this.alertStats = {
            totalAlerts: 0,
            alertsByType: {},
            alertsBySeverity: {},
            lastAlertTime: null,
            suppressedAlerts: 0
        };
        this.suppressionRules = new Map();
        this.isInitialized = false;
        this.setupSuppressionRules();
    }

    async initialize() {
        try {
            logger.alert('Initializing Alert Service...');
            
            // Load alert configuration
            this.loadAlertConfiguration();
            
            // Setup alert aggregation rules
            this.setupAggregationRules();
            
            // Setup alert cleanup (remove old alerts from memory)
            this.setupCleanupTimer();
            
            this.isInitialized = true;
            logger.alert('Alert Service initialized successfully');
            
        } catch (error) {
            logger.error('Failed to initialize Alert Service:', error);
            throw error;
        }
    }

    loadAlertConfiguration() {
        // Additional alert thresholds beyond config
        this.thresholds = {
            stock: {
                priceMovement: config.alerts.stockThresholdPercent,
                volumeSpike: config.alerts.volumeSpikeThreshold,
                priceVariance: 5.0, // 5% variance between sources
                extremeMovement: 15.0 // 15% movement triggers immediate alert
            },
            crypto: {
                priceMovement24h: config.alerts.cryptoThresholdPercent,
                priceMovement1h: config.alerts.cryptoThresholdPercent / 2,
                volumeSpike: config.alerts.volumeSpikeThreshold,
                priceVariance: 10.0, // 10% variance for crypto (more volatile)
                extremeMovement: 25.0 // 25% movement for crypto
            },
            system: {
                collectionFailureRate: 50.0, // 50% failure rate
                apiFailureRate: 75.0, // 75% API failure rate
                emailFailureRate: 25.0, // 25% email failure rate
                queueBacklog: 100 // 100 jobs in queue
            }
        };

        logger.alert('Alert thresholds loaded', { thresholds: this.thresholds });
    }

    setupSuppressionRules() {
        // Prevent spam by suppressing similar alerts within time windows
        this.suppressionRules.set('PRICE_MOVEMENT', {
            windowMinutes: 15,
            maxAlertsPerWindow: 3
        });
        
        this.suppressionRules.set('VOLUME_SPIKE', {
            windowMinutes: 30,
            maxAlertsPerWindow: 2
        });
        
        this.suppressionRules.set('SYSTEM_ERROR', {
            windowMinutes: 5,
            maxAlertsPerWindow: 1
        });
        
        this.suppressionRules.set('API_FAILURE', {
            windowMinutes: 10,
            maxAlertsPerWindow: 2
        });

        logger.alert('Alert suppression rules configured');
    }

    setupAggregationRules() {
        // Rules for aggregating multiple alerts into summary alerts
        this.aggregationRules = {
            multipleStockMovements: {
                threshold: 5, // 5 or more stock alerts
                windowMinutes: 10,
                alertType: 'MARKET_VOLATILITY'
            },
            multipleCryptoMovements: {
                threshold: 3, // 3 or more crypto alerts
                windowMinutes: 10,
                alertType: 'CRYPTO_VOLATILITY'
            },
            systemFailures: {
                threshold: 3, // 3 or more system failures
                windowMinutes: 5,
                alertType: 'SYSTEM_INSTABILITY'
            }
        };

        logger.alert('Alert aggregation rules configured');
    }

    setupCleanupTimer() {
        // Clean up old alerts every hour
        setInterval(() => {
            this.cleanupOldAlerts();
        }, 60 * 60 * 1000);
    }

    async processAlert(alert, context = {}) {
        try {
            // Validate alert
            if (!this.validateAlert(alert)) {
                logger.warn('Invalid alert received', { alert });
                return null;
            }

            // Enrich alert with additional context
            const enrichedAlert = this.enrichAlert(alert, context);

            // Check suppression rules
            if (this.shouldSuppressAlert(enrichedAlert)) {
                this.alertStats.suppressedAlerts++;
                logger.alert('Alert suppressed', { 
                    type: enrichedAlert.type,
                    symbol: enrichedAlert.data?.symbol 
                });
                return null;
            }

            // Store alert in history
            this.storeAlert(enrichedAlert);

            // Update statistics
            this.updateAlertStats(enrichedAlert);

            // Check for aggregation opportunities
            const aggregatedAlert = this.checkAggregation(enrichedAlert);
            if (aggregatedAlert) {
                logger.alert('Alert aggregated', { 
                    originalType: enrichedAlert.type,
                    aggregatedType: aggregatedAlert.type,
                    count: aggregatedAlert.data.alertCount
                });
                return aggregatedAlert;
            }

            logger.alert('Alert processed', { 
                type: enrichedAlert.type,
                severity: enrichedAlert.severity,
                symbol: enrichedAlert.data?.symbol
            });

            return enrichedAlert;

        } catch (error) {
            logger.error('Failed to process alert:', error);
            throw error;
        }
    }

    validateAlert(alert) {
        if (!alert || typeof alert !== 'object') return false;
        if (!alert.type || typeof alert.type !== 'string') return false;
        if (!alert.message || typeof alert.message !== 'string') return false;
        if (!alert.severity || !['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(alert.severity)) return false;
        return true;
    }

    enrichAlert(alert, context) {
        const enriched = {
            ...alert,
            id: this.generateAlertId(),
            timestamp: new Date().toISOString(),
            context: {
                source: 'financial-data-collector',
                version: require('../../package.json').version,
                environment: config.server.nodeEnv,
                ...context
            }
        };

        // Add severity-based metadata
        switch (alert.severity) {
            case 'CRITICAL':
                enriched.requiresImmediate = true;
                enriched.escalation = true;
                break;
            case 'HIGH':
                enriched.requiresImmediate = true;
                break;
            case 'MEDIUM':
                enriched.requiresReview = true;
                break;
            default:
                enriched.informational = true;
        }

        return enriched;
    }

    shouldSuppressAlert(alert) {
        const rule = this.suppressionRules.get(alert.type);
        if (!rule) return false;

        const alertKey = this.getAlertKey(alert);
        const now = Date.now();
        const windowStart = now - (rule.windowMinutes * 60 * 1000);

        // Get recent alerts of the same type and key
        const recentAlerts = Array.from(this.alertHistory.values())
            .filter(a => 
                a.type === alert.type &&
                this.getAlertKey(a) === alertKey &&
                new Date(a.timestamp).getTime() > windowStart
            );

        return recentAlerts.length >= rule.maxAlertsPerWindow;
    }

    getAlertKey(alert) {
        // Create a unique key for alert suppression based on type and relevant data
        const symbol = alert.data?.symbol || alert.data?.id || 'unknown';
        return `${alert.type}:${symbol}`;
    }

    storeAlert(alert) {
        this.alertHistory.set(alert.id, alert);
        
        // Keep only recent alerts in memory (last 24 hours)
        const dayAgo = Date.now() - (24 * 60 * 60 * 1000);
        for (const [id, storedAlert] of this.alertHistory) {
            if (new Date(storedAlert.timestamp).getTime() < dayAgo) {
                this.alertHistory.delete(id);
            }
        }
    }

    updateAlertStats(alert) {
        this.alertStats.totalAlerts++;
        this.alertStats.lastAlertTime = alert.timestamp;
        
        // Count by type
        this.alertStats.alertsByType[alert.type] = 
            (this.alertStats.alertsByType[alert.type] || 0) + 1;
        
        // Count by severity
        this.alertStats.alertsBySeverity[alert.severity] = 
            (this.alertStats.alertsBySeverity[alert.severity] || 0) + 1;
    }

    checkAggregation(alert) {
        const now = Date.now();
        
        // Check for multiple stock movements
        if (alert.type.includes('PRICE_MOVEMENT') && alert.data?.symbol) {
            const rule = this.aggregationRules.multipleStockMovements;
            const windowStart = now - (rule.windowMinutes * 60 * 1000);
            
            const recentStockAlerts = Array.from(this.alertHistory.values())
                .filter(a => 
                    a.type.includes('PRICE_MOVEMENT') &&
                    a.data?.type === 'stock' &&
                    new Date(a.timestamp).getTime() > windowStart
                );

            if (recentStockAlerts.length >= rule.threshold) {
                return this.createAggregatedAlert(rule.alertType, recentStockAlerts, 'MARKET_VOLATILITY');
            }
        }

        // Check for multiple crypto movements
        if (alert.type.includes('PRICE_MOVEMENT') && alert.data?.type === 'crypto') {
            const rule = this.aggregationRules.multipleCryptoMovements;
            const windowStart = now - (rule.windowMinutes * 60 * 1000);
            
            const recentCryptoAlerts = Array.from(this.alertHistory.values())
                .filter(a => 
                    a.type.includes('PRICE_MOVEMENT') &&
                    a.data?.type === 'crypto' &&
                    new Date(a.timestamp).getTime() > windowStart
                );

            if (recentCryptoAlerts.length >= rule.threshold) {
                return this.createAggregatedAlert(rule.alertType, recentCryptoAlerts, 'CRYPTO_VOLATILITY');
            }
        }

        // Check for system failures
        if (alert.type.includes('SYSTEM') || alert.type.includes('ERROR')) {
            const rule = this.aggregationRules.systemFailures;
            const windowStart = now - (rule.windowMinutes * 60 * 1000);
            
            const recentSystemAlerts = Array.from(this.alertHistory.values())
                .filter(a => 
                    (a.type.includes('SYSTEM') || a.type.includes('ERROR')) &&
                    new Date(a.timestamp).getTime() > windowStart
                );

            if (recentSystemAlerts.length >= rule.threshold) {
                return this.createAggregatedAlert(rule.alertType, recentSystemAlerts, 'SYSTEM_INSTABILITY');
            }
        }

        return null;
    }

    createAggregatedAlert(type, alerts, category) {
        const severity = this.calculateAggregatedSeverity(alerts);
        const symbols = [...new Set(alerts.map(a => a.data?.symbol || a.data?.id).filter(Boolean))];
        
        return {
            id: this.generateAlertId(),
            type,
            category,
            severity,
            message: `Multiple ${category.toLowerCase()} alerts detected: ${symbols.length} assets affected`,
            data: {
                alertCount: alerts.length,
                affectedAssets: symbols.length,
                symbols: symbols.slice(0, 10), // Limit to first 10
                timeWindow: alerts.length > 0 ? {
                    start: Math.min(...alerts.map(a => new Date(a.timestamp).getTime())),
                    end: Math.max(...alerts.map(a => new Date(a.timestamp).getTime()))
                } : null,
                averageSeverity: this.calculateAverageSeverity(alerts)
            },
            timestamp: new Date().toISOString(),
            aggregated: true,
            sourceAlerts: alerts.map(a => a.id)
        };
    }

    calculateAggregatedSeverity(alerts) {
        const severityScores = { 'LOW': 1, 'MEDIUM': 2, 'HIGH': 3, 'CRITICAL': 4 };
        const avgScore = alerts.reduce((sum, alert) => 
            sum + (severityScores[alert.severity] || 1), 0) / alerts.length;
        
        if (avgScore >= 3.5) return 'CRITICAL';
        if (avgScore >= 2.5) return 'HIGH';
        if (avgScore >= 1.5) return 'MEDIUM';
        return 'LOW';
    }

    calculateAverageSeverity(alerts) {
        const severityScores = { 'LOW': 1, 'MEDIUM': 2, 'HIGH': 3, 'CRITICAL': 4 };
        return alerts.reduce((sum, alert) => 
            sum + (severityScores[alert.severity] || 1), 0) / alerts.length;
    }

    async logAlerts(alerts, collectionId) {
        try {
            alerts.forEach(alert => {
                logger.alert('Collection alert logged', {
                    collectionId,
                    alertId: alert.id || 'unknown',
                    type: alert.type,
                    severity: alert.severity,
                    symbol: alert.data?.symbol || alert.data?.id,
                    message: alert.message
                });
            });

            // Store summary for monitoring
            const summary = {
                collectionId,
                totalAlerts: alerts.length,
                alertsByType: this.groupAlertsByType(alerts),
                alertsBySeverity: this.groupAlertsBySeverity(alerts),
                timestamp: new Date().toISOString()
            };

            logger.alert('Alert summary logged', summary);
            
        } catch (error) {
            logger.error('Failed to log alerts:', error);
            throw error;
        }
    }

    async logSystemAlert(alertData) {
        try {
            const systemAlert = {
                id: this.generateAlertId(),
                type: 'SYSTEM_ALERT',
                severity: alertData.severity?.toUpperCase() || 'HIGH',
                title: alertData.title,
                message: alertData.message,
                timestamp: new Date().toISOString(),
                context: {
                    jobId: alertData.jobId,
                    source: 'system'
                }
            };

            this.storeAlert(systemAlert);
            this.updateAlertStats(systemAlert);

            logger.alert('System alert logged', {
                alertId: systemAlert.id,
                title: systemAlert.title,
                severity: systemAlert.severity
            });

        } catch (error) {
            logger.error('Failed to log system alert:', error);
            throw error;
        }
    }

    async sendSystemAlert(title, message, severity = 'HIGH') {
        try {
            const alert = {
                type: 'SYSTEM_ALERT',
                severity: severity.toUpperCase(),
                message: `${title}: ${message}`,
                data: {
                    title,
                    originalMessage: message,
                    source: 'system'
                }
            };

            const processedAlert = await this.processAlert(alert);
            
            if (processedAlert) {
                logger.alert('System alert sent', {
                    title,
                    severity,
                    alertId: processedAlert.id
                });
                return processedAlert;
            }

            return null;

        } catch (error) {
            logger.error('Failed to send system alert:', error);
            throw error;
        }
    }

    // Utility methods
    groupAlertsByType(alerts) {
        return alerts.reduce((acc, alert) => {
            acc[alert.type] = (acc[alert.type] || 0) + 1;
            return acc;
        }, {});
    }

    groupAlertsBySeverity(alerts) {
        return alerts.reduce((acc, alert) => {
            acc[alert.severity] = (acc[alert.severity] || 0) + 1;
            return acc;
        }, {});
    }

    generateAlertId() {
        return `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    cleanupOldAlerts() {
        const dayAgo = Date.now() - (24 * 60 * 60 * 1000);
        let cleaned = 0;

        for (const [id, alert] of this.alertHistory) {
            if (new Date(alert.timestamp).getTime() < dayAgo) {
                this.alertHistory.delete(id);
                cleaned++;
            }
        }

        if (cleaned > 0) {
            logger.alert('Old alerts cleaned up', { cleaned, remaining: this.alertHistory.size });
        }
    }

    // Public API methods
    getAlertStats() {
        return {
            ...this.alertStats,
            currentAlerts: this.alertHistory.size,
            suppressionRules: Array.from(this.suppressionRules.keys()),
            aggregationRules: Object.keys(this.aggregationRules)
        };
    }

    getRecentAlerts(hours = 24) {
        const cutoff = Date.now() - (hours * 60 * 60 * 1000);
        return Array.from(this.alertHistory.values())
            .filter(alert => new Date(alert.timestamp).getTime() > cutoff)
            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }

    getAlertsByType(type, hours = 24) {
        return this.getRecentAlerts(hours)
            .filter(alert => alert.type === type);
    }

    getAlertsBySeverity(severity, hours = 24) {
        return this.getRecentAlerts(hours)
            .filter(alert => alert.severity === severity);
    }

    async performHealthCheck() {
        const health = {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            alertsInMemory: this.alertHistory.size,
            stats: this.alertStats,
            issues: []
        };

        try {
            // Check alert rate
            const recentAlerts = this.getRecentAlerts(1); // Last hour
            if (recentAlerts.length > 50) {
                health.issues.push(`High alert rate: ${recentAlerts.length} alerts in last hour`);
                health.status = 'degraded';
            }

            // Check critical alerts
            const criticalAlerts = this.getAlertsBySeverity('CRITICAL', 1);
            if (criticalAlerts.length > 0) {
                health.issues.push(`${criticalAlerts.length} critical alerts in last hour`);
                health.status = 'degraded';
            }

            // Check suppression rate
            if (this.alertStats.totalAlerts > 0) {
                const suppressionRate = (this.alertStats.suppressedAlerts / this.alertStats.totalAlerts) * 100;
                if (suppressionRate > 30) {
                    health.issues.push(`High suppression rate: ${suppressionRate.toFixed(1)}%`);
                }
            }

        } catch (error) {
            health.status = 'unhealthy';
            health.issues.push(`Health check failed: ${error.message}`);
        }

        return health;
    }
}

module.exports = AlertService;