import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["sharp"],
  htmlLimitedBots:
    /[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Facebot|meta-externalagent|meta-externalfetcher|Instagram|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|TelegramBot|Zalo|ZaloPC|Line|Viber|Pinterest|SkypeUriPreview|Yeti|googleweblight|curl|python-requests/i,
};

export default nextConfig;
