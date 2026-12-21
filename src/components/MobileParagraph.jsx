import { useEffect, useId, useRef, useState } from 'react';
import './MobileParagraph.css';

export default function MobileParagraph({ children, className = '', ...props }) {
  const textRef = useRef(null);
  const id = useId();
  const [overflow, setOverflow] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const text = textRef.current;
    const mobile = window.matchMedia('(max-width: 767px)');
    let disposed = false;
    function measure() {
      if (disposed) return;
      if (!text || !mobile.matches || text.closest('a, button, form, [role="alert"], [role="status"], [role="dialog"]')) {
        setOverflow(false);
        return;
      }
      const lineHeight = parseFloat(getComputedStyle(text).lineHeight);
      setOverflow(Number.isFinite(lineHeight) && text.scrollHeight > lineHeight * 4 + 2);
    }
    measure();
    const observer = new ResizeObserver(measure);
    if (text) observer.observe(text);
    mobile.addEventListener('change', measure);
    document.fonts?.ready.then(measure);
    return () => {
      disposed = true;
      observer.disconnect();
      mobile.removeEventListener('change', measure);
    };
  }, [children]);

  return <p {...props} className={`${className} mobile-paragraph`}>
    <span ref={textRef} id={id} className={`mobile-paragraph-text${overflow && !expanded ? ' is-collapsed' : ''}`}>{children}</span>
    {overflow && <button type="button" className="mobile-paragraph-toggle" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(value => !value)}>{expanded ? 'See less' : 'See more'}</button>}
  </p>;
}
