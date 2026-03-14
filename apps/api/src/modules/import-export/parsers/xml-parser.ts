import type { ParsedFileData } from '../types.js';
import { cleanParsedData } from './clean.js';

interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

function parseXmlString(xml: string): XmlNode[] {
  const nodes: XmlNode[] = [];
  const stack: XmlNode[] = [];

  // Strip XML declaration and comments
  const cleaned = xml
    .replace(/<\?xml[^?]*\?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();

  const tagRegex = /<\/?([a-zA-Z0-9_:-]+)([^>]*?)\/?>|([^<]+)/g;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(cleaned)) !== null) {
    const [fullMatch, tagName, attrStr, textContent] = match;

    if (textContent) {
      const text = textContent.trim();
      if (text && stack.length > 0) {
        stack[stack.length - 1]!.text += text;
      }
      continue;
    }

    if (!tagName) continue;

    const isClosing = fullMatch!.startsWith('</');
    const isSelfClosing = fullMatch!.endsWith('/>');

    if (isClosing) {
      if (stack.length > 0 && stack[stack.length - 1]!.tag === tagName) {
        const node = stack.pop()!;
        if (stack.length > 0) {
          stack[stack.length - 1]!.children.push(node);
        } else {
          nodes.push(node);
        }
      }
      continue;
    }

    const attrs: Record<string, string> = {};
    if (attrStr) {
      const attrRegex = /([a-zA-Z0-9_:-]+)\s*=\s*"([^"]*)"/g;
      let attrMatch: RegExpExecArray | null;
      while ((attrMatch = attrRegex.exec(attrStr)) !== null) {
        attrs[attrMatch[1]!] = attrMatch[2]!;
      }
    }

    const node: XmlNode = { tag: tagName, attrs, children: [], text: '' };

    if (isSelfClosing) {
      if (stack.length > 0) {
        stack[stack.length - 1]!.children.push(node);
      } else {
        nodes.push(node);
      }
    } else {
      stack.push(node);
    }
  }

  // Flush remaining stack
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (stack.length > 0) {
      stack[stack.length - 1]!.children.push(node);
    } else {
      nodes.push(node);
    }
  }

  return nodes;
}

function findRepeatingElements(nodes: XmlNode[]): XmlNode[] {
  // Find the deepest level where a tag appears multiple times — that's likely the data rows
  for (const node of nodes) {
    const childTagCounts: Record<string, XmlNode[]> = {};
    for (const child of node.children) {
      if (!childTagCounts[child.tag]) childTagCounts[child.tag] = [];
      childTagCounts[child.tag]!.push(child);
    }

    // Find the tag with the most occurrences
    let bestTag = '';
    let bestCount = 0;
    for (const [tag, items] of Object.entries(childTagCounts)) {
      if (items.length > bestCount) {
        bestCount = items.length;
        bestTag = tag;
      }
    }

    if (bestCount >= 2) {
      return childTagCounts[bestTag]!;
    }

    // Recurse into children
    const deeper = findRepeatingElements(node.children);
    if (deeper.length >= 2) return deeper;
  }

  return [];
}

function nodeToRecord(node: XmlNode): Record<string, string> {
  const record: Record<string, string> = {};

  // Include attributes
  for (const [key, value] of Object.entries(node.attrs)) {
    record[key] = value;
  }

  // Include text content of leaf children
  for (const child of node.children) {
    if (child.children.length === 0) {
      record[child.tag] = child.text.trim();
    } else {
      // For nested elements, try to flatten one level
      for (const grandchild of child.children) {
        if (grandchild.children.length === 0) {
          const key = `${child.tag}_${grandchild.tag}`;
          record[key] = grandchild.text.trim();
        }
      }
    }
  }

  // If node has direct text and no children, use the tag name
  if (node.children.length === 0 && node.text.trim()) {
    record[node.tag] = node.text.trim();
  }

  return record;
}

export function parseXml(buffer: Buffer): ParsedFileData {
  const text = buffer.toString('utf-8');
  const nodes = parseXmlString(text);

  if (nodes.length === 0) {
    return { headers: [], rows: [] };
  }

  const repeating = findRepeatingElements(nodes);
  if (repeating.length === 0) {
    return { headers: [], rows: [] };
  }

  const rows: Record<string, string>[] = [];
  const headerSet = new Set<string>();

  for (const node of repeating) {
    const record = nodeToRecord(node);
    for (const key of Object.keys(record)) {
      if (record[key]) headerSet.add(key);
    }
    rows.push(record);
  }

  const headers = Array.from(headerSet);

  // Normalize rows to have all headers
  const normalizedRows = rows.map((row) => {
    const normalized: Record<string, string> = {};
    for (const h of headers) {
      normalized[h] = row[h] ?? '';
    }
    return normalized;
  });

  return cleanParsedData({ headers, rows: normalizedRows });
}
