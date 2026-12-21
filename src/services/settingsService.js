import { createContext, createElement, useContext, useCallback, useEffect, useRef, useState } from 'react';
import {
  AtSign, Facebook, Instagram, Linkedin, Link2, MessageCircle, Pin, Send, Twitter, Youtube,
} from 'lucide-react';
import { api, imageUrl } from './api';

// The original static content keeps the public shell usable if the API is offline.
const defaults = {
  branding: { name: 'Kind Pet Soul', logo: '/images/branding/logo.webp', logoAlt: 'Kind Pet Soul emblem', tagline: 'Every Life Deserves Love' },
  contact: { phone: '+91 72062 02992', email: 'samsuhag143@gmail.com', city: 'Rohtak', state: 'Haryana', country: 'India', postalCode: '124001' },
  emergencyContact: { phone: '+917206202992', buttonLabel: 'Emergency Call', supportingText: 'Call our team for urgent animal or community assistance.', enabled: false, floatingEnabled: true },
  whatsappContact: { phone: '+917206202992', enabled: true, message: '' },
  socialLinks: [{ platform: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/kindpetsoul/', order: 0 }],
  navbar: { missionLabel: 'ONE MISSION. EVERY LIFE.', missionLineOne: 'Compassion for animals.', missionLineTwo: 'Dignity for people.' },
  footer: { description: 'Compassion for animals. Dignity for people. A commitment to kindness in Rohtak and our community.', cta: { eyebrow: 'COMPASSION IN ACTION', heading: 'Kindness begins with you.', description: 'Help create a kinder world for animals and people in need.', buttonText: 'Support Our Mission' } },
  metadata: { title: 'Kind Pet Soul | Animal & Human Welfare', description: 'Discover Kind Pet Soul and its focus on animal welfare, responsible adoption and community care in Rohtak, Haryana.', ogImage: '' },
};

export const socialPlatformOptions = [
  { value: 'facebook', label: 'Facebook', Icon: Facebook },
  { value: 'instagram', label: 'Instagram', Icon: Instagram },
  { value: 'youtube', label: 'YouTube', Icon: Youtube },
  { value: 'linkedin', label: 'LinkedIn', Icon: Linkedin },
  { value: 'x', label: 'X', Icon: Twitter },
  { value: 'whatsapp', label: 'WhatsApp', Icon: MessageCircle },
  { value: 'telegram', label: 'Telegram', Icon: Send },
  { value: 'threads', label: 'Threads', Icon: AtSign },
  { value: 'pinterest', label: 'Pinterest', Icon: Pin },
  { value: 'other', label: 'Other', Icon: Link2 },
];

const socialPlatformMap = new Map(socialPlatformOptions.map(option => [option.value, option]));

export function orderedSocialLinks(links) {
  return Array.isArray(links)
    ? links.filter(link => link && typeof link.url === 'string' && link.url.trim())
      .slice()
      .sort((a, b) => a.order - b.order)
    : [];
}

export function socialPlatformIcon(platform) {
  return socialPlatformMap.get(platform)?.Icon || Link2;
}

export function socialPlatformName(link) {
  return link.platform === 'other'
    ? link.label
    : socialPlatformMap.get(link.platform)?.label || link.label;
}

// Older settings responses may predate the floating contact fields.
export function withQuickContactDefaults(data) {
  const emergency = data.emergencyContact || {};
  const contactPhone = emergencyPhoneLink(data.contact?.phone).replace(/^tel:/, '');
  const whatsappPhone = whatsappChatLink(contactPhone) ? contactPhone : '';
  return {
    ...data,
    emergencyContact: {
      ...defaults.emergencyContact,
      ...emergency,
      phone: emergency.floatingEnabled === undefined
        ? emergency.phone || contactPhone
        : emergency.phone ?? '',
    },
    whatsappContact: {
      ...defaults.whatsappContact,
      phone: whatsappPhone,
      ...data.whatsappContact,
    },
  };
}

export const getSettings = signal => api('/settings', { signal, cache: 'no-cache' }).then(withQuickContactDefaults);
export const getAdminSettings = signal => api('/admin/settings', { signal, cache: 'no-store' }).then(withQuickContactDefaults);
export async function updateSettings(content, files = {}) {
  const form = new FormData();
  form.append('content', JSON.stringify(content));
  Object.entries(files).forEach(([slot, file]) => form.append(slot, file));
  const saved = await api('/admin/settings', { method: 'PUT', body: form });
  if (saved.emergencyContact?.floatingEnabled === undefined || !saved.whatsappContact) {
    throw new Error('The server needs to be restarted to save quick contact settings.');
  }
  return withQuickContactDefaults(saved);
}

const SettingsContext = createContext(null);
export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(defaults);
  const [status, setStatus] = useState('loading');
  const request = useRef(null);
  const applySettings = useCallback(data => {
    request.current?.abort();
    const { revision, updatedAt, ...publicData } = data;
    setSettings(publicData);
    setStatus('ready');
  }, []);
  useEffect(() => {
    function refresh() {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      getSettings(controller.signal).then(data => {
        if (!controller.signal.aborted) applySettings(data);
      }).catch(() => {
        if (!controller.signal.aborted) setStatus('offline');
      });
    }
    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      request.current?.abort();
      window.removeEventListener('focus', refresh);
    };
  }, [applySettings]);
  return createElement(SettingsContext.Provider, { value: { settings, status, applySettings } }, children);
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('SettingsProvider is missing.');
  return context;
}

