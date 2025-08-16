/**
 * AI/Tech Trend Collector
 * 
 * Collects trending AI and Technology keywords from multiple sources
 */

const axios = require('axios');
const logger = require('../utils/logger');
const config = require('../config/config');

class TrendCollector {
    constructor() {
        this.sources = {
            reddit: { enabled: true },
            hackernews: { enabled: true },
            github: { enabled: true },
            twitter: { enabled: true },
            news: { enabled: true }
        };
        this.rateLimiters = new Map();
        this.initializeRateLimiters();
    }

    initializeRateLimiters() {
        Object.keys(this.sources).forEach(source => {
            this.rateLimiters.set(source, {
                requests: [],
                limit: 100 // requests per minute
            });
        });
    }

    async checkRateLimit(source) {
        const limiter = this.rateLimiters.get(source);
        if (!limiter) return true;

        const now = Date.now();
        const oneMinuteAgo = now - 60000;
        
        limiter.requests = limiter.requests.filter(time => time > oneMinuteAgo);
        
        if (limiter.requests.length >= limiter.limit) {
            const waitTime = limiter.requests[0] - oneMinuteAgo;
            logger.warn(`Rate limit reached for ${source}, waiting ${waitTime}ms`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
            return this.checkRateLimit(source);
        }
        
        limiter.requests.push(now);
        return true;
    }

    async collectTrendingTopics() {
        logger.collection('Starting AI/Tech trend collection');
        
        const results = {
            timestamp: new Date().toISOString(),
            trends: [],
            sources: {},
            errors: []
        };

        try {
            // Collect from multiple sources in parallel
            const sourcePromises = [
                this.collectFromReddit(),
                this.collectFromHackerNews(),
                this.collectFromGitHub(),
                this.collectFromNewsAPI(),
                this.collectFromTechCrunch()
            ];

            const sourceResults = await Promise.allSettled(sourcePromises);
            
            sourceResults.forEach((result, index) => {
                const sourceName = ['reddit', 'hackernews', 'github', 'newsapi', 'techcrunch'][index];
                
                if (result.status === 'fulfilled' && result.value) {
                    results.sources[sourceName] = result.value;
                } else {
                    logger.warn(`Failed to collect from ${sourceName}`, {
                        error: result.reason?.message || 'Unknown error'
                    });
                    results.errors.push({
                        source: sourceName,
                        error: result.reason?.message || 'Unknown error'
                    });
                }
            });

            // Analyze and rank trends
            results.trends = this.analyzeTrends(results.sources);
            
            logger.collection('Trend collection completed', {
                totalTrends: results.trends.length,
                sourcesUsed: Object.keys(results.sources).length,
                errors: results.errors.length
            });

            return results;
        } catch (error) {
            logger.error('Trend collection failed', error);
            throw error;
        }
    }

    async collectFromReddit() {
        try {
            await this.checkRateLimit('reddit');
            
            const timer = logger.time('Reddit-AI');
            
            // Get hot posts from Japan IT economic/political subreddits
            const subreddits = ['japan', 'japanfinance', 'japanbusiness', 'technology', 'investing'];
            const posts = [];
            
            for (const subreddit of subreddits) {
                try {
                    const response = await axios.get(`https://www.reddit.com/r/${subreddit}/hot.json?limit=10`, {
                        headers: {
                            'User-Agent': 'AI-Trend-Collector/1.0'
                        },
                        timeout: 10000
                    });
                    
                    const subredditPosts = response.data.data.children.map(post => ({
                        title: post.data.title,
                        score: post.data.score,
                        comments: post.data.num_comments,
                        url: `https://reddit.com${post.data.permalink}`,
                        subreddit: post.data.subreddit,
                        created: new Date(post.data.created_utc * 1000).toISOString(),
                        source: 'Reddit'
                    }));
                    
                    posts.push(...subredditPosts);
                } catch (error) {
                    logger.warn(`Failed to fetch from r/${subreddit}:`, error.message);
                }
            }
            
            timer.end();
            return posts;
        } catch (error) {
            logger.error('Reddit collection failed:', error);
            throw error;
        }
    }

    async collectFromHackerNews() {
        try {
            await this.checkRateLimit('hackernews');
            
            const timer = logger.time('HackerNews');
            
            // Get top stories from Hacker News
            const topStoriesResponse = await axios.get('https://hacker-news.firebaseio.com/v0/topstories.json', {
                timeout: 10000
            });
            
            const topStoryIds = topStoriesResponse.data.slice(0, 20);
            const stories = [];
            
            // Get details for each story
            for (const id of topStoryIds) {
                try {
                    const storyResponse = await axios.get(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, {
                        timeout: 5000
                    });
                    
                    const story = storyResponse.data;
                    if (story && story.title) {
                        // Filter for AI/Tech related content
                        const isRelevant = this.isTechRelated(story.title);
                        if (isRelevant) {
                            stories.push({
                                title: story.title,
                                score: story.score || 0,
                                comments: story.descendants || 0,
                                url: story.url || `https://news.ycombinator.com/item?id=${id}`,
                                created: new Date(story.time * 1000).toISOString(),
                                source: 'Hacker News'
                            });
                        }
                    }
                } catch (error) {
                    logger.warn(`Failed to fetch HN story ${id}:`, error.message);
                }
            }
            
            timer.end();
            return stories;
        } catch (error) {
            logger.error('Hacker News collection failed:', error);
            throw error;
        }
    }

    async collectFromGitHub() {
        try {
            await this.checkRateLimit('github');
            
            const timer = logger.time('GitHub');
            
            // Search for Japan IT economic/political repositories
            const queries = [
                'Japan IT industry',
                'Japanese technology', 
                'Tokyo tech',
                'Japan fintech',
                'Japan startup'
            ];
            
            const repos = [];
            
            for (const query of queries) {
                try {
                    const response = await axios.get('https://api.github.com/search/repositories', {
                        params: {
                            q: `${query} created:>=${new Date(Date.now() - 24*60*60*1000).toISOString().split('T')[0]}`,
                            sort: 'stars',
                            order: 'desc',
                            per_page: 5
                        },
                        timeout: 10000
                    });
                    
                    const queryRepos = response.data.items.map(repo => ({
                        title: repo.full_name,
                        description: repo.description,
                        stars: repo.stargazers_count,
                        language: repo.language,
                        url: repo.html_url,
                        created: repo.created_at,
                        source: 'GitHub'
                    }));
                    
                    repos.push(...queryRepos);
                } catch (error) {
                    logger.warn(`Failed to search GitHub for "${query}":`, error.message);
                }
            }
            
            timer.end();
            return repos;
        } catch (error) {
            logger.error('GitHub collection failed:', error);
            throw error;
        }
    }

    async collectFromNewsAPI() {
        try {
            await this.checkRateLimit('newsapi');
            
            const timer = logger.time('NewsAPI');
            
            // Get Japan IT economic/political news from the last 24 hours
            const response = await axios.get('https://newsapi.org/v2/everything', {
                params: {
                    q: 'Japan IT OR Japanese technology OR Tokyo tech OR Japan economy OR Japan government OR Softbank OR Nintendo OR Sony',
                    language: 'en',
                    sortBy: 'popularity',
                    from: new Date(Date.now() - 24*60*60*1000).toISOString().split('T')[0],
                    pageSize: 20,
                    apiKey: 'demo' // Using demo - in production you'd need a real API key
                },
                timeout: 10000
            });
            
            const articles = response.data.articles?.map(article => ({
                title: article.title,
                description: article.description,
                url: article.url,
                source: article.source.name,
                publishedAt: article.publishedAt,
                author: article.author
            })) || [];
            
            timer.end();
            return articles;
        } catch (error) {
            logger.warn('NewsAPI collection failed (using demo key):', error.message);
            return [];
        }
    }

    async collectFromTechCrunch() {
        try {
            await this.checkRateLimit('techcrunch');
            
            const timer = logger.time('TechCrunch');
            
            // Get TechCrunch Japan IT articles via RSS (as JSON alternative)
            const response = await axios.get('https://techcrunch.com/wp-json/wp/v2/posts', {
                params: {
                    search: 'Japan OR Japanese technology OR Softbank OR Nintendo',
                    per_page: 10,
                    _fields: 'title,link,excerpt,date'
                },
                timeout: 10000
            });
            
            const articles = response.data.map(article => ({
                title: article.title.rendered,
                description: article.excerpt.rendered.replace(/<[^>]*>/g, '').trim(),
                url: article.link,
                publishedAt: article.date,
                source: 'TechCrunch'
            }));
            
            timer.end();
            return articles;
        } catch (error) {
            logger.warn('TechCrunch collection failed:', error.message);
            return [];
        }
    }

    isTechRelated(title) {
        const keywords = [
            // Japan IT & Economic Keywords
            'japan', 'japanese', 'tokyo', 'osaka', 'nihon', 'nippon',
            'softbank', 'nintendo', 'sony', 'rakuten', 'ntt', 'mitsubishi',
            'toyota', 'honda', 'panasonic', 'toshiba', 'fujitsu', 'canon',
            
            // Japan IT Industry
            'japan it', 'japanese technology', 'tokyo tech', 'japan software',
            'japan fintech', 'japan startup', 'japan digital', 'japan ai',
            'meti japan', 'japan digital agency', 'japan venture capital',
            
            // Economic & Political Terms
            'japan economy', 'japanese economy', 'japan gdp', 'japan market',
            'japan government', 'japan policy', 'japan investment', 'japan trade',
            'yen', 'boj', 'bank of japan', 'japan finance', 'tokyo stock exchange',
            
            // General Tech (kept for broader coverage)
            'technology', 'tech', 'software', 'digital', 'innovation',
            'startup', 'investment', 'economy', 'market', 'finance',
            
            // Political & Government
            'ldp', 'liberal democratic party', 'fumio kishida', 'prime minister',
            'diet', 'parliament', 'ministry', 'cabinet', 'policy', 'regulation',
            
            // Financial Markets & Banking
            'nikkei', 'topix', 'jgb', 'yield', 'inflation', 'deflation',
            'megabank', 'regional bank', 'fintech', 'cryptocurrency regulation',
            
            // International Relations & Trade
            'us japan', 'china japan', 'korea japan', 'asean', 'rcep', 'cptpp',
            'export', 'import', 'trade deficit', 'tariff', 'sanctions',
            
            // Industry & Business
            'keiretsu', 'zaibatsu', 'salaryman', 'lifetime employment',
            'merger', 'acquisition', 'ipo', 'restructuring', 'automation'
        ];
        
        const titleLower = title.toLowerCase();
        return keywords.some(keyword => titleLower.includes(keyword.toLowerCase()));
    }

    analyzeTrends(sources) {
        const allItems = [];
        
        // Collect all items from sources
        Object.entries(sources).forEach(([sourceName, items]) => {
            if (Array.isArray(items)) {
                items.forEach(item => {
                    allItems.push({
                        ...item,
                        sourceType: sourceName
                    });
                });
            }
        });
        
        // Extract keywords and rank them
        const keywordCounts = new Map();
        const trends = [];
        
        allItems.forEach(item => {
            const text = `${item.title} ${item.description || ''}`.toLowerCase();
            const keywords = this.extractKeywords(text);
            
            keywords.forEach(keyword => {
                if (!keywordCounts.has(keyword)) {
                    keywordCounts.set(keyword, {
                        keyword,
                        count: 0,
                        sources: new Set(),
                        items: []
                    });
                }
                
                const trend = keywordCounts.get(keyword);
                trend.count++;
                trend.sources.add(item.sourceType);
                trend.items.push(item);
            });
        });
        
        // Convert to array and sort by relevance score
        const sortedTrends = Array.from(keywordCounts.values())
            .map(trend => {
                const trendWithArraySources = {
                    ...trend,
                    sources: Array.from(trend.sources)
                };
                return {
                    ...trendWithArraySources,
                    relevanceScore: this.calculateRelevanceScore(trendWithArraySources)
                };
            })
            .sort((a, b) => b.relevanceScore - a.relevanceScore)
            .slice(0, 5); // Top 5 trends
        
        return sortedTrends.map(trend => ({
            keyword: trend.keyword,
            count: trend.count,
            sources: trend.sources,
            relevanceScore: trend.relevanceScore,
            sampleItems: trend.items.slice(0, 3).map(item => ({
                ...item,
                url: item.url || item.link || item.permalink || '#'
            })),
            description: this.generateTrendDescription(trend),
            topArticles: trend.items.slice(0, 3).map(item => ({
                title: item.title,
                url: item.url || item.link || item.permalink || '#',
                source: item.sourceType
            }))
        }));
    }

    extractKeywords(text) {
        const japanItKeywords = [
            // Japan Major Companies
            'softbank', 'nintendo', 'sony', 'rakuten', 'ntt', 'mitsubishi', 'toyota', 
            'honda', 'panasonic', 'toshiba', 'fujitsu', 'canon', 'hitachi', 'sharp',
            
            // Japan IT & Tech
            'japan it', 'japanese technology', 'tokyo tech', 'japan software', 'japan ai',
            'japan startup', 'japan fintech', 'japan digital', 'meti japan', 'digital agency',
            
            // Economic Terms
            'japan economy', 'japanese economy', 'japan gdp', 'japan growth', 'yen',
            'bank of japan', 'boj', 'japan finance', 'japan investment', 'japan market',
            
            // Political & Policy
            'japan government', 'japan policy', 'kishida', 'ldp', 'diet', 'ministry',
            'regulation', 'japan trade', 'japan export', 'japan import',
            
            // Financial Markets
            'nikkei', 'topix', 'tokyo stock exchange', 'japan bond', 'jgb',
            'japan banking', 'megabank', 'regional bank',
            
            // International Relations
            'us japan', 'china japan', 'korea japan', 'asean', 'rcep', 'cptpp',
            'trade war', 'sanctions', 'diplomacy',
            
            // Geographic & Regional
            'tokyo', 'osaka', 'kyoto', 'nagoya', 'yokohama', 'kobe', 'sendai',
            'kansai', 'kanto', 'kyushu', 'shikoku', 'hokkaido',
            
            // General Economic/Tech Terms (for broader coverage)
            'technology', 'economy', 'market', 'finance', 'investment', 'startup',
            'innovation', 'digital', 'automation', 'ai', 'blockchain', 'fintech'
        ];
        
        const found = [];
        japanItKeywords.forEach(keyword => {
            // Escape special regex characters
            const escapedKeyword = keyword.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            // Use word boundary regex to match whole words only
            const regex = new RegExp(`\\b${escapedKeyword}\\b`, 'i');
            if (regex.test(text.toLowerCase())) {
                found.push(keyword);
            }
        });
        
        // Filter out keywords that are too short (less than 3 characters) unless they are known tech terms
        const allowedShortTerms = ['ai', 'ml', 'js', 'ui', 'ux', 'db', 'os', 'io', 'ar', 'vr', '5g'];
        const filteredFound = found.filter(keyword => {
            return keyword.length >= 3 || allowedShortTerms.includes(keyword.toLowerCase());
        });
        
        return filteredFound;
    }

    calculateRelevanceScore(trend) {
        let score = 0;
        
        // Base score from count
        score += trend.count * 10;
        
        // Bonus for multiple sources
        score += trend.sources.length * 5;
        
        // Bonus for high-value sources
        if (trend.sources.includes('hackernews')) score += 15;
        if (trend.sources.includes('github')) score += 10;
        if (trend.sources.includes('reddit')) score += 8;
        
        // Bonus for recent items
        const recentItems = trend.items.filter(item => {
            const itemTime = new Date(item.created || item.publishedAt);
            const hoursSinceCreated = (Date.now() - itemTime.getTime()) / (1000 * 60 * 60);
            return hoursSinceCreated < 12; // Within 12 hours
        });
        score += recentItems.length * 3;
        
        return score;
    }

    generateTrendDescription(trend) {
        const keyword = trend.keyword;
        const items = trend.items.slice(0, 8); // Use more items for better analysis
        const sources = trend.sources.join(', ');
        
        // Analyze content themes and extract key insights
        const contentAnalysis = this.analyzeContentDepth(items);
        const keyInsights = this.extractKeyInsights(items, keyword);
        const technicalDetails = this.extractTechnicalDetails(items);
        const impactAndTrends = this.extractImpactAndTrends(items);
        
        // Build comprehensive description
        let description = `🔍 <b>Phân tích xu hướng "${keyword}"</b>\n`;
        // Overview
        description += `Xu hướng này đang được thảo luận sôi nổi trên ${sources} với ${trend.count} lần xuất hiện trong 24h qua.\n`;
        
        // Key insights and developments
        if (keyInsights.length > 0) {
            description += `\n<b>📈 Những diễn biến chính:</b>\n`;
            keyInsights.forEach((insight, index) => {
                description += `${index + 1}. ${insight}\n`;
            });
        }
        
        // Technical details and features
        if (technicalDetails.length > 0) {
            description += `\n<b>⚙️ Chi tiết kỹ thuật:</b>\n`;
            technicalDetails.forEach((detail, index) => {
                description += `• ${detail}\n`;
            });
        }
        
        // Impact and future trends
        if (impactAndTrends.length > 0) {
            description += `\n<b>🚀 Tác động và xu hướng:</b>\n`;
            impactAndTrends.forEach((impact, index) => {
                description += `• ${impact}\n`;
            });
        }
        
        // Content analysis summary
        if (contentAnalysis.summary) {
            description += `\n<b>💡 Tóm tắt nội dung:</b> ${contentAnalysis.summary}\n`;
        }
        
        // Add specific examples with context
        const detailedExamples = this.getDetailedExamples(items);
        if (detailedExamples.length > 0) {
            description += `\n<b>📚 Ví dụ cụ thể:</b>\n`;
            detailedExamples.forEach((example, index) => {
                description += `${index + 1}. <b>${example.title}</b>\n   ${example.context}\n`;
            });
        }
        
        return description;
    }
    
    extractThemes(items) {
        const themes = new Set();
        
        items.forEach(item => {
            const text = `${item.title} ${item.description || ''}`.toLowerCase();
            
            // Extract common AI/Tech themes
            if (text.includes('breakthrough') || text.includes('new') || text.includes('launch')) {
                themes.add('đột phá mới');
            }
            if (text.includes('open source') || text.includes('github')) {
                themes.add('mã nguồn mở');
            }
            if (text.includes('api') || text.includes('framework') || text.includes('library')) {
                themes.add('công cụ phát triển');
            }
            if (text.includes('model') || text.includes('training') || text.includes('dataset')) {
                themes.add('mô hình AI');
            }
            if (text.includes('security') || text.includes('privacy')) {
                themes.add('bảo mật');
            }
            if (text.includes('performance') || text.includes('speed') || text.includes('optimization')) {
                themes.add('tối ưu hóa');
            }
        });
        
        return Array.from(themes).slice(0, 3); // Maximum 3 themes
    }
    
    analyzeContentDepth(items) {
        const allText = items.map(item => `${item.title} ${item.description || ''}`).join(' ').toLowerCase();
        const wordCount = allText.split(' ').length;
        
        // Analyze content themes
        const themeAnalysis = {
            hasBreakthrough: allText.includes('breakthrough') || allText.includes('revolutionary') || allText.includes('new'),
            hasLaunch: allText.includes('launch') || allText.includes('release') || allText.includes('announce'),
            hasUpdate: allText.includes('update') || allText.includes('upgrade') || allText.includes('improve'),
            hasProblem: allText.includes('issue') || allText.includes('problem') || allText.includes('bug') || allText.includes('error'),
            hasOpenSource: allText.includes('open source') || allText.includes('github') || allText.includes('repository'),
            hasAPI: allText.includes('api') || allText.includes('integration') || allText.includes('sdk'),
            hasPerformance: allText.includes('performance') || allText.includes('speed') || allText.includes('optimization'),
            hasSecurity: allText.includes('security') || allText.includes('privacy') || allText.includes('vulnerability')
        };
        
        // Generate summary based on themes
        let summary = '';
        const themes = [];
        
        if (themeAnalysis.hasBreakthrough) themes.push('đột phá công nghệ');
        if (themeAnalysis.hasLaunch) themes.push('ra mắt sản phẩm mới');
        if (themeAnalysis.hasUpdate) themes.push('cập nhật và cải tiến');
        if (themeAnalysis.hasProblem) themes.push('giải quyết vấn đề kỹ thuật');
        if (themeAnalysis.hasOpenSource) themes.push('phát triển mã nguồn mở');
        if (themeAnalysis.hasAPI) themes.push('tích hợp API và công cụ');
        if (themeAnalysis.hasPerformance) themes.push('tối ưu hiệu suất');
        if (themeAnalysis.hasSecurity) themes.push('bảo mật và quyền riêng tư');
        
        if (themes.length > 0) {
            summary = `Nội dung tập trung vào ${themes.slice(0, 3).join(', ')}.`;
        }
        
        return { summary, themes: themeAnalysis, wordCount };
    }
    
    extractKeyInsights(items, keyword) {
        const insights = [];
        
        items.forEach(item => {
            const title = item.title.toLowerCase();
            const description = (item.description || '').toLowerCase();
            const fullText = `${title} ${description}`;
            
            // Extract specific insights based on content patterns
            if (fullText.includes('new') || fullText.includes('launch') || fullText.includes('announce')) {
                const productMatch = fullText.match(/(new|launch|announce)\\s+([\\w\\s]+?)(?:\\.|,|;|$)/i);
                if (productMatch && productMatch[2]) {
                    insights.push(`Ra mắt ${productMatch[2].trim()}: ${item.title}`);
                }
            }
            
            if (fullText.includes('breakthrough') || fullText.includes('revolutionary')) {
                insights.push(`Đột phá công nghệ: ${item.title}`);
            }
            
            if (fullText.includes('update') || fullText.includes('version')) {
                insights.push(`Cập nhật quan trọng: ${item.title}`);
            }
            
            if (fullText.includes('issue') || fullText.includes('bug') || fullText.includes('fix')) {
                insights.push(`Giải quyết vấn đề: ${item.title}`);
            }
            
            if (fullText.includes('acquire') || fullText.includes('buy') || fullText.includes('purchase')) {
                insights.push(`Thương vụ M&A: ${item.title}`);
            }
            
            if (fullText.includes('funding') || fullText.includes('investment') || fullText.includes('raise')) {
                insights.push(`Đầu tư và gọi vốn: ${item.title}`);
            }
        });
        
        return insights.slice(0, 5); // Top 5 insights
    }
    
    extractTechnicalDetails(items) {
        const details = [];
        
        items.forEach(item => {
            const fullText = `${item.title} ${item.description || ''}`.toLowerCase();
            
            // Extract technical specifications
            const techPatterns = [
                /([0-9.]+)\\s*(gb|tb|mb)\\s*(ram|memory|storage)/gi,
                /([0-9.]+)\\s*(ghz|mhz)\\s*(processor|cpu)/gi,
                /(python|javascript|react|node|api|sdk|framework|library)/gi,
                /(docker|kubernetes|cloud|aws|azure|gcp)/gi,
                /(ai|ml|deep learning|neural network|llm|gpt)/gi,
                /(open source|github|repository|code)/gi
            ];
            
            techPatterns.forEach(pattern => {
                const matches = fullText.match(pattern);
                if (matches) {
                    matches.forEach(match => {
                        if (!details.some(d => d.toLowerCase().includes(match.toLowerCase()))) {
                            details.push(`Công nghệ: ${match} (từ "${item.title}")`);
                        }
                    });
                }
            });
            
            // Extract specific technical mentions
            if (fullText.includes('api')) details.push(`Tích hợp API được đề cập trong "${item.title}"`);
            if (fullText.includes('open source')) details.push(`Dự án mã nguồn mở: "${item.title}"`);
            if (fullText.includes('algorithm')) details.push(`Thuật toán mới được thảo luận: "${item.title}"`);
            if (fullText.includes('model')) details.push(`Mô hình AI/ML: "${item.title}"`);
        });
        
        return details.slice(0, 6); // Top 6 technical details
    }
    
    extractImpactAndTrends(items) {
        const impacts = [];
        
        items.forEach(item => {
            const fullText = `${item.title} ${item.description || ''}`.toLowerCase();
            
            // Market impact
            if (fullText.includes('market') || fullText.includes('industry') || fullText.includes('business')) {
                impacts.push(`Tác động thị trường: Được thảo luận trong "${item.title}"`);
            }
            
            // Future implications
            if (fullText.includes('future') || fullText.includes('trend') || fullText.includes('predict')) {
                impacts.push(`Xu hướng tương lai: "${item.title}" đề cập đến định hướng phát triển`);
            }
            
            // Developer community impact
            if (fullText.includes('developer') || fullText.includes('community') || fullText.includes('adoption')) {
                impacts.push(`Tác động cộng đồng: "${item.title}" ảnh hưởng đến developers`);
            }
            
            // Performance implications
            if (fullText.includes('performance') || fullText.includes('speed') || fullText.includes('efficiency')) {
                impacts.push(`Cải thiện hiệu suất: "${item.title}" mang lại tối ưu hóa`);
            }
            
            // Security implications
            if (fullText.includes('security') || fullText.includes('privacy') || fullText.includes('vulnerability')) {
                impacts.push(`Tác động bảo mật: "${item.title}" liên quan đến vấn đề an toàn`);
            }
            
            // Economic impact
            if (fullText.includes('cost') || fullText.includes('price') || fullText.includes('free') || fullText.includes('revenue')) {
                impacts.push(`Tác động kinh tế: "${item.title}" ảnh hưởng đến chi phí/doanh thu`);
            }
        });
        
        return impacts.slice(0, 5); // Top 5 impacts
    }
    
    getDetailedExamples(items) {
        return items.slice(0, 3).map(item => {
            const title = item.title;
            const description = item.description || '';
            const source = item.sourceType;
            
            // Generate context based on content
            let context = '';
            const fullText = `${title} ${description}`.toLowerCase();
            
            if (fullText.includes('new') || fullText.includes('launch')) {
                context = `Thông tin về sản phẩm/tính năng mới được công bố, với các chi tiết về `;
            } else if (fullText.includes('update') || fullText.includes('version')) {
                context = `Cập nhật quan trọng với các cải tiến về `;
            } else if (fullText.includes('issue') || fullText.includes('bug')) {
                context = `Thảo luận về vấn đề kỹ thuật và giải pháp liên quan đến `;
            } else if (fullText.includes('open source') || fullText.includes('github')) {
                context = `Dự án mã nguồn mở được cộng đồng quan tâm, tập trung vào `;
            } else {
                context = `Nội dung thảo luận chung về `;
            }
            
            // Add specific context based on keywords found
            const keywords = [];
            if (fullText.includes('ai') || fullText.includes('artificial intelligence')) keywords.push('AI/Machine Learning');
            if (fullText.includes('python')) keywords.push('Python programming');
            if (fullText.includes('javascript')) keywords.push('JavaScript development');
            if (fullText.includes('api')) keywords.push('API integration');
            if (fullText.includes('cloud')) keywords.push('Cloud computing');
            if (fullText.includes('security')) keywords.push('cybersecurity');
            
            context += keywords.length > 0 ? keywords.join(', ') : 'công nghệ và development';
            context += `.`;
            
            // Add source and engagement info
            context += `\n   📍 <b>Nguồn:</b> ${source.charAt(0).toUpperCase() + source.slice(1)} | 💬 Thu hút sự chú ý của cộng đồng tech`;
            
            if (description && description.length > 0) {
                const cleanDesc = description.substring(0, 100).replace(/\n/g, ' ').trim();
                context += `\n   📝 <b>Chi tiết:</b> ${cleanDesc}${description.length > 100 ? '...' : ''}`;
            }
            
            return { title, context };
        });
    }
}

module.exports = TrendCollector;