// Books read 1.20.5+ WrittenBookContent / WritableBookContent components (BookViewScreen / BookEditScreen)
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { BookScreen } from '../client/js/gui/screens/book.js';
const game = (components, name) => ({ items: { name: () => name, nbt: () => null, components: () => components } });
test('written book pages are text components, with the author', () => {
  const s = new BookScreen(game({ written_book_content: { rawTitle: 'T', author: 'Alex', generation: 0, resolved: true, pages: [{ content: { text: 'Hello', color: 'red' } }, { content: { text: 'Two' } }] } }, 'written_book'), { id: 1 }, false);
  assert.equal(s.pages.length, 2); assert.match(s.pages[0], /Hello/); assert.match(s.pages[0], /§c/); assert.equal(s.author, 'Alex');
});
test('book and quill pages are plain strings and editable', () => {
  const s = new BookScreen(game({ writable_book_content: { pages: [{ content: 'first {"text":"x"}' }, { content: 'second' }] } }, 'writable_book'), { id: 2 });
  assert.equal(s.editable, true); assert.deepEqual(s.pages, ['first {"text":"x"}', 'second']);
});
test('text filtering shows the filtered page when present', () => {
  const g = game({ writable_book_content: { pages: [{ content: 'bad', filteredContent: '***' }] } }, 'writable_book'); g.textFilteringEnabled = true;
  assert.deepEqual(new BookScreen(g, { id: 2 }).pages, ['***']);
});
test('an empty book opens with one blank page', () => {
  assert.deepEqual(new BookScreen(game({ writable_book_content: { pages: [] } }, 'writable_book'), { id: 2 }).pages, ['']);
});
test('a written book is named by its raw title (WrittenBookItem.getName)', async () => {
  const { Items } = await import('../client/js/game/items.js');
  const items = Object.create(Items.prototype);
  items.components = () => ({ written_book_content: { rawTitle: 'MyBook', author: 'A', generation: 0, pages: [] } });
  items.def = () => ({ name: 'written_book' });
  assert.equal(items.displayName({ id: 1 }), 'MyBook');
  items.components = () => ({ written_book_content: { rawTitle: '  ', pages: [] } });
  items.isBlockItem = () => false; items.assets = { translate: (k) => k === 'item.minecraft.written_book' ? 'Written Book' : k };
  assert.equal(items.displayName({ id: 1 }), 'Written Book');
});