export function fillSettingsTokens(text, settings) {
  if (typeof text !== 'string') return '';
  const contact = contactDetails(settings.contact);
  return text
    .replaceAll('{organization}', settings.branding.name)
    .replaceAll('{email}', contact.email)
    .replaceAll('{phone}', contact.phone)
    .replaceAll('{location}', contact.location)
    .replaceAll('{address}', contact.address);
}

export function contactDetails(contact) {
  const location = [contact.city, contact.state].filter(Boolean).join(', ');
  const fullLocation = [location, contact.country].filter(Boolean).join(', ');
  return {
    ...contact,
    location,
    fullLocation,
    address: fullLocation + (contact.postalCode ? ` – ${contact.postalCode}` : ''),
    phoneLink: `tel:${contact.phone.replace(/[^+\d]/g, '')}`,
    emailLink: `mailto:${contact.email}`,
  };
}

export function emergencyPhoneLink(value) {
  if (typeof value !== 'string') return '';
  const phone = value.trim();
  const normalized = phone.replace(/[ ()-]/g, '');
  return /^\+?[0-9][0-9 ()-]*$/.test(phone) && /^\+?\d{7,15}$/.test(normalized)
    ? `tel:${normalized}`
    : '';
}

export function whatsappChatLink(value, message = '') {
  const phone = emergencyPhoneLink(value).replace(/^tel:\+?/, '');
  if (!/^[1-9]\d{6,14}$/.test(phone)) return '';
  return 'https://wa.me/' + phone + (message.trim() ? '?text=' + encodeURIComponent(message.trim()) : '');
}

// Client-side metadata, with cleanup on navigation. Social crawlers may need SSR later.
export function usePageMetadata(metadata) {
  useEffect(() => {
    if (!metadata) return;
    const previousTitle = document.title;
    const changes = [];
    function setMeta(attribute, name, value) {
      let element = document.head.querySelector(`meta[${attribute}="${name}"]`);
      const existing = Boolean(element);
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, name);
        document.head.appendChild(element);
      }
      changes.push({ element, existing, previous: element.getAttribute('content') });
      element.setAttribute('content', value);
    }
    document.title = metadata.title;
    setMeta('name', 'description', metadata.description);
    setMeta('property', 'og:title', metadata.title);
    setMeta('property', 'og:description', metadata.description);
    setMeta('property', 'og:image', metadata.ogImage ? new URL(imageUrl(metadata.ogImage), window.location.origin).href : '');
    return () => {
      document.title = previousTitle;
      changes.forEach(({ element, existing, previous }) => {
        if (!existing) element.remove();
        else if (previous === null) element.removeAttribute('content');
        else element.setAttribute('content', previous);
      });
    };
  }, [metadata?.title, metadata?.description, metadata?.ogImage]);
}
