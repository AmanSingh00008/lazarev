const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const assert = require('node:assert/strict');
const { test } = require('node:test');

const source = readFileSync(new URL('../script.js', require('node:url').pathToFileURL(__filename)), 'utf8');

function setup(matches, withObserver = true, multiple = false) {
  const attrs = new Map();
  let focused = 0;
  const target = (props = {}) => ({
    ...props, listeners: {},
    addEventListener(name, handle) { this.listeners[name] = handle; },
  });
  const menu = target({ contains: element => element === menu, setAttribute: (k, v) => attrs.set(k, v), getAttribute: k => attrs.get(k), focus: () => focused++ });
  const anchorAttrs = new Map([['href','#page1']]); const anchor = target({ focus: () => focused++, getAttribute:k=>anchorAttrs.get(k),hasAttribute:k=>anchorAttrs.has(k),setAttribute:(k,v)=>anchorAttrs.set(k,v),removeAttribute:k=>anchorAttrs.delete(k) });
  anchor.focus = () => {focused++; anchor.focusCount=(anchor.focusCount||0)+1;};
  const lastAttrs = new Map([['href','#about']]);
  const last = target({focus:()=>{focused++;last.focusCount=(last.focusCount||0)+1;},getAttribute:k=>lastAttrs.get(k),setAttribute:(k,v)=>lastAttrs.set(k,v),removeAttribute:k=>lastAttrs.delete(k)});
  const links = target({ contains: element => element === anchor || (multiple && element === last), querySelector: () => anchor, querySelectorAll: () => multiple ? [anchor,last] : [anchor] });
  const query = target({ matches });
  const section = target({focus:()=>section.focused=true});
  const properties = new Map(); let navHeight = 50.2; let onResize;
  const nav = { getBoundingClientRect: () => ({ height: navHeight + (query.matches && !links.hidden ? 45 : 0) }) };
  const document = target({ querySelector: selector => selector === 'nav' ? nav : menu, documentElement: {style:{setProperty:(k,v)=>properties.set(k,v)}}, getElementById: id => id==='page1'?section:id==='primary-links'?links:null });
  const window = target({location:{hash:''}});
  const ResizeObserver = withObserver ? class { constructor(callback) { onResize = callback; } observe(element) { assert.equal(element, nav); } } : undefined;
  runInNewContext(source, { document, window, ResizeObserver, matchMedia: () => query });
  return { menu, links, query, document, anchor, last, window, section, expanded: () => attrs.get('aria-expanded'), focused: () => focused, properties, resizeNav: height => { navHeight = height; (onResize || window.listeners.resize)(); } };
}

test('mobile disclosure starts closed and Escape restores focus', () => {
  const ui = setup(true);
  assert.equal(ui.links.hidden, true);
  ui.menu.listeners.click();
  assert.equal(ui.expanded(), 'true');
  assert.equal(ui.links.hidden, false);
  ui.document.listeners.keydown({ key: 'Escape', target: ui.anchor, preventDefault() {} });
  assert.equal(ui.links.hidden, true);
  assert.equal(ui.expanded(), 'false');
  assert.equal(ui.focused(), 1);
});

test('desktop keeps navigation visible even after narrowing and widening', () => {
  const ui = setup(false);
  assert.equal(ui.menu.hidden, true);
  assert.equal(ui.links.hidden, false);
  ui.query.matches = true;
  ui.query.listeners.change();
  assert.equal(ui.links.hidden, true);
  ui.query.matches = false;
  ui.query.listeners.change();
  assert.equal(ui.menu.hidden, true);
  assert.equal(ui.links.hidden, false);
});

test('resize moves focus off controls that become hidden', () => {
  const ui = setup(false);
  ui.document.activeElement = ui.anchor;
  ui.query.matches = true;
  ui.query.listeners.change();
  assert.equal(ui.focused(), 1);
  ui.document.activeElement = ui.menu;
  ui.query.matches = false;
  ui.query.listeners.change();
  assert.equal(ui.focused(), 2);
});

