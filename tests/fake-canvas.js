// Test helper: a recording stand-in for CanvasRenderingContext2D.
export function fakeContext() {
  const calls = {};
  const gradient = { addColorStop() {} };
  const target = { calls };
  return new Proxy(target, {
    get(t, prop) {
      if (prop in t) return t[prop];
      if (prop === 'createRadialGradient' || prop === 'createLinearGradient') {
        return () => {
          calls[prop] = (calls[prop] ?? 0) + 1;
          return gradient;
        };
      }
      return (...args) => {
        calls[prop] = (calls[prop] ?? 0) + 1;
        return args.length ? undefined : undefined;
      };
    },
    set(t, prop, value) {
      t[prop] = value;
      return true;
    },
  });
}
