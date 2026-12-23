import 'server-only';

import { prisma } from './prisma';
import { PublicSettingsData, SettingsData } from '../types';
import { unstable_noStore as noStore } from 'next/cache';
import { cache } from 'react';
import { isInstalled } from './is-installed';
import { encrypt, decrypt } from './crypto';
import { normalizeProactiveWelcomeConfig } from './proactive-welcome-config';

function maskString(str: string | null | undefined): string | undefined {
  if (!str) return undefined;
  if (str.length <= 8) return '********';
  return `${str.substring(0, 4)}****${str.substring(str.length - 4)}`;
}

export function __maskEncryptedSecretForDisplay(encrypted: string | null | undefined): string | undefined {
  if (!encrypted) return undefined;
  try {
    const decrypted = decrypt(encrypted);
    return maskString(decrypted);
  } catch (_) {
    return maskString(encrypted);
  }
}

export const getSettings = cache(async function getSettings(maskSensitive = false): Promise<SettingsData> {
  noStore();
  
  const defaultSettings: SettingsData = {
    siteName: process.env.NEXT_PUBLIC_SITE_NAME || "AI Web Portal",
    siteDescription: "An immersive AI portfolio powered by code and voice interaction.",
    siteKeywords: "AI, Portfolio, Next.js, React, Voice Interaction",
    author: process.env.SITE_AUTHOR || "Admin",
    handFlowEnabled: false
  };

  // Consistent with prisma.ts: if installed, trust the DB connection
  if (!isInstalled()) {
      const dbUrl = process.env.DATABASE_URL || '';
      if (!dbUrl || dbUrl.includes('your_db_user') || dbUrl.includes('placeholder')) {
        return defaultSettings;
      }
  }

  try {
    const settings = await prisma.settings.findFirst();
    // Debug log
    if (settings?.podcastAppId) {
        // console.log('[getSettings] Found Podcast AppID (Encrypted):', settings.podcastAppId.substring(0, 10) + '...');
        try {
             const decrypted = decrypt(settings.podcastAppId);
             // console.log('[getSettings] Decrypted AppID:', maskSensitive ? 'MASKED' : decrypted.substring(0, 5) + '...');
        } catch(e) {
             console.error('[getSettings] Decrypt failed:', e);
        }
    } else {
        // console.log('[getSettings] No Podcast AppID found in DB');
    }

    if (!settings) {
      return defaultSettings;
    }

    const result: SettingsData = {
      siteName: settings.siteName,
      siteUrl: settings.siteUrl || undefined,
      siteDomain: settings.siteDomain || undefined,
      siteDescription: settings.siteDescription,
      siteKeywords: settings.siteKeywords,
      author: settings.author,
      icp: settings.icp || undefined,
      footerText: settings.footerText || undefined,
      logo: settings.logo || undefined,
      ogImage: settings.ogImage || undefined,
      doubao: {
        apiKey: maskSensitive ? __maskEncryptedSecretForDisplay(settings.doubaoApiKey) : (settings.doubaoApiKey ? decrypt(settings.doubaoApiKey) : undefined),
        apiSecret: maskSensitive ? __maskEncryptedSecretForDisplay(settings.doubaoApiSecret) : (settings.doubaoApiSecret ? decrypt(settings.doubaoApiSecret) : undefined),
        appId: settings.doubaoAppId || undefined,
        voiceId: settings.doubaoVoiceId || undefined,
        wsUrl: settings.doubaoWsUrl || undefined,
        useMock: settings.doubaoUseMock,
        ttsMode: settings.doubaoTtsMode as any || 'browser',
      },
      deepseek: {
        apiKey: maskSensitive ? __maskEncryptedSecretForDisplay(settings.deepseekApiKey) : (settings.deepseekApiKey ? decrypt(settings.deepseekApiKey) : undefined),
        baseUrl: settings.deepseekBaseUrl || undefined,
        model: settings.deepseekModel || undefined,
      },
      arkChat: {
        apiKey: maskSensitive ? __maskEncryptedSecretForDisplay(settings.csArkApiKey) : (settings.csArkApiKey ? decrypt(settings.csArkApiKey) : undefined),
        model: settings.csArkModel || undefined,
        baseUrl: settings.csArkBaseUrl || undefined,
      },
      streamingAsr: {
        appId: settings.asrAppId || undefined,
        accessToken: maskSensitive ? __maskEncryptedSecretForDisplay(settings.asrAccessToken) : (settings.asrAccessToken ? decrypt(settings.asrAccessToken) : undefined),
        apiKey: maskSensitive ? __maskEncryptedSecretForDisplay(settings.asrApiKey) : (settings.asrApiKey ? decrypt(settings.asrApiKey) : undefined),
        secretKey: maskSensitive ? __maskEncryptedSecretForDisplay(settings.asrSecretKey) : (settings.asrSecretKey ? decrypt(settings.asrSecretKey) : undefined),
        resourceId: settings.asrResourceId || 'volc.bigasr.sauc.duration',
      },
      volcanoEngine: {
        accessKeyId: maskSensitive ? __maskEncryptedSecretForDisplay(settings.volcanoAccessKeyId) : (settings.volcanoAccessKeyId ? decrypt(settings.volcanoAccessKeyId) : undefined),
        secretAccessKey: maskSensitive ? __maskEncryptedSecretForDisplay(settings.volcanoSecretAccessKey) : (settings.volcanoSecretAccessKey ? decrypt(settings.volcanoSecretAccessKey) : undefined),
      },
      podcast: {
        appId: maskSensitive ? __maskEncryptedSecretForDisplay(settings.podcastAppId) : (settings.podcastAppId ? decrypt(settings.podcastAppId) : undefined),
        accessToken: maskSensitive ? __maskEncryptedSecretForDisplay(settings.podcastAccessToken) : (settings.podcastAccessToken ? decrypt(settings.podcastAccessToken) : undefined),
        secretKey: maskSensitive ? __maskEncryptedSecretForDisplay(settings.podcastSecretKey) : (settings.podcastSecretKey ? decrypt(settings.podcastSecretKey) : undefined),
        cluster: settings.podcastCluster || 'volc.tts_logic.default',
        resourceId: (settings as any).podcastResourceId || 'volc.service_type.10050',
        appKey: (settings as any).podcastAppKey || undefined,
        wsUrl: (settings as any).podcastWsUrl || 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts',
      },
      wechatMiniProgram: {
        appId: settings.wechatMiniProgramAppId || process.env.WECHAT_MINI_PROGRAM_APPID || undefined,
        appSecret: maskSensitive
          ? __maskEncryptedSecretForDisplay(settings.wechatMiniProgramSecret)
          : (settings.wechatMiniProgramSecret ? decrypt(settings.wechatMiniProgramSecret) : process.env.WECHAT_MINI_PROGRAM_SECRET || undefined),
      },
      csWelcomeMessage: settings.csWelcomeMessage || undefined,
      csProactiveWelcome: normalizeProactiveWelcomeConfig(settings.csProactiveWelcomeConfig),
      csCozeApiKey: maskSensitive ? __maskEncryptedSecretForDisplay(settings.csCozeApiKey) : (settings.csCozeApiKey ? decrypt(settings.csCozeApiKey) : undefined),
      csCozeBotId: settings.csCozeBotId || undefined,
      csAgentName: settings.csAgentName || undefined,
      csChatRetentionDays: settings.csChatRetentionDays || 30,
      backgroundConfig: (() => {
        try {
          if (!settings.backgroundConfig || settings.backgroundConfig === 'undefined') return undefined;
          return JSON.parse(settings.backgroundConfig);
        } catch (e) {
          console.error('Failed to parse backgroundConfig:', e);
          return undefined;
        }
      })(),
      aiPrefix: settings.aiPrefix || "试着说:",
      aiHints: settings.aiHints || undefined,
      handFlowEnabled: settings.handFlowEnabled ?? false,
      privacyPolicy: settings.privacyPolicy || undefined,
      seo: {
        baiduToken: maskSensitive ? __maskEncryptedSecretForDisplay(settings.baiduToken) : (settings.baiduToken ? decrypt(settings.baiduToken) : undefined),
        bingToken: maskSensitive ? __maskEncryptedSecretForDisplay(settings.bingToken) : (settings.bingToken ? decrypt(settings.bingToken) : undefined),
        googleToken: maskSensitive ? __maskEncryptedSecretForDisplay(settings.googleToken) : (settings.googleToken ? decrypt(settings.googleToken) : undefined),
      }
    };

  return result;
  } catch (error) {
    console.error('Error fetching settings:', error);
    return defaultSettings;
  }
});

