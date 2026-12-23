
/**
 * Simple Markdown to HTML parser
 * Supports: Headers, Bold, Italic, Lists, Code Blocks, Paragraphs
 */
function parse(markdown) {
  if (!markdown) return '';

  let html = markdown;

  // Protect code blocks
  const codeBlocks = [];
  html = html.replace(/```([\s\S]*?)```/g, function(match) {
    codeBlocks.push(match);
    return 'ELEMENTCODEBLOCK' + (codeBlocks.length - 1) + 'END';
  });

  // Headers
  html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');
  html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
  html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
  html = html.replace(/^#### (.*$)/gim, '<h4>$1</h4>');
  html = html.replace(/^##### (.*$)/gim, '<h5>$1</h5>');
  html = html.replace(/^###### (.*$)/gim, '<h6>$1</h6>');

  // Blockquotes
  html = html.replace(/^\> (.*$)/gim, '<blockquote>$1</blockquote>');

  // Unordered Lists
  html = html.replace(/^\s*[\-\*]\s+(.*$)/gim, '<ul><li>$1</li></ul>');
  // Ordered Lists
  html = html.replace(/^\s*\d+\.\s+(.*$)/gim, '<ol><li>$1</li></ol>');
  
  // Fix adjacent lists
  html = html.replace(/<\/ul>\s*<ul>/gim, '');
  html = html.replace(/<\/ol>\s*<ol>/gim, '');

  // Bold
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__(.*?)__/g, '<strong>$1</strong>');

  // Italic
  html = html.replace(/\*([^\s][^*]*?)\*/g, '<em>$1</em>');
  html = html.replace(/_([^\s][^_]*?)_/g, '<em>$1</em>');

  // Images
  html = html.replace(/!\[(.*?)\]\((.*?)\)/g, '<img src="$2" alt="$1" />');

  // Links
  html = html.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2">$1</a>');

  // Paragraphs
  const parts = html.split(/\n\n+/);
  html = parts.map(part => {
      part = part.trim();
      if (!part) return '';
      // If it starts with a block tag or code block placeholder, don't wrap
      if (part.match(/^(<h[1-6]|<ul|<ol|<blockquote|<pre|ELEMENTCODEBLOCK)/)) {
          return part;
      }
      return `<p>${part.replace(/\n/g, '<br>')}</p>`;
  }).join('\n');

  // Restore code blocks
  html = html.replace(/ELEMENTCODEBLOCK(\d+)END/g, function(match, id) {
    const block = codeBlocks[id];
    // Strip backticks
    const content = block.replace(/```/g, '').trim();
    return `<pre><code>${content}</code></pre>`;
  });

  return html;
}

module.exports = {
  parse: parse
};
