import { useEffect } from 'react';

function setMeta(attr, key, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

// Título e metadados por página (o pré-render para SEO/WhatsApp entra junto com a integração real).
export function usePageMeta({ title, description, image, themeColor }) {
  useEffect(() => {
    if (title) document.title = title;
    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    if (image && !image.startsWith('data:')) setMeta('property', 'og:image', image);
    setMeta('name', 'theme-color', themeColor);
  }, [title, description, image, themeColor]);
}