export function toPublicSettings(settings: SettingsData): PublicSettingsData {
  return {
    siteName: settings.siteName,
    siteUrl: settings.siteUrl,
    siteDomain: settings.siteDomain,
    siteDescription: settings.siteDescription,
    siteKeywords: settings.siteKeywords,
    author: settings.author,
    icp: settings.icp,
    footerText: settings.footerText,
    logo: settings.logo,
    ogImage: settings.ogImage,
    backgroundConfig: settings.backgroundConfig,
    handFlowEnabled: settings.handFlowEnabled,
  };
}

export const getPublicSettings = cache(async function getPublicSettings(): Promise<PublicSettingsData> {
  return toPublicSettings(await getSettings());
});

export function __buildSettingsWritePayload(newSettings: any, existing: any) {
  const hasOwn = (obj: any, key: string) => obj && Object.prototype.hasOwnProperty.call(obj, key);
  const ensureNonEmptyString = (val: any, fallback: string) => {
    if (typeof val === 'string' && val.trim() !== '') return val;
    return fallback;
  };
  const getSecureVal = (newVal: any, existingVal: any) => {
    if (typeof newVal === 'string' && (newVal === '********' || newVal.includes('****'))) {
      return existingVal;
    }
    return newVal ? encrypt(newVal) : undefined;
  };

  const data: any = {};

  if (hasOwn(newSettings, 'siteName')) data.siteName = newSettings.siteName;
  if (hasOwn(newSettings, 'siteUrl')) data.siteUrl = newSettings.siteUrl;
  if (hasOwn(newSettings, 'siteDomain')) data.siteDomain = newSettings.siteDomain;
  if (hasOwn(newSettings, 'siteDescription')) data.siteDescription = newSettings.siteDescription;
  if (hasOwn(newSettings, 'siteKeywords')) data.siteKeywords = newSettings.siteKeywords;
  if (hasOwn(newSettings, 'author')) data.author = newSettings.author;
  if (hasOwn(newSettings, 'icp')) data.icp = newSettings.icp;
  if (hasOwn(newSettings, 'footerText')) data.footerText = newSettings.footerText;
  if (hasOwn(newSettings, 'logo')) data.logo = newSettings.logo;
  if (hasOwn(newSettings, 'ogImage')) data.ogImage = newSettings.ogImage;

  if (hasOwn(newSettings, 'doubao')) {
    const d = newSettings.doubao || {};
    if (hasOwn(d, 'apiKey')) data.doubaoApiKey = getSecureVal(d.apiKey, existing?.doubaoApiKey);
    if (hasOwn(d, 'apiSecret')) data.doubaoApiSecret = getSecureVal(d.apiSecret, existing?.doubaoApiSecret);
    if (hasOwn(d, 'appId')) data.doubaoAppId = d.appId;
    if (hasOwn(d, 'voiceId')) data.doubaoVoiceId = d.voiceId;
    if (hasOwn(d, 'wsUrl')) data.doubaoWsUrl = d.wsUrl;
    if (hasOwn(d, 'useMock')) data.doubaoUseMock = d.useMock ?? false;
    if (hasOwn(d, 'ttsMode')) data.doubaoTtsMode = d.ttsMode || 'browser';
  }

  if (hasOwn(newSettings, 'deepseek')) {
    const d = newSettings.deepseek || {};
    if (hasOwn(d, 'apiKey')) data.deepseekApiKey = getSecureVal(d.apiKey, existing?.deepseekApiKey);
    if (hasOwn(d, 'baseUrl')) data.deepseekBaseUrl = d.baseUrl;
    if (hasOwn(d, 'model')) data.deepseekModel = d.model;
  }
  if (hasOwn(newSettings, 'arkChat')) {
    const a = newSettings.arkChat || {};
    if (hasOwn(a, 'apiKey')) data.csArkApiKey = getSecureVal(a.apiKey, existing?.csArkApiKey);
    if (hasOwn(a, 'model')) data.csArkModel = typeof a.model === 'string' ? a.model.trim() : null;
    if (hasOwn(a, 'baseUrl')) data.csArkBaseUrl = typeof a.baseUrl === 'string' ? a.baseUrl.trim() : null;
  }
  if (hasOwn(newSettings, 'streamingAsr')) {
    const a = newSettings.streamingAsr || {};
    if (hasOwn(a, 'appId')) data.asrAppId = typeof a.appId === 'string' ? a.appId.trim() : null;
    if (hasOwn(a, 'accessToken')) data.asrAccessToken = getSecureVal(a.accessToken, existing?.asrAccessToken);
    if (hasOwn(a, 'apiKey')) data.asrApiKey = getSecureVal(a.apiKey, existing?.asrApiKey);
    if (hasOwn(a, 'secretKey')) data.asrSecretKey = getSecureVal(a.secretKey, existing?.asrSecretKey);
    if (hasOwn(a, 'resourceId') && ['volc.bigasr.sauc.duration', 'volc.bigasr.sauc.concurrent', 'volc.seedasr.sauc.duration', 'volc.seedasr.sauc.concurrent'].includes(a.resourceId)) data.asrResourceId = a.resourceId;
  }

  if (hasOwn(newSettings, 'volcanoEngine')) {
    const v = newSettings.volcanoEngine || {};
    if (hasOwn(v, 'accessKeyId')) data.volcanoAccessKeyId = getSecureVal(v.accessKeyId, existing?.volcanoAccessKeyId);
    if (hasOwn(v, 'secretAccessKey')) data.volcanoSecretAccessKey = getSecureVal(v.secretAccessKey, existing?.volcanoSecretAccessKey);
  }

  if (hasOwn(newSettings, 'podcast')) {
    const p = newSettings.podcast || {};
    if (hasOwn(p, 'appId')) data.podcastAppId = getSecureVal(p.appId, existing?.podcastAppId);
    if (hasOwn(p, 'accessToken')) data.podcastAccessToken = getSecureVal(p.accessToken, existing?.podcastAccessToken);
    if (hasOwn(p, 'secretKey')) data.podcastSecretKey = getSecureVal(p.secretKey, existing?.podcastSecretKey);
    if (hasOwn(p, 'cluster')) data.podcastCluster = p.cluster;
    if (hasOwn(p, 'resourceId')) data.podcastResourceId = typeof p.resourceId === 'string' ? p.resourceId.trim() : null;
    if (hasOwn(p, 'appKey')) data.podcastAppKey = typeof p.appKey === 'string' ? p.appKey.trim() : null;
    if (hasOwn(p, 'wsUrl')) data.podcastWsUrl = typeof p.wsUrl === 'string' ? p.wsUrl.trim() : null;
  }

  if (hasOwn(newSettings, 'wechatMiniProgram')) {
    const w = newSettings.wechatMiniProgram || {};
    if (hasOwn(w, 'appId')) data.wechatMiniProgramAppId = typeof w.appId === 'string' ? w.appId.trim() : null;
    if (hasOwn(w, 'appSecret')) data.wechatMiniProgramSecret = getSecureVal(w.appSecret, existing?.wechatMiniProgramSecret);
  }

  if (hasOwn(newSettings, 'csWelcomeMessage')) data.csWelcomeMessage = newSettings.csWelcomeMessage;
  if (hasOwn(newSettings, 'csProactiveWelcome')) data.csProactiveWelcomeConfig = JSON.stringify(normalizeProactiveWelcomeConfig(newSettings.csProactiveWelcome));
  if (hasOwn(newSettings, 'csCozeApiKey')) data.csCozeApiKey = getSecureVal(newSettings.csCozeApiKey, existing?.csCozeApiKey);
  if (hasOwn(newSettings, 'csCozeBotId')) data.csCozeBotId = newSettings.csCozeBotId;
  if (hasOwn(newSettings, 'csAgentName')) data.csAgentName = newSettings.csAgentName;
  if (hasOwn(newSettings, 'csChatRetentionDays')) {
    const raw = newSettings.csChatRetentionDays;
    data.csChatRetentionDays = raw === null || raw === undefined || raw === '' ? 30 : parseInt(String(raw));
  }

  if (hasOwn(newSettings, 'backgroundConfig')) {
    data.backgroundConfig = newSettings.backgroundConfig ? JSON.stringify(newSettings.backgroundConfig) : null;
  }
  if (hasOwn(newSettings, 'aiPrefix')) data.aiPrefix = newSettings.aiPrefix;
  if (hasOwn(newSettings, 'aiHints')) data.aiHints = newSettings.aiHints;
  if (hasOwn(newSettings, 'handFlowEnabled')) data.handFlowEnabled = newSettings.handFlowEnabled ?? false;
  if (hasOwn(newSettings, 'privacyPolicy')) data.privacyPolicy = newSettings.privacyPolicy;

  if (hasOwn(newSettings, 'seo')) {
    const s = newSettings.seo || {};
    if (hasOwn(s, 'baiduToken')) data.baiduToken = getSecureVal(s.baiduToken, existing?.baiduToken);
    if (hasOwn(s, 'bingToken')) data.bingToken = getSecureVal(s.bingToken, existing?.bingToken);
    if (hasOwn(s, 'googleToken')) data.googleToken = getSecureVal(s.googleToken, existing?.googleToken);
  }

  const createDefaults: any = {
    siteName: process.env.NEXT_PUBLIC_SITE_NAME || "AI Web Portal",
    siteDescription: "An immersive AI portfolio powered by code and voice interaction.",
    siteKeywords: "AI, Portfolio, Next.js, React, Voice Interaction",
    author: process.env.SITE_AUTHOR || "Admin",
    doubaoTtsMode: 'browser',
    handFlowEnabled: false,
    csChatRetentionDays: 30,
    aiPrefix: '试着说:',
    isSystem: false
  };
  const createData = { ...createDefaults, ...data };
  createData.siteName = ensureNonEmptyString(createData.siteName, createDefaults.siteName);
  createData.siteDescription = ensureNonEmptyString(createData.siteDescription, createDefaults.siteDescription);
  createData.siteKeywords = ensureNonEmptyString(createData.siteKeywords, createDefaults.siteKeywords);
  createData.author = ensureNonEmptyString(createData.author, createDefaults.author);

  return { data, createData };
}

export async function updateSettings(newSettings: any): Promise<void> {
    console.log('[Lib] updateSettings called with:', {
        podcastCluster: newSettings.podcast?.cluster,
        doubaoVoiceId: newSettings.doubao?.voiceId
    });

    const existing = await prisma.settings.findFirst();
    const count = await prisma.settings.count();

    const { data, createData } = __buildSettingsWritePayload(newSettings, existing);

    if (count === 0 || !existing) {
      await prisma.settings.create({ data: createData });
      return;
    }

    await prisma.settings.update({ where: { id: existing.id }, data });
}
