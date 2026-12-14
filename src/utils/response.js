export function ok(res, data, message = 'Berhasil.', status = 200) {
  return res.status(status).json({ success: true, message, data });
}

export function fail(res, status, message, errors = []) {
  return res.status(status).json({ success: false, message, errors });
}