test('dismisses mobile menu on outside click without stealing outside focus',()=>{ const ui=setup(true);ui.menu.listeners.click();ui.document.listeners.click({target:ui.menu});assert.equal(ui.expanded(),'true');ui.document.listeners.click({target:{}});assert.equal(ui.expanded(),'false');assert.equal(ui.focused(),0);ui.menu.listeners.click();ui.document.activeElement=ui.anchor;ui.document.listeners.click({target:{}});assert.equal(ui.focused(),1); });

test('identifies the current section for assistive technology on hash changes',()=>{ const ui=setup(false);assert.equal(ui.anchor.getAttribute('aria-current'),'location');ui.window.location.hash='#about';ui.window.listeners.hashchange();assert.equal(ui.anchor.getAttribute('aria-current'),undefined);ui.window.location.hash='#page1';ui.window.listeners.hashchange();assert.equal(ui.anchor.getAttribute('aria-current'),'location'); });

test('selecting mobile navigation transfers focus to the requested content',()=>{const ui=setup(true);ui.menu.listeners.click();ui.links.listeners.click({target:{closest:()=>ui.anchor},ctrlKey:true});assert.equal(ui.expanded(),'true');ui.links.listeners.click({target:{closest:()=>ui.anchor}});assert.equal(ui.expanded(),'false');assert.equal(ui.section.focused,true);assert.equal(ui.focused(),0);});

test('keyboard focus leaving an open mobile disclosure closes it without stealing focus',()=>{const ui=setup(true);ui.menu.listeners.click();ui.document.listeners.focusin({target:ui.anchor});assert.equal(ui.expanded(),'true');ui.document.listeners.focusin({target:{}});assert.equal(ui.expanded(),'false');assert.equal(ui.focused(),0);});
test('history navigation updates active location and closes an open disclosure safely',()=>{const ui=setup(true);ui.menu.listeners.click();ui.document.activeElement=ui.anchor;ui.window.location.hash='#about';ui.window.listeners.hashchange();assert.equal(ui.expanded(),'false');assert.equal(ui.anchor.getAttribute('aria-current'),undefined);assert.equal(ui.focused(),1);ui.menu.listeners.click();ui.document.activeElement={};ui.window.location.hash='#page1';ui.window.listeners.hashchange();assert.equal(ui.expanded(),'false');assert.equal(ui.anchor.getAttribute('aria-current'),'location');assert.equal(ui.focused(),1);});

test('native link gestures do not close the disclosure or move focus',()=>{
  const ui=setup(true);ui.menu.listeners.click();
  for (const fields of [{defaultPrevented:true},{button:1},{shiftKey:true}]) {
    ui.links.listeners.click({target:{closest:()=>ui.anchor},...fields});
    assert.equal(ui.expanded(),'true');assert.equal(ui.focused(),0);
  }
  for (const [attribute,value] of [['target','_blank'],['download','']]) {
    ui.anchor.setAttribute(attribute,value);
    ui.links.listeners.click({target:{closest:()=>ui.anchor}});
    assert.equal(ui.expanded(),'true');
    ui.anchor.removeAttribute(attribute);
  }
  ui.links.listeners.click({target:{closest:()=>ui.anchor},button:0});
  assert.equal(ui.expanded(),'false'); assert.equal(ui.section.focused,true);
});
test('an encoded in-page link transfers focus to its decoded target safely',()=>{
  const ui=setup(true);ui.menu.listeners.click();
  ui.anchor.setAttribute('href','#page%31');
  ui.links.listeners.click({target:{closest:()=>ui.anchor}});
  assert.equal(ui.section.focused,true);assert.equal(ui.expanded(),'false');
  ui.window.location.hash='#page1';ui.window.listeners.hashchange();assert.equal(ui.anchor.getAttribute('aria-current'),'location');
  ui.menu.listeners.click();ui.anchor.setAttribute('href','#%bad');
  ui.links.listeners.click({target:{closest:()=>ui.anchor}});
  assert.equal(ui.expanded(),'true');
});

