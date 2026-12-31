// CAIcon — minimal dependency-free XML/SVG parser used by the validator.
// Produces a plain tree: { name, attrs: {name: value}, children: [...], text: "..." }.
// It is deliberately small: it understands elements, attributes (quoted values),
// text, comments, CDATA, processing instructions and <!DOCTYPE ...>. Anything
// structurally malformed throws an Error with a short Indonesian message.

export function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (m, e) => {
    switch (e) {
      case 'amp': return '&';
      case 'lt': return '<';
      case 'gt': return '>';
      case 'quot': return '"';
      case 'apos': return "'";
      default: {
        if (e[0] === '#') {
          const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
          if (Number.isFinite(code)) {
            try { return String.fromCodePoint(code); } catch { return m; }
          }
        }
        return m;
      }
    }
  });
}

const WS = /\s/;
const TAG_NAME = /^[A-Za-z_][A-Za-z0-9_.:-]*/;
const ATTR_NAME = /^[^\s=/<>"']+/;

export function parseSvg(input) {
  const s = String(input).replace(/^\uFEFF/, '');
  const len = s.length;
  let i = 0;
  let root = null;
  const stack = [];
  const fail = (msg) => { throw new Error(`${msg} (posisi ${i})`); };

  const addText = (raw) => {
    if (!raw) return;
    const txt = decodeEntities(raw);
    if (stack.length) { stack[stack.length - 1].text += txt; return; }
    if (txt.trim()) fail('teks di luar elemen root');
  };

  while (i < len) {
    const lt = s.indexOf('<', i);
    if (lt === -1) { addText(s.slice(i)); i = len; break; }
    if (lt > i) { addText(s.slice(i, lt)); i = lt; }

    if (s.startsWith('<!--', i)) {
      const end = s.indexOf('-->', i + 4);
      if (end === -1) fail('komentar tidak ditutup');
      i = end + 3;
      continue;
    }
    if (s.startsWith('<![CDATA[', i)) {
      const end = s.indexOf(']]>', i + 9);
      if (end === -1) fail('CDATA tidak ditutup');
      const body = s.slice(i + 9, end);
      if (stack.length) stack[stack.length - 1].text += body;
      else if (body.trim()) fail('CDATA di luar elemen root');
      i = end + 3;
      continue;
    }
    if (s.startsWith('<?', i)) {
      const end = s.indexOf('?>', i + 2);
      if (end === -1) fail('proses instruksi tidak ditutup');
      i = end + 2;
      continue;
    }
    if (s.startsWith('<!', i)) {
      const end = s.indexOf('>', i + 2);
      if (end === -1) fail('deklarasi tidak ditutup');
      i = end + 1;
      continue;
    }
    if (s.startsWith('</', i)) {
      i += 2;
      const m = TAG_NAME.exec(s.slice(i));
      if (!m) fail('nama tag penutup tidak valid');
      const name = m[0];
      i += name.length;
      while (i < len && WS.test(s[i])) i++;
      if (s[i] !== '>') fail(`tag penutup </${name}> tidak valid`);
      i++;
      const open = stack.pop();
      if (!open) fail(`tag penutup </${name}> tanpa pembuka`);
      if (open.name !== name) fail(`tag penutup </${name}> tidak cocok dengan <${open.name}>`);
      continue;
    }

    // start tag
    i++;
    const m = TAG_NAME.exec(s.slice(i));
    if (!m) fail('nama tag tidak valid');
    const name = m[0];
    i += name.length;
    const node = { name, attrs: Object.create(null), children: [], text: '' };
    let selfClose = false;
    for (;;) {
      while (i < len && WS.test(s[i])) i++;
      if (i >= len) fail(`tag <${name}> tidak ditutup`);
      if (s[i] === '>') { i++; break; }
      if (s[i] === '/' && s[i + 1] === '>') { selfClose = true; i += 2; break; }
      const am = ATTR_NAME.exec(s.slice(i));
      if (!am) fail(`atribut tidak valid di <${name}>`);
      const an = am[0];
      i += an.length;
      if (an in node.attrs) fail(`atribut ganda ${an} di <${name}>`);
      while (i < len && WS.test(s[i])) i++;
      if (s[i] !== '=') fail(`atribut ${an} tanpa nilai di <${name}>`);
      i++;
      while (i < len && WS.test(s[i])) i++;
      const q = s[i];
      if (q !== '"' && q !== "'") fail(`nilai atribut ${an} harus dikutip di <${name}>`);
      i++;
      const endq = s.indexOf(q, i);
      if (endq === -1) fail(`nilai atribut ${an} tidak ditutup`);
      const rawVal = s.slice(i, endq);
      if (rawVal.includes('<')) fail(`nilai atribut ${an} mengandung '<'`);
      node.attrs[an] = decodeEntities(rawVal);
      i = endq + 1;
    }
    if (!stack.length) {
      if (root) fail('lebih dari satu elemen root');
      root = node;
    } else {
      stack[stack.length - 1].children.push(node);
    }
    if (!selfClose) stack.push(node);
  }

  if (stack.length) fail(`tag <${stack[stack.length - 1].name}> tidak ditutup`);
  if (!root) fail('tidak ada elemen root');
  return root;
}
