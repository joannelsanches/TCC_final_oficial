function envolver(handler) {
  if (handler.constructor.name !== 'AsyncFunction') return handler;
  if (handler.length === 4)
    return (erro, req, res, next) =>
      Promise.resolve(handler(erro, req, res, next)).catch(next);
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

export function envolverRotasAsync(router) {
  for (const layer of router.stack || []) {
    if (layer.route) {
      for (const handler of layer.route.stack) {
        handler.handle = envolver(handler.handle);
      }
    } else if (layer.handle?.stack) envolverRotasAsync(layer.handle);
    else if (layer.handle) layer.handle = envolver(layer.handle);
  }
  return router;
}
