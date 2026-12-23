import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PhoneCall } from 'lucide-react';
import { emergencyPhoneLink, useSettings, whatsappChatLink } from '../services/settingsService';
import './FloatingContact.css';

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2a9.96 9.96 0 0 0-8.61 14.97L2 22l5.16-1.36A9.97 9.97 0 1 0 12.04 2Zm0 18.24a8.24 8.24 0 0 1-4.2-1.15l-.3-.18-3.08.81.82-3-.2-.31a8.24 8.24 0 1 1 6.96 3.83Zm4.51-6.17c-.25-.12-1.47-.73-1.7-.81-.22-.08-.39-.12-.55.13-.17.25-.65.81-.8.98-.14.16-.28.18-.53.06-.25-.13-1.05-.39-2-1.24a7.5 7.5 0 0 1-1.38-1.72c-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.44.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.35-.77-1.85-.2-.48-.41-.41-.56-.42h-.48c-.16 0-.43.06-.66.31-.23.25-.86.85-.86 2.07s.88 2.4 1.01 2.57c.12.16 1.74 2.66 4.22 3.73.59.25 1.05.4 1.41.52.59.18 1.13.16 1.55.1.47-.07 1.47-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.11-.23-.17-.48-.29Z" />
    </svg>
  );
}

export default function FloatingContact() {
  const { settings } = useSettings();
  const emergency = settings.emergencyContact;
  const whatsapp = settings.whatsappContact;
  const phone = emergency?.floatingEnabled && emergencyPhoneLink(emergency.phone);
  const chat = whatsapp?.enabled && whatsappChatLink(whatsapp.phone, whatsapp.message);
  const ref = useRef(null);
  const [footer, setFooter] = useState(null);
  const [docked, setDocked] = useState(false);
  useEffect(() => {
    if (!phone && !chat) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const target = document.querySelector('.footer-root');
      setFooter(target);
      const height = window.innerHeight;
      const dock = Boolean(target && target.getBoundingClientRect().top < height - 12);
      setDocked(dock);
      const strip = document.querySelector('.hs-strip');
      const rect = strip?.getBoundingClientRect();
      const buttons = ref.current;
      if (!buttons) return;
      const base = window.innerWidth < 768 ? 10 : 20;
      const buttonHeight = buttons.offsetHeight;
      const intersects = rect && rect.bottom > height - base - buttonHeight && rect.top < height - base;
      const lift = !dock && intersects ? Math.max(0, height - rect.top + 12 - base) : 0;
      buttons.style.setProperty('--contact-lift', `${lift}px`);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [phone, chat]);
  if (!phone && !chat) return null;

  const controls = (
    <aside ref={ref} className={`floating-contact${docked && footer ? " is-docked" : ""}`} aria-label="Quick contact">
      {phone && (
        <a className="floating-contact-button floating-contact-emergency" href={phone} aria-label="Emergency call">
          <PhoneCall aria-hidden="true" size={24} />
          <span className="floating-contact-tooltip" aria-hidden="true">Emergency call</span>
        </a>
      )}
      {chat && (
        <a className="floating-contact-button floating-contact-whatsapp" href={chat} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp (opens in a new tab)">
          <WhatsAppIcon />
          <span className="floating-contact-tooltip" aria-hidden="true">Chat on WhatsApp</span>
        </a>
      )}
    </aside>
  );
  return footer ? createPortal(controls, footer) : controls;
}
