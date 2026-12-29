/**
 * The page's content security policy does not apply inside a worker loaded from a
 * file, so the same rule is enforced here: nothing is sent to another origin.
 * This is what stops MediaPipe's usage log. Import this before anything else.
 */
const sameOrigin = (url: string | URL) => new URL(url, self.location.href).origin === self.location.origin;
const refusal = (url: string | URL) => new TypeError(`Blocked a connection to ${url}`);

const originalFetch = self.fetch.bind(self);
self.fetch = (input, init) => {
  const url = input instanceof Request ? input.url : input;
  return sameOrigin(url) ? originalFetch(input, init) : Promise.reject(refusal(url));
};

const originalOpen = XMLHttpRequest.prototype.open;
XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
  if (!sameOrigin(url)) throw refusal(url);
  return (originalOpen as (...args: unknown[]) => void).call(this, method, url, ...rest);
} as typeof originalOpen;

if (self.navigator.sendBeacon) self.navigator.sendBeacon = () => false;

export {};
