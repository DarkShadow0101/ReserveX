// Reusable Zod validation middleware
// Usage in routes: router.post('/register', validate(registerSchema), controller.RegisterUser)
function validate(schema) {
  // Returns an Express middleware tailored to the specific schema passed in
  return async (req, res, next) => {
    try {
      if (schema.body) {
        // parseAsync validates AND cleans data (like .trim() / .toLowerCase())
        req.body = await schema.body.parseAsync(req.body || {});
      }

      if (schema.params) {
        req.params = await schema.params.parseAsync(req.params || {});
      }

      if (schema.query) {
        const parsedQuery = await schema.query.parseAsync(req.query || {});
        // Express 5 defines req.query as a read-only getter, so define it on the instance
        Object.defineProperty(req, 'query', {
          value: parsedQuery,
          writable: true,
          enumerable: true,
          configurable: true
        });
      }

      next();
    } catch (err) {
      // If Zod throws a ZodError, errorHandler automatically turns it into a 400 JSON response!
      next(err);
    }
  };
}

module.exports = validate;
