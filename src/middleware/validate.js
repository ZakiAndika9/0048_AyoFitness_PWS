import { ZodError } from 'zod';
import { fail } from '../utils/response.js';

function validatePart(schema, source, target, message) {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const errors = result.error.issues.map(issue => ({
        field: issue.path.join('.') || source,
        message: issue.message
      }));
      return fail(res, 400, message, errors);
    }
    req[target] = result.data;
    return next();
  };
}

export const validateBody = schema => validatePart(schema, 'body', 'body', 'Data permintaan tidak valid.');
export const validateQuery = schema => validatePart(schema, 'query', 'validatedQuery', 'Parameter query tidak valid.');
export const validateParams = schema => validatePart(schema, 'params', 'validatedParams', 'Parameter tidak valid.');
export const isZodError = error => error instanceof ZodError;
