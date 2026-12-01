import { belongsToSomethingElse, swipeDirection, tabIndexOf, TAB_ORDER } from './swipe';

const at = (x: number, y: number, t = 0) => ({ x, y, t });

describe('swipeDirection', () => {
  it('a long, quick, mostly sideways swipe moves along the tabs: left is next, right is previous', () => {
    expect(swipeDirection(at(250, 300), at(120, 310, 200))).toBe(1);
    expect(swipeDirection(at(100, 300), at(240, 295, 200))).toBe(-1);
  });
  it('ignores short, slanted or slow movements, which are scrolls and drags', () => {
    expect(swipeDirection(at(200, 300), at(150, 300, 100))).toBe(0); // too short
    expect(swipeDirection(at(200, 300), at(100, 420, 150))).toBe(0); // more down than across
    expect(swipeDirection(at(250, 300), at(100, 300, 1500))).toBe(0); // too slow
    expect(swipeDirection(at(200, 300), at(200, 300, 100))).toBe(0);
  });
});

describe('where a swipe does not belong to the tabs', () => {
  const box = (html: string): Element => { document.body.innerHTML = html; return document.body.querySelector('#t')!; };
  it('leaves the edges of the screen to the phone\'s own back gesture', () => {
    expect(belongsToSomethingElse(box('<p id="t">x</p>'), 400, 0, 10)).toBe(true);
    expect(belongsToSomethingElse(box('<p id="t">x</p>'), 400, 0, 390)).toBe(true);
    expect(belongsToSomethingElse(box('<p id="t">x</p>'), 400, 0, 200)).toBe(false);
  });
  it('leaves text boxes, sheets and dialogs alone', () => {
    expect(belongsToSomethingElse(box('<div><input id="t"></div>'), 400, 0, 200)).toBe(true);
    expect(belongsToSomethingElse(box('<div role="dialog"><button id="t">x</button></div>'), 400, 0, 200)).toBe(true);
    expect(belongsToSomethingElse(box('<div class="sheet"><p id="t">x</p></div>'), 400, 0, 200)).toBe(true);
  });
  it('leaves anything that scrolls sideways alone', () => {
    const scroller = box('<div id="s" style="overflow-x:auto"><span id="t">x</span></div>');
    const s = document.getElementById('s')!;
    Object.defineProperty(s, 'scrollWidth', { value: 900, configurable: true });
    Object.defineProperty(s, 'clientWidth', { value: 300, configurable: true });
    expect(belongsToSomethingElse(scroller, 400, 0, 200)).toBe(true);
  });
});

describe('tabIndexOf', () => {
  it('knows the main screens, in the order of the bottom bar, and nothing else', () => {
    expect(TAB_ORDER).toEqual(['/', '/entries', '/people', '/insights']);
    expect(['', '#/', '#/entries', '#/people', '#/insights'].map(tabIndexOf)).toEqual([0, 0, 1, 2, 3]);
    expect(['#/add', '#/entry/x', '#/accounts', '#/settings'].map(tabIndexOf)).toEqual([-1, -1, -1, -1]);
  });
});
