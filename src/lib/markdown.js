import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ gfm: true, breaks: true });

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
    if (/^\d+$/.test(node.textContent.trim())) node.classList.add('cite');
  }
});

export function renderMarkdown(text) {
  return DOMPurify.sanitize(marked.parse(text || ''), {
    FORBID_TAGS: ['img', 'style', 'form', 'input', 'iframe', 'video', 'audio'],
  });
}