test('missing or malformed destinations neither close nor indicate a selected section',()=>{
  const ui=setup(true);ui.menu.listeners.click();
  ui.anchor.setAttribute('href','#gone');ui.links.listeners.click({target:{closest:()=>ui.anchor}});
  assert.equal(ui.expanded(),'true');assert.equal(ui.focused(),0);
  ui.window.location.hash='#gone';ui.window.listeners.hashchange();
  assert.equal(ui.anchor.getAttribute('aria-current'),undefined);
  ui.anchor.setAttribute('href','#%ZZ');ui.window.location.hash='#%ZZ';ui.window.listeners.hashchange();
  assert.equal(ui.anchor.getAttribute('aria-current'),undefined);
});
test('case insensitive self target still focuses valid mobile destination',()=>{
  const ui=setup(true);ui.menu.listeners.click();
  ui.anchor.setAttribute('target','_SELF');ui.links.listeners.click({target:{closest:()=>ui.anchor}});
  assert.equal(ui.expanded(),'false');assert.equal(ui.section.focused,true);
});


test('uses measured navigation height on mobile before native anchor scroll', () => {
  const ui = setup(true);
  assert.equal(ui.properties.get('--nav-height'), '51px');
  ui.menu.listeners.click();
  assert.equal(ui.properties.get('--nav-height'), '96px');
  ui.links.listeners.click({target:{closest:()=>ui.anchor}});
  assert.equal(ui.properties.get('--nav-height'), '51px');
  assert.equal(ui.section.focused, true);
});
test('tracks navigation size changes without changing focus or layout', () => {
  for (const withObserver of [true,false]) {
    const ui = setup(false, withObserver);
    ui.resizeNav(83.1);
    assert.equal(ui.properties.get('--nav-height'), '84px');
    assert.equal(ui.focused(), 0);
    assert.equal(ui.links.hidden, false);
    ui.resizeNav(0);
    assert.equal(ui.properties.get('--nav-height'), '84px');
  }
});


test('outside same-page brand or skip navigation closes the disclosure and focuses its target', () => {
  const ui = setup(true);
  const brand = {closest:()=>({getAttribute:key=>key==='href'?'#page1':null,hasAttribute:()=>false})};
  ui.menu.listeners.click();
  ui.document.activeElement = ui.anchor;
  ui.document.listeners.click({target:brand});
  assert.equal(ui.expanded(),'false'); assert.equal(ui.section.focused,true);
  assert.equal(ui.focused(),0);
});
test('outside modified and already-handled clicks leave disclosure and focus alone', () => {
  const ui = setup(true);
  ui.menu.listeners.click();
  for(const fields of [{ctrlKey:true},{button:1},{defaultPrevented:true}]) {
    ui.document.listeners.click({target:{},...fields});
    assert.equal(ui.expanded(),'true');
    assert.equal(ui.focused(),0);
  }
});

test('ArrowDown and ArrowUp open a mobile disclosure and focus its links',()=>{
  const ui=setup(true,true,true);
  for (const key of ['ArrowDown','ArrowUp']) {
    let prevented=false;
    ui.document.listeners.keydown({key,target:ui.menu,preventDefault(){prevented=true;}});
    assert.equal(prevented,true);
    assert.equal(ui.expanded(),'true');
    ui.menu.listeners.click();
  }
  assert.equal(ui.focused(),2);
  assert.equal(ui.anchor.focusCount,1);
  assert.equal(ui.last.focusCount,1);
});
test('already handled or modified keyboard gestures are left alone',()=>{
  const ui=setup(true);ui.menu.listeners.click();
  for(const fields of [{defaultPrevented:true},{altKey:true},{isComposing:true}]) {
    ui.document.listeners.keydown({key:'Escape',target:ui.anchor,preventDefault(){throw Error('unexpected preventDefault');},...fields});
    assert.equal(ui.expanded(),'true');
  }
  ui.query.matches=false;ui.query.listeners.change();
  ui.document.listeners.keydown({key:'ArrowDown',target:ui.menu,preventDefault(){throw Error('unexpected preventDefault');}});
  assert.equal(ui.links.hidden,false);
});


