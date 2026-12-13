import { homeDesk, listDesk } from './desk-page.mjs';
import { PAGE, catalogIndex, catalogOrder } from '../web/catalog.js';

export function* catalogPages(root, list) {
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const route = n => n === 1 ? root : `${root}page/${n}/`;
  for (let number = 1; number <= pages; number++) {
    const offset = (number - 1) * PAGE, path = route(number);
    yield { root, path, number, pages, offset, list, visible: list.slice(offset, offset + PAGE),
      prev: number > 1 && route(number - 1), next: number < pages && route(number + 1) };
  }
}

export async function writeCatalog(options, write, urls) {
  const { path: root, list: main, used = [], extras = [], home, summary, base, noindex } = options;
  const list = catalogOrder([...main, ...used, ...extras], options.sortBySavings ? 'vsdiy' : 'score');
  await write(root.slice(1) + 'catalog.json', JSON.stringify(catalogIndex(list)));
  for (const pagination of catalogPages(root, list)) {
    const { path, number } = pagination;
    const html = home
      ? homeDesk(main, summary, base, [...used, ...extras], path, pagination)
      : listDesk({ ...options, path, pagination });
    await write(path.slice(1) + 'index.html', html);
    if (!noindex && number > 1) urls.push(path);
  }
}
