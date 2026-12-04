/* Minimal runtime for the portfolio's Design Component pages (static export). Uses Preact. */
(function () {
  var P = window.preact, h = P.h;
  var REG = window.DC_SOURCES || {};
  var classes = {}, helmetDone = {};

  function lookup(path, scope) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return parseFloat(path);
    if (/^(['"]).*\1$/.test(path)) return path.slice(1, -1);
    var parts = path.split('.'), v = scope;
    for (var i = 0; i < parts.length; i++) { if (v == null) return undefined; v = v[parts[i]]; }
    return v;
  }
  var HOLE = /\{\{([^}]*)\}\}/g;
  function attrValue(raw, scope) {
    var m = raw.match(/^\s*\{\{([^}]*)\}\}\s*$/);
    if (m) return lookup(m[1], scope);
    if (raw.indexOf('{{') < 0) return raw;
    return raw.replace(HOLE, function (_, p) { var v = lookup(p, scope); return v == null ? '' : String(v); });
  }
  function camel(s) { return s.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); }); }

  function build(node, scope, key) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      if (t.indexOf('{{') < 0) return t;
      return t.replace(HOLE, function (_, p) { var v = lookup(p, scope); return v == null ? '' : String(v); });
    }
    if (node.nodeType !== 1) return null;
    var tag = node.localName;
    if (tag === 'sc-if') {
      return lookup((node.getAttribute('value') || '').replace(/^\s*\{\{|\}\}\s*$/g, ''), scope) ? kids(node, scope) : null;
    }
    if (tag === 'sc-for') {
      var list = attrValue(node.getAttribute('list') || '', scope) || [];
      var as = node.getAttribute('as') || 'item';
      return list.map(function (it, i) {
        var s = Object.create(scope); s[as] = it; s.$index = i;
        return h(P.Fragment, { key: i }, kids(node, s));
      });
    }
    if (tag === 'dc-import') {
      var props = { key: key };
      for (var a = 0; a < node.attributes.length; a++) {
        var at = node.attributes[a];
        if (at.name === 'name' || at.name.indexOf('hint-') === 0) continue;
        props[camel(at.name)] = attrValue(at.value, scope);
      }
      return h(getClass(node.getAttribute('name')), props);
    }
    var p = { key: key }, isInput = tag === 'input' || tag === 'textarea' || tag === 'select';
    for (var j = 0; j < node.attributes.length; j++) {
      var att = node.attributes[j], n = att.name, val = attrValue(att.value, scope);
      if (/^on[a-z]/i.test(n)) {
        var ev = n.slice(2).toLowerCase();
        if (ev === 'change' && isInput && node.getAttribute('type') !== 'checkbox') ev = 'input';
        n = 'on' + ev;
        if (typeof val !== 'function') continue;
      } else if (n === 'class') n = 'class';
      p[n] = val;
    }
    if (tag === 'svg' || node.namespaceURI === 'http://www.w3.org/2000/svg') { /* preact handles svg ns */ }
    return h(tag, p, kids(node, scope));
  }
  function kids(node, scope) {
    var out = [], c = node.childNodes;
    for (var i = 0; i < c.length; i++) { var r = build(c[i], scope, i); if (r != null && r !== '') out.push(r); }
    return out;
  }

  function DCLogic(props) { P.Component.call(this, props); }
  DCLogic.prototype = Object.create(P.Component.prototype);
  DCLogic.prototype.constructor = DCLogic;
  DCLogic.prototype.renderVals = function () { return {}; };
  DCLogic.prototype.render = function () {
    var vals = this.renderVals() || {};
    var root = this.__tpl;
    var out = kids(root, vals);
    return out.length === 1 ? out[0] : h(P.Fragment, null, out);
  };

  function getClass(name) {
    if (classes[name]) return classes[name];
    var src = REG[name];
    if (!src) throw new Error('Missing component ' + name);
    if (!helmetDone[name] && src.helmet) {
      helmetDone[name] = true;
      var t = document.createElement('template'); t.innerHTML = src.helmet;
      Array.prototype.forEach.call(t.content.childNodes, function (n) { if (n.nodeType === 1) document.head.appendChild(n.cloneNode(true)); });
    }
    var C = new Function('DCLogic', src.script + '\n;return Component;')(DCLogic);
    var tpl = document.createElement('template'); tpl.innerHTML = src.template;
    C.prototype.__tpl = tpl.content;
    classes[name] = C;
    return C;
  }

  window.DCLogic = DCLogic;
  window.mountDC = function (name, el, props) { P.render(h(getClass(name), props || {}), el); };
})();