test('open mobile links support optional arrow and boundary navigation while leaving Tab alone', () => {
 const ui=setup(true,true,true);
 ui.menu.listeners.click();
 const press=(key,target,options={})=>{let prevented=false;ui.document.listeners.keydown({key,target,preventDefault(){prevented=true;},...options});return prevented;};
 assert.equal(press('ArrowDown',ui.anchor),true);
 assert.equal(ui.last.focusCount,1);
 assert.equal(press('ArrowDown',ui.last),true);
 assert.equal(ui.anchor.focusCount,1);
 assert.equal(press('End',ui.anchor),true);
 assert.equal(ui.last.focusCount,2);
 assert.equal(press('Home',ui.last),true);
 assert.equal(ui.anchor.focusCount,2);
 assert.equal(press('ArrowUp',ui.anchor),true);
 assert.equal(ui.last.focusCount,3);
 assert.equal(press('Tab',ui.last),false);
 assert.equal(press('ArrowDown',ui.anchor,{defaultPrevented:true}),false);
 assert.equal(press('ArrowDown',ui.anchor,{metaKey:true}),false);
 assert.equal(ui.expanded(),'true');
});

test('wide-screen navigation moves focus to the selected section without cancelling its native jump',()=>{
  const ui=setup(false);
  ui.links.listeners.click({target:{closest:()=>ui.anchor},preventDefault(){throw Error('native jump must remain enabled');}});
  assert.equal(ui.section.focused,true);
  assert.equal(ui.links.hidden,false);
});
test('brand and skip navigation move focus even when disclosure is closed',()=>{
  for(const narrow of [false,true]) {
    const ui=setup(narrow);
    const brand={closest:()=>ui.anchor};
    ui.document.listeners.click({target:brand,ctrlKey:true});
    assert.equal(ui.section.focused,undefined);
    ui.document.listeners.click({target:brand,preventDefault(){throw Error('native jump must remain enabled');}});
    assert.equal(ui.section.focused,true);
    assert.equal(ui.links.hidden,narrow);
  }
});

test('explicitly closing a disclosure restores focus if a hidden link still owns it', () => {
  const ui = setup(true);
  ui.menu.listeners.click();
  ui.document.activeElement = ui.anchor;
  ui.menu.listeners.click();
  assert.equal(ui.expanded(), 'false');
  assert.equal(ui.links.hidden, true);
  assert.equal(ui.focused(), 1);
});

test('explicitly closing a disclosure does not steal focus already on its toggle', () => {
  const ui = setup(true);
  ui.menu.listeners.click();
  ui.document.activeElement = ui.menu;
  ui.menu.listeners.click();
  assert.equal(ui.expanded(), 'false');
  assert.equal(ui.focused(), 0);
});


test('Escape can close an open disclosure without stealing focus from another control',()=>{
  const ui=setup(true);
  ui.document.activeElement={tagName:'INPUT'};
  ui.menu.listeners.click();
  let prevented=false;
  ui.document.listeners.keydown({key:'Escape',target:ui.document.activeElement,preventDefault(){prevented=true;}});
  assert.equal(ui.links.hidden,true);
  assert.equal(prevented,false);
  assert.equal(ui.focused(),0);
});
test('Escape within the disclosure restores visible focus and consumes the shortcut',()=>{
  for(const control of ['anchor','menu']){
    const ui=setup(true);
    ui.menu.listeners.click();
    let prevented=false;
    ui.document.listeners.keydown({key:'Escape',target:ui[control],preventDefault(){prevented=true;}});
    assert.equal(prevented,true);
    assert.equal(ui.links.hidden,true);
    assert.equal(ui.focused(),1);
  }
});

test('back-to-overview link has a native destination and restores keyboard focus after activation', () => {
  const html = readFileSync(new URL('../index.html', require('node:url').pathToFileURL(__filename)), 'utf8');
  const match = html.match(/<a class="back-to-overview" href="([^"]+)">Back to overview/);
  assert.ok(match, 'expected a visible native link after the final section');
  assert.equal(match[1], '#page1');
  assert.match(html, /<section tabindex="-1" id="page1"/);
  for (const mobile of [false, true]) {
    const ui = setup(mobile);
    const footerLink = { closest: () => ({ getAttribute: key => key === 'href' ? match[1] : null, hasAttribute: () => false }) };
    ui.document.listeners.click({target: footerLink, ctrlKey: true});
    assert.equal(ui.section.focused, undefined);
    ui.document.listeners.click({target: footerLink, preventDefault() { throw Error('native link must still scroll'); } });
    assert.equal(ui.section.focused, true);
    assert.equal(ui.links.hidden, mobile);
  }
});
