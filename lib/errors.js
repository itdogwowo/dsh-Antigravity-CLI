/**
 * Stable error codes shared by the Host routes and the browser half.
 *
 * The browser translates known codes through its locale dictionaries; the
 * English messages here are only a fallback and never include raw CLI output,
 * account identifiers, local paths or credentials.
 */

export const ERROR_MESSAGES = Object.freeze({
  'colab-missing': 'Colab CLI was not found.',
  'usage-timeout': 'Colab did not answer the balance request in time.',
  'usage-failed': 'Could not read the Colab balance.',
  'sessions-timeout': 'Colab did not answer the sessions request in time.',
  'sessions-failed': 'Could not read active Colab sessions.',
  'plan-unavailable': 'Could not read the Colab account plan eligibility.',
  'agy-missing': 'Antigravity CLI was not found.',
  'agy-version-timeout': 'Antigravity CLI did not answer the version check in time.',
  'agy-version-failed': 'Could not read the Antigravity CLI version.',
  'agy-login-timeout': 'Antigravity CLI did not answer the login check in time.',
  'agy-login-unsupported': 'This Antigravity CLI does not support login status checks.',
  'agy-login-failed': 'Could not read the Antigravity CLI login status.',
  'agy-usage-timeout': 'Antigravity CLI did not answer the quota request in time.',
  'agy-usage-failed': 'Could not read the Antigravity CLI quota.',
  'agy-models-timeout': 'Antigravity CLI did not answer the models request in time.',
  'agy-models-failed': 'Could not read the Antigravity CLI model list.',
  'probe-busy': 'A T4 probe is already running.',
  'probe-timeout': 'Colab did not answer the T4 allocation request in time.',
  'probe-http': 'Colab answered with an HTTP error while allocating T4.',
  'probe-refused': 'Colab refused the T4 allocation.',
  'probe-failed': 'Colab could not allocate the T4 session.',
  'session-invalid': 'A valid active session endpoint is required.',
  'session-not-found': 'That active session could not be found.',
  'session-stop-timeout': 'Stopping the session timed out.',
  'session-stop-failed': 'Could not stop the session.',
  'bad-request': 'The request could not be read.',
  'invalid-json': 'The request body is not valid JSON.',
  'body-too-large': 'The request body is too large.',
  'forbidden': 'The request was refused.',
  'method-not-allowed': 'Method not allowed.',
  'internal': 'Unexpected console error.',
})

/**
 * Build one serializable error payload.
 * @param {string} code - a key from ERROR_MESSAGES.
 * @param {Record<string, unknown>} [extra] - safe structured fields, e.g. httpStatus.
 * @returns {{ code: string, message: string } & Record<string, unknown>}
 */
export function errorOf(code, extra = {}) {
  const known = Object.prototype.hasOwnProperty.call(ERROR_MESSAGES, code)
  return {
    code: known ? code : 'internal',
    message: known ? ERROR_MESSAGES[code] : ERROR_MESSAGES.internal,
    ...extra,
  }
}
