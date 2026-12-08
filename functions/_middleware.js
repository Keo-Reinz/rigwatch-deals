// One address for the site: visits to the old pages.dev address or to www are sent, permanently, to
// https://rigwatchdeals.com.au with the same path and query, so links and search rankings carry over.
const HOME = 'rigwatchdeals.com.au';
export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (url.hostname === 'rigwatch-deals.pages.dev' || url.hostname === 'www.' + HOME) {
    url.hostname = HOME; url.protocol = 'https:'; url.port = '';
    return Response.redirect(url.toString(), 301);
  }
  return next();
}
